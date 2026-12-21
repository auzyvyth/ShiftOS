// LEAD-ALERTS-LOG (PUSH-INSTALL-GAPS, owner 2026-12-21): what each seller did on
// the "turn on lead alerts" screen (components/onboarding/LeadAlertsStep.jsx),
// so "why didn't they turn alerts on?" has an answer instead of a guess.
//
// Where it is kept: on the seller's own account, profiles.starter_tasks.news_log,
// the same place every feature pop-up already stamps (logNewsStep in
// components/news/newsSeen.js). No new table or column, so no migration.
// Read in Console > Marketplace > Pop-ups ("Lead alerts", src/utils/newsFunnel.js),
// or in SQL: starter_tasks -> 'news_log' -> 'lead_alerts'.
//
// Two keys, because the same screen opens in two places:
//   lead_alerts      = the last step of sign-up (pages/SalesmanOnboarding.jsx)
//   lead_alerts_live = the pop-up in front of Live (pages/SalesmanProfilePage.jsx)
//
// What gets stamped (first time only unless noted):
//   shown     when the screen first had something to show
//   device    which phone and browser (value, see deviceKind below)
//   mode      what the screen offered: ask / ios / inapp / denied / unsupported / on (value)
//   tapped    pressed "Turn on alerts"
//   allowed   the browser said yes and the device was saved
//   result    the last answer: allowed / blocked / dismissed / save_failed / error / ... (value)
//   slow      15 s passed with no answer (usually Chrome's small bell prompt)
//   skipped   which screen they continued past without alerts (value). On the required
//             screen (ALERTS-GATE) only 'unsupported' or 'our_error' can appear.
//   closed    closed the Live pop-up without turning alerts on
//   gate      'dashboard' when the required screen opened over the dashboard (value,
//             components/onboarding/SellerAlertsGate.jsx), not at the end of signup
//   recheck   pressed "Check again" on the iPhone add-to-home-screen steps
//   open_chrome  pressed "Open in Chrome" inside an Android app browser
//   reload    pressed the button while alerts were still blocked (the page reloads)
// Nothing about buyers, and no browser data beyond the device kind.

import { logNewsStep } from '../components/news/newsSeen';
import { inAppName, isInAppBrowser } from './inAppBrowser';
import { isIOSChrome, isIOSSafari, isStandalone } from './installPrompt';

// A short device word for the console. Order matters: an app's own browser
// first (it also says iPhone or Android), then the home-screen app, then the browser.
export function deviceKind() {
  if (typeof navigator === 'undefined') return 'unknown';
  const ua = navigator.userAgent || '';
  if (isInAppBrowser()) return (inAppName() || 'in_app').toLowerCase();
  const iphone = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  if (iphone) {
    if (isStandalone()) return 'iphone_app';
    if (isIOSSafari()) return 'iphone_safari';
    if (isIOSChrome()) return 'iphone_chrome';
    return 'iphone_other';
  }
  if (android) {
    if (isStandalone()) return 'android_app';
    // Samsung Internet, Opera and Edge also say "Chrome", so test them first.
    if (/SamsungBrowser|OPR\/|EdgA\//i.test(ua)) return 'android_other';
    return /Chrome\//i.test(ua) ? 'android_chrome' : 'android_other';
  }
  return 'desktop';
}

// The words enable() in hooks/usePushNotifications.js returns, as one result word.
export function resultWord(r) {
  if (r?.ok) return 'allowed';
  if (r?.reason === 'denied') return 'blocked';
  return r?.reason || 'error';
}

// One stamp. Never throws and never blocks the screen: a lost stamp only undercounts.
export function logAlerts(uid, live, step, opts) {
  return logNewsStep(uid, live ? 'lead_alerts_live' : 'lead_alerts', step, opts);
}
