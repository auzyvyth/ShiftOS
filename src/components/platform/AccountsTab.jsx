import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ProPaymentRow from "./ProPaymentRow";
import { platformClient as supabase } from "../../lib/platformClient";
import { PLAN_CONFIG } from "../../utils/planConfig";
import CreateSellerModal from "./CreateSellerModal";
import AccountNotes from "./AccountNotes";
import { useModalHistory } from "../../hooks/useModalHistory";
import { purgeKycFiles } from "../../utils/kycPurge";
import { routeForProfile } from "../../hooks/useRoleRedirect";
import { SITE_URL } from "../../config/site";
import { premiumEnds, comparePremiumEnds } from "../../utils/premiumEnds";
import { accountKind, accessState, reviewState, billingState, headlineState, isActiveAccount, STATUS_FILTERS, matchesStatusFilter } from "../../utils/accountState";
import DateField from '../popups/DateField';
import Select from '../popups/Select';
import { askConfirm, askPrompt } from '../popups/dialog';

// One accounts table (P5) with an account record (P6).
//
// Dealers and Salesmen were two tabs, two search boxes, two filter sets and two
// standards: the paying account could not be deleted while the growth account
// could be destroyed in one click, dealers had performance columns and salesmen
// had none. They are the same object with a different `role`.
//
// P6 is the bigger half: to understand ONE account you used to visit Dealers
// (who they are), Billing (what they pay), Approvals (what they submitted) and
// Activity Log (what they did) — four tabs, four searches, and you assembled the
// picture in your head. Clicking a row now opens that picture, and every action
// on an account lives there rather than as a row of buttons in the table.

const ROLE_FILTERS = [
  { id: "all", label: "All" },
  { id: "dealer", label: "Dealers" },
  { id: "solo", label: "Standalone sellers" },
  { id: "linked", label: "Under a dealer" },
  // Paying-tier accounts only (profiles.plan = salesman_full), sorted by when Premium ends.
  { id: "premium", label: "Premium" },
];

// Written as something the seller can act on, not a verdict about them — this
// text is shown to them verbatim in SuspendedBanner and pushed to their phone.
const SUSPEND_REASONS = [
  "Unpaid subscription — settle the outstanding amount to reactivate",
  "A listing did not match the actual vehicle",
  "Repeated buyer complaints about this account",
  "Suspected duplicate or fake listings",
  "We could not verify your identity documents",
  "Temporary hold while we look into a report",
  "Breach of the seller terms",
];

function fmtDate(str) {
  if (!str) return "—";
  return new Date(str).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" });
}

function sinceLabel(str) {
  if (!str) return "never";
  const d = Math.floor((Date.now() - new Date(str)) / 86400000);
  if (d <= 0) return "today";
  if (d === 1) return "yesterday";
  if (d < 30) return `${d} days ago`;
  if (d < 365) return `${Math.floor(d / 30)} mo ago`;
  return `${Math.floor(d / 365)} yr ago`;
}

function kindLabel(a) {
  const k = accountKind(a);
  // A dealer picks the plan inside signup, so one who stopped part-way has plan = null.
  // Say that, instead of a bare "Dealer" that reads like a missing label.
  if (k === "dealer") return PLAN_CONFIG[a.plan]?.label || (a.plan ? `Dealer · ${a.plan}` : "Dealer · no plan chosen yet");
  if (k === "linked") return "Salesman · under a dealer";
  return a.plan === "salesman_full" ? "Salesman Premium" : "Salesman Lite";
}

// "They have done their part; nobody has reviewed it yet." — the state an
// operator most needs to spot while scanning the list, and the one the table
// never showed: ic_last4 / kyc_submitted_at were fetched with every row
// (AdminPage.jsx:506) but only rendered as plain text deep inside the drawer,
// so an account waiting on an ID check looked identical to one that had never
// submitted anything. No extra query — both columns are already on the row.
//
// Suppressed once is_verified, because the green "verified" pill beside it
// then says strictly more, and two pills about the same fact is noise.
const icSubmitted = (a) => !a.is_verified && Boolean(a.kyc_submitted_at || a.ic_last4);

function Pill({ children, color = "#94a3b8", bg = "rgba(148,163,184,0.14)" }) {
  return (
    <span style={{ fontSize: 9.5, fontWeight: 700, padding: "2px 7px", borderRadius: 99, background: bg, color, letterSpacing: "0.04em", textTransform: "uppercase", whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

function Field({ label, value, mono }) {
  if (value === null || value === undefined || value === "" || value === "—") return null;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 14, padding: "5px 0", fontSize: 12.5, borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
      <span style={{ color: "#6b7280", flexShrink: 0 }}>{label}</span>
      <span style={{ color: "#e5e7eb", fontWeight: 600, textAlign: "right", wordBreak: "break-word", fontFamily: mono ? "monospace" : "inherit" }}>{value}</span>
    </div>
  );
}

// How the last action on an open record ended, said where the operator is
// looking. role=status/alert so a screen reader hears it too.
function ResultNote({ result }) {
  const ok = result.ok;
  return (
    <p role={ok ? "status" : "alert"} style={{
      margin: "10px 0 0", fontSize: 12, lineHeight: 1.5, borderRadius: 8, padding: "8px 11px",
      color: ok ? "#86efac" : "#fca5a5",
      background: ok ? "rgba(74,222,128,0.08)" : "rgba(220,38,38,0.08)",
      border: `1px solid ${ok ? "rgba(74,222,128,0.25)" : "rgba(220,38,38,0.25)"}`,
    }}>
      {result.text}
    </p>
  );
}

function SectionTitle({ children }) {
  return (
    <p style={{ margin: "22px 0 8px", fontSize: 10, color: "#475569", textTransform: "uppercase", letterSpacing: "0.12em", fontWeight: 700 }}>
      {children}
    </p>
  );
}

// ── Reach (REACH-1): can this seller actually hear about a new lead? ─────────
// Two facts from get_account_reach (migration 20261021c), merged into `stats`
// by AdminPage: a push device on file, and the app last opened from the home
// screen. `reach_known` is false until that migration is live, and then both
// read "not known yet" rather than a false "off".
function reachOf(s) {
  if (!s?.reach_known) return { known: false, alerts: null, app: null };
  return { known: true, alerts: (s.push_devices || 0) > 0, app: Boolean(s.home_screen_last_at) };
}

const PLATFORM_LABEL = { ios: "iPhone", android: "Android", desktop: "computer", other: "device" };

const REACH_FILTERS = [
  { id: "all", label: "Any reach" },
  { id: "missing", label: "Missing either" },
  { id: "alerts_off", label: "Notifications off" },
  { id: "no_app", label: "Not on home screen" },
];

function matchesReachFilter(s, f) {
  if (f === "all") return true;
  const r = reachOf(s);
  if (!r.known) return false;
  if (f === "alerts_off") return !r.alerts;
  if (f === "no_app") return !r.app;
  return !r.alerts || !r.app;
}

function waNumber(a) {
  const digits = String(a.whatsapp_number || a.phone || "").replace(/\D/g, "");
  if (digits.length < 9) return null;
  if (digits.startsWith("60")) return digits;
  if (digits.startsWith("0")) return `6${digits}`;
  return `60${digits}`;
}

// The message the admin sends from their own phone. A human presses send
// (never an automated blast). Malay, since the sellers are Malaysian; names no
// product, because the seller-side name is an open owner call (BRAND-1).
// `?install=1` re-opens the install card even if the seller dismissed it.
function reachMessage(a, r) {
  const name = (a.full_name || "").split(" ")[0] || "";
  const link = `${SITE_URL}${routeForProfile(a)}?install=1`;
  const lines = [`Hai${name ? ` ${name}` : ""}, supaya anda tak terlepas pembeli baru:`, ""];
  if (!r.app) {
    lines.push(
      `1. Buka ${link} dalam Safari (iPhone) atau Chrome (Android).`,
      `2. iPhone: tekan butang Kongsi, pilih "Add to Home Screen". Android: tekan "Install" atau menu ⋮ > "Add to Home screen".`,
      `3. Buka app dari skrin utama dan log masuk.`,
      `4. Tekan butang untuk hidupkan notifikasi, kemudian "Allow".`,
    );
  } else {
    lines.push(
      `1. Buka app dari skrin utama telefon anda.`,
      `2. Tekan butang untuk hidupkan notifikasi, kemudian "Allow".`,
    );
  }
  lines.push("", "Lepas itu telefon anda akan berbunyi setiap kali pembeli chat, WhatsApp atau buat tempahan.");
  return lines.join("\n");
}

function ReachDot({ on, known, label }) {
  const color = !known ? "#374151" : on ? "#4ade80" : "#6b7280";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: !known ? "#4b5563" : on ? "#d1d5db" : "#6b7280", whiteSpace: "nowrap" }}>
      <span style={{ width: 6, height: 6, borderRadius: 99, background: on && known ? color : "transparent", border: `1.5px solid ${color}` }} />
      {label}
    </span>
  );
}

