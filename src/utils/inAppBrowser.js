// IN-APP BROWSERS: one place that says which app a page is open inside.
//
// Why this file exists (PUSH-INSTALL-GAPS, 2026-12-21): the same question,
// "are we inside an app's own browser?", had two different answers in two
// files (utils/installPrompt.js and hooks/usePushNotifications.js), and
// NEITHER knew Threads. Threads' browser calls itself "Barcelona" (its code
// name, see utils/detectChannel.js). A seller who signed up from a Threads
// post was shown Safari's add-to-home-screen steps, which cannot work there,
// and never got the app or alerts.
//
// Two questions, two answers, on purpose:
//
// 1. isInAppBrowser(): can this page be installed or receive push? No app's
//    own browser can do either. Used by the install card (components/
//    InstallPrompt.jsx), the lead alerts screen (components/onboarding/
//    LeadAlertsStep.jsx) and the push hook (hooks/usePushNotifications.js).
//    Includes Threads.
//
// 2. isGoogleBlockedBrowser(): will Google refuse to sign someone in here?
//    Used by the sign-up and login pages to hide "Continue with Google" and by
//    the for-salesmen page to swap sign-up buttons for WhatsApp. Threads is
//    deliberately NOT in this list: a seller signed up with Google from inside
//    Threads on 18 Dec 2026, so blocking it there would turn away sign-ups
//    that work today. This list is exactly the old installPrompt.js list, so
//    sign-in behaviour does not change.
//
// Keep app names here in sync with utils/detectChannel.js when a new app shows up.

// Apps whose browser Google refuses to sign anyone in from (Error 403:
// disallowed_useragent). "; wv)" is Android's generic embedded browser.
const GOOGLE_BLOCKED_UA = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|TikTok|musical_ly|Bytedance|; wv\)/i;

// Every app browser we know of: the list above, plus the extra Facebook and
// Messenger markers the push hook had, plus Threads.
const IN_APP_UA = /FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|MicroMessenger|TikTok|musical_ly|Bytedance|Barcelona|; wv\)/i;

function ua() {
  return typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
}

// True inside any app's own browser (Threads, Instagram, Facebook, Messenger,
// TikTok, LINE, WeChat, Android webviews). Nothing can be installed or pushed here.
export function isInAppBrowser() {
  return IN_APP_UA.test(ua());
}

// True where Google sign-in is refused. Narrower than isInAppBrowser (no Threads).
export function isGoogleBlockedBrowser() {
  return GOOGLE_BLOCKED_UA.test(ua());
}

// The app's name for the screen that says "you are inside <app>", or null when
// it is some other app browser (the screen then says "an app").
// Threads first: its browser can also carry Instagram or Facebook markers.
export function inAppName() {
  const s = ua();
  if (/Barcelona/i.test(s)) return 'Threads';
  if (/Instagram/i.test(s)) return 'Instagram';
  if (/TikTok|musical_ly|Bytedance/i.test(s)) return 'TikTok';
  if (/Messenger/i.test(s)) return 'Messenger';
  if (/FBAN|FBAV|FB_IAB/i.test(s)) return 'Facebook';
  return null;
}
