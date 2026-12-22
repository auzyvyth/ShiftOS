import { useCallback, useEffect, useState } from 'react';
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from '../supabaseClient';

/*
 * Web push subscribe/unsubscribe for any logged-in account (dealer, salesman
 * lite/premium, linked salesman, manager, admin — it only needs a user id).
 *
 * Plain version: this is what asks the browser for notification permission and
 * registers the device with Google/Apple's push service, then stores the result
 * in `push_subscriptions` so the server can push to it later. It is NOT the same
 * as the in-tab `new Notification()` code in SalesmanLite.jsx:849 — that only
 * works while the tab is open. This one works with the app closed.
 *
 * The sending half already existed: `supabase/functions/send-push/index.ts`.
 *
 * TWO PIECES OF STATE, NOT ONE. A device is really subscribed only when BOTH
 * are true: the browser holds a subscription, AND `push_subscriptions` has a row
 * for that exact endpoint. They fall out of sync in both directions, and each
 * direction was its own bug:
 *   - browser drops its subscription (rotation, eviction) -> the stored row goes
 *     dead and the toggle reads OFF, so the user re-enables by hand every day and
 *     leaves a trail of orphan rows. Fixed by healPushSubscription() below plus
 *     the `pushsubscriptionchange` handler in public/push-sw.js.
 *   - the row is deleted server-side (send-push prunes on a 410) while the
 *     browser subscription lives on -> the toggle showed a green "On" badge for a
 *     device the server could no longer reach, with no way out but off-then-on.
 * So `subscribed` is now checked against the database, never the browser alone.
 *
 * WHICH SUPABASE CLIENT. Everything here takes an optional `client` and defaults
 * to the main one. The /platform console runs on an ISOLATED auth client
 * (src/lib/platformClient.js, its own storageKey) so a dealer login in another
 * tab can't evict the superadmin session — which means the main client's
 * auth.uid() is NOT the superadmin. push_subscriptions is RLS'd on
 * `auth.uid() = user_id`, so writing the platform admin's device through the
 * main client would be silently rejected, and the test push would fire as
 * whoever the main client is logged in as. The console passes platformClient.
 */

// Public half of the VAPID keypair. Public by design — it ships in the bundle.
// PERMANENT: every subscription is bound to the key it was created with, so
// changing this value silently kills every existing subscription. See CLAUDE.md.
const VAPID_PUBLIC_KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY || '').trim();

// Mirrors of the two constants in public/push-sw.js. The worker cannot read Vite
// env vars or import app modules, so the app leaves it what it needs here.
const PUSH_CFG_CACHE = 'shiftos-push-config';
const PUSH_CFG_URL = '/__shiftos-push-config';

// The browser wants the key as raw bytes, not the base64url string we store.
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) output[i] = raw.charCodeAt(i);
  return output;
}

// iOS refuses web push in a normal Safari tab — the PWA must be installed to the
// home screen first (16.4+). Worth detecting so the UI can say that instead of
// showing a toggle that can never succeed.
export function isStandalone() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

