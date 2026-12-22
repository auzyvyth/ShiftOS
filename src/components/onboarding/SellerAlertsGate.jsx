import { lazy, Suspense, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { supabase } from "../../supabaseClient";
import { needsAlertsGate, onSellerDashboard } from "../../utils/alertsGate";

// Lazy: App.jsx mounts this gate on every page (marketplace included), and the screen
// is only ever needed by a new seller on their dashboard.
const LeadAlertsStep = lazy(() => import("./LeadAlertsStep"));

// ALERTS-GATE (owner, 2026-12-21: "make notifications mandatory. on onboarding and signups before
// they can get into their dashboard. Block everything and put a red button, just one.")
//
// What it does: a NEW seller whose account has no push device yet sees the required lead alerts
// screen (LeadAlertsStep, full screen, one red button) over every seller dashboard page until a
// device is saved. Mounted once in App.jsx, next to StaffAccessGate, and it only runs on the
// seller dashboard routes (utils/alertsGate.js onSellerDashboard).
//
// Why here and not only in signup: SalesmanOnboarding sets onboarding_complete BEFORE its last
// step (the alerts screen), so a seller who closed the tab there went straight to the dashboard at
// the next sign-in. And on iPhone the alerts can only be turned on inside the home-screen app,
// which has its own login and lands on the dashboard, never on the signup page.
//
// Who is gated (all must be true):
//   - role 'salesman' with onboarding_complete (Lite, Premium and dealer-team sellers)
//   - profiles.created_at on or after GATE_FROM in utils/alertsGate.js (new signups only; existing
//     sellers are not touched). To extend the gate to every seller, move GATE_FROM back. On 21 Dec
//     2026, 20 of 33 onboarded sellers had no device and would be gated.
//   - no row in push_subscriptions for the account, on ANY device (RLS lets a user read their own
//     rows). A seller with alerts on their phone is not blocked on their laptop.
// Never traps on our side: a failed read is "not gated", and once the screen lets a seller through
// (alerts on, or the continue button for a browser with no push / our own failure) it stays out
// of the way for the rest of this browser session (sessionStorage).
//
// Stamps: the screen stamps itself (utils/leadAlertsLog.js); `where="dashboard"` adds the stamp
// `gate` = 'dashboard' so the console can tell a dashboard gate from the signup step.

const PASS_KEY = "xd_alerts_gate_pass_";
function passed(uid) {
  try { return sessionStorage.getItem(PASS_KEY + uid) === "1"; } catch { return false; }
}
function markPassed(uid) {
  try { sessionStorage.setItem(PASS_KEY + uid, "1"); } catch { /* private mode: asks again on the next page load */ }
}

export default function SellerAlertsGate() {
  const { pathname } = useLocation();
  const onPage = onSellerDashboard(pathname);
  const [uid, setUid] = useState(null); // set = show the screen for this account

  useEffect(() => {
    if (!onPage) { setUid(null); return undefined; }
    let alive = true;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const id = session?.user?.id;
        if (!id || passed(id)) { if (alive) setUid(null); return; }
        const { data: profile, error } = await supabase.from("profiles")
          .select("id, role, onboarding_complete, created_at")
          .eq("id", id).maybeSingle();
        if (error || !profile) { if (alive) setUid(null); return; }
        if (!needsAlertsGate(profile, false)) { markPassed(id); if (alive) setUid(null); return; }
        const { data: rows, error: subErr } = await supabase.from("push_subscriptions")
          .select("id").eq("user_id", id).limit(1);
        // A failed read is never "no device": the seller goes through.
        if (subErr) { if (alive) setUid(null); return; }
        if (rows?.length) { markPassed(id); if (alive) setUid(null); return; }
        if (alive) setUid(id);
      } catch {
        if (alive) setUid(null);
      }
    })();
    return () => { alive = false; };
  }, [onPage]);

  useEffect(() => {
    if (!uid) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [uid]);

  if (!uid || !onPage) return null;
  // Above the dashboard's own pop-ups (LocationGate is 10050, StaffAccessGate 13000 wins over this:
  // a switched-off account has nothing to turn alerts on for).
  return createPortal(
    <div role="dialog" aria-modal="true" data-tour-layer
      style={{ position: "fixed", inset: 0, zIndex: 12000, background: "#FFFFFF", overflowY: "auto" }}>
      <Suspense fallback={null}>
        <LeadAlertsStep
          userId={uid}
          where="dashboard"
          onDone={() => { markPassed(uid); setUid(null); }}
        />
      </Suspense>
    </div>,
    document.body,
  );
}
