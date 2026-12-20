// SURVEY-1 (owner 2026-11-29, IDEA-51): the survey the owner fires from the console, shown to a SOLE
// salesman (Lite or Premium). Mounted once in App.jsx. Same manners as UsageConsentHost:
//   - Only on the seller's own panel routes (never a public page, so never over a Live presentation).
//   - Never on top of another pop-up (the page lock is on), never in the first seconds of a visit.
//   - The database decides who gets it (get_my_pending_survey: standalone salesman, not in the first
//     day, plan from the DB, one live survey they have not answered or skipped). Not there yet = silent.
//   - "Not now" snoozes THIS survey on this device for 3 days and stores nothing; "Do not ask me again"
//     stores a skip; sending stores the answer, named or anonymous (only when the survey allows it).
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import i18n from 'i18next';
import { supabase } from '../../supabaseClient';
import { useModalHistory } from '../../hooks/useModalHistory';
import { markPopupShown, popupShownThisVisit } from '../news/visitPopups';
import { premiumDark } from '../../theme/tokens';
import { cleanAnswers, hasAnyAnswer, questionText } from '../../utils/sellerSurvey';
import { surveyCopy } from './surveyCopy';

const SELLER_PATH = /^\/(salesman-lite|salesman-premium)(\/|$)/;
const SNOOZE_MS = 3 * 86400000;
const snoozeKey = (uid, sid) => `xd_survey_snooze_${uid}_${sid}`;
const font = 'var(--xd-font-body, Outfit, system-ui, sans-serif)';

// Dark, like the seller panels: Premium's tokens (src/theme/tokens.js premiumDark). Depth by tone, no borders,
// the picked answer is the light fill, red on the picked stars and the one Send button.
const D = premiumDark;
const chip = (on) => ({
  minHeight: 46, padding: '0 20px', borderRadius: 999, fontSize: 15, fontWeight: 600, cursor: 'pointer', fontFamily: font, border: 'none',
  background: on ? D.text : D.raised, color: on ? '#0b0c0f' : D.text,
});

export function SurveySheet({ survey, lang, onClose, onSnooze, onNever }) {
  useModalHistory(true, onSnooze);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);
  const c = surveyCopy(lang);
  const [vals, setVals] = useState({});
  const [anon, setAnon] = useState(false);
  const [state, setState] = useState('ask'); // ask | saving | thanks
  const [error, setError] = useState('');
  const set = (id, v) => setVals((o) => ({ ...o, [id]: v }));
  const questions = survey.questions || [];
  const cleaned = cleanAnswers(questions, vals);
  const canSend = hasAnyAnswer(cleaned) && state !== 'saving';

  const send = async () => {
    if (!hasAnyAnswer(cleaned)) { setError(c.needOne); return; }
    setState('saving'); setError('');
    const { error: e } = await supabase.rpc('submit_survey_answer', {
      p_survey: survey.id, p_answers: cleaned, p_anonymous: survey.allow_anonymous ? anon : false,
    });
    if (e) {
      // Closed or already answered while the sheet was open: nothing more to ask.
      if (/survey_closed|already_answered/.test(e.message || '')) { onClose(); return; }
      setError(c.error); setState('ask');
      return;
    }
    setState('thanks');
    setTimeout(onClose, 1800);
  };

  const wide = typeof window !== 'undefined' && window.innerWidth >= 700;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={survey.title}
      onClick={(e) => { if (e.target === e.currentTarget && state !== 'saving') onSnooze(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(6px)',
        display: 'flex', alignItems: wide ? 'center' : 'flex-end', justifyContent: 'center', fontFamily: font }}>
      <div style={{ width: '100%', maxWidth: 520, background: D.card, color: D.text,
        padding: '32px 28px calc(28px + env(safe-area-inset-bottom))', borderRadius: wide ? D.radius.card : `${D.radius.card}px ${D.radius.card}px 0 0`,
        boxShadow: '0 24px 70px rgba(0,0,0,.6)', maxHeight: '92vh', overflowY: 'auto' }}>
        {state === 'thanks' ? (
          <p style={{ margin: 0, fontSize: 17, lineHeight: 1.55 }}><b>{c.thanksBold}</b> <span style={{ color: D.textSec }}>{c.thanks}</span></p>
        ) : (
          <>
            <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.01em' }}>{survey.title}</div>
            <p style={{ margin: '10px 0 32px', fontSize: 14.5, lineHeight: 1.6, color: D.textSec }}>{c.lead}</p>

            {questions.map((q) => (
              <div key={q.id} style={{ marginBottom: 32 }}>
                <div style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.45, marginBottom: 14 }}>{questionText(q, lang)}</div>
                {q.type === 'stars' && (
                  <div role="radiogroup" aria-label={questionText(q, lang)} style={{ display: 'flex', gap: 8 }}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button key={n} type="button" role="radio" aria-checked={vals[q.id] === n} aria-label={c.star(n)}
                        onClick={() => set(q.id, vals[q.id] === n ? null : n)}
                        style={{ width: 50, height: 50, borderRadius: D.radius.row, border: 'none', cursor: 'pointer', fontSize: 24, lineHeight: 1,
                          background: (vals[q.id] || 0) >= n ? D.accent : D.raised, color: (vals[q.id] || 0) >= n ? D.onAccent : D.textMuted }}>
                        ★
                      </button>
                    ))}
                  </div>
                )}
                {q.type === 'yesno' && (
                  <div role="radiogroup" aria-label={questionText(q, lang)} style={{ display: 'flex', gap: 10 }}>
                    {[['yes', c.yes], ['no', c.no]].map(([v, label]) => (
                      <button key={v} type="button" role="radio" aria-checked={vals[q.id] === v}
                        onClick={() => set(q.id, vals[q.id] === v ? null : v)} style={chip(vals[q.id] === v)}>{label}</button>
                    ))}
                  </div>
                )}
                {q.type === 'choice' && (
                  <div role="radiogroup" aria-label={questionText(q, lang)} style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    {(q.options || []).map((o) => (
                      <button key={o} type="button" role="radio" aria-checked={vals[q.id] === o}
                        onClick={() => set(q.id, vals[q.id] === o ? null : o)} style={chip(vals[q.id] === o)}>{o}</button>
                    ))}
                  </div>
                )}
                {q.type === 'text' && (
                  <textarea value={vals[q.id] || ''} onChange={(e) => set(q.id, e.target.value)} rows={4} maxLength={1000}
                    placeholder={c.placeholder} aria-label={questionText(q, lang)}
                    style={{ width: '100%', boxSizing: 'border-box', borderRadius: D.radius.row, border: 'none', outline: 'none', padding: '14px 16px',
                      fontSize: 16, lineHeight: 1.5, fontFamily: font, resize: 'vertical', background: D.raised, color: D.text }} />
                )}
              </div>
            ))}

            <div style={{ marginBottom: 32 }}>
              {survey.allow_anonymous ? (
                <>
                  <div style={{ fontSize: 13, color: D.textSec, marginBottom: 12 }}>{c.sendAs}</div>
                  <div role="radiogroup" aria-label={c.sendAs} style={{ display: 'flex', gap: 10 }}>
                    <button type="button" role="radio" aria-checked={!anon} onClick={() => setAnon(false)} style={chip(!anon)}>{c.named}</button>
                    <button type="button" role="radio" aria-checked={anon} onClick={() => setAnon(true)} style={chip(anon)}>{c.anon}</button>
                  </div>
                  <div style={{ marginTop: 12, fontSize: 13, color: D.textMuted, lineHeight: 1.55 }}>{anon ? c.anonNote : c.namedNote}</div>
                </>
              ) : (
                <div style={{ fontSize: 13, color: D.textMuted, lineHeight: 1.55 }}>{c.namedNote}</div>
              )}
            </div>

            {error && <div role="alert" style={{ marginBottom: 14, fontSize: 14, color: D.accentText }}>{error}</div>}
            <div style={{ display: 'flex', gap: 12 }}>
              <button onClick={onSnooze} disabled={state === 'saving'}
                style={{ flex: 1, height: 52, borderRadius: 999, border: 'none', background: D.raised, color: D.text, fontSize: 15, fontWeight: 600, cursor: 'pointer', fontFamily: font }}>{c.later}</button>
              <button onClick={send} disabled={!canSend}
                style={{ flex: 2, height: 52, borderRadius: 999, border: 'none', background: D.accent, color: D.onAccent, fontSize: 15, fontWeight: 700, cursor: canSend ? 'pointer' : 'default', fontFamily: font, opacity: canSend ? 1 : 0.4 }}>
                {state === 'saving' ? c.sending : c.send}
              </button>
            </div>
            <button onClick={onNever} disabled={state === 'saving'}
              style={{ display: 'block', margin: '20px auto 0', background: 'none', border: 'none', color: D.textMuted, fontSize: 13, textDecoration: 'underline', cursor: 'pointer', fontFamily: font }}>
              {c.never}
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

