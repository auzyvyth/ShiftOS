// "This week" — the one call list.
//
// Everything a salesman should contact today, from four sources that were each
// built on their own screen and so were never actually looked at:
//   leads never replied to · leads going quiet · their own due nudges ·
//   past buyers with a renewal due or an ageing car
//
// Ranking rule: money that is already on the floor comes first. A buyer who
// asked about a car and got no answer is worth more than a three-year-old
// trade-up hunch, so `never_replied` outranks everything.
//
// NOTHING here invents a number. Every draft is a fixed opener with no price,
// instalment, discount, trade-in value, rate or approval in it — same rule the
// AI drafts follow. The salesman opens WhatsApp and presses send himself.

// Stages that are still live. A won or lost lead is finished and must never
// appear on a call list.
import { carSoldToOther } from "./carBuyers.js";
import { loanLinkState } from "./loanLinkState.js";

export const OPEN_STAGES = ["contacted", "viewing_booked", "test_drive", "negotiating", "deposit_taken"];
const DEAD_STAGES = ["won", "closed_won", "lost", "closed_lost"];

const NEVER_REPLIED_DAYS = 2;   // an enquiry older than this with no reply at all
const QUIET_DAYS = 5;           // an open lead untouched this long
const EXPIRY_DAYS = 45;         // road tax / insurance running out within this
const PKG_EXPIRY_DAYS = 60;     // prepaid package expiring with visits unused
const OWNED_READY_Y = 3;
const VEHICLE_READY_Y = 5;

import { nextVisitDue, SERVICE_DUE_DAYS } from "./aftercare.js";

const DAY = 86400000;
const daysAgo = (iso) => (iso ? (Date.now() - new Date(iso).getTime()) / DAY : null);
const daysUntil = (iso) => (iso ? (new Date(iso).getTime() - Date.now()) / DAY : null);

// A wa.me link built from junk ("601", "1212112") just opens a dead chat.
export const usablePhone = (raw) => {
  const d = String(raw || "").replace(/\D/g, "");
  return d.length >= 9 ? d : null;
};

// CRM-FLOW-1 #7: ONE rule for "a follow-up the seller set and missed".
export { followUpLapsed as missedFollowUp } from "../lib/leadsHelpers.js";
import { followUpLapsed as missedFollowUp } from "../lib/leadsHelpers.js";

export const waLink = (phone, message) => {
  const d = usablePhone(phone);
  if (!d) return null;
  return `https://wa.me/${d.startsWith("6") ? d : "6" + d}?text=${encodeURIComponent(message)}`;
};

const carName = (c) => [c?.year, c?.brand, c?.model].filter(Boolean).join(" ");
const firstName = (full) => String(full || "").trim().split(" ")[0] || "";
const signoff = (repName) => (repName ? `${repName} here from Drevo` : "reaching out from Drevo");
const round = (n) => Math.max(1, Math.round(n));

