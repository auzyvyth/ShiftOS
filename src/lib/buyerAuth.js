import { supabase } from '../supabaseClient';
import { trackEvent } from '../utils/analytics';
import { choseToSell, SELLER_STUB_COLUMNS } from '../utils/sellerStub';

// Buyer vs seller is stored as profiles.role. A buyer gets a lightweight profiles
// row with role='buyer'; sellers have a business role (dealer/salesman/…). These
// helpers let the login + OAuth-callback flows tag and materialise buyer accounts
// so the post-auth router can tell an intentional buyer from a half-finished seller.


// AUTH-HOP (2026-12-20). These flags used to live in sessionStorage only, which belongs to ONE
// tab. An email link opens a NEW tab, and on Android Gmail opens it in its own Chrome tab, so the
// flags were gone on arrival: the buyer landed on /account instead of back on the Find me form,
// and the consent tick was lost. Each flag is now written to BOTH stores; the localStorage copy
// carries a time and is ignored after HOP_TTL_MS, and reading clears both.
// Connects to: AuthCallbackPage.jsx (reads), BuyerAuthPage.jsx + FindMePage.jsx (write).
const HOP_TTL_MS = 60 * 60 * 1000;
function hopSet(key, value) {
  try { sessionStorage.setItem(key, value); } catch { /* ignore */ }
  try { localStorage.setItem(key, JSON.stringify({ v: value, at: Date.now() })); } catch { /* ignore */ }
}
function hopGet(key) {
  try { const v = sessionStorage.getItem(key); if (v) return v; } catch { /* ignore */ }
  try {
    const d = JSON.parse(localStorage.getItem(key) || 'null');
    if (d && typeof d.v === 'string' && Date.now() - d.at < HOP_TTL_MS) return d.v;
  } catch { /* ignore */ }
  return null;
}
function hopClear(key) {
  try { sessionStorage.removeItem(key); } catch { /* ignore */ }
  try { localStorage.removeItem(key); } catch { /* ignore */ }
}

const INTENT_KEY = 'auth_intent';
const CONSENT_KEY = 'auth_pdpa_consent';

export function markBuyerIntent() {
  hopSet(INTENT_KEY, 'buyer');
}

// Read-and-clear. Returns true if the pending auth was started as a buyer.
export function consumeBuyerIntent() {
  try {
    const v = hopGet(INTENT_KEY);
    hopClear(INTENT_KEY);
    return v === 'buyer';
  } catch { return false; }
}

// PDPA consent has to survive the OAuth/magic-link round trip: the user ticks the
// box on our page, then leaves for Google and comes back to /auth/callback, where
// the profile row is actually created. Same read-and-clear shape as the intent flag.
// Only ever set this from a surface that genuinely showed the consent text.
export function markBuyerConsent() {
  hopSet(CONSENT_KEY, '1');
}

export function consumeBuyerConsent() {
  try {
    const v = hopGet(CONSENT_KEY);
    hopClear(CONSENT_KEY);
    return v === '1';
  } catch { return false; }
}

// Ensure the signed-in user has a buyer profile. Used by every buyer entry
// (buyer login/signup + OAuth callback). Three cases:
//   1. No profile row     -> create one with role='buyer'.
//   2. A fresh dealer stub -> the handle_new_user trigger stamps role='dealer' by
//      default; if this account was never actually set up as a dealer (no
//      subdomain, onboarding not complete) and the user came through a buyer
//      entry, correct it to 'buyer' so a shopper can never reach a dealer panel.
//   3. A real, set-up account -> never touched (returns its existing role).
//   4. Someone part-way through seller sign-up -> never touched either (utils/sellerStub.js),
//      unless they say themselves that they only came to buy: { switchToBuyer: true } (PlansPage).
// RLS (users_upsert_own_profile_no_escalation) allows a user to set their own
// role to anything except 'superadmin', so this self-correction is permitted.
// Returns the effective role.

// Pull the display name + avatar Google (or any OAuth provider) hands back on
// the auth user's metadata, so a buyer's profile carries their real name instead
// of just an email. Returns only the keys that actually have a value.
function identityFromMeta(user) {
  const m = user?.user_metadata || {};
  const out = {};
  const name = (m.full_name || m.name || '').toString().trim();
  const avatar = (m.avatar_url || m.picture || '').toString().trim();
  if (name) out.full_name = name.slice(0, 100);
  if (avatar) out.avatar_url = avatar;
  return out;
}

// PDPA 2010 requires the consent to be recorded, not just collected. The buyer auth
// page has always required a consent tick before signup, but nothing wrote it to the
// profile, so every buyer account read as "no consent given" and there was no evidence
// we could show. Pass { consent: true } ONLY from a path where the user actually
// agreed — never default it on, or the column becomes a fabricated compliance record.
function consentPatch(consent) {
  return consent ? { pdpa_consent: true, pdpa_consent_at: new Date().toISOString() } : {};
}

