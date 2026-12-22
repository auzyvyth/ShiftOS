// NEWS-FUNNEL (owner, 2026-12-13): how far sellers get through a feature pop-up.
// Each seller's steps are stamped on their own account (starter_tasks.news_log,
// written by logNewsStep in components/news/newsSeen.js) and read by the console
// through get_news_funnel. This file turns those stamps into the console's funnel.
// npm run test:newsfunnel

// The owner's own seller accounts (CLAUDE.md, 2026-10-24): left out unless asked.
export const OWNER_TEST_SLUGS = ['premiummotors', 'airymotors'];

// One list per pop-up, in order. A stage counts when ANY of its keys is stamped,
// or any LATER stage is (a seller who chose "real buyer" skips the practice
// stages but has still passed them).
export const NEWS_FUNNELS = {
  loan_check_link: {
    title: 'Loan check link',
    stages: [
      { id: 'shown', label: 'Saw the pop-up', keys: ['shown'] },
      { id: 'started', label: 'Started', keys: ['tried', 'real'] },
      { id: 'lead', label: 'Made the practice lead', keys: ['lead'] },
      { id: 'sent', label: 'Sent the link', keys: ['sent'] },
      { id: 'opened', label: 'Opened it as the buyer', keys: ['opened'] },
      { id: 'finished', label: 'Finished', keys: ['answered', 'real_sent'] },
    ],
    // After the pop-up: did they use it on a real buyer? (server count, real_links)
    outcome: 'Sent to a real buyer',
    // Where "Skip for now" was pressed (guideStep names) in words.
        steps: { leads: 'Open Leads', practice: 'Practice lead form', pick: 'Pick a buyer', openLead: 'Open the lead', send: 'Send', answer: 'Answer as the buyer', done: 'Done screen' },
  },
  // BRAND-DEALS-WIZARD (owner, 2026-12-16), one model a day since BRAND-DEALS-DAILY (2026-12-19): stamped by
  // components/offers/OfferWizard.jsx. "Later" (once a day) and "no promo" count up. `started` is only in accounts that
  // saw the old all-models version; `finished` = the last model without an offer was answered.
  brand_deals: {
    title: 'Brand deals',
    stages: [
      { id: 'shown', label: 'Saw the pop-up', keys: ['shown'] },
      { id: 'answered', label: 'Answered a model (offer or no promo)', keys: ['posted', 'no_promo'] },
      { id: 'posted', label: 'Posted an offer', keys: ['posted'] },
      { id: 'finished', label: 'Answered every model', keys: ['finished'] },
    ],
    outcome: null, // no server count: the offers themselves are on the seller's page
    steps: { model: 'Partway through the models (old version)' },
  },
  // PROFILE-ASK (owner, 2026-12-20): the missing fields pop-up, Lite and Premium, stamped by
  // components/news/ProfileFieldsAsk.jsx. `saved` and `later` count up; `skipped` = the field it was
  // closed on; `finished` = nothing left missing. Lite sellers appear once they have seen it.
  profile_fields: {
    title: 'Missing profile fields',
    stages: [
      { id: 'shown', label: 'Saw the pop-up', keys: ['shown'] },
      { id: 'saved', label: 'Filled at least one field', keys: ['saved'] },
      { id: 'finished', label: 'Filled every missing field', keys: ['finished'] },
    ],
    outcome: null, // the fields themselves are on the seller's profile
    steps: { state: 'State', city: 'Town', areas: 'Areas covered', bio: 'About me', job: 'Job title' },
  },
  // LEAD-ALERTS-LOG (owner, 2026-12-21): the "turn on lead alerts" screen at the end of sign-up, Lite and
  // Premium, stamped by components/onboarding/LeadAlertsStep.jsx through utils/leadAlertsLog.js. `device`,
  // `mode` and `result` are words (see that file); `skipped` = which screen they continued past. Only sellers
  // who signed up after 21 Dec 2026 have stamps. The Live pop-up is stamped apart as lead_alerts_live.
  lead_alerts: {
    title: 'Lead alerts',
    stages: [
      { id: 'shown', label: 'Saw the alerts screen', keys: ['shown'] },
      { id: 'tapped', label: 'Tapped Turn on alerts', keys: ['tapped', 'allowed'] },
      { id: 'allowed', label: 'Alerts on', keys: ['allowed'] },
    ],
    outcome: null, // the device itself is in push_subscriptions
    steps: {
      inapp: 'Inside an app browser (open in Safari or Chrome)',
      ios: 'iPhone, before adding to Home Screen',
      denied: 'Alerts blocked in the browser',
      unsupported: 'Browser cannot receive alerts',
      ask: 'Turn on alerts screen',
    },
  },
};