const btn = (tone = "neutral", off = false) => {
  const tones = {
    neutral: ["rgba(255,255,255,0.04)", "rgba(255,255,255,0.1)", "#9ca3af"],
    good: ["rgba(74,222,128,0.1)", "rgba(74,222,128,0.3)", "#4ade80"],
    warn: ["rgba(251,191,36,0.1)", "rgba(251,191,36,0.3)", "#fbbf24"],
    bad: ["rgba(220,38,38,0.1)", "rgba(220,38,38,0.32)", "#f87171"],
  };
  const [background, borderColor, color] = tones[tone] || tones.neutral;
  return {
    background, color, border: `1px solid ${borderColor}`, borderRadius: 7,
    padding: "7px 13px", fontSize: 12, fontWeight: 600, cursor: off ? "not-allowed" : "pointer", fontFamily: "inherit",
    opacity: off ? 0.5 : 1, transition: "opacity 120ms",
  };
};

export default function AccountsTab({ accounts, stats, loading, error, setError, onRefresh, onPatch, focusId, onFocusHandled }) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  // Active accounts (using their dashboard) and inactive ones (suspended,
  // switched off, deleted, never finished signing up) are two lists, not one.
  const [group, setGroup] = useState("active");
  const [sortBy, setSortBy] = useState("created_at");
  const [reachFilter, setReachFilter] = useState("all");
  const [openId, setOpenId] = useState(null);
  const [suspendFor, setSuspendFor] = useState(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  // "Show this dealer's team" (A8). Filters by dealer_id -- a linked salesman
  // has no dealership of their own, so searching the dealer's name would match
  // nothing.
  const [teamOf, setTeamOf] = useState(null);
  const [busy, setBusy] = useState(null);
  // Which action is running (its label, e.g. "Sending setup email") and how
  // the last one ended. Both render INSIDE the account record: the tab's
  // error bar and the row tick sit behind the overlay, so a tap on an action
  // used to look like nothing happened -- and a setup email tapped three times
  // sent three links, of which only the newest works.
  const [pending, setPending] = useState(null);
  const [result, setResult] = useState(null);
  const [creating, setCreating] = useState(false);
  const [saved, setSaved] = useState(null);
  // NOTES-1: the owner's private notes, one small read for the whole list.
  // null = the table is not there yet (migration 20261120b queued): the notes
  // UI stays hidden rather than showing a box that can never save.
  const [notes, setNotes] = useState(null);
  useEffect(() => {
    let live = true;
    supabase.from("platform_account_notes").select("user_id, note, tags, updated_at").then(({ data, error }) => {
      if (!live || error) return;
      const m = {};
      (data || []).forEach((r) => { m[r.user_id] = r; });
      setNotes(m);
    });
    return () => { live = false; };
  }, []);
  const onNoteSaved = (id, row) => setNotes((cur) => {
    const m = { ...(cur || {}) };
    if (row) m[id] = row; else delete m[id];
    return m;
  });
  // A9: billing state used to write straight through on the change event, so a
  // misclick moved a dealer between trial/active/expired silently and there was
  // no way back. The previous value is kept for a moment so it can be put back.
  const [undo, setUndo] = useState(null);

  // Global search (P7) and the dealer <-> team links (A8) both arrive as an id
  // to open. Clearing the filters as well, or the row we are told to show can
  // be filtered out from under us.
  // The callback is held in a ref and the effect keys on focusId only: the host
  // passes an inline arrow, so keying on it would re-run this on every render.
  const onFocusHandledRef = useRef(onFocusHandled);
  onFocusHandledRef.current = onFocusHandled;
  useEffect(() => {
    if (!focusId) return;
    setSearch(""); setRoleFilter("all"); setStatusFilter("all"); setReachFilter("all"); setTeamOf(null);
    // Land on the side the account is actually in, or the row is hidden behind the other tab.
    const target = accounts.find(x => x.id === focusId);
    if (target) setGroup(isActiveAccount(target) ? "active" : "inactive");
    setOpenId(focusId);
    onFocusHandledRef.current?.();
  }, [focusId]);

  // Overlay rule 2: lock body scroll while the record is open.
  useEffect(() => {
    if (!openId) return;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, [openId]);

  const byId = useMemo(() => {
    const m = {};
    accounts.forEach(a => { m[a.id] = a; });
    return m;
  }, [accounts]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts
      .filter(a => {
        if (isActiveAccount(a) !== (group === "active")) return false;
        if (teamOf && a.dealer_id !== teamOf) return false;
        if (roleFilter === "premium") { if (a.plan !== "salesman_full") return false; }
        else if (roleFilter !== "all" && accountKind(a) !== roleFilter) return false;
        if (!matchesStatusFilter(a, statusFilter)) return false;
        if (!matchesReachFilter(stats[a.id], reachFilter)) return false;
        if (!q) return true;
        const n = notes?.[a.id];
        return [a.full_name, a.email, a.dealership, a.subdomain, a.slug, a.phone, a.whatsapp_number, n?.note, n?.tags?.join(" ")]
          .some(v => v && String(v).toLowerCase().includes(q));
      })
      .sort((a, b) => {
        // The Premium filter is about renewals: soonest to end first, whatever the sort box says.
        if (roleFilter === "premium") return comparePremiumEnds(a.plan_expires_at, b.plan_expires_at);
        if (sortBy === "activity") return (stats[b.id]?.last_active_at ? new Date(stats[b.id].last_active_at) : 0) - (stats[a.id]?.last_active_at ? new Date(stats[a.id].last_active_at) : 0);
        if (sortBy === "listings") return (stats[b.id]?.listings || 0) - (stats[a.id]?.listings || 0);
        if (sortBy === "name") return (a.dealership || a.full_name || "").localeCompare(b.dealership || b.full_name || "");
        return new Date(b.created_at) - new Date(a.created_at);
      });
  }, [accounts, stats, notes, search, roleFilter, statusFilter, reachFilter, sortBy, teamOf, group]);

  const open = openId ? byId[openId] : null;
  // Overlay rule 5: Back closes the top pop-up, never the console under it.
  useModalHistory(!!open, () => setOpenId(null));
  useModalHistory(!!suspendFor, () => setSuspendFor(null), { isDirty: () => !!suspendReason.trim() });
  useModalHistory(!!confirmDelete, () => setConfirmDelete(null));

  // Billing extras for the open record: the payment log and who invited them
  // (REFER-1, migration 20261004a). Fetched here rather than in the console's
  // bootstrap select so a missing column can never blank the whole table.
  const [billing, setBilling] = useState(null);
  const loadBilling = async (id) => {
    const [p, pays, dates] = await Promise.all([
      supabase.from("profiles").select("plan_expires_at, referred_by, referred_at").eq("id", id).maybeSingle(),
      supabase.from("subscription_payments").select("id, amount_myr, months, paid_on, note, voided_at").eq("user_id", id)
        .order("created_at", { ascending: false }).limit(12),
      // Hand-set end dates (set_premium_until, migration 20261209a). Missing
      // table = migration not applied yet: show nothing, never an error.
      supabase.from("premium_date_changes").select("id, old_until, new_until, reason, created_at").eq("user_id", id)
        .order("created_at", { ascending: false }).limit(12),
    ]);
    setBilling(b => (b?.id === id || !b ? {
      id,
      profile: p.error ? null : p.data,
      payments: pays.error ? null : (pays.data || []),
      dateChanges: dates.error ? [] : (dates.data || []),
    } : b));
  };
  useEffect(() => {
    setBilling(null);
    if (openId) loadBilling(openId);
  }, [openId]);

  function flash(id) {
    setSaved(id);
    setTimeout(() => setSaved(s => (s === id ? null : s)), 2000);
  }

  async function run(id, label, fn, doneText) {
    setBusy(id); setPending(label); setError(null); setResult(null);
    let e;
    try { ({ error: e } = await fn()); } catch (err) { e = err; }
    setBusy(null); setPending(null);
    if (e) {
      const text = `${label} failed: ${e.message || "something went wrong"}`;
      setError(text);
      setResult({ id, ok: false, text });
      return false;
    }
    flash(id);
    if (doneText) {
      const token = { id, ok: true, text: doneText };
      setResult(token);
      setTimeout(() => setResult(r => (r === token ? null : r)), 8000);
    }
    return true;
  }
  // Button label while its own action runs; every other action is disabled.
  const busyText = (label, idle, working) => (pending === label ? working : idle);

  const saveField = (a, field, value) =>
    run(a.id, `Saving ${field}`, async () => {
      const r = await supabase.from("profiles").update({ [field]: value }).eq("id", a.id);
      if (!r.error) onPatch(a.id, { [field]: value });
      return r;
    });

  // Same write, plus a short window to put it back (A9).
  const saveBillingField = async (a, field, value, label) => {
    const prev = a[field] ?? null;
    if (prev === value) return;
    const ok = await saveField(a, field, value);
    if (!ok) return;
    const token = { id: a.id, field, prev, label };
    setUndo(token);
    setTimeout(() => setUndo(u => (u === token ? null : u)), 10000);
  };

  // Verification is available for every account type now (A6): e-KYC gives solo
  // sellers a badge on their marketplace cards, but the only way to grant one
  // was to catch them in the review queue.
  const toggleVerified = async (a) => {
    const next = !a.is_verified;
    const { data: { user } } = await supabase.auth.getUser();
    const patch = next
      ? { is_verified: true, verified_at: new Date().toISOString(), verified_by: user?.id ?? null }
      : { is_verified: false, verified_at: null, verified_by: null };
    await run(a.id, next ? "Verifying" : "Removing verification", async () => {
      // Verifying is the same ID decision the Review queue makes, so it goes
      // through decide_kyc_verification: it clears any pending ID check from
      // the queue and tells the seller. Then their MyKad photos are deleted.
      const r = next
        ? await supabase.rpc("decide_kyc_verification", { p_user_id: a.id, p_approve: true, p_reason: null })
        : await supabase.from("profiles").update(patch).eq("id", a.id);
      if (!r.error) onPatch(a.id, patch);
      if (!r.error && next) {
        const purge = await purgeKycFiles(supabase, a.id);
        if (!purge.ok) return { error: { message: "Marked verified, but their ID photos may not all be deleted. Check the kyc-docs bucket." } };
      }
      return r;
    }, next ? "Marked verified. Their cards now show the verified badge." : "Verified badge removed.");
  };

  // Same nudge email Review's Incomplete pill sends (UserApprovalsTab.jsx) --
  // an operator who opens an account straight from People had no way to
  // reach this at all before, since the button only lived in the other queue.
  const sendReminder = (a) =>
    run(a.id, "Sending reminder", async () => {
      const { data, error: e } = await supabase.functions.invoke("send-signup-reminder", {
        body: { user_id: a.id },
      });
      if (!e && data?.error) return { error: { message: data.error } };
      if (!e) onPatch(a.id, { signup_reminder_sent_at: new Date().toISOString() });
      return { error: e || null };
    }, `Reminder email sent to ${a.email}.`);

  // A page set up from "Set up a seller" holds its setup email until the cars
  // are in (CreateSellerModal). This sends it, and re-sends an expired link.
  // The server skips a resend within a minute of the last one (`throttled`):
  // each send replaces the link, so a double tap would kill the first email.
  const sendSetupEmail = (a) => {
    let throttled = false;
    return run(a.id, "Sending setup email", async () => {
      const { data, error: e } = await supabase.functions.invoke("create-salesman", {
        body: { action: "resend_setup", email: a.email, link: "set_password" },
      });
      if (!e && !data?.email_sent) return { error: { message: "the email service did not accept it" } };
      throttled = Boolean(data?.throttled);
      return { error: e || null };
    }).then(ok => {
      if (ok) setResult({ id: a.id, ok: true, text: throttled
        ? `A setup email went to ${a.email} less than a minute ago, so no new one was sent. That email's link still works.`
        : `Setup email sent to ${a.email}. The link in it opens a set-password screen. Sending again replaces it.` });
      return ok;
    });
  };

  // Suspend/unsuspend goes through set_account_suspended, which also writes the
  // reason and notifies the seller (A5). Never write is_active here directly.
  const setSuspended = async (a, suspended, reason) => {
    const ok = await run(a.id, suspended ? "Suspending" : "Reinstating", () =>
      supabase.rpc("set_account_suspended", { p_user_id: a.id, p_suspended: suspended, p_reason: reason || null }),
      suspended ? "Suspended. They have been told why." : "Reinstated. They can use their account again.");
    if (ok) {
      onPatch(a.id, suspended
        ? { is_active: false, suspension_reason: reason || null, suspended_at: new Date().toISOString() }
        : { is_active: true, suspension_reason: null, suspended_at: null });
      setSuspendFor(null); setSuspendReason("");
    }
  };

  // Soft delete: the same three columns delete-account writes, so admin and
  // self-service deletion land in one state and the 30-day purge covers both.
  const softDelete = async (a) => {
    const patch = { account_status: "deleted", is_active: false, deleted_at: new Date().toISOString() };
    const ok = await run(a.id, "Deleting", async () => {
      const r = await supabase.from("profiles").update(patch).eq("id", a.id);
      if (!r.error) onPatch(a.id, patch);
      // A deleted account is never reviewed, so its MyKad photos go now
      // (src/utils/kycPurge.js); trg_profile_deleted_drop_kyc clears the row.
      if (!r.error) {
        const purge = await purgeKycFiles(supabase, a.id);
        if (!purge.ok) return { error: { message: "Deleted, but their ID photos may not all be removed. Check the kyc-docs bucket." } };
      }
      return r;
    }, "Deleted. You can restore it for 30 days.");
    if (ok) setConfirmDelete(null);
  };

  const restore = async (a) => {
    // Undo the delete only. A seller suspended before they deleted stays
    // suspended: switching is_active on here lifted the suspension with no
    // notice and left suspended_at set.
    const patch = { account_status: "active", deleted_at: null, ...(a.suspended_at ? {} : { is_active: true }) };
    await run(a.id, "Restoring", async () => {
      const r = await supabase.from("profiles").update(patch).eq("id", a.id);
      if (!r.error) onPatch(a.id, patch);
      return r;
    }, "Account restored.");
  };

  const extendTrial = (a, days) =>
    run(a.id, `Extending trial by ${days} days`, async () => {
      const trial_ends_at = new Date(Date.now() + days * 86400000).toISOString();
      const r = await supabase.from("profiles")
        .update({ trial_ends_at, subscription_status: "trial" }).eq("id", a.id);
      if (!r.error) onPatch(a.id, { trial_ends_at, subscription_status: "trial" });
      return r;
    }, `Trial extended by ${days} days.`);

  // One row per payment in subscription_payments (record_subscription_payment).
  // For a standalone seller it moves Premium forward a month instead of
  // flipping payment_status to 'received', which never expired. The second
  // paid row of an invited seller is what earns their inviter a free month.
  // `opt` = { amount, months, note } for the yearly and Done for you payments
  // (record_subscription_payment takes 1..12 months and an amount). No opt = the
  // monthly payment at plan_config's price, as before.
  const markPaid = (a, opt = null) =>
    run(a.id, "Logging payment", async () => {
      const r = await supabase.rpc("record_subscription_payment", opt
        ? { p_user: a.id, p_amount: opt.amount, p_months: opt.months, p_note: opt.note }
        : { p_user: a.id });
      // PGRST202 = the function does not exist yet (migration 20261004a not
      // applied). Fall back to the old flag so payments can still be confirmed.
      if (r.error?.code === "PGRST202") {
        const patch = { payment_status: "received", subscription_status: "active" };
        const u = await supabase.from("profiles").update(patch).eq("id", a.id);
        if (!u.error) onPatch(a.id, patch);
        return u;
      }
      if (r.error) return r;
      const { data } = await supabase.from("profiles")
        .select("plan, plan_expires_at, payment_status, subscription_status").eq("id", a.id).maybeSingle();
      if (data) onPatch(a.id, data);
      await loadBilling(a.id);
      return r;
    }, opt?.months > 1 ? `Payment logged. Premium moved forward ${opt.months} months.` : "Payment logged. Premium moved forward one month.");

  // A gifted month: moves Premium forward with NO payment row and no referral
  // reward (grant_premium_months, migration 20261204a). Asks first, because it
  // leaves no trace in the Payments list.
  const addFreeMonth = async (a) => {
    if (!await askConfirm(`Add one month of Premium to ${a.full_name || a.slug || "this seller"} without logging a payment? It will not show in Payments and will not count toward an invite reward.`, { confirmLabel: "Add month" })) return;
    return run(a.id, "Adding a free month", async () => {
      const r = await supabase.rpc("grant_premium_months", { p_user: a.id, p_months: 1 });
      if (r.error) {
        // PGRST202 = the function is not in the database yet (migration queued).
        return r.error.code === "PGRST202"
          ? { error: { message: "Free month is not switched on yet: migration 20261204a still has to be applied." } }
          : r;
      }
      const { data } = await supabase.from("profiles")
        .select("plan, plan_expires_at, payment_status, subscription_status").eq("id", a.id).maybeSingle();
      if (data) onPatch(a.id, data);
      await loadBilling(a.id);
      return r;
    }, "Free month added. Premium moved forward one month, no payment logged.");
  };

  // Put Premium's end on a chosen day, with a reason (set_premium_until,
  // migration 20261209a). For a grace before a promised payment or a referral
  // reward. Logs no payment, so it never counts toward an invite reward; the
  // reason is kept in premium_date_changes and listed under the payments.
  const [endDate, setEndDate] = useState({ id: null, date: "", reason: "" });
  // Any-length payment (owner, 2026-12-09: "however long I set it to, use
  // months"), e.g. RM650 for 24 months. ONE payment row, so a long deal never
  // counts as several payments toward an invite reward. 1..120 months, checked
  // again in record_subscription_payment (migration 20261209a).
  const [customPay, setCustomPay] = useState({ id: null, amount: "", months: "" });
  const setPremiumUntil = (a) => {
    const { date, reason } = endDate;
    return run(a.id, "Setting end date", async () => {
      const r = await supabase.rpc("set_premium_until", { p_user: a.id, p_until: date, p_reason: reason.trim() });
      if (r.error) {
        return r.error.code === "PGRST202"
          ? { error: { message: "Set end date is not switched on yet: migration 20261209a still has to be applied." } }
          : r;
      }
      const { data } = await supabase.from("profiles")
        .select("plan, plan_expires_at, payment_status, subscription_status").eq("id", a.id).maybeSingle();
      if (data) onPatch(a.id, data);
      await loadBilling(a.id);
      setEndDate({ id: null, date: "", reason: "" });
      return r;
    }, `End date set. Premium now runs to the end of ${fmtDate(date)}, no payment logged.`);
  };

  // Undo a payment logged by mistake or refunded (void_subscription_payment,
  // migration 20261005a). Takes the months back off, and if the seller drops
  // below two paid payments, takes their inviter's free month back too.
  const voidPayment = async (a, pay) => {
    const reason = await askPrompt(`Void the RM${Number(pay.amount_myr)} payment of ${fmtDate(pay.paid_on)}? This takes ${pay.months} month(s) of Premium back off. Reason:`, { confirmLabel: "Void payment", danger: true });
    if (reason === null) return;
    return run(a.id, "Voiding payment", async () => {
      const r = await supabase.rpc("void_subscription_payment", { p_payment: pay.id, p_reason: reason });
      if (r.error) return r;
      const { data } = await supabase.from("profiles")
        .select("plan, plan_expires_at, payment_status, subscription_status").eq("id", a.id).maybeSingle();
      if (data) onPatch(a.id, data);
      await loadBilling(a.id);
      return r;
    }, "Payment voided.");
  };

  // Role counts are for the list being shown, so they add up to what the table holds.
  const groupCounts = useMemo(() => {
    const active = accounts.filter(a => isActiveAccount(a)).length;
    return { active, inactive: accounts.length - active };
  }, [accounts]);
  const counts = useMemo(() => {
    const inGroup = accounts.filter(a => isActiveAccount(a) === (group === "active"));
    return {
      all: inGroup.length,
      dealer: inGroup.filter(a => accountKind(a) === "dealer").length,
      solo: inGroup.filter(a => accountKind(a) === "solo").length,
      linked: inGroup.filter(a => accountKind(a) === "linked").length,
      premium: inGroup.filter(a => a.plan === "salesman_full").length,
    };
  }, [accounts, group]);
  const statusOptions = STATUS_FILTERS.filter(s => !s.group || s.group === group);
  const switchGroup = (g) => {
    setGroup(g);
    // A status that only exists on the other side would show an empty table.
    const keep = STATUS_FILTERS.find(s => s.id === statusFilter);
    if (keep?.group && keep.group !== g) setStatusFilter("all");
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
        <div>
          <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9" }}>Accounts</p>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "#6b7280" }}>Everyone who sells on the platform. Open a row for the full record.</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button onClick={() => setCreating(true)} style={btn("good")}>+ Set up a seller</button>
          <button onClick={onRefresh} style={btn()}>↻ Refresh</button>
        </div>
      </div>
      {/* Silent refresh: a full one swaps this whole tab for "Loading...",
          which unmounted the modal and threw away the one-time password. */}
      {creating && <CreateSellerModal onClose={() => setCreating(false)} onCreated={() => onRefresh?.(true)} />}

      {error && (
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 14, background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.25)", borderRadius: 10, padding: "10px 12px" }}>
          <span style={{ fontSize: 12, color: "#f87171", flex: 1, minWidth: 0 }}>{error}</span>
          <button onClick={() => setError(null)} aria-label="Dismiss"
            style={{ background: "none", border: "none", color: "#f87171", cursor: "pointer", fontSize: 14, lineHeight: 1, padding: 0 }}>×</button>
        </div>
      )}

      <div role="tablist" style={{ display: "inline-flex", gap: 4, padding: 3, borderRadius: 10, background: "rgba(255,255,255,0.04)", marginBottom: 14 }}>
        {[["active", "Active"], ["inactive", "Inactive"]].map(([id, label]) => {
          const on = group === id;
          return (
            <button key={id} role="tab" aria-selected={on} onClick={() => switchGroup(id)}
              style={{ display: "flex", alignItems: "center", gap: 7, padding: "7px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: "inherit",
                fontSize: 13, fontWeight: on ? 700 : 500, background: on ? "rgba(255,255,255,0.1)" : "transparent", color: on ? "#f1f5f9" : "#9ca3af" }}>
              {label}
              <span style={{ fontSize: 11, fontWeight: 700, color: on ? "#f1f5f9" : "#4b5563" }}>{groupCounts[id]}</span>
            </button>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 12 }}>
        {ROLE_FILTERS.map(f => {
          const on = roleFilter === f.id;
          return (
            <button key={f.id} onClick={() => setRoleFilter(f.id)}
              style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 13px", borderRadius: 99, fontSize: 12.5, fontWeight: on ? 700 : 500, cursor: "pointer", fontFamily: "inherit",
                background: on ? "rgba(220,38,38,0.12)" : "rgba(255,255,255,0.03)",
                border: `1px solid ${on ? "rgba(220,38,38,0.35)" : "rgba(255,255,255,0.08)"}`,
                color: on ? "#f87171" : "#9ca3af" }}>
              {f.label}
              <span style={{ fontSize: 11, fontWeight: 700, color: on ? "#f87171" : "#4b5563" }}>{counts[f.id]}</span>
            </button>
          );
        })}
      </div>

      {teamOf && (
        <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 12, background: "rgba(96,165,250,0.08)", border: "1px solid rgba(96,165,250,0.25)", borderRadius: 8, padding: "8px 12px" }}>
          <span style={{ fontSize: 12, color: "#93c5fd", flex: 1, minWidth: 0 }}>
            Showing the team of {byId[teamOf]?.dealership || byId[teamOf]?.full_name || "that dealer"}
          </span>
          <button onClick={() => setTeamOf(null)} style={btn()}>Show everyone</button>
        </div>
      )}

      <div className="adm-toolbar" style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search name, email, dealership, subdomain, phone…"
          className="adm-input adm-search" style={{ width: 300 }} />
        <Select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="adm-select">
          {statusOptions.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
        </Select>
        <Select value={reachFilter} onChange={e => setReachFilter(e.target.value)} className="adm-select" aria-label="Filter by notifications and home screen">
          {REACH_FILTERS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
        </Select>
        <Select value={roleFilter === "premium" ? "premium_ends" : sortBy} onChange={e => setSortBy(e.target.value)} disabled={roleFilter === "premium"} className="adm-select">
          {roleFilter === "premium" && <option value="premium_ends">Soonest to end</option>}
          <option value="created_at">Newest first</option>
          <option value="activity">Recently active</option>
          <option value="listings">Most listings</option>
          <option value="name">Name A–Z</option>
        </Select>
        <span style={{ fontSize: 12, color: "#4b5563", marginLeft: "auto" }}>{rows.length} accounts</span>
      </div>

      <div style={{ border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12, overflow: "hidden" }}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
            <thead>
              <tr style={{ background: "rgba(255,255,255,0.025)", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                {["Account", "Type", "Status", "Reach", "Listings", "Leads", "Last active", "Joined", ""].map(h => (
                  <th key={h} style={{ textAlign: "left", padding: "10px 14px", fontSize: 10, textTransform: "uppercase", letterSpacing: "0.1em", color: "#6b7280", fontWeight: 600, whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} style={{ textAlign: "center", padding: 40, color: "#4b5563" }}>Loading…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: "center", padding: 40, color: "#4b5563" }}>{group === "inactive" ? "No inactive accounts match." : "No accounts match those filters."}</td></tr>
              ) : rows.map(a => {
                const st = headlineState(a);
                const rv = reviewState(a);
                const s = stats[a.id] || {};
                // A dead account should read as dead at a glance (A4): no
                // listings and no leads is the signal, not a missing column.
                const dormant = !s.listings && !s.leads;
                const r = reachOf(s);
                const pe = roleFilter === "premium" ? premiumEnds(a.plan_expires_at) : null;
                return (
                  <tr key={a.id} className="adm-row" onClick={() => setOpenId(a.id)}
                    style={{ borderBottom: "1px solid rgba(255,255,255,0.04)", cursor: "pointer", opacity: st.id === "deleted" ? 0.45 : 1 }}>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 2 }}>
                        <span style={{ fontWeight: 600, color: "#f0f0f0" }}>{a.dealership || a.full_name || "No name"}</span>
                        {a.is_verified && <Pill color="#4ade80" bg="rgba(74,222,128,0.14)">verified</Pill>}
                        {icSubmitted(a) && <Pill color="#60a5fa" bg="rgba(96,165,250,0.14)">IC submitted</Pill>}
                        {rv?.id === "pending" && <Pill color="#facc15" bg="rgba(250,204,21,0.12)">needs ID check</Pill>}
                        {saved === a.id && <span style={{ fontSize: 10, color: "#4ade80" }}>✓</span>}
                      </div>
                      <div style={{ fontSize: 11, color: "#6b7280" }}>{a.email}</div>
                      {pe && (
                        <div style={{ marginTop: 6 }}>
                          {pe.at && <div style={{ fontSize: 12, color: "#e5e7eb", fontVariantNumeric: "tabular-nums" }}>Ends {pe.at} MYT</div>}
                          <div style={{ marginTop: 3 }}>
                            {pe.state === "ended"
                              ? <Pill color="#f87171" bg="rgba(220,38,38,0.14)">{pe.text}</Pill>
                              : pe.state === "left"
                                ? <Pill color={pe.days < 7 ? "#fbbf24" : "#4ade80"} bg={pe.days < 7 ? "rgba(251,191,36,0.12)" : "rgba(74,222,128,0.12)"}>{pe.text}</Pill>
                                : <Pill>{pe.text}</Pill>}
                          </div>
                        </div>
                      )}
                      {s.brands?.length > 0 && (
                        <div style={{ marginTop: 4, display: "flex", flexWrap: "wrap", gap: 4 }} title="Brands of the cars on their page now">
                          {s.brands.slice(0, 3).map(b => <Pill key={b} color="#cbd5e1" bg="rgba(255,255,255,0.06)">{b}</Pill>)}
                          {s.brands.length > 3 && <Pill>+{s.brands.length - 3}</Pill>}
                        </div>
                      )}
                      {notes?.[a.id] && (
                        <div style={{ marginTop: 4, display: "flex", alignItems: "center", gap: 5, minWidth: 0, maxWidth: 320 }}>
                          {notes[a.id].tags.slice(0, 2).map(t => <Pill key={t}>{t}</Pill>)}
                          {notes[a.id].note && <span style={{ fontSize: 11, color: "#9ca3af", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{notes[a.id].note}</span>}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: "10px 14px", color: "#9ca3af", whiteSpace: "nowrap" }}>{kindLabel(a)}</td>
                    <td style={{ padding: "10px 14px", whiteSpace: "nowrap" }}>
                      <span style={{ fontSize: 11, fontWeight: 600, color: st.color }}>{st.text}</span>
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: 11 }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        <ReachDot known={r.known} on={r.alerts} label={r.known ? (r.alerts ? "Alerts on" : "Alerts off") : "Alerts ?"} />
                        <ReachDot known={r.known} on={r.app} label={r.known ? (r.app ? "Home screen" : "No app") : "App ?"} />
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px", color: dormant ? "#374151" : "#e5e7eb", fontVariantNumeric: "tabular-nums" }}>
                      {s.listings ?? 0}
                      {s.sold ? <span style={{ color: "#4ade80", fontSize: 11 }}> · {s.sold} sold</span> : null}
                      {s.archived ? <span style={{ color: "#6b7280", fontSize: 11 }} title="Cars the seller removed from their page"> · {s.archived} removed</span> : null}
                    </td>
                    <td style={{ padding: "10px 14px", color: dormant ? "#374151" : "#e5e7eb", fontVariantNumeric: "tabular-nums" }}>{s.leads ?? 0}</td>
                    <td style={{ padding: "10px 14px", color: dormant ? "#4b5563" : "#9ca3af", whiteSpace: "nowrap" }}>{sinceLabel(s.last_active_at)}</td>
                    <td style={{ padding: "10px 14px", color: "#6b7280", whiteSpace: "nowrap" }}>{fmtDate(a.created_at)}</td>
                    <td style={{ padding: "10px 14px", color: "#475569" }}>›</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Account record (P6) ─────────────────────────────────────────── */}
      {open && createPortal(
        <div onClick={() => setOpenId(null)}
          style={{ position: "fixed", inset: 0, zIndex: 900, background: "rgba(0,0,0,0.72)", backdropFilter: "blur(4px)", display: "flex", justifyContent: "flex-end" }}>
          <div key={open.id} onClick={e => e.stopPropagation()}
            style={{ width: "min(520px, 100%)", height: "100%", overflowY: "auto", background: "#0b0f16", borderLeft: "1px solid rgba(255,255,255,0.08)", padding: "22px 22px 60px" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 6 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 17, fontWeight: 700, color: "#f1f5f9", wordBreak: "break-word" }}>
                  {open.dealership || open.full_name || "No name"}
                </p>
                <p style={{ margin: "3px 0 0", fontSize: 12, color: "#6b7280", wordBreak: "break-word" }}>{open.email}</p>
              </div>
              <button onClick={() => setOpenId(null)} aria-label="Close"
                style={{ background: "none", border: "none", color: "#6b7280", fontSize: 20, cursor: "pointer", lineHeight: 1, padding: 0 }}>×</button>
            </div>

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
              <Pill color="#60a5fa" bg="rgba(96,165,250,0.14)">{kindLabel(open)}</Pill>
              <Pill color={headlineState(open).color} bg="rgba(255,255,255,0.06)">{headlineState(open).text}</Pill>
              {open.is_verified
                ? <Pill color="#4ade80" bg="rgba(74,222,128,0.14)">verified</Pill>
                : <Pill color="#f59e0b" bg="rgba(245,158,11,0.12)">not verified</Pill>}
              {icSubmitted(open) && <Pill color="#60a5fa" bg="rgba(96,165,250,0.14)">IC submitted</Pill>}
            </div>

            {(() => {
              // Three separate answers, in words (src/utils/accountState.js).
              // A row that only said "Pending review" hid that the seller was
              // already in and on their free month.
              const acc = accessState(open), rv = reviewState(open), bill = billingState(open);
              const why = [acc.why, rv?.why, bill.why].filter(Boolean);
              return (
                <div style={{ marginTop: 14, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 10, padding: "4px 12px 8px" }}>
                  <Field label="Access" value={<span style={{ color: acc.color, fontWeight: 600 }}>{acc.text}</span>} />
                  {rv && <Field label="ID check" value={<span style={{ color: rv.color, fontWeight: 600 }}>{rv.text}</span>} />}
                  <Field label="Billing" value={<span style={{ color: bill.color, fontWeight: 600 }}>{bill.text}</span>} />
                  {why.map(w => <p key={w} style={{ margin: "8px 0 0", fontSize: 11.5, color: "#9ca3af", lineHeight: 1.55 }}>{w}</p>)}
                </div>
              );
            })()}

            {open.is_active === false && open.suspension_reason && (
              <p style={{ margin: "14px 0 0", fontSize: 12, color: "#fca5a5", background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.25)", borderRadius: 8, padding: "9px 11px" }}>
                Suspended {sinceLabel(open.suspended_at)}: {open.suspension_reason}
              </p>
            )}

            {notes && open.role !== "superadmin" && (
              <>
                <SectionTitle>Your notes</SectionTitle>
                <AccountNotes key={open.id} userId={open.id} row={notes[open.id]} onSaved={onNoteSaved} />
              </>
            )}

            <SectionTitle>Actions</SectionTitle>
            {open.role === "superadmin" ? (
              // The console lists every account including the platform's own.
              // Nothing here should be able to suspend or delete the account
              // running it -- that is a locked door with the key inside.
              <p style={{ fontSize: 12, color: "#6b7280", margin: 0 }}>
                This is a platform administrator account. Suspend, delete and verification controls are not available here.
              </p>
            ) : (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {/* Set up from the console and not taken over yet: every self-serve
                  seller agrees to the terms at signup, these only on /salesman-setup. */}
              {open.onboarding_complete && !open.setup_complete && !open.pdpa_consent && open.role === "salesman" && !open.dealer_id && open.account_status !== "deleted" && (
                <button disabled={busy === open.id} onClick={() => sendSetupEmail(open)} style={btn("warn", busy === open.id)}>
                  {busyText("Sending setup email", "Send setup email", "Sending...")}
                </button>
              )}
              {!open.onboarding_complete && open.account_status !== "deleted" && (
                <button disabled={busy === open.id} onClick={() => sendReminder(open)} style={btn("warn", busy === open.id)}>
                  {busyText("Sending reminder", open.signup_reminder_sent_at ? "Resend reminder email" : "Send reminder email", "Sending...")}
                </button>
              )}
              <button disabled={busy === open.id} onClick={() => toggleVerified(open)} style={btn(open.is_verified ? "neutral" : "good", busy === open.id)}>
                {pending === "Verifying" ? "Verifying..." : pending === "Removing verification" ? "Removing..." : open.is_verified ? "Remove verified badge" : "Mark verified"}
              </button>
              {open.account_status === "deleted" ? (
                <button disabled={busy === open.id} onClick={() => restore(open)} style={btn("good", busy === open.id)}>{busyText("Restoring", "Restore account", "Restoring...")}</button>
              ) : (
                <>
                  {open.is_active === false && open.suspended_at ? (
                    <button disabled={busy === open.id} onClick={() => setSuspended(open, false)} style={btn("good", busy === open.id)}>{busyText("Reinstating", "Reinstate", "Reinstating...")}</button>
                  ) : (
                    <button disabled={busy === open.id} onClick={() => { setSuspendReason(""); setSuspendFor(open); }} style={btn("warn", busy === open.id)}>Suspend…</button>
                  )}
                  <button disabled={busy === open.id} onClick={() => setConfirmDelete(open)} style={btn("bad", busy === open.id)}>Delete…</button>
                </>
              )}
            </div>
            )}
            {result?.id === open.id && !/payment|trial|end date/i.test(result.text) && <ResultNote result={result} />}

            <SectionTitle>Activity</SectionTitle>
            {(() => {
              const s = stats[open.id] || {};
              return (
                <>
                  <Field label="Listings" value={`${s.listings ?? 0} total · ${s.available ?? 0} live · ${s.sold ?? 0} sold${s.pending ? ` · ${s.pending} pending review` : ""}${s.archived ? ` · ${s.archived} removed by seller` : ""}`} />
                  <Field label="Brands on their page" value={s.brands?.length ? s.brands.join(", ") : null} />
                  <Field label="Leads" value={s.leads ?? 0} />
                  <Field label="Enquiries" value={s.enquiries ?? 0} />
                  <Field label="Last activity" value={`${sinceLabel(s.last_active_at)}${s.last_active_at ? ` (${fmtDate(s.last_active_at)})` : ""}`} />
                  {accountKind(open) === "dealer" && (
                    <Field label="Team" value={
                      s.team ? (
                        <button onClick={() => { setOpenId(null); setRoleFilter("all"); setStatusFilter("all"); setSearch(""); setTeamOf(open.id); }}
                          style={{ background: "none", border: "none", color: "#60a5fa", cursor: "pointer", font: "inherit", fontWeight: 600, padding: 0 }}>
                          {s.team} {s.team === 1 ? "person" : "people"} →
                        </button>
                      ) : "none"
                    } />
                  )}
                  {accountKind(open) === "linked" && (
                    <Field label="Works for" value={
                      // A7: the table used to print a truncated raw UUID here.
                      byId[open.dealer_id] ? (
                        <button onClick={() => setOpenId(open.dealer_id)}
                          style={{ background: "none", border: "none", color: "#60a5fa", cursor: "pointer", font: "inherit", fontWeight: 600, padding: 0 }}>
                          {byId[open.dealer_id].dealership || byId[open.dealer_id].full_name || byId[open.dealer_id].email} →
                        </button>
                      ) : "a dealer no longer on the platform"
                    } />
                  )}
                </>
              );
            })()}

            <SectionTitle>Reach</SectionTitle>
            {(() => {
              const s = stats[open.id] || {};
              const r = reachOf(s);
              if (!r.known) {
                return <p style={{ fontSize: 12, color: "#6b7280", margin: 0 }}>Not known yet: the database update for this (migration 20261021c) is not live.</p>;
              }
              const num = waNumber(open);
              const done = r.alerts && r.app;
              return (
                <>
                  <Field label="Notifications" value={r.alerts
                    ? `On, ${s.push_devices} ${s.push_devices === 1 ? "device" : "devices"} (last set up ${sinceLabel(s.push_last_at)})`
                    : <span style={{ color: "#fbbf24" }}>Off on every device</span>} />
                  <Field label="Home screen app" value={r.app
                    ? `Opened ${sinceLabel(s.home_screen_last_at)} on ${PLATFORM_LABEL[s.home_screen_platform] || "a device"}`
                    : <span style={{ color: "#fbbf24" }}>Not seen yet</span>} />
                  <p style={{ margin: "8px 0 0", fontSize: 11.5, color: "#9ca3af", lineHeight: 1.55 }}>
                    {done
                      ? "They hear about a new buyer the moment it arrives."
                      : !r.alerts
                        ? "A new buyer reaches them only when they next open the app. On an iPhone, notifications need the home screen app first."
                        : "Notifications work, but the app is not on their home screen (or they installed it before this was tracked and have not opened it since)."}
                  </p>
                  {open.role !== "superadmin" && open.account_status !== "deleted" && !done && (
                    <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      <button disabled={!num}
                        onClick={() => {
                          // Synchronous inside the click so no popup blocker gets in the way.
                          window.open(`https://wa.me/${num}?text=${encodeURIComponent(reachMessage(open, r))}`, "_blank", "noopener");
                        }}
                        style={btn("good", !num)}>
                        Ask them on WhatsApp
                      </button>
                      {!num && <span style={{ fontSize: 11.5, color: "#6b7280" }}>No phone number on this account.</span>}
                    </div>
                  )}
                </>
              );
            })()}

            <SectionTitle>Plan and billing</SectionTitle>
            <Field label="Plan" value={PLAN_CONFIG[open.plan]?.label || open.plan || "—"} />
            <Field label="Price" value={PLAN_CONFIG[open.plan] ? `RM ${PLAN_CONFIG[open.plan].price.toLocaleString()}/mo` : "—"} />
            {/* Subscription status and trial dates only drive DEALER access.
                A standalone salesman runs on plan_expires_at and a salesman
                under a dealer is not billed at all, so on those records these
                controls changed a column nothing reads. */}
            {accountKind(open) === "dealer" && (
              <>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 14, padding: "5px 0", fontSize: 12.5, borderBottom: "1px solid rgba(255,255,255,0.03)", alignItems: "center" }}>
                <span style={{ color: "#6b7280" }}>Subscription</span>
                <Select value={open.subscription_status || "trial"} className="adm-select"
                  onChange={e => saveBillingField(open, "subscription_status", e.target.value, "subscription")}>
                  <option value="trial">trial</option>
                  <option value="active">active</option>
                  <option value="expired">expired</option>
                </Select>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 14, padding: "5px 0", fontSize: 12.5, borderBottom: "1px solid rgba(255,255,255,0.03)", alignItems: "center" }}>
                <span style={{ color: "#6b7280" }}>Trial ends</span>
                <DateField type="date" className="adm-input"
                  value={open.trial_ends_at ? new Date(open.trial_ends_at).toISOString().slice(0, 10) : ""}
                  onChange={e => saveBillingField(open, "trial_ends_at", e.target.value ? new Date(e.target.value).toISOString() : null, "trial end date")} />
              </div>
              {undo && undo.id === open.id && (
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10, background: "rgba(96,165,250,0.08)", border: "1px solid rgba(96,165,250,0.25)", borderRadius: 8, padding: "8px 11px" }}>
                  <span style={{ fontSize: 12, color: "#93c5fd", flex: 1 }}>Changed the {undo.label}.</span>
                  <button onClick={async () => {
                    const ok = await saveField(open, undo.field, undo.prev);
                    if (ok) setUndo(null);
                  }} style={btn()}>Undo</button>
                </div>
              )}

              </>
            )}

            <div style={{ display: "flex", gap: 7, marginTop: 10, flexWrap: "wrap" }}>
              {accountKind(open) === "dealer" && [7, 14, 30].map(d => (
                <button key={d} disabled={busy === open.id} onClick={() => extendTrial(open, d)} style={btn(undefined, busy === open.id)}>{busyText(`Extending trial by ${d} days`, `+${d} days trial`, "Adding...")}</button>
              ))}
              {(accountKind(open) === "solo" || (accountKind(open) === "dealer" && open.payment_status !== "received")) && (
                <button disabled={busy === open.id} onClick={() => markPaid(open)} style={btn("good", busy === open.id)}>
                  {busyText("Logging payment", accountKind(open) === "solo" ? `Log RM${PLAN_CONFIG.salesman_full.price} payment (+1 month)` : "Mark payment received", "Logging...")}
                </button>
              )}
              {accountKind(open) === "solo" && (
                <>
                  <button disabled={busy === open.id} onClick={() => markPaid(open, { amount: PLAN_CONFIG.salesman_full.yearlyPrice, months: 12, note: "yearly" })} style={btn(undefined, busy === open.id)}>
                    {busyText("Logging payment", `Log RM${PLAN_CONFIG.salesman_full.yearlyPrice} yearly (+12 months)`, "Logging...")}
                  </button>
                  <button disabled={busy === open.id} onClick={() => markPaid(open, { amount: PLAN_CONFIG.salesman_full.doneForYouPrice, months: 1, note: "done_for_you" })} style={btn(undefined, busy === open.id)}>
                    {busyText("Logging payment", `Log RM${PLAN_CONFIG.salesman_full.doneForYouPrice} Done for you (+1 month)`, "Logging...")}
                  </button>
                  <button disabled={busy === open.id} onClick={() => addFreeMonth(open)} style={btn(undefined, busy === open.id)}>
                    {busyText("Adding a free month", "Add a month (no payment)", "Adding...")}
                  </button>
                </>
              )}
            </div>
            {accountKind(open) === "solo" && (() => {
              const mine = customPay.id === open.id ? customPay : { id: open.id, amount: "", months: "" };
              const amt = Number(mine.amount);
              const mo = Number(mine.months);
              const ok = mine.amount !== "" && amt >= 0 && Number.isInteger(mo) && mo >= 1 && mo <= 120 && busy !== open.id;
              const log = async () => {
                if (!await askConfirm(`Log RM${amt} for ${mo} month${mo === 1 ? "" : "s"} for ${open.full_name || open.slug || "this seller"}? Premium moves forward ${mo} month${mo === 1 ? "" : "s"}.`, { confirmLabel: "Log payment" })) return;
                markPaid(open, { amount: amt, months: mo, note: `custom ${mo}m` });
                setCustomPay({ id: null, amount: "", months: "" });
              };
              return (
                <div style={{ display: "flex", gap: 7, marginTop: 8, flexWrap: "wrap", alignItems: "center", fontSize: 12.5 }}>
                  <span style={{ color: "#6b7280" }}>Log</span>
                  <span style={{ color: "#6b7280" }}>RM</span>
                  <input type="number" inputMode="decimal" min="0" step="1" className="adm-input" placeholder="650"
                    value={mine.amount} onChange={e => setCustomPay({ ...mine, amount: e.target.value })} style={{ width: 80 }} />
                  <span style={{ color: "#6b7280" }}>for</span>
                  <input type="number" inputMode="numeric" min="1" max="120" step="1" className="adm-input" placeholder="24"
                    value={mine.months} onChange={e => setCustomPay({ ...mine, months: e.target.value })} style={{ width: 64 }} />
                  <span style={{ color: "#6b7280" }}>months</span>
                  <button disabled={!ok} onClick={log} style={btn("good", !ok)}>
                    {busyText("Logging payment", "Log payment", "Logging...")}
                  </button>
                </div>
              );
            })()}
            {/* Pro (SELLER-SOCIAL step 3): its own payment row, migration 20261228b. */}
            {accountKind(open) === "solo" && <ProPaymentRow key={open.id} account={open} btn={btn} />}
            {result?.id === open.id && /payment|trial|free month|end date/i.test(result.text) && <ResultNote result={result} />}

            {accountKind(open) === "solo" && billing?.id === open.id && billing.payments !== null && (
              <>
                <Field label="Premium paid until" value={billing.profile?.plan_expires_at ? fmtDate(billing.profile.plan_expires_at) : "No end date"} />
                {(() => {
                  const mine = endDate.id === open.id ? endDate : { id: open.id, date: "", reason: "" };
                  const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10); // Malaysia date
                  const ready = !!mine.date && mine.reason.trim().length >= 3 && busy !== open.id;
                  return (
                    <div style={{ padding: "8px 0", borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
                      <div style={{ fontSize: 12.5, color: "#6b7280", marginBottom: 6 }}>Set end date (no payment)</div>
                      <div style={{ display: "flex", gap: 7, flexWrap: "wrap", alignItems: "center" }}>
                        <DateField type="date" className="adm-input" min={today} value={mine.date}
                          onChange={e => setEndDate({ ...mine, date: e.target.value })} />
                        <input type="text" className="adm-input" maxLength={200} placeholder="Reason, e.g. grace: pays 15 Dec"
                          value={mine.reason} onChange={e => setEndDate({ ...mine, reason: e.target.value })}
                          style={{ flex: "1 1 180px", minWidth: 0 }} />
                        <button disabled={!ready} onClick={() => setPremiumUntil(open)} style={btn(undefined, !ready)}>
                          {busyText("Setting end date", "Set", "Saving...")}
                        </button>
                      </div>
                    </div>
                  );
                })()}
                {billing.dateChanges?.length > 0 && (
                  <Field label="Date changes" value={
                    <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      {billing.dateChanges.map(c => (
                        <span key={c.id}>
                          {fmtDate(c.created_at)}: {c.old_until ? fmtDate(c.old_until) : "none"} → {fmtDate(c.new_until)}
                          <span style={{ color: "#6b7280" }}> · {c.reason}</span>
                        </span>
                      ))}
                    </span>
                  } />
                )}
                <Field label="Invited by" value={
                  billing.profile?.referred_by ? (
                    <button onClick={() => setOpenId(billing.profile.referred_by)}
                      style={{ background: "none", border: "none", color: "#60a5fa", cursor: "pointer", font: "inherit", fontWeight: 600, padding: 0 }}>
                      {byId[billing.profile.referred_by]?.full_name || byId[billing.profile.referred_by]?.slug || "another seller"} →
                    </button>
                  ) : "Nobody"
                } />
                <Field label="Payments" value={
                  billing.payments === null ? "Couldn't load"
                    : billing.payments.length === 0 ? "None logged"
                    : (
                      <span style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        {billing.payments.map(p => (
                          <span key={p.id} style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
                            <span style={p.voided_at ? { textDecoration: "line-through", color: "#6b7280" } : undefined}>
                              {fmtDate(p.paid_on)} RM{Number(p.amount_myr)}
                            </span>
                            {p.voided_at ? (
                              <span style={{ fontSize: 11, color: "#6b7280" }}>voided</span>
                            ) : (
                              <button disabled={busy === open.id} onClick={() => voidPayment(open, p)}
                                style={{ background: "none", border: "none", color: "#f87171", cursor: busy === open.id ? "not-allowed" : "pointer", opacity: busy === open.id ? 0.5 : 1, font: "inherit", fontSize: 11, padding: 0 }}>
                                {busyText("Voiding payment", "Void", "Voiding...")}
                              </button>
                            )}
                          </span>
                        ))}
                      </span>
                    )
                } />
              </>
            )}

            {!open.onboarding_complete && (
              <Field label="Reminder" value={open.signup_reminder_sent_at ? `Sent ${fmtDate(open.signup_reminder_sent_at)}` : "Not sent yet"} />
            )}

            <SectionTitle>Identity</SectionTitle>
            <Field label="Full name" value={open.full_name} />
            <Field label="Phone" value={open.phone || open.whatsapp_number} />
            <Field label="Location" value={[open.city, open.state].filter(Boolean).join(", ")} />
            <Field label="Business type" value={open.business_type} />
            <Field label="SSM" value={open.ssm_number} mono />
            <Field label="IC" value={open.ic_last4 ? `•••• ${open.ic_last4}` : null} mono />
            <Field label="IC on file" value={open.ic_verified_at ? fmtDate(open.ic_verified_at) : null} />
            <Field label="ID submitted" value={open.kyc_submitted_at ? fmtDate(open.kyc_submitted_at) : null} />
            <Field label="Verified on" value={open.verified_at ? fmtDate(open.verified_at) : null} />
            <Field label="Joined" value={fmtDate(open.created_at)} />
            <Field label="Account id" value={open.id} mono />

            <SectionTitle>Storefront</SectionTitle>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 14, padding: "5px 0", fontSize: 12.5, alignItems: "center" }}>
              <span style={{ color: "#6b7280" }}>{accountKind(open) === "dealer" ? "Subdomain" : "Public slug"}</span>
              <input className="adm-input" defaultValue={accountKind(open) === "dealer" ? (open.subdomain || "") : (open.slug || "")}
                onBlur={async e => {
                  const field = accountKind(open) === "dealer" ? "subdomain" : "slug";
                  let next = e.target.value.trim() || null;
                  // A seller's page name is lowercase everywhere else; mixed case (ProtonBaginda) made
                  // /s/protonbaginda a not-found. Dealers' subdomains are untouched.
                  if (field === "slug" && next) next = next.toLowerCase();
                  if (next === (open[field] || null)) { e.target.value = next || ""; return; }
                  if (field === "slug" && open.slug && !await askConfirm(
                    `Change this seller's page link from /s/${open.slug} to /s/${next || "(none)"}?\n\nThe old link will keep redirecting to the new one. Links with ?ref= still credit this seller. Bio links and printed QR codes should still be updated.`, { confirmLabel: "Change link" })) {
                    e.target.value = open.slug; return;
                  }
                  saveField(open, field, next);
                }}
                style={{ width: 190, textAlign: "right" }} />
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Suspend, with a reason the seller actually receives (A5) */}
      {suspendFor && createPortal(
        <div className="modal-overlay" onClick={() => setSuspendFor(null)} style={{ zIndex: 950 }}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <p style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>Suspend this account?</p>
            <p style={{ fontSize: 12.5, color: "#9ca3af", marginBottom: 14 }}>
              {suspendFor.email} comes off the marketplace immediately. They see this reason when they sign in, and it is pushed to their phone.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 12 }}>
              {SUSPEND_REASONS.map(r => (
                <button key={r} onClick={() => setSuspendReason(r)}
                  style={{ textAlign: "left", padding: "7px 11px", borderRadius: 8, fontSize: 12, cursor: "pointer", fontFamily: "inherit",
                    background: suspendReason === r ? "rgba(251,191,36,0.12)" : "rgba(255,255,255,0.03)",
                    border: `1px solid ${suspendReason === r ? "rgba(251,191,36,0.35)" : "rgba(255,255,255,0.08)"}`,
                    color: suspendReason === r ? "#fbbf24" : "#9ca3af" }}>
                  {r}
                </button>
              ))}
            </div>
            <textarea value={suspendReason} onChange={e => setSuspendReason(e.target.value)}
              placeholder="Or write your own reason…" rows={3} className="adm-input"
              style={{ width: "100%", resize: "vertical", marginBottom: 14 }} />
            {result && !result.ok && result.id === suspendFor.id && <ResultNote result={result} />}
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <button onClick={() => setSuspendFor(null)} style={btn()}>Cancel</button>
              <button disabled={!suspendReason.trim() || busy === suspendFor.id}
                onClick={() => setSuspended(suspendFor, true, suspendReason)}
                style={{ ...btn("bad", busy === suspendFor.id), opacity: suspendReason.trim() && busy !== suspendFor.id ? 1 : 0.45 }}>
                {busyText("Suspending", "Suspend", "Suspending...")}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {confirmDelete && createPortal(
        <div className="modal-overlay" onClick={() => setConfirmDelete(null)} style={{ zIndex: 950 }}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <p style={{ fontWeight: 700, fontSize: 15, marginBottom: 8 }}>Delete this account?</p>
            <p style={{ fontSize: 13, color: "#9ca3af", marginBottom: 12 }}>
              <strong style={{ color: "#f5f5f5" }}>{confirmDelete.email}</strong> comes off the marketplace straight away and their public page stops loading.
            </p>
            <ul style={{ fontSize: 12, color: "#9ca3af", margin: "0 0 16px", paddingLeft: 18, lineHeight: 1.7 }}>
              <li>Nothing is destroyed today. Their cars, leads and sold deals stay in the database.</li>
              <li>You can restore them from this table for 30 days.</li>
              <li>After 30 days the account is purged for good, automatically.</li>
            </ul>
            {result && !result.ok && result.id === confirmDelete.id && <ResultNote result={result} />}
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <button onClick={() => setConfirmDelete(null)} style={btn()}>Cancel</button>
              <button disabled={busy === confirmDelete.id} onClick={() => softDelete(confirmDelete)} style={btn("bad", busy === confirmDelete.id)}>{busyText("Deleting", "Delete account", "Deleting...")}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