// THROWS when the read or a write fails. It used to ignore every error and
// report 'buyer' anyway, so a rejected insert sent someone to /account with no
// buyer profile (or with the trigger's dealer stub still in place) and nothing
// on screen said why. Every caller catches and shows it.
export async function ensureBuyerProfile(user, { consent = false, switchToBuyer = false } = {}) {
  if (!user?.id) return null;
  const { data: existing, error: readError } = await supabase
    .from('profiles')
    .select(`id, role, subdomain, onboarding_complete, full_name, avatar_url, pdpa_consent, ${SELLER_STUB_COLUMNS}`)
    .eq('id', user.id)
    .maybeSingle();
  if (readError) throw readError;

  const identity = identityFromMeta(user);

  if (!existing) {
    const { error } = await supabase.from('profiles').insert({
      id: user.id, email: user.email, role: 'buyer', is_active: true,
      ...identity, ...consentPatch(consent),
    });
    if (error) throw error;
    return 'buyer';
  }

  const isUnonboardedStub =
    existing.role !== 'buyer' &&
    !existing.subdomain &&
    existing.onboarding_complete !== true &&
    ['dealer', 'owner', 'salesman'].includes(existing.role || 'dealer');

  if (isUnonboardedStub && !switchToBuyer && choseToSell(existing, user.user_metadata)) return existing.role;

  if (isUnonboardedStub) {
    // Correct the trigger's default stub to a buyer, and seed name/avatar while
    // we're here — but never clobber a value the row already carries.
    const patch = { role: 'buyer', is_active: true, ...consentPatch(consent) };
    if (identity.full_name && !existing.full_name) patch.full_name = identity.full_name;
    if (identity.avatar_url && !existing.avatar_url) patch.avatar_url = identity.avatar_url;
    const { error } = await supabase.from('profiles').update(patch).eq('id', user.id);
    if (error) throw error;
    return 'buyer';
  }

  // Real buyer row already exists: backfill name/avatar for buyers who signed in
  // before we captured it, filling only the columns that are still empty.
  if (existing.role === 'buyer') {
    const patch = {};
    if (identity.full_name && !existing.full_name) patch.full_name = identity.full_name;
    if (identity.avatar_url && !existing.avatar_url) patch.avatar_url = identity.avatar_url;
    // Record consent for a buyer who signed up before we captured it, the first time
    // they come back through a surface that asks. Never overwrite an existing yes.
    if (consent && !existing.pdpa_consent) Object.assign(patch, consentPatch(true));
    // Name/avatar backfill is cosmetic — log a failure, never block sign-in on it.
    if (Object.keys(patch).length) {
      const { error } = await supabase.from('profiles').update(patch).eq('id', user.id);
      if (error) console.error('[ensureBuyerProfile] backfill failed:', error.message);
    }
  }

  return existing.role || null;
}

// Where a buyer goes after signing in, when they were sent to sign in FROM
// somewhere (the Find me post form, a price alert, a review). Before this only
// the OAuth callback honoured it, so an email + password sign-in on /login
// always landed on /account and the buyer had to find their way back.
// Read-and-clear, and same-origin only so a poisoned value cannot become an
// open redirect.
const RETURN_KEY = 'post_auth_return';

export function setPostAuthReturn(url = window.location.href) {
  hopSet(RETURN_KEY, url);
}

export function consumePostAuthReturn(fallback = '/account') {
  try {
    const raw = hopGet(RETURN_KEY);
    hopClear(RETURN_KEY);
    if (!raw) return fallback;
    const u = new URL(raw, window.location.origin);
    return u.origin === window.location.origin ? u.pathname + u.search + u.hash : fallback;
  } catch { return fallback; }
}

// Chat and saving a car need a real Drevo account (owner, 2026-10-14, the
// Mudah model). A guest's anonymous session does not count: 13 guests opened
// chats, sellers answered 9 of them, and with no email or push on file most of
// those replies never reached anyone.
export function isRealBuyer(user) {
  return !!user && !user.is_anonymous;
}

// Send a signed-out buyer to sign in, and bring them back to `returnUrl`
// afterwards (all three sign-in paths honour setPostAuthReturn). /buyer-login,
// not /login: it is the one with the Sign up tab and the PDPA consent tick.
export function sendBuyerToSignIn(returnUrl = window.location.href) {
  setPostAuthReturn(returnUrl);
  window.location.href = '/buyer-login';
}

// True while a marketplace action is waiting for this tab to sign in (see
// setPostAuthReturn). The post-sign-in routers use it to send ANY account,
// seller accounts included, back to the car it was looking at instead of
// its dashboard.
export function hasPostAuthReturn() {
  return !!hopGet(RETURN_KEY);
}

// Sign in WITHOUT leaving the page: opens SignInSheet (mounted once in App.jsx
// by SignInSheetHost) over whatever the buyer is doing. Resolves true once a
// real account is signed in, false if they close the sheet. `returnUrl` is
// where the redirect fallbacks (email, in-app browsers) bring them back to.
// No host on the page -> the old full-page sign-in.
export function requestBuyerSignIn({ reason = 'chat', returnUrl = window.location.href } = {}) {
  return new Promise((resolve) => {
    // MET-1: the wall is shown (signin_done is the other end). Both are no-ops
    // without analytics consent.
    trackEvent(null, 'signin_prompt', { metadata: { reason } });
    const detail = { reason, returnUrl, resolve, handled: false };
    window.dispatchEvent(new CustomEvent('xdrive:request-signin', { detail }));
    if (!detail.handled) { sendBuyerToSignIn(returnUrl); resolve(false); }
  });
}
