// Loan check link (LOANCHECK-1 v2): card state + answer cleaning.
// Run: npm run test:loanlink
import { loanLinkState, loanUrgencyRank, matchesLoanFilter, docsMissing } from '../src/utils/loanLinkState.js';
import { cleanLinkAnswers, linkAnswersComplete, linkResult, repriceCheck, cleanRebate, netOfRebate } from '../src/utils/loanLinkSubmit.js';
import { buildThisWeek } from '../src/utils/thisWeek.js';

let pass = 0, fail = 0;
const is = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FAIL ${name} - got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
};
const NOW = Date.parse('2026-12-11T12:00:00Z');
const ago = (h) => new Date(NOW - h * 3600e3).toISOString();

is('no check', loanLinkState(null, {}, NOW), null);
is('in-person row without link or outcome', loanLinkState({ source: 'in_person' }, {}, NOW), null);

// A link out, not opened.
let s = loanLinkState({ source: 'link', link_sent_at: ago(1) }, {}, NOW);
is('sent: waiting', [s.state, s.meta.kind, s.urgency], ['waiting', 'sent', null]);
// Opened 30 min ago, still going.
s = loanLinkState({ source: 'link', link_sent_at: ago(3), opened_at: ago(0.5), started_at: ago(0.4) }, {}, NOW);
is('filling: waiting', [s.state, s.meta.kind], ['waiting', 'filling']);
// Opened 5h ago, never finished.
s = loanLinkState({ source: 'link', link_sent_at: ago(6), opened_at: ago(5), last_step: 'record' }, {}, NOW);
is('stopped after 2h', [s.state, s.urgency, s.meta.step, s.next], ['stopped', 'today', 'record', 'nudgeFinish']);
// 31 days, nothing.
s = loanLinkState({ source: 'link', link_sent_at: ago(31 * 24) }, {}, NOW);
is('expired after 30 days', s.state, 'expired');

// Finished, nobody called since.
const doneRow = { source: 'link', link_sent_at: ago(5), completed_at: ago(1), outcome: 'fix', fix_count: 2, dsr: 0.39, band: 'tight' };
s = loanLinkState(doneRow, { last_contacted_at: ago(4) }, NOW);
is('finished, not called since: now', [s.state, s.urgency, s.rank, s.dsr, s.band, s.next], ['fix', 'now', 0, 0.39, 'tight', 'requestDocs']);
s = loanLinkState(doneRow, { last_contacted_at: ago(0.5) }, NOW);
is('finished, called since: no urgency', s.urgency, null);

// Ready 4 days, no bank application.
const ready = { source: 'link', completed_at: ago(96), outcome: 'ready', dsr: 0.3 };
s = loanLinkState(ready, { last_contacted_at: ago(90) }, NOW);
is('ready 4 days, no application: today', [s.state, s.urgency, s.next, s.band], ['ready', 'today', 'startApplication', 'comfortable']);
s = loanLinkState(ready, { last_contacted_at: ago(90), loan_status: 'submitted' }, NOW);
is('ready with an application: follow the bank', [s.urgency, s.next], [null, 'followBank']);

// In-person checks still count (old rows have no source).
s = loanLinkState({ outcome: 'hold', fix_count: 1, updated_at: ago(2) }, {}, NOW);
is('in-person hold', [s.state, s.urgency, s.next, s.meta.kind], ['hold', null, 'holdAdvise', 'checked']);

is('rank: now before today before none', [loanUrgencyRank({ urgency: 'now' }), loanUrgencyRank({ urgency: 'today' }), loanUrgencyRank(null)], [0, 1, 9]);
is('filter all', matchesLoanFilter(null, 'all'), true);
is('filter ready vs fix', [matchesLoanFilter({ state: 'ready' }, 'ready'), matchesLoanFilter({ state: 'fix' }, 'ready')], [true, false]);
is('docs missing keeps order', docsMissing(['ic', 'payslips', 'epf', 'bank3'], ['epf', 'ic']), ['payslips', 'bank3']);

// Cleaning: unknown keys and options dropped, money whole ringgit.
const c = cleanLinkAnswers({ earn: 'salary', job: 'gt12', confirmed: 'confirmed', late: 'none', ccris: 'notyet', history: 'yes', guarantor: 'maybe',
  pay: 'RM 4,200', commit: '650.40', dep: 10, years: 7, evil: '<script>', late2: 'x', price: 1 });
