import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { useModalHistory } from '../../hooks/useModalHistory';
import { Bell, Check, Copy, ExternalLink } from 'lucide-react';
import {
  usePushNotifications, isIOS, isStandalone, isInAppBrowser, isAndroid,
} from '../../hooks/usePushNotifications';
import { useTranslation } from 'react-i18next';
import i18n from 'i18next';
import { inAppName } from '../../utils/inAppBrowser';
import { isIOSChrome } from '../../utils/installPrompt';
import { deviceKind, logAlerts, resultWord } from '../../utils/leadAlertsLog';

// PUSH-ONBOARD (owner, 2026-10-31): the LAST screen of every way a seller gets
// an account, the signup wizard (SalesmanOnboarding) and the set-up email page
// (SalesmanSetup). On 2026-10-31 not one real seller had a push device, so a
// buyer's message reached them by email at best.
//
// ALERTS-GATE (owner, 2026-12-21: "make notifications mandatory ... before they can get into their
// dashboard. Block everything and put a red button, just one."). As a full screen (no `onCancel`) it
// is REQUIRED: no skip link, no second button, and it stays open until this device is saved in
// push_subscriptions. It replaces the 2026-10-31 rule that the tap closed the screen at once; that
// rule still holds for the Live pop-up below. The same one red button does the right thing per device:
//   - ask         turn alerts on (the browser's own pop-up); waits here for the answer, and after
//                 15 s says where Chrome's small bell is
//   - denied      steps to unblock in site settings; the button checks again
//   - ios         iPhone outside the home-screen app (Apple only allows push for installed apps,
//                 and that app keeps its own login): add-to-home-screen steps; the button checks again.
//                 The installed app then meets this same screen through SellerAlertsGate.
//   - inapp       Threads / Instagram / Facebook browser: Android opens Chrome, iPhone copies the link
//   - unsupported a browser with no push at all: nothing on the page can fix it, so the button continues
//   - our own failure twice in a row (save failed, error): the button continues, so our bug never
//     traps a seller; SellerAlertsGate asks again at their next sign-in
// Where it is shown: the last step of SalesmanOnboarding and SalesmanSetup, and over the seller
// dashboard for new sellers with no device yet (components/onboarding/SellerAlertsGate.jsx).
// Uses usePushNotifications, which owns every browser trap. No second path.
//
// Also the (NOT required) gate in front of Live presentation (SalesmanProfilePage openLive):
// sellers mostly use Live, and viewers message during and after it. Passing
// `onCancel` turns it into a portalled pop-up (scroll lock, Back closes it and
// does NOT start the live), with its own eyebrow / title / intro.
//
// LEAD-ALERTS-LOG (owner, 2026-12-21): every visit stamps what the seller saw
// and did here on their own account (utils/leadAlertsLog.js), so the console can
// say "Android Chrome, blocked" instead of nobody knowing. 6 sellers in a row
// had skipped alerts with no way to tell why.

const DONE_PAUSE_MS = 1200;
const SLOW_MS = 15000;

// The screen has already closed when this runs, so every outcome is a toast.
// A request still open after 15s is almost always Chrome's quiet prompt: say
// where to look. If it then succeeds, the success toast follows.
function reportAlertsResult(attempt, log) {
  // Not a component: a hook here throws "Invalid hook call" the moment it runs.
  const tr = (k, o) => i18n.t(k, o);
  let settled = false;
  const slow = setTimeout(() => {
    if (!settled) {
      log('slow');
      toast(tr("leadAlerts.alertsAreNotOnYet"), { duration: 12000 });
    }
  }, SLOW_MS);
  attempt.then((r) => {
    settled = true;
    clearTimeout(slow);
    if (r?.ok) log('allowed');
    log('result', { value: resultWord(r) });
    if (r?.ok) toast.success(tr("leadAlerts.leadAlertsAreOnBuyers"));
    else if (r?.reason === 'denied') toast.error(tr("leadAlerts.alertsAreBlockedForThis"), { duration: 10000 });
    else toast.error(tr("leadAlerts.alertsDidNotTurnOn"), { duration: 8000 });
  }).catch(() => {
    settled = true;
    clearTimeout(slow);
    log('result', { value: 'error' });
    toast.error(tr("leadAlerts.alertsDidNotTurnOn"), { duration: 8000 });
  });
}

