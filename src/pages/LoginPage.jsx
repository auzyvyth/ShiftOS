import React, { useState, useEffect } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { readLogoutNotice, clearLogoutNotice, daysSince } from "../utils/authNotice";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, Clock, UserPlus } from "lucide-react";
import { supabase } from "../supabaseClient";
import { resolvePostAuthRoute, preferReturn, POST_AUTH_COLUMNS } from "../utils/postAuthRoute";
import { markBuyerIntent, consumePostAuthReturn, hasPostAuthReturn } from "../lib/buyerAuth";
import { RESET_AFTER_FAILS, throttleCheck, throttleFail, throttleClear, emailActionGate, EMAIL_ACTIONS } from "../utils/authThrottle";
import LoginArt from "../components/auth/LoginArt";
import useAuthCaptcha, { isCaptchaError, captchaErrorMessage } from "../hooks/useAuthCaptcha";
import { checkAccountStatus } from "../utils/authAccountStatus";
import { authErrorMessage, callbackFailureMessage, isWrongCredentials, isEmailNotConfirmed, reportAuthFailure } from "../utils/authErrors";
import { isGoogleBlockedBrowser, GOOGLE_IN_APP_MESSAGE } from "../utils/installPrompt";
import { isPlatformRole, PLATFORM_ONLY_MESSAGE } from "../utils/platformOnly";
import { refusePlatformAccount, evictPlatformSession } from "../lib/platformEvict";
import { SITE_URL, isOwnHost } from "../config/site";
import { withTimeout } from "../config/marketplaceConfig";

// A magic-link send that has not answered in 20s is not coming back.
const OTP_SEND_TIMEOUT_MS = 20000;
const OTP_SEND_TIMEOUT_ERROR = { code: "send_timeout", message: "The server took too long to answer. Please try again." };

const Field = ({ id, label, focused, children }) => (
  <div className={`field ${focused === id ? "is-focused" : ""}`}>
    <label>{label}</label>
    {children}
  </div>
);

const TextInput = ({
  id,
  type = "text",
  placeholder,
  value,
  onChange,
  onFocusChange,
}) => (
  <div className="field-inner">
    <input
      type={type}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onFocus={() => onFocusChange(id)}
      onBlur={() => onFocusChange("")}
      autoComplete="off"
    />
    <div className="field-bar" />
  </div>
);

// Drevo night: near-black with a crimson glow. Behind every state of this page.
const PHONE = "(max-width: 860px)";
// One change of shape (the art starts 4.1s into its cycle), then the sign-in
// page rises over it from the bottom.
const INTRO_MS = 2200;
const RISE_MS = 1300;

const NIGHT =
  "radial-gradient(120% 80% at 92% 0%, rgba(172,8,45,0.75), transparent 60%)," +
  "radial-gradient(70% 75% at 30% 40%, rgba(74,6,22,1), transparent 100%), #0b0609";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" fill="none">
      <path
        d="M43.611 20.083H42V20H24v8h11.303C33.654 32.657 29.332 36 24 36c-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
        fill="#FFC107"
      />
      <path
        d="M6.306 14.691l6.571 4.819C14.655 15.108 19.001 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
        fill="#FF3D00"
      />
      <path
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0124 36c-5.311 0-9.823-3.422-11.387-8.172l-6.516 5.022C9.505 39.556 16.227 44 24 44z"
        fill="#4CAF50"
      />
      <path
        d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 01-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
        fill="#1976D2"
      />
    </svg>
  );
}