// Device words stamped by utils/leadAlertsLog.js deviceKind(), for the console row.
export const DEVICE_WORDS = {
  android_chrome: 'Android Chrome', android_other: 'Android, other browser', android_app: 'Android home-screen app',
  iphone_safari: 'iPhone Safari', iphone_chrome: 'iPhone Chrome', iphone_other: 'iPhone, other browser',
  iphone_app: 'iPhone home-screen app', desktop: 'Computer', threads: 'Threads app browser',
  instagram: 'Instagram app browser', facebook: 'Facebook app browser', messenger: 'Messenger app browser',
  tiktok: 'TikTok app browser', in_app: 'An app browser', unknown: 'Unknown device',
};

// "Android Chrome, blocked" for the lead alerts row.
export function alertsNote(log = {}) {
  const device = DEVICE_WORDS[log.device] || log.device || '';
  return [device, log.result].filter(Boolean).join(', ');
}

// The pop-ups the console can show, in the order of its picker.
export const NEWS_ORDER = ['loan_check_link', 'brand_deals', 'profile_fields', 'lead_alerts'];

const has = (log, keys) => keys.some((k) => !!log?.[k]);

// How far one seller got: the index of their furthest stage, -1 = never shown.
export function furthestStage(funnel, log) {
  const st = funnel.stages;
  for (let i = st.length - 1; i >= 0; i -= 1) if (has(log, st[i].keys)) return i;
  return -1;
}

// Words for one seller's row.
export function sellerStatus(funnel, row) {
  const log = row?.log || {};
  const i = furthestStage(funnel, log);
  const finished = i === funnel.stages.length - 1;
  if (finished) return { tone: 'good', text: log.real_sent ? 'Finished (sent to a real buyer)' : 'Finished' };
  if (log.skipped) return { tone: 'bad', text: `Skipped at: ${funnel.steps[log.skipped] || log.skipped}` };
  if (i < 0 && row?.seen) return { tone: 'muted', text: 'Done before tracking started' };
  if (i < 0) return { tone: 'muted', text: row?.entitled ? 'Not shown yet' : 'Not on Premium' };
  if (i === 0 && Number(log.later) > 0) return { tone: 'muted', text: `Said later ${log.later}x` };
  return { tone: 'muted', text: `Stopped after: ${funnel.stages[i].label}` };
}

// The funnel: how many reached each stage, and how many were lost on the way in.
// The biggest loss is flagged (needs 2+ people lost, so one seller is not "the problem").
export function funnelCounts(funnel, rows = []) {
  const furthest = rows.map((r) => furthestStage(funnel, r?.log));
  const counts = funnel.stages.map((s, i) => ({ ...s, n: furthest.filter((f) => f >= i).length }));
  let worst = null;
  counts.forEach((c, i) => {
    c.lost = i === 0 ? 0 : counts[i - 1].n - c.n;
    if (i > 0 && c.lost >= 2 && (!worst || c.lost > worst.lost)) worst = c;
  });
  if (worst) worst.worst = true;
  return counts;
}

// Rows the console counts: drop the owner's test accounts unless asked.
export function countedRows(rows = [], { includeTest = false } = {}) {
  return includeTest ? rows : rows.filter((r) => !OWNER_TEST_SLUGS.includes(String(r?.slug || '').toLowerCase()));
}