export default function LeadAlertsStep({ userId, onDone, onCancel, eyebrow: eyebrowProp, title: titleProp, intro, where }) {
  const { t: tr } = useTranslation();
  const push = usePushNotifications(userId);
  const overlay = typeof onCancel === 'function';
  // ALERTS-GATE: the full-screen uses (signup, set-up page, dashboard gate) are required.
  const required = !overlay;
  // Defaults through t(): the English-only "TURN ON LEAD ALERTS" showed on the
  // Malay signup (first-login audit, 2026-12-18).
  const eyebrow = eyebrowProp ?? tr(required ? "leadAlerts.oneMoreStep" : "leadAlerts.lastStep");
  const title = titleProp ?? tr("leadAlerts.title");
  // Stamps for this screen (see utils/leadAlertsLog.js). `overlay` = the Live pop-up.
  const log = (step, opts) => logAlerts(userId, overlay, step, opts);
  // Closing the Live pop-up (× or Back) without alerts on is worth knowing too.
  const cancel = overlay ? () => { log('closed'); onCancel(); } : undefined;
  useModalHistory(overlay, overlay ? cancel : () => {});
  useEffect(() => {
    if (!overlay) return undefined;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [overlay]);
  const [copied, setCopied] = useState(false);
  // The device check waits on the service worker. If it never comes up, stop
  // waiting after a few seconds and show the button rather than a spinner forever.
  const [waitedOut, setWaitedOut] = useState(false);
  // Required screen only: the request in flight, the 15 s "look for the bell" hint,
  // a one-line note under the button, and how many times OUR side failed.
  const [waiting, setWaiting] = useState(false);
  const [slow, setSlow] = useState(false);
  const [note, setNote] = useState(null); // null | 'dismissed' | 'failed' | 'iosStill'
  const [fails, setFails] = useState(0);
  const [turnedOn, setTurnedOn] = useState(false);
  const finished = useRef(false);

  // `where` = 'dashboard' when SellerAlertsGate opened this over the dashboard.
  useEffect(() => {
    if (where && userId) log('gate', { value: where });
  }, [where, userId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setTimeout(() => setWaitedOut(true), 6000);
    return () => clearTimeout(t);
  }, []);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onDone();
  };

  // Already on for this account on this device: nothing to ask.
  useEffect(() => {
    if ((push.subscribed && push.checked) || turnedOn) {
      const t = setTimeout(finish, DONE_PAUSE_MS);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [push.subscribed, push.checked, turnedOn]); // eslint-disable-line react-hooks/exhaustive-deps

  // No VAPID key on this deploy: nothing the seller can do, so do not block.
  useEffect(() => {
    if (!push.configured) finish();
  }, [push.configured]); // eslint-disable-line react-hooks/exhaustive-deps

  // Required screen: the permission can change while it is open (Chrome's small bell
  // answered late, or alerts unblocked in site settings and the seller came back).
  // Granted needs no tap, so recheck() saves the device and the effect above finishes.
  const { recheck } = push;
  useEffect(() => {
    if (!required || typeof navigator === 'undefined') return undefined;
    let status = null;
    let alive = true;
    navigator.permissions?.query?.({ name: 'notifications' }).then((st) => {
      if (!alive) return;
      status = st;
      st.onchange = () => { recheck(); };
    }).catch(() => {});
    const onVisible = () => { if (document.visibilityState === 'visible') recheck(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      if (status) status.onchange = null;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [required, recheck]);

  const mode = (() => {
    if ((push.subscribed && push.checked) || turnedOn) return 'on';
    if (isInAppBrowser()) return 'inapp';
    if (isIOS() && !isStandalone()) return 'ios';
    if (!push.supported) return 'unsupported';
    if (push.permission === 'denied') return 'denied';
    return 'ask';
  })();

  // "Continue without alerts": the Live pop-up's links, and on the required screen
  // only where nothing can fix it (unsupported) or our own side failed twice.
  const skip = (value = mode) => { log('skipped', { value }); finish(); };

  // First time the screen has something to show: what it offered, on what device.
  // Waits for the device check (the same moment the button appears) so "mode"
  // is the real one, not the 'ask' it starts on.
  const settledMode = push.checked || waitedOut || mode !== 'ask' ? mode : null;
  useEffect(() => {
    if (!settledMode || !userId) return;
    log('shown');
    log('device', { value: deviceKind() });
    log('mode', { value: settledMode });
  }, [settledMode, userId]); // eslint-disable-line react-hooks/exhaustive-deps

  // LIVE POP-UP (owner, 2026-10-31): the tap never holds them in front of their own
  // live. Chrome's quiet mode only shows a small crossed bell in the address bar and
  // waits, which left a seller staring at "Turning on..." So the tap starts the
  // request (it must start inside the tap, or the browser will not ask), closes the
  // pop-up at once, and the result arrives later as a toast.
  const turnOnAndClose = () => {
    log('tapped');
    const attempt = push.enable();
    finish();
    reportAlertsResult(attempt, log);
  };

  // REQUIRED SCREEN: the tap starts the request and the screen WAITS for the answer.
  // Blocked: the browser never asks again, so the same button re-reads the setting
  // (a reload, which is what Chrome needs after an unblock).
  const turnOnAndWait = async () => {
    log('tapped');
    if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
      log('reload');
      window.location.reload();
      return;
    }
    setNote(null);
    setWaiting(true);
    setSlow(false);
    const slowTimer = setTimeout(() => { setSlow(true); log('slow'); }, SLOW_MS);
    let r;
    try { r = await push.enable(); } catch { r = { ok: false, reason: 'error' }; }
    clearTimeout(slowTimer);
    setWaiting(false);
    setSlow(false);
    log('result', { value: resultWord(r) });
    if (r?.ok) { log('allowed'); setTurnedOn(true); return; }
    if (r?.reason === 'denied') return; // the screen moves to the unblock steps
    if (r?.reason === 'dismissed') { setNote('dismissed'); return; }
    if (r?.reason === 'ios_needs_install' || r?.reason === 'unsupported') return;
    setFails((n) => n + 1);
    setNote('failed');
  };

  // iPhone: the button checks again. Inside Safari it cannot become the home-screen
  // app, so it says where to go; in the installed app it asks for real.
  const iosCheckAgain = () => {
    log('recheck');
    if (isStandalone()) turnOnAndWait();
    else setNote('iosStill');
  };

  const appUrl = `${window.location.origin}/login`;
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(appUrl); setCopied(true); } catch { setCopied(false); }
  };
  // Android in-app browsers honour an intent link straight into Chrome.
  const chromeIntent = `intent://${window.location.host}/login#Intent;scheme=https;package=com.android.chrome;end`;

  // A supported browser still checking whether this device is already on.
  if (!overlay && mode === 'ask' && !push.checked && !waitedOut) {
    return <Shell overlay={overlay} onCancel={cancel}><p style={S.sub}>{tr("leadAlerts.checkingThisDevice")}</p></Shell>;
  }

  // Our side failed twice: the one button lets them through (never trap on our bug).
  const ourFailure = required && fails >= 2;

  const notes = required && (
    <>
      {waiting && !slow && <p style={S.note}>{tr("leadAlerts.waiting")}</p>}
      {slow && <p style={S.note}>{tr("leadAlerts.slowHint")}</p>}
      {!waiting && note === 'dismissed' && <p style={S.warn}>{tr("leadAlerts.dismissedNote")}</p>}
      {!waiting && note === 'failed' && <p style={S.warn}>{tr(ourFailure ? "leadAlerts.failedTwice" : "leadAlerts.failedNote")}</p>}
      {note === 'iosStill' && <p style={S.warn}>{tr("leadAlerts.iosStill")}</p>}
    </>
  );

  return (
    <Shell overlay={overlay} onCancel={cancel}>
      <div style={S.ring}>{mode === 'on' ? <Check size={26} color="#16a34a" /> : <Bell size={26} color="#dc2626" />}</div>
      <p style={S.eyebrow}>{eyebrow}</p>
      <h1 style={S.title}>{mode === 'on' ? tr("leadAlerts.alertsAreOn") : title}</h1>

      {mode === 'on' && <p style={S.sub}>{tr("leadAlerts.aBuyerSMessageBooking")}</p>}

      {mode === 'ask' && (
        <>
          <p style={S.sub}>
            {intro || tr(required ? "leadAlerts.requiredIntro" : "leadAlerts.buyersMoveOnFastTurn")}
          </p>
          {!required && (
            <button type="button" style={S.btn} onClick={turnOnAndClose}>
              <Bell size={16} /> {tr("leadAlerts.turnOnAlerts")}
            </button>
          )}
          {required && !ourFailure && (
            <button type="button" style={{ ...S.btn, opacity: waiting && !slow ? 0.7 : 1 }} disabled={waiting && !slow} onClick={turnOnAndWait}>
              <Bell size={16} /> {tr("leadAlerts.turnOnAlerts")}
            </button>
          )}
          {ourFailure && (
            <button type="button" style={S.btn} onClick={() => skip('our_error')}>{tr("leadAlerts.continue")}</button>
          )}
          {notes}
        </>
      )}

      {mode === 'inapp' && (
        <>
          <p style={S.sub}>
            {tr("leadAlerts.youAreInside")} {inAppName() || tr("leadAlerts.anApp")}{tr("leadAlerts.sBuiltInBrowserAnd")} {isIOS() ? tr("leadAlerts.safari") : tr("leadAlerts.chrome")} {tr("leadAlerts.andSignInWithThe")}
          </p>
          {isAndroid() ? (
            <a href={chromeIntent} onClick={() => log('open_chrome')} style={{ ...S.btn, textDecoration: 'none' }}><ExternalLink size={16} /> {tr("leadAlerts.openInChrome")}</a>
          ) : (
            <p style={S.steps}>{tr("leadAlerts.tapThe")} <b>···</b> {tr("leadAlerts.menuAtTheTopThen")} <b>{tr("leadAlerts.openInBrowser")}</b>{tr("leadAlerts.thenAddItToYour")}</p>
          )}
          {/* iPhone: copying the link is the one button on the required screen. */}
          {(!required || !isAndroid()) && (
            <button type="button" style={required ? S.btn : S.ghost} onClick={copyLink}><Copy size={14} /> {copied ? tr("leadAlerts.linkCopied") : tr("leadAlerts.copyTheLink")}</button>
          )}
          {required && copied && <p style={S.note}>{tr("leadAlerts.copiedPaste")}</p>}
          {!required && <button type="button" style={S.skip} onClick={() => skip()}>{tr("leadAlerts.continueHereForNow")}</button>}
        </>
      )}

      {mode === 'ios' && (
        <>
          <p style={S.sub}>{tr("leadAlerts.onIphoneAppleOnlySends")}</p>
          <ol style={S.list}>
            {/* iPhone Chrome keeps its Share button in the address bar at the top,
                Safari at the bottom (PUSH-INSTALL-GAPS, 2026-12-21). */}
            <li>{tr("leadAlerts.tap")} <b>{tr("leadAlerts.share")}</b> {isIOSChrome() ? tr("leadAlerts.theSquareWithTheArrowChrome") : tr("leadAlerts.theSquareWithTheArrow")}</li>
            <li>{tr("leadAlerts.tap")} <b>{tr("leadAlerts.addToHomeScreen")}</b>{tr("leadAlerts.then")} <b>{tr("leadAlerts.add")}</b>.</li>
            <li>{tr("leadAlerts.openTheAppFromYour")} <b>{tr("leadAlerts.turnOnAlerts")}</b>.</li>
          </ol>
          {required
            ? <button type="button" style={S.btn} onClick={iosCheckAgain}>{tr("leadAlerts.checkAgain")}</button>
            : <button type="button" style={S.skip} onClick={() => skip()}>{tr("leadAlerts.iWillDoItNow")}</button>}
          {notes}
        </>
      )}

      {mode === 'unsupported' && (
        <>
          <p style={S.sub}>{tr(required ? "leadAlerts.unsupportedRequired" : "leadAlerts.thisBrowserCannotReceiveAlerts")}</p>
          {required ? (
            <button type="button" style={S.btn} onClick={() => skip()}>{tr("leadAlerts.continue")}</button>
          ) : (
            <>
              <button type="button" style={S.ghost} onClick={copyLink}><Copy size={14} /> {copied ? tr("leadAlerts.linkCopied") : tr("leadAlerts.copyTheLink")}</button>
              <button type="button" style={S.skip} onClick={() => skip()}>{tr("leadAlerts.continueForNow")}</button>
            </>
          )}
        </>
      )}

      {mode === 'denied' && (
        <>
          <p style={S.sub}>{tr("leadAlerts.alertsAreBlockedForThis2")}</p>
          <ol style={S.list}>
            <li>{tr("leadAlerts.tapTheIconLeftOf")}</li>
            <li>{tr("leadAlerts.open")} <b>{tr("leadAlerts.permissions")}</b> {tr("leadAlerts.or")} <b>{tr("leadAlerts.siteSettings")}</b>{tr("leadAlerts.set")} <b>{tr("leadAlerts.notifications")}</b> {tr("leadAlerts.to")} <b>{tr("leadAlerts.allow")}</b>.</li>
            <li>{required ? tr("leadAlerts.deniedStep3") : tr("leadAlerts.reloadThisPage")}</li>
          </ol>
          {required ? (
            <button type="button" style={S.btn} onClick={turnOnAndWait}>{tr("leadAlerts.checkAgain")}</button>
          ) : (
            <>
              <button type="button" style={S.ghost} onClick={() => { log('reload'); window.location.reload(); }}>{tr("leadAlerts.iUnblockedItReload")}</button>
              <button type="button" style={S.skip} onClick={() => skip()}>{tr("leadAlerts.continueWeWillEmailYou")}</button>
            </>
          )}
          {notes}
        </>
      )}
    </Shell>
  );
}

function Shell({ children, overlay, onCancel }) {
  const { t: tr } = useTranslation();
  if (!overlay) {
    return (
      <div style={S.root}>
        <div style={S.card}>{children}</div>
      </div>
    );
  }
  return createPortal(
    <div style={S.overlay} role="dialog" aria-modal="true">
      <button type="button" aria-label={tr("leadAlerts.close")} style={S.close} onClick={onCancel}>×</button>
      <div style={S.card}>{children}</div>
    </div>,
    document.body,
  );
}

const S = {
  // ALERTS-GATE (owner rule, 2026-12-20): no tint anywhere. White surfaces, colour only on
  // borders; the one action button is solid red because the owner asked for a red button.
  root: { minHeight: '100vh', background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px 20px', fontFamily: "var(--xd-font-body, 'Outfit', system-ui, sans-serif)", boxSizing: 'border-box' },
  overlay: { position: 'fixed', inset: 0, zIndex: 10050, background: '#FFFFFF', overflowY: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '56px 20px 32px', fontFamily: "var(--xd-font-body, 'Outfit', system-ui, sans-serif)", boxSizing: 'border-box' },
  close: { position: 'absolute', top: 12, right: 12, width: 40, height: 40, borderRadius: 10, border: '1px solid #D1D5DB', background: '#FFFFFF', color: '#111827', fontSize: 24, lineHeight: 1, cursor: 'pointer' },
  card: { width: 'min(420px, 100%)', textAlign: 'center' },
  ring: { width: 64, height: 64, borderRadius: '50%', background: '#FFFFFF', border: '1.5px solid #DC2626', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 22px' },
  eyebrow: { fontSize: 10, letterSpacing: '3px', textTransform: 'uppercase', color: '#DC2626', fontWeight: 600, margin: '0 0 8px' },
  title: { fontFamily: "'Bebas Neue', sans-serif", fontSize: 'clamp(38px, 9vw, 52px)', letterSpacing: 2, color: '#111827', lineHeight: 1.05, margin: '0 0 14px', fontWeight: 400 },
  sub: { fontSize: 14, color: '#4B5563', lineHeight: 1.6, margin: '0 0 22px' },
  steps: { fontSize: 13, color: '#4B5563', lineHeight: 1.6, margin: '0 0 14px' },
  list: { textAlign: 'left', fontSize: 13, color: '#374151', lineHeight: 1.7, margin: '0 0 22px', paddingLeft: 20 },
  btn: { width: '100%', height: 52, background: '#DC2626', border: 'none', borderRadius: 10, color: '#FFFFFF', fontSize: 15, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontFamily: 'inherit', boxSizing: 'border-box' },
  ghost: { width: '100%', height: 46, marginTop: 10, background: '#FFFFFF', border: '1px solid #D1D5DB', borderRadius: 10, color: '#111827', fontSize: 13, fontWeight: 500, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontFamily: 'inherit' },
  skip: { marginTop: 16, background: 'none', border: 'none', color: '#6B7280', fontSize: 12, cursor: 'pointer', textDecoration: 'underline', fontFamily: 'inherit' },
  note: { fontSize: 13, color: '#4B5563', margin: '14px 0 0', lineHeight: 1.5 },
  warn: { fontSize: 13, color: '#B91C1C', margin: '14px 0 0', lineHeight: 1.5 },
};