is('clean keys', Object.keys(c).sort(), ['ccris', 'commit', 'confirmed', 'dep', 'earn', 'guarantor', 'history', 'job', 'late', 'pay', 'years']);
is('clean money', [c.pay, c.commit], [4200, 650]);
is('bad option dropped', cleanLinkAnswers({ earn: 'lottery' }).earn, undefined);
is('confirmed dropped for business', cleanLinkAnswers({ earn: 'business', confirmed: 'confirmed' }).confirmed, undefined);
is('bad deposit -> 10, bad years -> 7', [cleanLinkAnswers({ dep: 55, years: 30 }).dep, cleanLinkAnswers({ dep: 55, years: 30 }).years], [10, 7]);
is('complete', linkAnswersComplete(c), true);
is('incomplete without pay', linkAnswersComplete({ ...c, pay: 0 }), false);

// The mockup's sample: RM 72,800, 10% down, 7 years, 4,200 pay, 650 committed.
const r = linkResult(c, { price: 72800 });
is('sample outcome fix (CCRIS not checked)', [r.outcome, r.fixCount], ['fix', 1]);
is('sample band tight', r.band, 'tight');
is('price comes from the car, not the answers', r.answers.price, 72800);
is('docs include CCRIS report', r.docs.includes('ccrisReport'), true);

// This week: a finished link nobody called is ranked first; a stopped one is a call today.
const h = (n) => new Date(Date.now() - n * 3600e3).toISOString();
const wk = buildThisWeek({
  leads: [
    { id: 'L1', stage: 'contacted', buyer_name: 'Aisyah', created_at: h(48), last_contacted_at: h(24) },
    { id: 'L2', stage: 'contacted', buyer_name: 'Ben', created_at: h(48), last_contacted_at: h(1) },
    { id: 'L3', stage: 'lost', buyer_name: 'Lost', created_at: h(48) },
  ],
  loanChecks: [
    { lead_id: 'L1', source: 'link', link_sent_at: h(5), completed_at: h(1), outcome: 'fix', fix_count: 1 },
    { lead_id: 'L2', source: 'link', link_sent_at: h(6), opened_at: h(5) },
    { lead_id: 'L3', source: 'link', link_sent_at: h(6), opened_at: h(5) },
  ],
});
is('this week: loan rows', wk.map((i) => [i.leadId, i.kind]), [['L1', 'loan_done'], ['L2', 'loan_stopped']]);

// LEAD-VARIANT: a dearer variant picked after the check raises the instalment
// and the DSR on the same answers; an in-person rate is kept.
{
  const base = { pay: 4000, commit: 600, earn: 'salary', job: 'gt12', confirmed: 'confirmed', late: 'none', ccris: 'clean', history: 'yes', guarantor: 'maybe', dep: 10, years: 7 };
  const lo = linkResult(base, { price: 38990 });
  const hi = repriceCheck(lo.answers, 49990);
  is('reprice: price saved in answers', hi.answers.price, 49990);
  is('reprice: dearer car costs more a month', hi.monthly > lo.monthly, true);
  is('reprice: dearer car raises the DSR', hi.dsr > lo.dsr, true);
  is('rebate: none', netOfRebate(49990, null), 49990);
is('rebate: typed text', netOfRebate(49990, 'RM 3,000'), 46990);
is('rebate: at or above price ignored', netOfRebate(49990, 49990), 49990);
is('rebate: zero ignored', cleanRebate('0'), null);
is('rebate: too big refused', cleanRebate(600000), null);
is('rebate: rounds', cleanRebate('2500.6'), 2501);
is('rebate: lowers the monthly', repriceCheck(lo.answers, netOfRebate(49990, 3000)).monthly < hi.monthly, true);
is('reprice: same price = same result', repriceCheck(lo.answers, 38990).monthly, lo.monthly);
  is('reprice: keeps an in-person rate', repriceCheck({ ...base, price: 50000, eir: 3.1 }, 50000).answers.eir, 3.1);
  is('reprice: columns to save', Object.keys(hi).sort(), ['answers', 'band', 'docs', 'dsr', 'fix_count', 'monthly', 'outcome']);
}

// ELSEWHERE-1: kept when valid, dropped when not; a page opened before the release
// (never asked it) still sends a complete answer.
is('elsewhere kept', cleanLinkAnswers({ ...c, elsewhere: 'pending' }).elsewhere, 'pending');
is('elsewhere bad option dropped', cleanLinkAnswers({ ...c, elsewhere: 'maybe' }).elsewhere, undefined);
is('complete without elsewhere (old page)', linkAnswersComplete(c), true);
is('complete with elsewhere', linkAnswersComplete(cleanLinkAnswers({ ...c, elsewhere: 'declined' })), true);
is('elsewhere does not move the result', JSON.stringify(linkResult({ ...c, elsewhere: 'approved' }, { price: 60000 }).flags), JSON.stringify(linkResult(c, { price: 60000 }).flags));

console.log(`loanLink: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