export default function LoginPage() {
  // AUTH-6: a fresh proof-of-human token per auth call. Inert until
  // VITE_TURNSTILE_SITE_KEY is set and the Supabase captcha toggle is on.
  const { getToken } = useAuthCaptcha();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { t } = useTranslation();
  const isProd = isOwnHost(window.location.hostname);
  const base = isProd ? SITE_URL : window.location.origin;
  const [unconfirmed, setUnconfirmed] = useState(
    searchParams.get("unconfirmed") === "1",
  );
  // Why the person is looking at a login screen they did not ask for. The idle
  // logout parks this instead of redirecting; ?timeout=1 is the old contract,
  // kept so a bookmark or an in-flight tab from before this change still
  // explains itself rather than showing a bare form.
  const [logoutNotice] = useState(() =>
    readLogoutNotice() || (searchParams.get("timeout") === "1" ? { reason: "idle" } : null),
  );
  const idleDays = logoutNotice?.idleSince ? daysSince(logoutNotice.idleSince) : null;
  // Consume it once. The copy captured in state above renders this visit; the
  // stored notice goes, so a second trip to /login is a plain login page.
  useEffect(() => { if (logoutNotice) clearLogoutNotice(); }, [logoutNotice]);
  const [focused, setFocused] = useState("");
  const [mounted, setMounted] = useState(false);
  // Desktop loops the artwork beside the form. Phones play it once as a loading
  // screen ("on" -> "rising" -> "off") while the form slides up over it.
  const [isPhone, setIsPhone] = useState(() => window.matchMedia(PHONE).matches);
  const [intro, setIntro] = useState(() =>
    window.matchMedia(PHONE).matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "on" : "off");
  // /auth/callback sends failures here as ?error=auth_failed&reason=... — show
  // them, or a dead magic link looks exactly like a fresh visit.
  const [error, setError] = useState(() =>
    searchParams.get("error") === "auth_failed" ? callbackFailureMessage(searchParams.get("reason")) : "",
  );
  const [loading, setLoading] = useState(false);
  // Server-enforced brute-force throttle (login_throttle_* RPCs): 3 failed
  // password attempts in 15 min -> 60s lock, keyed on the email. Enforced in the
  // DB so it survives page reloads, new tabs and incognito — unlike the old
  // local counter, which reset the moment the page reloaded. lockSeconds drives
  // the visible countdown; the DB is the source of truth.
  const [lockSeconds, setLockSeconds] = useState(0);

  const [email, setEmail] = useState("");
  // Set when a password sign-in comes back "email not confirmed", so the
  // confirm screen's resend button knows the address without a URL param.
  const [unconfirmedAddr, setUnconfirmedAddr] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendSent, setResendSent] = useState(false);
  // The confirm-your-email screen renders none of the page's shared `error`
  // line, so a refusal from the AUTH-5 gate needs its own slot here or the
  // button would just silently do nothing.
  const [resendError, setResendError] = useState("");
  const [showMagicLink, setShowMagicLink] = useState(false);
  const [magicEmail, setMagicEmail] = useState("");
  const [magicSent, setMagicSent] = useState(false);
  const [magicLoading, setMagicLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  // 2FA challenge state (SEC-1)
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaLoading, setMfaLoading] = useState(false);
  const [pendingUser, setPendingUser] = useState(null);

  useEffect(() => {
    document.title = t("login.meta.title", { defaultValue: "Drevo · Login" });
  }, [t]);

  useEffect(() => {
    const phone = window.matchMedia(PHONE);
    const change = () => setIsPhone(phone.matches);
    phone.addEventListener?.("change", change);
    return () => phone.removeEventListener?.("change", change);
  }, []);

  useEffect(() => {
    if (intro === "off") return undefined;
    const id = setTimeout(() => setIntro(intro === "on" ? "rising" : "off"), intro === "on" ? INTRO_MS : RISE_MS);
    return () => clearTimeout(id);
  }, [intro]);

  // Tick down the lockout countdown.
  useEffect(() => {
    if (lockSeconds <= 0) return;
    const id = setInterval(() => setLockSeconds((s) => (s <= 1 ? 0 : s - 1)), 1000);
    return () => clearInterval(id);
  }, [lockSeconds]);

  useEffect(() => {
    setMounted(true);
    // Intentionally do NOT auto-redirect an existing session away from /login.
    // Visiting the login page should always let you sign in as a DIFFERENT
    // account — signing in with new credentials replaces the current session
    // (so e.g. a superadmin can switch to a dealer account without first having
    // to sign out). We still surface an outstanding 2FA challenge if the current
    // session is mid-step (aal1 with a verified factor), so that flow isn't lost.
    // A saved session that is the platform admin account is signed out here
    // instead: it belongs to /platform only, and offering its 2FA step on this
    // page is what blocked signing into a seller account (utils/platformOnly.js).
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      if (await refusePlatformAccount(data.session.user.id)) return;
      await checkMfaAndProceed(data.session.user);
    });
  }, []);

  // Returns true if login can proceed; false if a 2FA challenge is now required.
  const checkMfaAndProceed = async (user) => {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.nextLevel === "aal2" && aal.nextLevel !== aal.currentLevel) {
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const totp = (factors?.totp || []).find((f) => f.status === "verified");
      if (totp) {
        setMfaFactorId(totp.id);
        setPendingUser(user);
        setMfaRequired(true);
        setLoading(false);
        return false;
      }
    }
    return true;
  };

  const handleMfaVerify = async (codeOverride) => {
    const code = (codeOverride ?? mfaCode).trim();
    if (code.length < 6) { setError("Enter the 6-digit code."); return; }
    setError("");
    setMfaLoading(true);
    const { data: ch, error: chErr } = await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
    if (chErr) { setError(authErrorMessage(chErr)); setMfaLoading(false); return; }
    const { error: vErr } = await supabase.auth.mfa.verify({
      factorId: mfaFactorId, challengeId: ch.id, code,
    });
    if (vErr) {
      setError(vErr.code === "mfa_verification_failed" || !vErr.code ? "Invalid code. Please try again." : authErrorMessage(vErr));
      setMfaLoading(false);
      return;
    }
    const { data: { session } } = await supabase.auth.getSession();
    setMfaLoading(false);
    try {
      await redirectByRole(pendingUser || session?.user, session);
    } catch (err) {
      console.error("[LoginPage] post-2FA redirect failed:", err);
      reportAuthFailure("login_redirect", err);
      setError(authErrorMessage(err, "You're signed in, but we couldn't load your account. Please try again."));
    }
  };

  const handleMagicLink = async () => {
    if (!magicEmail.trim()) { setError(t("login.errEmailFirst")); return; }
    setError("");
    setMagicLoading(true);
    // AUTH-5: cap how many of these we will send to one address (3 / 15 min).
    // Checked BEFORE the send, so a refusal costs nobody an email.
    const gate = await emailActionGate(magicEmail, EMAIL_ACTIONS.MAGIC);
    if (!gate.allowed) { setError(gate.message); setMagicLoading(false); return; }
    const captchaToken = await getToken();
    // Capped: the send waits on the auth lock, and a held lock or a stalled
    // server hangs it with no error, leaving the button on "Sending..." forever.
    const { error } = await withTimeout(supabase.auth.signInWithOtp({
      email: magicEmail.trim(),
      options: {
        captchaToken,
        emailRedirectTo: `${base}/auth/callback`,
        // Never mint a brand-new account from the login page's magic link — that
        // path is for signing INTO an existing account. A typo'd/unknown email
        // otherwise creates a profile-less phantom user. New users go to /onboarding.
        shouldCreateUser: false,
      },
    }), OTP_SEND_TIMEOUT_MS).catch(() => ({ error: OTP_SEND_TIMEOUT_ERROR }));
    setMagicLoading(false);
    if (error) {
      console.error("[LoginPage] magic link send failed:", error.code, error.message);
      reportAuthFailure("magic_link_send", error);
      setError(authErrorMessage(error));
    } else setMagicSent(true);
  };

  // Always-available "email me a sign-in link" entry (not just the passwordless
  // fallback). Prefills from whatever's typed in the email field.
  const openMagicLink = () => {
    setError("");
    setShowForgotPassword(false);
    setMagicSent(false);
    setMagicEmail((prev) => prev || email.trim());
    setShowMagicLink(true);
  };

  const handlePasswordReset = async () => {
    if (!email.trim()) {
      setError(t("login.errEmailFirst"));
      return;
    }
    setError("");
    setResetLoading(true);
    // AUTH-5. Its own bucket, separate from the magic link: filling one must
    // not block the other, since either might be this person's only way in.
    const gate = await emailActionGate(email, EMAIL_ACTIONS.RESET);
    if (!gate.allowed) { setError(gate.message); setResetLoading(false); return; }
    const captchaToken = await getToken();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      captchaToken,
      redirectTo: `${base}/reset-password`,
    });
    setResetLoading(false);
    if (error) {
      console.error("[LoginPage] reset code send failed:", error.code, error.message);
      reportAuthFailure("reset_send", error);
      setError(authErrorMessage(error));
    } else setResetSent(true);
  };

  const handleGoogleSignIn = async () => {
    if (isGoogleBlockedBrowser()) { setError(GOOGLE_IN_APP_MESSAGE); return; }
    // Marketplace buyer links carry ?as=buyer so the OAuth callback materialises a
    // buyer profile -> /account. No visible buyer/seller choice on the page itself.
    if (searchParams.get("as") === "buyer") markBuyerIntent();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${base}/auth/callback`,
      },
    });
    if (error) {
      reportAuthFailure("google_start", error);
      setError(authErrorMessage(error));
    }
  };

  const redirectByRole = async (user, session = null) => {
    if (!user?.id) return;
    // Use replace() for every post-auth redirect so /login does NOT stay in the
    // browser history. Without this, pressing Back from the app's first screen
    // (e.g. the Salesman Lite dashboard) re-shows the sign-in page.
    const go = (url) => window.location.replace(url);
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select(POST_AUTH_COLUMNS)
      .eq("id", user.id)
      .maybeSingle();
    // A failed read is not "no profile". Falling through would send an
    // existing, fully set-up account into the signup wizard below.
    if (profileError) throw profileError;

    // The platform admin account signs in at /platform only, never here.
    if (isPlatformRole(profile?.role)) {
      await evictPlatformSession();
      setError(PLATFORM_ONLY_MESSAGE);
      return;
    }

    // No profiles row — auth account exists but sign-up was never completed.
    // Send them back to onboarding instead of falling through to the salesman
    // default below, which would loop them between /login and /salesman forever.
    if (!profile) {
      const savedPlan = sessionStorage.getItem('ob_plan_slug');
      if (savedPlan === 'lite' || savedPlan === 'premium') {
        go(`${base}/salesman-onboarding/${savedPlan}`);
      } else if (savedPlan === 'starter' || savedPlan === 'growth' || savedPlan === 'pro') {
        go(`${base}/dealer-onboarding/${savedPlan}`);
      } else {
        go(`${base}/onboarding`);
      }
      return;
    }

    // Every account-to-destination rule lives in utils/postAuthRoute.js, shared
    // with Google / magic link / email confirm / reset. This page's copy sent
    // manager, admin, accountant and F&I to /salesman first, and a dealer
    // mid-signup to /onboarding (= /plans), losing their place.
    let activeSession = session;
    if (!activeSession) {
      const { data: { session: s } } = await supabase.auth.getSession();
      activeSession = s;
    }
    const { url } = preferReturn(resolvePostAuthRoute(profile, {
      session: activeSession,
      // Buyers go back to the page that sent them here to sign in, if any.
      buyerHome: profile.role === "buyer" ? consumePostAuthReturn() : "/account",
    }), hasPostAuthReturn() ? consumePostAuthReturn() : null);
    // Relative targets stay pinned to the apex on prod, as before: sign-in on
    // www.drevo.my must not strand the new session on the www origin.
    go(url.startsWith("/") ? `${base}${url}` : url);
  };

  const handleLogin = async () => {
    if (lockSeconds > 0) {
      setError(t("login.errLocked", { s: lockSeconds }));
      return;
    }
    if (!email || !password) {
      setError(t("login.errEnterBoth"));
      return;
    }
    setError("");
    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();

    // Ask the server if this email is currently locked out before we even try —
    // a reload can't shake off an active lock. Whatever recovery link is
    // already on screen stays there: a lock is the moment someone most needs it.
    const gate = await throttleCheck(cleanEmail);
    if (!gate.allowed) {
      setLockSeconds(gate.secondsLeft);
      setError(t("login.errLocked", { s: gate.secondsLeft }));
      setLoading(false);
      return;
    }

    const captchaToken = await getToken();
    const { data, error: signInError } = await supabase.auth.signInWithPassword(
      { email: cleanEmail, password, options: { captchaToken } },
    );
    if (signInError) {
      // Check this FIRST. A captcha rejection also comes back as a 400, so the
      // isInvalidCreds test below would read it as a wrong password: it would
      // burn one of the three attempts and tell someone their correct password
      // is wrong. Nothing about their credentials failed here.
      if (isCaptchaError(signInError)) {
        setError(captchaErrorMessage());
        setLoading(false);
        return;
      }
      // Unconfirmed email is also a 400, so the old status-based test called
      // it a wrong password and spent a throttle attempt on it. Send the
      // person to the confirm screen, where they can resend the email.
      if (isEmailNotConfirmed(signInError)) {
        setUnconfirmedAddr(cleanEmail);
        setUnconfirmed(true);
        setLoading(false);
        return;
      }
      const isInvalidCreds = isWrongCredentials(signInError);

      // Record the failed attempt server-side; the DB locks after the 3rd and
      // hands back the running count, which is what gates the reset link below.
      let lockedNow = false;
      let lockSecs = 60;
      let fails = 0;
      if (isInvalidCreds) {
        const f = await throttleFail(cleanEmail);
        fails = f.attempts;
        if (f.locked) { lockedNow = true; lockSecs = f.secondsLeft; setLockSeconds(lockSecs); }
      }

      if (isInvalidCreds) {
        // Resolve account existence via api/auth-account-status.js, which fronts
        // a SECURITY DEFINER RPC — the old direct profiles query ran as anon and
        // was RLS-blocked, so it returned null for real accounts and falsely
        // showed "No account found" on a wrong password. The RPC itself is no
        // longer anon-callable (SEC-B5 — it's an enumeration oracle), so this
        // goes through the Turnstile-gated route instead of supabase.rpc().
        const statusToken = await getToken();
        const st = await checkAccountStatus(cleanEmail, statusToken);
        if (st?.account_exists && !st?.has_password) {
          // Account exists but has no password — Google/OTP user → magic link.
          // Offered on the FIRST failure and never withheld by the lock: this
          // person has no password to get right, so the link is not a fallback,
          // it is their only door in. Hiding it behind three failures (or behind
          // a 60s lock they will hit every time) would be a dead end.
          setError(lockedNow ? t("login.errLockedLink", { s: lockSecs }) : "");
          setShowForgotPassword(false);
          setShowMagicLink(true);
          setMagicEmail(cleanEmail);
        } else if (st?.account_exists) {
          // Account + password exist → it's the wrong password. The reset link
          // only appears from the RESET_AFTER_FAILS'th failure. One mistyped
          // password is a typo, not a forgotten password, and answering a typo
          // with "reset your password" pushes people into an email round-trip
          // they did not need. Three is also exactly where login_throttle_fail
          // locks the account, so the lock and the way out arrive together.
          const offerReset = fails >= RESET_AFTER_FAILS;
          setShowMagicLink(false);
          setShowForgotPassword(offerReset);
          setError(
            lockedNow
              ? t("login.errLockedReset", { n: fails, s: lockSecs })
              : offerReset
              ? t("login.errWrongReset")
              : t("login.errWrongPassword"),
          );
        } else {
          // No account found at all
          setError(t("login.errNoAccount"));
          setShowMagicLink(false);
          setShowForgotPassword(false);
        }
      } else {
        // Anything that is not a wrong password (a 5xx, a banned account, a
        // rate limit): say what it was, and report it if it is ours.
        // A lock still takes priority: it is the reason the next try will fail.
        console.error("[LoginPage] sign-in failed:", signInError.code, signInError.message);
        reportAuthFailure("password_signin", signInError);
        setError(lockedNow ? t("login.errLocked", { s: lockSecs }) : authErrorMessage(signInError));
        setShowMagicLink(false);
        setShowForgotPassword(false);
      }
      setLoading(false);
      return;
    }
    // Successful password — reset the throttle counter for this email.
    throttleClear(cleanEmail);
    try {
      // Before the 2FA step: the admin account's 2FA belongs on /platform.
      if (await refusePlatformAccount(data.user?.id)) {
        setError(PLATFORM_ONLY_MESSAGE);
        setLoading(false);
        return;
      }
      const proceed = await checkMfaAndProceed(data.user);
      if (proceed) await redirectByRole(data.user, data.session);
      else return; // 2FA challenge UI now shown
    } catch (err) {
      console.error("[LoginPage] post-login redirect failed:", err);
      reportAuthFailure("login_redirect", err);
      setError(authErrorMessage(err, "You're signed in, but we couldn't load your account. Please try again."));
    }
    setLoading(false);
  };

  if (mfaRequired) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 24, padding: "24px 16px", background: NIGHT, fontFamily: "var(--xd-font-body)" }}>
        <img src="/drevo-logo-white.png" alt="Drevo" width="688" height="120" style={{ height: 22, width: "auto", display: "block" }} />
        <div style={{ width: "min(420px, 100%)", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 20, padding: "40px 36px", textAlign: "center", boxShadow: "0 10px 30px rgba(0,0,0,0.06)" }}>
          <div style={{ width: 56, height: 56, background: "rgba(220,38,38,0.1)", border: "1px solid rgba(220,38,38,0.25)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px" }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="1.6">
              <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0110 0v4" />
            </svg>
          </div>
          <h2 style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 28, color: "#0f1115", letterSpacing: 2, marginBottom: 12 }}>TWO-FACTOR AUTH</h2>
          <p style={{ fontSize: 13, color: "#6b7280", lineHeight: 1.6, marginBottom: 24 }}>
            Enter the 6-digit code from your authenticator app.
          </p>
          <input
            type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus
            value={mfaCode} onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
              setMfaCode(digits);
              if (digits.length === 6) handleMfaVerify(digits);
            }}
            onKeyDown={(e) => { if (e.key === "Enter") handleMfaVerify(); }}
            placeholder="000000"
            style={{ width: "100%", background: "#fff", border: "1px solid #d1d5db", borderRadius: 10, padding: "14px", color: "#111827", fontSize: 24, letterSpacing: "0.4em", textAlign: "center", outline: "none", marginBottom: 16, fontFamily: "inherit" }}
          />
          {error && <p style={{ fontSize: 12, color: "#b91c1c", marginBottom: 14 }}>⚠ {error}</p>}
          <button
            onClick={handleMfaVerify} disabled={mfaLoading || mfaCode.length < 6}
            style={{ width: "100%", padding: "13px", background: "#dc2626", border: "none", borderRadius: 10, color: "#fff", fontFamily: "'Bebas Neue', sans-serif", fontSize: 18, letterSpacing: 3, cursor: "pointer", opacity: (mfaLoading || mfaCode.length < 6) ? 0.5 : 1, marginBottom: 14 }}>
            {mfaLoading ? "VERIFYING…" : "VERIFY"}
          </button>
          <button
            onClick={async () => { await supabase.auth.signOut(); setMfaRequired(false); setMfaCode(""); setError(""); setPendingUser(null); }}
            style={{ background: "none", border: "none", color: "#6b7280", fontSize: 12, cursor: "pointer" }}>
            Cancel and sign out
          </button>
        </div>
      </div>
    );
  }

  if (unconfirmed) {
    const unconfirmedEmail = searchParams.get("email") || unconfirmedAddr;
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 24,
          padding: "24px 16px",
          background: NIGHT,
          fontFamily: "var(--xd-font-body)",
        }}
      >
        <img src="/drevo-logo-white.png" alt="Drevo" width="688" height="120" style={{ height: 22, width: "auto", display: "block" }} />
        <div
          style={{
            width: "min(420px, 100%)",
            background: "#fff",
            border: "1px solid #e5e7eb",
            borderRadius: 20,
            padding: "48px 40px",
            textAlign: "center",
            boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              background: "rgba(251,191,36,0.1)",
              border: "1px solid rgba(251,191,36,0.25)",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 20px",
            }}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#d97706"
              strokeWidth="1.5"
            >
              <path d="M3 8l7.89 5.26a2 2 0 0 0 2.22 0L21 8M5 19h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2z" />
            </svg>
          </div>
          <h2
            style={{
              fontFamily: "'Bebas Neue', sans-serif",
              fontSize: 28,
              color: "#0f1115",
              letterSpacing: 2,
              marginBottom: 12,
            }}
          >
            CONFIRM YOUR EMAIL
          </h2>
          <p
            style={{
              fontSize: 13,
              color: "#6b7280",
              lineHeight: 1.6,
              marginBottom: 24,
            }}
          >
            Your account isn't confirmed yet. Check your inbox for the
            confirmation link before signing in.
          </p>
          {resendSent && (
            <p style={{ fontSize: 12, color: "#15803d", marginBottom: 16 }}>
              Confirmation email resent!
            </p>
          )}
          {resendError && (
            <p style={{ fontSize: 12, color: "#b91c1c", marginBottom: 16 }}>{resendError}</p>
          )}
          {unconfirmedEmail && (
            <button
              onClick={async () => {
                setResendLoading(true);
                setResendSent(false);
                setResendError("");
                // AUTH-5, third bucket. This button is the easiest of the three
                // to lean on: it needs no password and no account lookup.
                const gate = await emailActionGate(unconfirmedEmail, EMAIL_ACTIONS.RESEND);
                if (!gate.allowed) {
                  setResendError(gate.message);
                  setResendLoading(false);
                  return;
                }
                const captchaToken = await getToken();
                // This result used to be thrown away, so the page said
                // "resent!" even when nothing was sent.
                const { error: resendErr } = await supabase.auth.resend({
                  type: "signup",
                  email: unconfirmedEmail,
                  options: { captchaToken, emailRedirectTo: `${base}/auth/callback` },
                });
                setResendLoading(false);
                if (resendErr) {
                  console.error("[LoginPage] resend confirmation failed:", resendErr.code, resendErr.message);
                  reportAuthFailure("confirm_resend", resendErr);
                  setResendError(authErrorMessage(resendErr));
                } else setResendSent(true);
              }}
              disabled={resendLoading}
              style={{
                width: "100%",
                padding: "13px",
                background: "#fef2f2",
                border: "1px solid #fecaca",
                borderRadius: 8,
                color: "#b91c1c",
                fontSize: 13,
                fontWeight: 600,
                cursor: resendLoading ? "not-allowed" : "pointer",
                marginBottom: 16,
              }}
            >
              {resendLoading ? "Sending..." : "Resend confirmation email"}
            </button>
          )}
          <button
            onClick={() => setUnconfirmed(false)}
            style={{
              background: "none",
              border: "none",
              color: "#6b7280",
              fontSize: 12,
              cursor: "pointer",
            }}
          >
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  const legal = (
    <>
      &copy; {new Date().getFullYear()} DrevoOS &nbsp;&middot;&nbsp;
      <a href="/terms">{t("login.terms")}</a>
      &nbsp;&middot;&nbsp;
      <a href="/privacy">{t("login.privacy")}</a>
    </>
  );

  return (
<>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        /* Dark artwork behind, light form card on top (card keeps the marketplace's
           ink text and one red accent, DESIGN.md). */
        .lr { min-height: 100vh; position: relative; display: flex; background: ${NIGHT}; font-family: var(--xd-font-body); color: #111827; }

        /* The artwork fills the window behind everything (components/auth/LoginArt). */
        .lr-art { position: fixed; inset: 0; width: 100%; height: 100vh; display: block; }

        /* Brand + headline, laid over the artwork */
        .lr-brand { position: fixed; top: 36px; left: clamp(24px, 3.5vw, 52px); z-index: 1; }
        .lr-brand-img { height: 24px; width: auto; display: block; }
        .lr-copy { position: fixed; left: clamp(24px, 3.5vw, 52px); bottom: 32px; width: min(620px, calc(100vw - 580px)); z-index: 1; pointer-events: none; }
        .lr-hero-title { font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: clamp(40px, 5vw, 76px); color: #fff; letter-spacing: 1.5px; line-height: 0.98; margin-bottom: 14px; }
        .lr-hero-title span { display: block; color: #ff8a96; }
        .lr-hero-sub { font-size: 14px; color: rgba(255,255,255,0.68); line-height: 1.6; max-width: 420px; }
        .lr-legal { font-size: 11px; color: rgba(255,255,255,0.45); margin-top: 20px; pointer-events: auto; width: max-content; }
        .lr-legal a { color: inherit; text-decoration: underline; }

        /* The floating sign-in card */
        .lr-right {
          position: relative;
          z-index: 2;
          width: 460px;
          flex-shrink: 0;
          margin: 20px 20px 20px auto;
          min-height: calc(100vh - 40px);
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 32px 40px;
          background: #FFFFFF;
          border-radius: 22px;
          box-shadow: 0 30px 80px rgba(0,0,0,0.45);
        }

        .lr-back { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: #6b7280; text-decoration: none; margin-bottom: 22px; width: max-content; }
        .lr-back:hover { color: #111827; }

        /* Form area */
        .lr-form-head { margin-bottom: 22px; }
        .lr-form-eyebrow { font-size: 10px; letter-spacing: 3px; text-transform: uppercase; color: #dc2626; font-weight: 600; margin-bottom: 8px; }
        .lr-form-title { font-family: 'Bebas Neue', sans-serif; font-size: 36px; color: #0f1115; letter-spacing: 2px; line-height: 1; }
        .lr-form-sub { font-size: 14px; color: #6b7280; margin-top: 6px; }

        .lr-google { width: 100%; padding: 13px; background: #fff; border: 1px solid #d1d5db; border-radius: 10px; color: #111827; font-family: inherit; font-size: 15px; font-weight: 500; display: flex; align-items: center; justify-content: center; gap: 10px; cursor: pointer; box-shadow: 0 1px 2px rgba(0,0,0,0.05); transition: background .18s, border-color .18s; }
        .lr-google:hover { background: #f9fafb; border-color: #9ca3af; }

        .lr-or { display: flex; align-items: center; gap: 12px; margin: 20px 0; }
        .lr-or-line { flex: 1; height: 1px; background: #e5e7eb; }
        .lr-or-text { font-size: 12px; color: #9ca3af; letter-spacing: 0.1em; }

        .lr-field { margin-bottom: 16px; }
        .lr-label-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 7px; }
        .lr-label { font-size: 13px; color: #374151; font-weight: 600; }
        .lr-forgot { font-size: 13px; color: #dc2626; font-weight: 500; background: none; border: none; cursor: pointer; padding: 0; transition: color .15s; font-family: inherit; }
        .lr-forgot:hover { color: #b91c1c; }
        .lr-magic-link { font-size: 12px; }
        .lr-forgot.active { color: #111827; }

        .lr-input-wrap { position: relative; }
        /* 16px: anything smaller makes iOS Safari zoom the page on focus. */
        .lr-input { width: 100%; background: #fff; border: 1px solid #d1d5db; border-radius: 8px; padding: 12px 14px; color: #111827; font-family: inherit; font-size: 16px; outline: none; transition: border-color .2s, box-shadow .2s; appearance: none; }
        .lr-input::placeholder { color: #9ca3af; }
        .lr-input:focus { border-color: #0f1115; box-shadow: 0 0 0 3px rgba(15,17,21,0.08); }
        .lr-input.pr { padding-right: 42px; }
        .lr-eye { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); background: none; border: none; padding: 0; cursor: pointer; color: #6b7280; display: flex; transition: color .2s; }
        .lr-eye:hover { color: #111827; }

        .lr-error { background: #fff; border: 1px solid #dc2626; border-radius: 8px; padding: 10px 14px; color: #b91c1c; font-size: 13px; line-height: 1.5; margin-bottom: 14px; }
        /* Not an error — the account is fine, we closed the session on purpose.
           Neutral/informational, so it does not read as a failed login. */
        .lr-notice { display: flex; gap: 9px; align-items: flex-start; background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 8px; padding: 11px 14px; color: #374151; font-size: 13px; line-height: 1.55; margin-bottom: 20px; }

        .lr-magic { background: #fff; border: 1px solid #d97706; border-radius: 8px; padding: 14px; margin-bottom: 14px; }
        .lr-magic-title { font-size: 13px; color: #92400e; font-weight: 600; margin-bottom: 4px; }
        .lr-magic-body { font-size: 12.5px; color: #a16207; line-height: 1.55; margin-bottom: 10px; }
        .lr-magic-input { width: 100%; background: #fff; border: 1px solid #d1d5db; border-radius: 6px; padding: 9px 12px; color: #111827; font-family: inherit; font-size: 16px; outline: none; margin-bottom: 8px; }
        .lr-magic-btn { width: 100%; padding: 10px; background: #fff; border: 1px solid #d97706; border-radius: 6px; color: #92400e; font-family: 'Bebas Neue', sans-serif; font-size: 15px; letter-spacing: 2px; cursor: pointer; transition: background .15s; }
        .lr-magic-btn:hover:not(:disabled) { border-color: #92400e; }
        .lr-magic-btn:disabled { opacity: 0.5; cursor: not-allowed; }

        .lr-reset-panel { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px 14px; margin-bottom: 14px; }
        .lr-reset-hint { font-size: 12.5px; color: #6b7280; margin-bottom: 10px; line-height: 1.5; }
        .lr-reset-btn { width: 100%; padding: 10px; background: #fff; border: 1px solid #d1d5db; border-radius: 6px; color: #111827; font-family: 'Bebas Neue', sans-serif; font-size: 15px; letter-spacing: 2px; cursor: pointer; transition: border-color .15s; }
        .lr-reset-btn:hover:not(:disabled) { border-color: #0f1115; }
        .lr-reset-btn:disabled { opacity: 0.5; cursor: not-allowed; }

        .lr-submit { width: 100%; padding: 14px; background: #dc2626; border: none; border-radius: 10px; color: #fff; font-family: 'Bebas Neue', sans-serif; font-size: 18px; letter-spacing: 3px; cursor: pointer; position: relative; overflow: hidden; transition: background .2s, box-shadow .2s; margin-top: 4px; }
        .lr-submit:hover:not(:disabled) { background: #b91c1c; box-shadow: 0 6px 18px rgba(220,38,38,0.22); }
        .lr-submit:active:not(:disabled) { transform: scale(.99); }
        .lr-submit:disabled { opacity: 0.5; cursor: not-allowed; }
        .lr-shimmer { position: absolute; top: 0; left: -100%; width: 60%; height: 100%; background: linear-gradient(90deg,transparent,rgba(255,255,255,.12),transparent); animation: shimmer 2.4s infinite; }
        @keyframes shimmer { from{left:-60%} to{left:130%} }

        .lr-dots span { animation: blink 1.4s infinite both; font-size: 22px; }
        .lr-dots span:nth-child(2) { animation-delay:.2s; }
        .lr-dots span:nth-child(3) { animation-delay:.4s; }
        @keyframes blink { 0%,80%,100%{opacity:0} 40%{opacity:1} }

        .lr-success { color: #15803d; font-size: 13px; display: flex; align-items: center; gap: 6px; }

        .lr-create-text { font-size: 13px; color: #6b7280; }
        /* White fill, the colour on the border (owner: no tints, no pills). */
        .lr-buyer { display: flex; align-items: center; gap: 14px; padding: 16px; background: #fff; border: 2px solid #dc2626; border-radius: 12px; text-decoration: none; }
        .lr-buyer:focus-visible, .lr-sell:focus-visible { outline: 2px solid #0f1115; outline-offset: 2px; }
        .lr-buyer-ic { color: #dc2626; flex-shrink: 0; }
        .lr-buyer-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
        .lr-buyer-t { font-size: 17px; font-weight: 700; color: #0f1115; }
        .lr-buyer-s { font-size: 13px; color: #4b5563; line-height: 1.4; }
        .lr-sell-row { margin-top: 24px; padding-top: 20px; border-top: 1px solid #e5e7eb; display: flex; flex-direction: column; gap: 10px; text-align: center; }
        .lr-sell { display: block; padding: 13px; background: #fff; border: 1px solid #0f1115; border-radius: 10px; color: #0f1115; font-size: 15px; font-weight: 600; text-decoration: none; }

        /* Fade-in */
        .lr-right { opacity: 0; transform: translateY(14px); transition: opacity .5s ease, transform .5s ease; }
        .lr-right.in { opacity: 1; transform: translateY(0); }

        /* Phone loading screen; tap to skip. */
        .lr-intro { position: fixed; inset: 0; z-index: 50; width: 100%; border: 0; background: ${NIGHT}; cursor: pointer; -webkit-tap-highlight-color: transparent; }
        .lr-intro canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
        .lr-intro img { position: absolute; left: 50%; top: 62%; transform: translateX(-50%); height: 30px; width: auto; }
        .lr-intro-line { position: absolute; left: 24px; right: 24px; top: calc(62% + 52px); font-family: var(--xd-font-body); font-size: 17px; color: rgba(255,255,255,0.82); }

        .lr-legal-mobile { display: none; font-size: 11px; color: #9ca3af; text-align: center; margin-top: 24px; }
        .lr-legal-mobile a { color: inherit; text-decoration: underline; }

        /* Phones and small tablets: a short dark header over the card. Text is
           larger than on desktop so it reads without glasses off or zooming. */
        @media(max-width: 860px) {
          .lr { flex-direction: column; background: #FFFFFF; }
          .lr-banner { flex-shrink: 0; background: ${NIGHT}; padding: 22px 20px 44px; }
          .lr-brand { position: static; }
          .lr-brand-img { height: 26px; }
          .lr-copy { display: none; }
          .lr-right { width: 100%; margin: -22px 0 0; min-height: calc(100vh - 70px); padding: 24px 20px 32px; justify-content: flex-start; border-radius: 22px 22px 0 0; box-shadow: none; }
          .lr-right, .lr-right.in { opacity: 1; transform: none; transition: none; }

          .lr-back { font-size: 16px; color: #4b5563; margin-bottom: 16px; }
          .lr-form-head { margin-bottom: 18px; }
          .lr-form-eyebrow { font-size: 13px; }
          .lr-form-title { font-size: 46px; }
          .lr-form-sub { font-size: 17px; color: #4b5563; }
          .lr-buyer-t { font-size: 19px; }
          .lr-buyer-s { font-size: 16px; }
          .lr-or { margin: 16px 0; }
          .lr-or-text { font-size: 14px; color: #6b7280; }
          .lr-google { font-size: 18px; padding: 15px; }
          .lr-label { font-size: 17px; }
          .lr-forgot, .lr-magic-link { font-size: 16px; }
          .lr-input { font-size: 18px; padding: 14px 15px; border-color: #9ca3af; }
          .lr-input::placeholder { color: #6b7280; }
          .lr-input.pr { padding-right: 46px; }
          .lr-submit { font-size: 23px; padding: 16px; }
          .lr-error, .lr-notice, .lr-success, .lr-magic-title { font-size: 16px; }
          .lr-reset-hint, .lr-magic-body { font-size: 15px; color: #4b5563; }
          .lr-reset-btn, .lr-magic-btn { font-size: 18px; }
          .lr-create-text { font-size: 16px; }
          .lr-sell { font-size: 18px; padding: 15px; }
          .lr-legal-mobile { font-size: 13px; color: #6b7280; }

          /* After the loading screen: the whole page rises slowly from the bottom,
             overshoots a touch (the white shadow hides the gap) and settles. */
          .lr.sheet { position: fixed; inset: 0; z-index: 60; min-height: 0; overflow: hidden; transform: translateY(100%); border-radius: 28px 28px 0 0; box-shadow: 0 -18px 60px rgba(0,0,0,0.5), 0 48px 0 #fff; transition: transform 1.2s cubic-bezier(.2,.9,.3,1.08), border-radius 1.2s ease; }
          .lr.sheet.up { transform: translateY(0); border-radius: 0; }
          .lr-legal-mobile { display: block !important; }
        }
        @media (prefers-reduced-motion: reduce) {
          .lr-right, .lr-right.in { opacity: 1; transform: none; transition: none; }
          .lr-shimmer { display: none; }
        }
      `}</style>

      {intro !== "off" && (
        <button type="button" className="lr-intro" aria-label={t("login.skipIntro")} onClick={() => setIntro("rising")}>
          <LoginArt from={4.1} />
          <img src="/drevo-logo-white.png" alt="" width="688" height="120" />
          <span className="lr-intro-line">{t("login.artLine1")} {t("login.artLine2")}</span>
        </button>
      )}

      <div className={`lr${intro === "off" ? "" : intro === "rising" ? " sheet up" : " sheet"}`}>
        {/* Artwork, brand and headline. This is the ONE sign-in door for buyers
            and sellers alike, so the words must fit both: no dealer sales pitch,
            no seller prices (a buyer reads those as a charge for browsing). */}
        <div className="lr-banner">
          {!isPhone && <LoginArt className="lr-art" inset={500} />}
          <div className="lr-brand">
            <img src="/drevo-logo-white.png" alt="Drevo" width="688" height="120" className="lr-brand-img" />
          </div>
          <div className="lr-copy">
            <h1 className="lr-hero-title">
              {t("login.artLine1")}
              <span>{t("login.artLine2")}</span>
            </h1>
            <p className="lr-hero-sub">{t("login.heroSub")}</p>
            <p className="lr-legal">{legal}</p>
          </div>
        </div>

        {/* Right — form panel */}
        <div className={`lr-right${mounted ? ' in' : ''}`}>
          <Link to="/" className="lr-back"><ArrowLeft size={14} /> {t("login.back")}</Link>

          <div className="lr-form-head">
            <p className="lr-form-eyebrow">{t("login.eyebrow")}</p>
            <h2 className="lr-form-title">{t("login.title")}</h2>
            <p className="lr-form-sub">{t("login.sub")}</p>
          </div>

          {logoutNotice?.reason === "idle" && (
            <div className="lr-notice">
              <Clock size={14} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                {idleDays
                  ? `You hadn't used DrevoOS for ${idleDays} day${idleDays === 1 ? "" : "s"}, so we signed you out to keep your account safe.`
                  : "You'd been away a while, so we signed you out to keep your account safe."}
                {" "}Sign in to pick up where you left off.
              </span>
            </div>
          )}

          {/* BUYER-ENTRY: a new buyer's way in, above the sign-in form. It used to be a
              small link under it, and buyers missed it. Goes to /buyer-signup
              (BuyerAuthPage: consent tick + Google or email). Sellers sign up from
              the button under the form (.lr-sell). */}
          <a href="/buyer-signup" className="lr-buyer">
            <UserPlus size={22} className="lr-buyer-ic" aria-hidden="true" />
            <span className="lr-buyer-text">
              <span className="lr-buyer-t">{t("login.buyerTitle")}</span>
              <span className="lr-buyer-s">{t("login.buyerSub")}</span>
            </span>
            <ArrowRight size={18} className="lr-buyer-ic" aria-hidden="true" />
          </a>

          <div className="lr-or">
            <div className="lr-or-line" />
            <span className="lr-or-text">{t("login.orSignIn")}</span>
            <div className="lr-or-line" />
          </div>

          {/* Google — first of the sign-in ways */}
          <button
            type="button"
            className="lr-google"
            onClick={handleGoogleSignIn}
          >
            <GoogleIcon />
            {t("login.google")}
          </button>

          {/* OR divider */}
          <div className="lr-or">
            <div className="lr-or-line" />
            <span className="lr-or-text">{t("login.or")}</span>
            <div className="lr-or-line" />
          </div>

          {/* Email */}
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              handleLogin();
            }}
          >
            <div className="lr-field">
              <div className="lr-label-row">
                <label className="lr-label">{t("login.email")}</label>
              </div>
              <div className="lr-input-wrap">
                <input
                  className="lr-input"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
            </div>

            {/* Password — "Forgot password?" inline on label row */}
            <div className="lr-field">
              <div className="lr-label-row">
                <label className="lr-label">{t("login.password")}</label>
                <button
                  type="button"
                  className={`lr-forgot${showForgotPassword ? " active" : ""}`}
                  onClick={() => setShowForgotPassword((p) => !p)}
                >
                  {showForgotPassword ? t("login.backLink") : t("login.forgot")}
                </button>
              </div>
              <div className="lr-input-wrap">
                <input
                  className="lr-input pr"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="lr-eye"
                  onClick={() => setShowPassword((p) => !p)}
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    >
                      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    >
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Forgot password panel — inline, right below password */}
            {showForgotPassword && (
              <div className="lr-reset-panel">
                {resetSent ? (
                  <>
                    <p className="lr-success">
                      ✓ {t("login.codeSent")}
                    </p>
                    {/* The email carries a CODE, not a link, so the person needs
                        somewhere to type it. Leaving them on "check your inbox"
                        with no next step is the whole reason this flow changed. */}
                    <button
                      type="button"
                      className="lr-reset-btn"
                      onClick={() =>
                        navigate(`/reset-password?email=${encodeURIComponent(email.trim())}`)
                      }
                    >
                      {t("login.enterCode")}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="lr-reset-hint">
                      {t("login.resetHint")}
                    </p>
                    <button
                      type="button"
                      className="lr-reset-btn"
                      onClick={handlePasswordReset}
                      disabled={resetLoading}
                    >
                      {resetLoading ? t("login.sending") : t("login.sendCode")}
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Error */}
            {error && <div className="lr-error">⚠ {error}</div>}

            {/* Magic link panel — shown when Google/OTP user tries password */}
            {showMagicLink && (
              <div className="lr-magic">
                <p className="lr-magic-title">
                  {t("login.magicTitle")}
                </p>
                <p className="lr-magic-body">
                  {t("login.magicBody")}
                </p>
                <input
                  className="lr-magic-input"
                  type="email"
                  value={magicEmail}
                  onChange={(e) => setMagicEmail(e.target.value)}
                />
                {magicSent ? (
                  <p className="lr-success">
                    ✓ {t("login.magicSent")}
                  </p>
                ) : (
                  <button
                    type="button"
                    className="lr-magic-btn"
                    onClick={handleMagicLink}
                    disabled={magicLoading}
                  >
                    {magicLoading ? t("login.sending") : t("login.magicSend")}
                  </button>
                )}
              </div>
            )}

            {/* Submit */}
            <button type="submit" className="lr-submit" disabled={loading || lockSeconds > 0}>
              <div className="lr-shimmer" />
              {loading ? (
                <span className="lr-dots">
                  <span>·</span>
                  <span>·</span>
                  <span>·</span>
                </span>
              ) : lockSeconds > 0 ? (
                t("login.tryAgain", { s: lockSeconds })
              ) : (
                t("login.submit")
              )}
            </button>

            {!showMagicLink && (
              <button
                type="button"
                className="lr-forgot lr-magic-link"
                onClick={openMagicLink}
                style={{ display: "block", margin: "14px auto 0" }}
              >
                {t("login.magicInstead")}
              </button>
            )}
          </form>

          {/* Selling is the other sign-UP. Signing in never needs the question: the
              account's role decides where it lands. Buyers sign up from the card
              at the top. */}
          <div className="lr-sell-row">
            <span className="lr-create-text">{t("login.sellQuestion")}</span>
            <a href="/plans" className="lr-sell">{t("login.sellCta")}</a>
          </div>
          <p className="lr-legal-mobile">{legal}</p>
        </div>
      </div>
    </>
  );
}