export default function SurveyHost() {
  const { pathname } = useLocation();
  const [shown, setShown] = useState(null); // { uid, survey }
  const done = useRef(new Set()); // uids already checked on this page load

  useEffect(() => {
    if (!SELLER_PATH.test(pathname)) { setShown(null); return undefined; }
    let live = true, timer, tries = 0;
    const check = async () => {
      if (!live) return;
      // Another pop-up has the page: wait, do not stack on it.
      if (document.body.style.overflow === 'hidden' && tries < 6) { tries += 1; timer = setTimeout(check, 30000); return; }
      if (document.body.style.overflow === 'hidden') return;
      const { data: { session } } = await supabase.auth.getSession();
      const id = session?.user?.id;
      if (!id || session.user.is_anonymous || done.current.has(id)) return;
      done.current.add(id);
      const { data: survey, error } = await supabase.rpc('get_my_pending_survey');
      if (error || !survey?.id) return; // not live yet, or nothing to ask
      try { const t = Number(localStorage.getItem(snoozeKey(id, survey.id))); if (t && Date.now() - t < SNOOZE_MS) return; } catch { /* private mode */ }
      // One pop-up per visit (visitPopups.js): not after the missing fields pop-up showed.
      if (popupShownThisVisit('profile_fields')) return;
      if (live && document.body.style.overflow !== 'hidden') { markPopupShown('survey'); setShown({ uid: id, survey }); }
    };
    timer = setTimeout(check, 40000);
    return () => { live = false; clearTimeout(timer); };
  }, [pathname]);

  if (!shown) return null;
  const { uid, survey } = shown;
  const lang = (i18n.language || 'en').startsWith('ms') ? 'ms' : 'en';
  const close = () => setShown(null);
  const snooze = () => {
    try { localStorage.setItem(snoozeKey(uid, survey.id), String(Date.now())); } catch { /* private mode */ }
    setShown(null);
  };
  const never = async () => {
    setShown(null);
    await supabase.rpc('skip_survey', { p_survey: survey.id });
  };
  return <SurveySheet survey={survey} lang={lang} onClose={close} onSnooze={snooze} onNever={never} />;
}
