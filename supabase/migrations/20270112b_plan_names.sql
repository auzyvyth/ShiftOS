-- Plan names shown to people: Lite -> Spark, Premium -> Drive.
-- Only message text inside six functions changes. Plan keys, notification types and error codes stay.
-- Patches each live definition in place, so later changes to a function body are kept.
-- NOT APPLIED YET: apply in the same slot as the web release (one shared database).

begin;

do $mig$
declare
  r     record;
  d     text;
  pairs constant text[] := array[
    ['''Your Premium has ended''', '''Your Drive has ended'''],
    ['You are on Lite now.', 'You are on Spark now.'],
    ['You earned a free Premium month', 'You earned a free Drive month'],
    ['paid for Premium twice, so 30 days were added to your Premium.', 'paid for Drive twice, so 30 days were added to your Drive.'],
    ['A free Premium month was removed', 'A free Drive month was removed'],
    ['''Your Premium ends in ''', '''Your Drive ends in '''],
    ['(Lite shows ', '(Spark shows '],
    ['has Premium time', 'has Drive time']
  ];
  i     int;
  n     int := 0;
begin
  for r in
    select p.oid from pg_proc p join pg_namespace s on s.oid = p.pronamespace
     where s.nspname = 'public'
       and p.proname in ('_apply_premium_lapse', 'grant_referral_reward', 'void_subscription_payment',
                         'sweep_premium_lapses', 'grant_premium_months', 'set_premium_until')
  loop
    d := pg_get_functiondef(r.oid);
    for i in 1 .. array_length(pairs, 1) loop
      d := replace(d, pairs[i][1], pairs[i][2]);
    end loop;
    execute d;
    n := n + 1;
  end loop;
  if n <> 6 then
    raise exception 'expected 6 functions, found %', n;
  end if;
end
$mig$;

commit;
