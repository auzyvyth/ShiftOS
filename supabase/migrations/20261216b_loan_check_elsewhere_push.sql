-- ELSEWHERE-1 (owner, 2026-12-16): the buyer's loan check now asks whether they
-- applied for a car loan through another dealer or advisor in the last 3 months
-- (answers->>'elsewhere': no | pending | approved | declined). The answer is saved
-- in loan_checks.answers (jsonb) by the existing code, so nothing else needs a change.
-- This only puts it at the START of the seller's "loan check done" push, so the
-- seller sees it before opening the lead.
--
-- APPLIED 2026-12-17 ~11:20 MYT (owner's "Include the migrations", nobody live). Malay words set to the formal
-- seller copy in loanCheckCopy.js ("di tempat lain", "sudah") before applying.
-- Safe before it runs: without it the push reads as it does today.
-- Same signature and argument order as the live function (one copy, grants kept).
-- Body copied from the live definition on 2026-12-16; only v_away + its prefix are new.
-- Check after: select oid::regprocedure from pg_proc where proname = 'loan_check_link_submit';  -> 1 row

create or replace function public.loan_check_link_submit(p_token text, p_answers jsonb, p_outcome text, p_fix_count integer, p_monthly integer, p_dsr numeric, p_band text, p_docs text[], p_lang text, p_marketing boolean)
 returns void
 language plpgsql
 security definer
 set search_path to 'public', 'extensions'
as $function$
declare r record; v_en boolean; v_name text; v_n integer; v_away text;
begin
  perform set_config('app.loan_link', '1', true);
  update public.loan_checks set
    answers = coalesce(p_answers, '{}'::jsonb), outcome = p_outcome, fix_count = greatest(coalesce(p_fix_count, 0), 0),
    monthly = p_monthly, dsr = p_dsr, band = p_band, docs = p_docs, docs_received = '{}',
    buyer_lang = case when p_lang in ('en', 'ms') then p_lang else buyer_lang end,
    marketing_consent = coalesce(p_marketing, marketing_consent, false),
    opened_at = coalesce(opened_at, now()), consent_at = coalesce(consent_at, now()),
    consent_version = coalesce(consent_version, '2026-12-11'),
    started_at = coalesce(started_at, now()), last_seen_at = now(), last_step = 'result',
    completed_at = now(), delete_after = now() + interval '12 months'
  where link_token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
    and completed_at is null and link_sent_at > now() - interval '30 days'
  returning salesman_id, lead_id, buyer_name into r;
  if not found then raise exception 'link_not_open'; end if;

  select coalesce(u.raw_user_meta_data->>'lang', '') = 'en' into v_en from auth.users u where u.id = r.salesman_id;
  v_en := coalesce(v_en, false);
  v_name := nullif(btrim(r.buyer_name), '');
  v_n := greatest(coalesce(p_fix_count, 1), 1);
  -- Same words as loanCheckCopy.js link.elsewhere (title line).
  v_away := case coalesce(p_answers->>'elsewhere', '')
    when 'pending' then case when v_en then 'Loan still in process somewhere else. ' else 'Loan masih diproses di tempat lain. ' end
    when 'approved' then case when v_en then 'Loan already approved somewhere else. ' else 'Loan sudah lulus di tempat lain. ' end
    when 'declined' then case when v_en then 'Loan declined somewhere else. ' else 'Loan ditolak di tempat lain. ' end
    else '' end;

  insert into public.salesman_notifications (salesman_id, type, title, body, ref_id)
  values (r.salesman_id, 'loan_check_done',
    case when v_en then 'Loan check done: ' || coalesce(v_name, 'your buyer')
         else 'Semakan loan siap: ' || coalesce(v_name, 'pembeli') end,
    v_away ||
    case when v_en then
      case p_outcome
        when 'ready' then 'Nothing blocking. Ask for the documents and start the bank application.'
        when 'hold' then 'Not ready for a bank yet. Open the lead to see why.'
        else 'Fix ' || v_n || ' thing' || case when v_n = 1 then '' else 's' end || ' before applying. Open the lead to see what.'
      end
    else
      case p_outcome
        when 'ready' then 'Tiada halangan. Minta dokumen dan mula permohonan bank.'
        when 'hold' then 'Belum sedia untuk bank lagi. Buka lead untuk tengok sebab.'
        else v_n || ' perkara perlu dibetulkan dulu sebelum mohon. Buka lead untuk tengok.'
      end
    end,
    r.lead_id);
end $function$;