// `tr(id, vars, english)` translates the seller-facing `why` line (the panel
// language); without it the English is used. The buyer-facing `message` is a
// WhatsApp draft and stays as written, like every other buyer template.
export function buildThisWeek({ leads = [], customers = [], nudges = [], packages = [], loanChecks = [], repName = "", tr, locale = "en-MY" } = {}) {
  const me = firstName(repName);
  const W = (id, vars, english) => (tr ? tr(id, vars, english) : english);
  const localDay = (d) => new Date(d).toLocaleDateString(locale, { day: "numeric", month: "short" });
  const items = [];

  for (const l of leads) {
    if (DEAD_STAGES.includes(l.stage)) continue;
    const car = carName(l.car_listings || l.car_listing);
    const who = firstName(l.buyer_name) || "there";
    const age = daysAgo(l.created_at);
    const touched = daysAgo(l.last_contacted_at);

    // SOLD-1: the car they wanted went to another buyer. Until the seller has
    // spoken to them since the sale, they are a warm buyer to offer another car.
    if (carSoldToOther(l)) {
      const soldAt = l.car_listings?.sold_at;
      if (!l.last_contacted_at || (soldAt && new Date(l.last_contacted_at) < new Date(soldAt))) {
        items.push({
          id: `lead-carsold-${l.id}`, kind: "car_sold", rank: 1, age: daysAgo(soldAt) || 0,
          leadId: l.id, name: l.buyer_name || "Unknown buyer", phone: l.phone,
          why: W("carSold", {}, "Car sold to another buyer"), sub: car,
          message: `Hi ${who}, ${signoff(me)}.${car ? ` Sorry, the ${car} has just been sold.` : " Sorry, that car has just been sold."} If you are still looking, I have other cars that could suit you. Want me to send you a few?`,
        });
        continue;
      }
    }

    // Never replied — they asked, nobody answered. The most expensive row here.
    if (l.stage === "new" && !l.last_contacted_at && age !== null && age >= NEVER_REPLIED_DAYS) {
      items.push({
        id: `lead-new-${l.id}`, kind: "never_replied", rank: 0, age,
        leadId: l.id, name: l.buyer_name || "Unknown buyer", phone: l.phone,
        why: W("neverReplied", { n: round(age) }, `Never replied · ${round(age)}d ago`), sub: car,
        message: `Hi ${who}, ${signoff(me)}.${car ? ` You asked about the ${car}.` : ""} Sorry for the slow reply — is it still something you are looking at? Happy to answer any questions.`,
      });
      continue;
    }

    // Their own follow-up date passed and nobody contacted the buyer since: a
    // promise the seller made, so it ranks with their reminders.
    if (missedFollowUp(l)) {
      const late = daysAgo(l.follow_up_at);
      items.push({
        id: `lead-fu-${l.id}`, kind: "follow_up", rank: 1, age: late,
        leadId: l.id, name: l.buyer_name || "Unknown buyer", phone: l.phone,
        why: late < 1
          ? W("followUpToday", {}, "Follow-up due today")
          : W("followUpMissed", { when: localDay(l.follow_up_at), n: round(late) }, `Follow-up missed · due ${new Date(l.follow_up_at).toLocaleDateString("en-MY", { day: "numeric", month: "short" })}`),
        sub: car,
        message: `Hi ${who}, ${signoff(me)}. Following up as promised${car ? ` on the ${car}` : ""}. Is it still something you are looking at? Happy to answer any questions.`,
      });
    }

    // Going quiet — an open lead nobody has touched in a while.
    const since = touched !== null ? touched : age;
    if (OPEN_STAGES.includes(l.stage) && since !== null && since >= QUIET_DAYS) {
      items.push({
        id: `lead-quiet-${l.id}`, kind: "going_quiet", rank: 2, age: since,
        leadId: l.id, name: l.buyer_name || "Unknown buyer", phone: l.phone,
        why: W("noContact", { n: round(since) }, `No contact for ${round(since)}d`), sub: car,
        message: `Hi ${who}, ${signoff(me)}. Just checking in${car ? ` on the ${car}` : ""} — are you still considering it, or has something changed? Either way is fine, I just did not want to leave you hanging.`,
      });
    }
  }

  // LOANCHECK-1 v2: the loan check link (rules: loanLinkState.js). A buyer who
  // just finished it is the warmest call on the list; one who stopped part-way,
  // or is ready with no bank application after 3 days, is a call today.
  const checkByLead = new Map(loanChecks.filter((c) => c.lead_id).map((c) => [c.lead_id, c]));
  for (const l of leads) {
    if (DEAD_STAGES.includes(l.stage) || l.stage === "won" || l.stage === "closed_won") continue;
    const st = loanLinkState(checkByLead.get(l.id), l);
    if (!st || !st.urgency) continue;
    const car = carName(l.car_listings || l.car_listing);
    const who = firstName(l.buyer_name) || "there";
    const base = { leadId: l.id, name: l.buyer_name || "Unknown buyer", phone: l.phone, sub: car, age: daysAgo(st.meta?.at) || 0 };
    if (st.state === "stopped") {
      items.push({ ...base, id: `loan-stopped-${l.id}`, kind: "loan_stopped", rank: 1,
        why: W("loanStopped", {}, "Stopped the loan check part-way"),
        message: `Hi ${who}, ${signoff(me)}. Just a reminder to finish the loan check I sent you, it takes about a minute. Let me know if any question is unclear.` });
    } else if (st.urgency === "now") {
      items.push({ ...base, id: `loan-done-${l.id}`, kind: "loan_done", rank: 0,
        why: W("loanDone", {}, "Finished the loan check, not contacted since"),
        message: `Hi ${who}, ${signoff(me)}. Thank you for completing the loan check. I have your result, can I give you a call to go through the next steps?` });
    } else if (st.state === "ready") {
      items.push({ ...base, id: `loan-ready-${l.id}`, kind: "loan_ready_idle", rank: 1,
        why: W("loanReadyIdle", {}, "Loan check ready, no bank application yet"),
        message: `Hi ${who}, ${signoff(me)}. Your loan check looks ready for a bank. Shall we start the application? I will send you the list of documents.` });
    }
  }

  // Their own reminders, already drafted when they set them.
  for (const n of nudges) {
    if (n.status !== "ready") continue;
    const l = n.lead || {};
    items.push({
      id: `nudge-${n.id}`, kind: "reminder", rank: 1, age: daysAgo(n.scheduled_for) || 0,
      nudgeId: n.id, leadId: n.lead_id, name: l.buyer_name || "Unknown buyer", phone: l.phone,
      why: n.reason ? W("reminder", { reason: n.reason }, `Your reminder · ${n.reason}`) : W("reminderDue", {}, "Your reminder is due"), sub: carName(l.car_listing),
      message: n.draft_message || "",
    });
  }

  for (const c of customers) {
    const who = firstName(c.name) || "there";
    const car = carName({ year: c.car_year, brand: c.car_brand, model: c.car_model });
    const plate = c.car_plate ? ` (${c.car_plate})` : "";

    for (const [field, label] of [["road_tax_expiry", "Road tax"], ["insurance_expiry", "Insurance"]]) {
      const d = daysUntil(c[field]);
      if (d === null || d > EXPIRY_DAYS) continue;
      const when = new Date(c[field]).toLocaleDateString("en-MY", { day: "numeric", month: "short" });
      const gone = d < 0;
      items.push({
        id: `cust-${field}-${c.id}`, kind: "renewal", rank: 2, age: EXPIRY_DAYS - d,
        customerId: c.id, name: c.name || "Unknown buyer", phone: c.phone,
        why: gone
          ? W(`${field}Expired`, { when: localDay(c[field]) }, `${label} expired ${when}`)
          : W(`${field}Due`, { when: localDay(c[field]), n: round(d) }, `${label} due ${when} · ${round(d)}d`), sub: car,
        message: `Hi ${who}, ${signoff(me)}. Your ${label.toLowerCase()} on the ${car || "car"}${plate} ${gone ? `expired on ${when}` : `is due ${when}`}. Want me to help you sort the renewal?`,
      });
    }

    // A prepaid package running out of time with visits still on it. This is
    // someone who has ALREADY paid and has not come back — the cheapest call on
    // the list. Ranked with renewals: it has a real deadline, unlike a trade-up.
    for (const pkg of packages) {
      if (pkg.customer_id !== c.id) continue;
      const left = (pkg.total_visits || 0) - (pkg.used_visits || 0);
      if (left <= 0) continue;
      const d = daysUntil(pkg.expires_at);
      // An aftercare visit coming due on its schedule (utils/aftercare, the
      // same date the Sold tab shows). The reason a seller gives an oil change
      // or a care visit at all is to get the buyer back in, so this is a call.
      const due = nextVisitDue(pkg);
      const dueIn = daysUntil(due);
      if ((d === null || d >= 0) && dueIn !== null && dueIn <= SERVICE_DUE_DAYS) {
        const when = new Date(due).toLocaleDateString("en-MY", { day: "numeric", month: "short" });
        items.push({
          id: `cust-svc-${pkg.id}`, kind: "service_due", rank: 2, age: SERVICE_DUE_DAYS - dueIn,
          customerId: c.id, name: c.name || "Unknown buyer", phone: c.phone,
          why: dueIn <= 0
            ? W("visitDueNow", { name: pkg.package_name }, `${pkg.package_name} visit due now`)
            : W("visitDue", { name: pkg.package_name, when: localDay(due) }, `${pkg.package_name} visit due ${when}`),
          sub: car,
          message: `Hi ${who}, ${signoff(me)}. ${car ? `The ${car}` : "Your car"} is due for its ${pkg.package_name} visit${dueIn <= 0 ? "" : ` around ${when}`}. Want me to book you in?`,
        });
        continue;
      }
      if (d === null || d > PKG_EXPIRY_DAYS) continue;
      const when = new Date(pkg.expires_at).toLocaleDateString("en-MY", { day: "numeric", month: "short" });
      const gone = d < 0;
      items.push({
        id: `cust-pkg-${pkg.id}`, kind: "package_unused", rank: 2, age: PKG_EXPIRY_DAYS - d,
        customerId: c.id, name: c.name || "Unknown buyer", phone: c.phone,
        why: gone
          ? W("pkgExpired", { name: pkg.package_name, when: localDay(pkg.expires_at), count: left }, `${pkg.package_name} expired ${when} · ${left} visit${left === 1 ? "" : "s"} unused`)
          : W("pkgLeft", { name: pkg.package_name, when: localDay(pkg.expires_at), count: left }, `${pkg.package_name} · ${left} visit${left === 1 ? "" : "s"} left, expires ${when}`),
        sub: car,
        // No price, no offer — it states what they already bought and asks them in.
        message: `Hi ${who}, ${signoff(me)}. You still have ${left} visit${left === 1 ? "" : "s"} left on your ${pkg.package_name}${gone ? `, which expired on ${when}` : `, valid until ${when}`}. Want to book ${car ? `the ${car}` : "your car"} in?`,
      });
    }

    // Trade-up. Ownership age is the classic cycle; vehicle age is the one that
    // fires while the platform is still young (nobody has owned three years yet).
    const owned = c.purchase_date ? daysAgo(c.purchase_date) / 365.25 : null;
    const vAge = c.car_year ? new Date().getFullYear() - Number(c.car_year) : null;
    const reasons = [];
    if (owned !== null && owned >= OWNED_READY_Y) reasons.push(W("owned", { n: Math.floor(owned) }, `owned ${Math.floor(owned)}y`));
    if (vAge !== null && vAge >= VEHICLE_READY_Y) reasons.push(W("carAge", { year: c.car_year, n: vAge }, `${c.car_year} car · ${vAge} yrs`));
    if (reasons.length) {
      items.push({
        id: `cust-trade-${c.id}`, kind: "trade_up", rank: 3, age: (owned || 0) * 2 + (vAge || 0),
        customerId: c.id, name: c.name || "Unknown buyer", phone: c.phone,
        why: W("tradeUp", { reasons: reasons.join(" · ") }, `Trade-up ready · ${reasons.join(" · ")}`), sub: car,
        message: `Hi ${who}, ${signoff(me)}. You have had ${car ? `the ${car}` : "your car"} a while now — if you are thinking about changing, I can take a look at it and tell you what your options are. No obligation.`,
      });
    }
  }

  // Most urgent kind first, then longest-waiting inside each kind.
  items.sort((a, b) => a.rank - b.rank || b.age - a.age);

  // Collapse to one row per person. This is a call list: one human, one call,
  // even when three separate reasons fired for them. The most urgent reason
  // wins the row and the rest ride along as `also`.
  const seen = new Map();
  for (const it of items) {
    const key = it.customerId ? `c:${it.customerId}` : `l:${it.leadId}` ;
    const prev = seen.get(key);
    if (prev) { (prev.also ||= []).push(it.why); continue; }
    seen.set(key, it);
  }
  return [...seen.values()];
}

export const KIND_LABEL = {
  never_replied: "Never replied",
  reminder: "Your reminders",
  follow_up: "Missed follow-ups",
  going_quiet: "Going quiet",
  car_sold: "Car sold, offer another",
  renewal: "Renewals due",
  service_due: "Aftercare visit due",
  trade_up: "Trade-up ready",
  loan_done: "Loan check done",
  loan_stopped: "Loan check stopped",
  loan_ready_idle: "Loan ready, no application",
};