export function isIOS() {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

// The browser built into Threads / Instagram / Facebook / TikTok / Messenger /
// LINE. Web push does not exist inside them (no service worker push on Android
// webviews, nothing at all on iOS), and ad and post clicks land exactly there.
// The UI uses this to say "open it in Chrome / Safari" instead of a button that
// can never work. One shared list in utils/inAppBrowser.js (it was a second,
// different copy here, and neither knew Threads).
export { isInAppBrowser } from '../utils/inAppBrowser';

export function isAndroid() {
  if (typeof navigator === 'undefined') return false;
  return /android/i.test(navigator.userAgent || '');
}

function pushSupported() {
  return typeof window !== 'undefined'
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window;
}

// Hand the service worker what it needs to re-register this device on its own
// after the browser rotates the subscription. Best-effort: if the Cache API is
// unavailable the app still works, it just loses the while-closed repair.
async function writeSwConfig(endpoint) {
  try {
    const cache = await caches.open(PUSH_CFG_CACHE);
    await cache.put(PUSH_CFG_URL, new Response(JSON.stringify({
      vapidKey: VAPID_PUBLIC_KEY,
      supabaseUrl: SUPABASE_URL,
      anonKey: SUPABASE_ANON_KEY,
      endpoint,
    }), { headers: { 'Content-Type': 'application/json' } }));
  } catch { /* cache unavailable — non-fatal */ }
}

async function clearSwConfig() {
  try {
    const cache = await caches.open(PUSH_CFG_CACHE);
    await cache.delete(PUSH_CFG_URL);
  } catch { /* nothing to clear */ }
}

// Store the device against the account. Returns true only when the row is
// actually written — a subscription the server never stored can never be pushed
// to, so reporting success on a failed write would be a lie the user pays for.
// Goes through push_register_device rather than a client upsert, because a
// device has to be able to change hands. push_subscriptions is now UNIQUE on
// ENDPOINT (one physical browser, one account), and the RLS policy is
// `auth.uid() = user_id` for every command — so the UPDATE half of an upsert is
// checked against the row that is ALREADY there. User B upserting onto a phone
// user A once used is rejected outright, and B could never turn notifications
// on. The RPC drops the stale row and claims the endpoint in one statement,
// still writing user_id from auth.uid() and never from anything the caller says.
async function saveSubscription(userId, sub, client = supabase) {
  const { data, error } = await client.rpc('push_register_device', {
    p_subscription: sub.toJSON(),
  });

  if (error || data !== true) {
    console.error('usePushNotifications save:', error || 'push_register_device declined');
    return false;
  }
  await writeSwConfig(sub.endpoint);
  return true;
}

// The silent repair below used to re-save the device on EVERY app open:
// push_register_device deletes and re-inserts the row each time (191 calls in
// two days, ~0.6s each, all disk writes). Now it saves at most once a day per
// account + endpoint on this device. A new endpoint, a new account or a
// sign-out (which drops the row, see forgetPushDevice) always saves again.
const PUSH_SAVED_PREFIX = 'xd_push_saved_';
const SAVE_EVERY_MS = 24 * 60 * 60 * 1000;
function savedRecently(userId, endpoint) {
  try {
    const v = JSON.parse(localStorage.getItem(PUSH_SAVED_PREFIX + userId) || 'null');
    return Boolean(v && v.e === endpoint && Date.now() - v.t < SAVE_EVERY_MS);
  } catch { return false; }
}
function markSaved(userId, endpoint) {
  try { localStorage.setItem(PUSH_SAVED_PREFIX + userId, JSON.stringify({ e: endpoint, t: Date.now() })); } catch { /* non-fatal */ }
}
function clearSavedMarks() {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(PUSH_SAVED_PREFIX)).forEach((k) => localStorage.removeItem(k));
  } catch { /* non-fatal */ }
}

// Drops this browser's row at sign-out. Called with no session left, which is
// why it cannot be a plain delete: auth.uid() is null by then and RLS would
// reject it. The endpoint is the credential and only this browser holds it.
//
// The browser's own pushManager subscription is deliberately LEFT ALONE. It
// costs nothing while no row points at it, and it means the next person to sign
// in on this device is re-registered silently by healPushSubscription instead of
// having to mint a fresh endpoint.
export async function forgetPushDevice(client = supabase) {
  if (!pushSupported()) return false;
  // The row is about to go, so the next sign-in on this device must save again.
  clearSavedMarks();
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return false;
    const { data } = await client.rpc('push_forget_device', { p_endpoint: sub.endpoint });
    return data === true;
  } catch {
    return false;
  }
}

/*
 * Silent repair, run on every app open for any logged-in user — see
 * src/hooks/usePushHeal.js.
 *
 * NEVER prompts. It only acts when this device already granted permission, and
 * Chrome remembers that grant even after it has thrown the subscription itself
 * away. That is the whole trick: re-subscribing needs no tap from the user, so
 * the "turn it on again every morning" chore disappears.
 */
