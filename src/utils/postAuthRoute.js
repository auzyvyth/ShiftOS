import { routeForProfile } from "../hooks/useRoleRedirect";
import { handoffSuffix } from "../lib/authHandoff";
import { isPlatformRole } from "./platformOnly";
import { SITE_URL, isOwnHost } from "../config/site";

// ── THE one answer to "where does this account land after signing in?" ──────
// Plain version: password login, Google, magic links, the email-confirm link
// and the reset page each had their own hand-copied version of this, and they
// had drifted apart:
//   - managers / admins / accountants / F&I officers were sent to /salesman
//     first and bounced on from there (LoginPage)
//   - Premium reps landed on /salesman-lite and were forwarded a second later
//     (AuthCallbackPage, AuthConfirmPage)
//   - a Google sign-in on staging jumped to PRODUCTION, because the salesman
//     address was hardcoded to https://drevo.my (AuthCallbackPage)
//   - a dealer halfway through signup went to /onboarding, which App.jsx turns
//     into /plans, so they lost their place (LoginPage, AuthConfirmPage)
//   - a buyer confirming their email was sent to /dashboard (AuthConfirmPage)
// Each page still owns what only it knows (the "no profile yet" signup resume,
// the buyer's return-to page); the account-to-destination rule lives here.
//
// The profile must be selected with POST_AUTH_COLUMNS — routeForProfile needs
// the payment columns to tell Lite from Premium.

export const POST_AUTH_COLUMNS =
  "role, dealer_id, plan, is_active, plan_expires_at, payment_status, subdomain, onboarding_complete, full_name, ic_number, dealership";

export function isProdHost() {
  return isOwnHost(typeof window !== "undefined" ? window.location.hostname : "");
}

/**
 * @param profile  a profiles row selected with POST_AUTH_COLUMNS (never null —
 *                 "no profile yet" is each page's own signup-resume decision)
 * @param opts.session     the new session, for the cross-subdomain handoff
 * @param opts.buyerHome   where a buyer goes (the page's return-to URL)
 * @param opts.premiumHint true when signup metadata says the rep chose Premium,
 *                         so a mid-onboarding re-auth resumes the right tier
 * @returns {{ url: string, hard: boolean }} `hard` = leave the SPA with a full
 *          page load (another origin, or tokens riding in the hash).
 */
export function resolvePostAuthRoute(profile, { session = null, buyerHome = "/account", premiumHint = false } = {}) {
  const prod = isProdHost();
  const role = profile?.role;

  if (role === "buyer") return { url: buyerHome, hard: false };
  // The platform admin account never stays signed in on this client: it has
  // its own login at /platform (utils/platformOnly.js). /login signs the
  // session back out on arrival and says where admin signs in instead.
  if (isPlatformRole(role)) {
    return { url: "/login?error=auth_failed&reason=platform_only", hard: false };
  }

  // A BARE signup stub: the handle_new_user trigger stamps role='dealer' the
  // instant an auth user exists, so someone who only pressed "Continue with
  // Google" has a dealer row with nothing in it. They never chose to be a
  // dealer — ask (the chooser also has an "I'm just here to buy" exit) rather
  // than drop them into the dealer wizard. Dealer/owner only: role='salesman'
  // is written by the salesman wizard itself, so that person already chose and
  // resumes their wizard below.
  const bareStub =
    (role === "dealer" || role === "owner") &&
    profile.onboarding_complete === false &&
    !profile.subdomain && !profile.full_name && !profile.ic_number && !profile.dealership;
  if (bareStub) {
    // ...unless the account says what they signed up for. signUp() stamps
    // account_type + tier on the account, so a rep who confirmed their email,
    // then closed the app before typing a name, logs back in to THEIR wizard
    // instead of the plans page. AuthCallbackPage already did this inline;
    // /login and /auth/confirm did not.
    const meta = session?.user?.user_metadata || {};
    if (meta.account_type === "salesman") {
      return { url: `/salesman-onboarding/${meta.tier === "premium" ? "premium" : "lite"}`, hard: false };
    }
    if (meta.account_type === "dealer") {
      const plan = ["starter", "growth", "pro"].includes(meta.tier) ? meta.tier : "starter";
      return { url: `/dealer-onboarding/${plan}`, hard: false };
    }
    return { url: "/choose-plan", hard: false };
  }

  if (role === "dealer" || role === "owner") {
    // A subdomain means onboarding finished, whatever the flag says (flag drift
    // must never lock a live dealer out of their dashboard).
    if (profile.onboarding_complete === false && !profile.subdomain) {
      return { url: "/dealer-onboarding", hard: false };
    }
    // The dashboard lives on the MAIN domain, like the salesman panels
    // (2026-11-09). It used to open on <sub>.drevo.my: another origin, outside
    // the installed app's scope, so the home-screen app showed Chrome's black
    // "left the app" bar (X, title, URL) over the whole dashboard. The
    // subdomain is the dealer's storefront for buyers only. Sign-in can start
    // on www or a subdomain, so on prod hand the session to SITE_URL.
    if (prod) return { url: `${SITE_URL}/dashboard${handoffSuffix(session)}`, hard: true };
    return { url: "/dashboard", hard: false };
  }

  if (role === "salesman") {
    // Never let a half-signed-up rep into an empty dashboard. Resume the tier
    // they picked; without it the wizard defaults to Lite and silently
    // downgrades a Premium signup.
    if (profile.onboarding_complete === false) {
      // The tier they chose at signup travels on the account (user_metadata). Read it
      // here too: /login, password reset and the setup page never passed premiumHint,
      // so a Premium signup that signed in again was walked through the LITE wizard and
      // saved as Lite (seen 2026-12-06).
      const premium = premiumHint || session?.user?.user_metadata?.tier === "premium" || profile.plan === "salesman_full";
      return { url: `/salesman-onboarding/${premium ? "premium" : "lite"}`, hard: false };
    }
    const home = routeForProfile(profile); // /salesman, /salesman-premium or /salesman-lite
    // Sign-in can start on www.xdrive.my or a dealer subdomain, whose stored
    // session drevo.my cannot see — so on prod the panel is always reached on
    // drevo.my with the session handed over. Off prod, stay on this host.
    if (prod) return { url: `${SITE_URL}${home}${handoffSuffix(session)}`, hard: true };
    return { url: home, hard: false };
  }

  // manager / admin / accountant / fi_officer straight to their own panel, and
  // anything unrecognised to the least-privileged surface (/account).
  return { url: routeForProfile(profile), hard: false };
}

/** Go there: a full page load when leaving the SPA, else a router replace. */
// A marketplace action that sent this tab to sign in (chat with a seller, save
// a car, a Find me post) wins over the account's own home, for SELLER accounts
// too: a seller who taps "Chat here" on another seller's car was landing on
// their dashboard after Google and had to find the car again (2026-10-14).
// Account setup still comes first, and a refused sign-in stays refused.
export function preferReturn(route, returnUrl) {
  if (!returnUrl) return route;
  if (/^\/(salesman-onboarding|dealer-onboarding|choose-plan|login)/.test(route.url)) return route;
  return { url: returnUrl, hard: false };
}

export function goPostAuth({ url, hard }, navigate) {
  if (hard || !navigate) window.location.replace(url);
  else navigate(url, { replace: true });
}
