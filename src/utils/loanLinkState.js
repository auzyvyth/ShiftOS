// Loan check link (LOANCHECK-1 v2, 2026-12-11): what a lead's loan check means
// for the salesman RIGHT NOW. One rules file, read by the lead card, the lead
// panel, the leads filter and "This week". Returns keys; words live in
// src/components/loans/loanCheckCopy.js (`link`). Run: npm run test:loanlink
//
// Never an approval and never a percentage chance: the bank decides. The DSR is
// arithmetic on what the buyer typed (loanReadiness.js), shown with its band.

const HOUR = 3600e3;
const DAY = 24 * HOUR;

// A buyer who opened the link and has not finished in 2 hours has stopped.
export const STOPPED_AFTER_MS = 2 * HOUR;
// A "ready" buyer with no bank application after 3 days is going cold.
export const READY_IDLE_MS = 3 * DAY;
// A link nobody opened in 30 days is dead (loan_check_link_get refuses it too).
export const LINK_TTL_MS = 30 * DAY;

const ts = (v) => {
  if (!v) return null;
  const n = new Date(String(v).replace(' ', 'T')).getTime();
  return Number.isFinite(n) ? n : null;
};

// The filter chips, in screen order.
export const LOAN_FILTERS = ['all', 'ready', 'fix', 'hold', 'stopped', 'waiting'];

// state: ready | fix | hold (a finished check) · stopped | waiting (a link still
// out) · expired (a link nobody finished in 30 days) · null (no check).
export function loanLinkState(check, lead = {}, now = Date.now()) {
  if (!check) return null;
  const done = ts(check.completed_at);
  const sent = ts(check.link_sent_at);
  const isLink = check.source === 'link';
  const finished = isLink ? !!done : !!check.outcome;

  if (!finished) {
    if (!sent) return null;
    const lastMove = Math.max(ts(check.started_at) || 0, ts(check.opened_at) || 0, ts(check.consent_at) || 0) || null;
    if (now - sent > LINK_TTL_MS) {
      return { state: 'expired', urgency: null, dsr: null, band: null, meta: { kind: 'expired', at: sent }, next: 'resend', rank: 6 };
    }
    if (lastMove && now - lastMove > STOPPED_AFTER_MS) {
      return {
        state: 'stopped', urgency: 'today', dsr: null, band: null,
        meta: { kind: 'stopped', at: lastMove, step: check.last_step || null },
        next: 'nudgeFinish', rank: 2,
      };
    }
    return {
      state: 'waiting', urgency: null, dsr: null, band: null,
      meta: lastMove ? { kind: 'filling', at: lastMove } : check.opened_at ? { kind: 'opened', at: ts(check.opened_at) } : { kind: 'sent', at: sent },
      next: 'wait', rank: 5,
    };
  }

  const outcome = check.outcome === 'ready' || check.outcome === 'hold' ? check.outcome : 'fix';
  const finishedAt = done || ts(check.updated_at);
  const contacted = ts(lead.last_contacted_at);
  const loanOpen = lead.loan_status && lead.loan_status !== 'none';
  let urgency = null;
  // Finished the link and nobody has spoken to them since: call while it is warm.
  if (isLink && done && (!contacted || contacted < done)) urgency = 'now';
  else if (outcome === 'ready' && !loanOpen && finishedAt && now - finishedAt > READY_IDLE_MS) urgency = 'today';

  const next = outcome === 'ready' ? (loanOpen ? 'followBank' : 'startApplication')
    : outcome === 'fix' ? 'requestDocs' : 'holdAdvise';
  const dsr = Number.isFinite(Number(check.dsr)) && check.dsr !== null ? Number(check.dsr) : null;
  return {
    state: outcome,
    urgency,
    dsr,
    band: check.band || (dsr == null ? null : dsr <= 0.35 ? 'comfortable' : dsr <= 0.6 ? 'tight' : 'heavy'),
    fixCount: Number(check.fix_count) || 0,
    meta: { kind: isLink ? 'done' : 'checked', at: finishedAt },
    next,
    rank: urgency === 'now' ? 0 : urgency === 'today' ? 1 : outcome === 'ready' ? 3 : 4,
  };
}

// Leads with a loan check that needs the salesman, most urgent first. Used to
// order a stage's cards: an urgent loan buyer rises above heat.
export const loanUrgencyRank = (st) => (!st ? 9 : st.urgency === 'now' ? 0 : st.urgency === 'today' ? 1 : 9);

export const matchesLoanFilter = (st, filter) => filter === 'all' || (!!st && st.state === filter);

// Documents still missing, in the order the check listed them.
export const docsMissing = (docs = [], received = []) => {
  const have = new Set(received || []);
  return (docs || []).filter((d) => !have.has(d));
};
