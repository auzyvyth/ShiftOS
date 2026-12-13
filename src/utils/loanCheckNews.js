// NEWS-4 (owner, 2026-12-13): the Loan check link feature pop-up + walkthrough
// (mockup: claude.ai/artifact/KerGryVcM1ZDeAsW7WYtse). Pure rules only, so they
// are tested: npm run test:loancheck-news. The screens are in
// src/components/news/LoanCheckNews.jsx.

export const SEEN_KEY = 'news_loan_check_link';
// Its key in starter_tasks.news_log (NEWS-FUNNEL) and in the console's Pop-ups tab.
export const NEWS_ID = 'loan_check_link';
export const STEP_TOTAL = 5;

// The Malaysian day (UTC+8, no daylight saving): "Later" holds until it changes.
export const myDay = (now = Date.now()) => new Date(now + 8 * 3600 * 1000).toISOString().slice(0, 10);

// The car the practice lead is about: one of the seller's own USED cars with a
// price, so the link asks no variant and no rebate. Available first.
const usable = (c) => c && !c.is_model_card && !c.new_car_unit && c.condition !== 'new'
  && Number(c.selling_price) > 0 && !['sold', 'archived', 'rejected'].includes(c.status);
export function practiceCar(listings = []) {
  const list = (listings || []).filter(usable);
  return list.find((c) => c.status === 'available') || list[0] || null;
}

// "Hafiz (practice)" / "Hafiz (latihan)": the seller's own first name.
export function practiceName(fullName, lang = 'ms') {
  const first = String(fullName || '').trim().split(/\s+/)[0] || '';
  const tag = lang === 'en' ? 'practice' : 'latihan';
  return first ? `${first} (${tag})` : (lang === 'en' ? 'Practice' : 'Latihan');
}

// The practice lead STAYS in Leads after the walkthrough (owner, 2026-12-13: it shows
// what the pipeline is for). The device remembers which leads are practice
// ({ leadId: createdAtMs }, key xd_practice_leads_<uid>): they wear a Practice pill,
// stay out of the Dashboard and Analytics numbers, and are deleted after 7 days.
export const PRACTICE_DAYS = 7;
export function expiredPractice(reg, now = Date.now()) {
  return Object.entries(reg || {})
    .filter(([, at]) => !(Number(at) > now - PRACTICE_DAYS * 86400000))
    .map(([id]) => id);
}
// Sending the practice link moves the lead New -> Contacted, like a real first message.
export const practiceStageAfterSend = (stage) => (stage === 'new' ? 'contacted' : null);

// Does the intro pop-up open by itself? Standalone Premium only, never once
// finished, never twice on one Malaysian day after "Later", not for a seller
// who has already sent a real link (they know it), and only with a car to
// practise on. `?news=loancheck` forces it (testing).
export function shouldOffer({ forced, isPremium, isLinked, seen, laterDay, today, hasCar, sentRealLink }) {
  if (forced) return true;
  if (!isPremium || isLinked || seen || sentRealLink || !hasCar) return false;
  return laterDay !== today;
}

const finished = (check) => !!(check && (check.completed_at || check.outcome));

// Which step of the walkthrough the seller is on, read from where they are and
// what the data says (closing a panel steps back by itself).
//  mode 'practice': lead = the practice lead (null until made).
//  mode 'real': lead = the lead whose panel is open; startedAt = when they chose it.
// Returns one of: leads | practice | pick | openLead | send | answer | done | sentReal
export function guideStep({ mode, activeTab, lead, check, openLeadId, startedAt }) {
  if (mode === 'practice') {
    if (lead && finished(check)) return 'done';
    if (lead && check?.link_sent_at) return 'answer';
  }
  if (mode === 'real' && check?.link_sent_at && Date.parse(check.link_sent_at) >= (startedAt || 0)) return 'sentReal';
  if (activeTab !== 'leads') return 'leads';
  if (mode === 'practice' && !lead) return 'practice';
  if (mode === 'real' && !openLeadId) return 'pick';
  if (mode === 'practice' && openLeadId !== lead.id) return 'openLead';
  return 'send';
}

// "Step n of 5" for each step (the buyer page is step 5).
export const STEP_NO = { leads: 1, practice: 2, pick: 2, openLead: 3, send: 3, answer: 4 };