export async function healPushSubscription(userId, client = supabase) {
  if (!pushSupported() || !VAPID_PUBLIC_KEY || !userId) return { status: 'skipped' };
  if (Notification.permission !== 'granted') return { status: 'not_granted' };
  if (isIOS() && !isStandalone()) return { status: 'ios_needs_install' };

  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    }));
    if (savedRecently(userId, sub.endpoint)) return { status: 'ok', endpoint: sub.endpoint };
    const saved = await saveSubscription(userId, sub, client);
    if (saved) markSaved(userId, sub.endpoint);
    return saved ? { status: 'ok', endpoint: sub.endpoint } : { status: 'save_failed' };
  } catch (err) {
    console.error('healPushSubscription:', err);
    return { status: 'error' };
  }
}

// Per-account "was on last time" hint (see `subscribed` below). Holds a user id
// and a 1/0, nothing else. Wrapped: storage can throw in private mode.
const PUSH_HINT_PREFIX = 'xd_push_on_';
function readPushHint(userId) {
  if (!userId || !pushSupported() || Notification.permission !== 'granted') return false;
  try { return localStorage.getItem(PUSH_HINT_PREFIX + userId) === '1'; } catch { return false; }
}
function writePushHint(userId, on) {
  if (!userId) return;
  try { localStorage.setItem(PUSH_HINT_PREFIX + userId, on ? '1' : '0'); } catch { /* non-fatal */ }
}

export function usePushNotifications(userId, client = supabase) {
  const supported = pushSupported();

  // Separate from `supported` on purpose: the browser can be perfectly capable
  // while the deploy is missing VITE_VAPID_PUBLIC_KEY. Those need different
  // messages — "your browser can't" vs "we haven't finished setting this up".
  const configured = VAPID_PUBLIC_KEY.length > 0;

  const [permission, setPermission] = useState(() => (supported ? Notification.permission : 'unsupported'));
  // The last answer for this account on this device, so a seller who is already
  // on does not watch the "turn on notifications" strip flash for the second or
  // two the real check below takes. Only a HINT: sync() always re-checks and
  // overwrites it, and it is ignored once the browser permission is not granted.
  const [subscribed, setSubscribedState] = useState(() => readPushHint(userId));
  // False until the first real check settles. Prompts render nothing before
  // that, so a stale "off" can never flash either (PushPromptStrip).
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const setSubscribed = useCallback((on) => {
    setSubscribedState(on);
    writePushHint(userId, on);
  }, [userId]);

  // Reflect what is ACTUALLY true — browser subscription and stored row must
  // agree — so the toggle opens in the right position and never claims to be on
  // for a device the server cannot reach.
  const sync = useCallback(async () => {
    if (!supported) return false;
    try {
      setPermission(Notification.permission);
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (!sub || !userId) { setSubscribed(false); return false; }

      const { data, error } = await client
        .from('push_subscriptions')
        .select('id')
        .eq('user_id', userId)
        .eq('endpoint', sub.endpoint)
        .maybeSingle();

      const ok = Boolean(data) && !error;
      // A failed read is not an answer: keep the last known state rather than
      // flashing the prompt at someone whose device is fine.
      if (!error) setSubscribed(ok);
      return ok;
    } catch {
      return false;
    } finally {
      if (userId) setChecked(true);
    }
  }, [supported, userId, client, setSubscribed]);

  // A different account on this device: start from that account's own hint.
  useEffect(() => {
    setSubscribedState(readPushHint(userId));
    setChecked(false);
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    // Repair before reading. The app-wide heal may not have run yet (or may have
    // raced this mount), and a Settings page that shows OFF for a device it could
    // have fixed itself is the bug this whole file is about.
    healPushSubscription(userId, client).then(async () => {
      if (cancelled) return;
      const ok = await sync();
      // The once-a-day skip trusted a row the server no longer has (a dead
      // endpoint cleaned up by send-push, or another account claimed this
      // device): forget the mark and save for real.
      if (!ok && !cancelled && supported && Notification.permission === 'granted') {
        try { localStorage.removeItem(PUSH_SAVED_PREFIX + userId); } catch { /* non-fatal */ }
        await healPushSubscription(userId, client);
        if (!cancelled) sync();
      }
    });
    return () => { cancelled = true; };
  }, [userId, client, sync]);

  const enable = useCallback(async () => {
    if (!supported) return { ok: false, reason: 'unsupported' };
    if (!configured) return { ok: false, reason: 'not_configured' };
    if (!userId) return { ok: false, reason: 'no_user' };
    if (isIOS() && !isStandalone()) return { ok: false, reason: 'ios_needs_install' };

    setBusy(true);
    try {
      // Must run inside the click that called this — browsers reject a
      // permission prompt that isn't tied to a user gesture.
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== 'granted') return { ok: false, reason: result === 'denied' ? 'denied' : 'dismissed' };

      const reg = await navigator.serviceWorker.ready;
      // Reuse an existing subscription if the browser already has one for this
      // key; subscribing twice on one registration throws.
      const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      }));

      if (!(await saveSubscription(userId, sub, client))) return { ok: false, reason: 'save_failed' };

      setSubscribed(true);
      return { ok: true };
    } catch (err) {
      console.error('usePushNotifications enable:', err);
      return { ok: false, reason: 'error' };
    } finally {
      setBusy(false);
    }
  }, [supported, configured, userId, client, setSubscribed]);

  const disable = useCallback(async () => {
    if (!supported || !userId) return { ok: false, reason: 'unsupported' };
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await client.from('push_subscriptions').delete()
          .eq('user_id', userId).eq('endpoint', sub.endpoint);
        await sub.unsubscribe();
      }
      // Otherwise the service worker's rotation handler would helpfully
      // re-register the device the user just switched off.
      await clearSwConfig();
      setSubscribed(false);
      return { ok: true };
    } catch (err) {
      console.error('usePushNotifications disable:', err);
      return { ok: false, reason: 'error' };
    } finally {
      setBusy(false);
    }
  }, [supported, userId, client, setSubscribed]);

  // Round-trips a real push through the push service, so it proves delivery end
  // to end rather than just that the row saved. send-push forces a logged-in
  // caller to target only themselves, so this cannot notify anyone else.
  const sendTest = useCallback(async () => {
    if (!subscribed) return { ok: false, reason: 'not_subscribed' };
    setBusy(true);
    try {
      const { data: { session } } = await client.auth.getSession();
      const { data, error } = await client.functions.invoke('send-push', {
        body: {
          title: 'DrevoOS notifications are on',
          body: 'This is a test. Real alerts will arrive here even with the app closed.',
          url: '/',
          tag: 'push-test',
        },
        headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
      });
      if (error || data?.error) {
        console.error('usePushNotifications sendTest:', error || data.error);
        return { ok: false, reason: 'send_failed' };
      }
      if (!data?.sent) {
        // send-push prunes the row on a 410, so a device that has just gone
        // stale reports zero here. Re-read state so the toggle stops claiming
        // to be on instead of leaving the user to guess.
        await sync();
        return { ok: false, reason: 'no_devices' };
      }
      return { ok: true, sent: data.sent };
    } catch (err) {
      console.error('usePushNotifications sendTest:', err);
      return { ok: false, reason: 'error' };
    } finally {
      setBusy(false);
    }
  }, [subscribed, sync, client]);

  // ALERTS-GATE (2026-12-21): the required alerts screen (LeadAlertsStep) calls this when the
  // browser's permission changes while the screen is open (a seller who unblocked alerts in site
  // settings, or tapped Chrome's small bell). Permission already granted needs no tap, so the
  // silent repair subscribes and saves the device, then the real check reads it back.
  const recheck = useCallback(async () => {
    if (!supported) return false;
    setPermission(Notification.permission);
    await healPushSubscription(userId, client);
    return sync();
  }, [supported, userId, client, sync]);

  return { supported, configured, permission, subscribed, checked, busy, enable, disable, sendTest, recheck };
}

export default usePushNotifications;
