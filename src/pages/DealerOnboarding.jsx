import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import LegalContent from '../components/onboarding/LegalContent';
import PlanPickerModal from '../components/onboarding/PlanPickerModal';
import { isReservedSubdomain } from '../utils/reservedSubdomains';
import { isAdultFromIC } from '../utils/icAge';
import { MY_STATES, cityOptionsFor } from '../utils/locations';
import InfoHint from '../components/ui/InfoHint';
import DealerPendingApproval from '../components/DealerPendingApproval';
import { premiumLight as PL } from '../theme/tokens';
import { waLink } from '../utils/plans';
import useAuthCaptcha from '../hooks/useAuthCaptcha';
import { emailActionGate, EMAIL_ACTIONS } from '../utils/authThrottle';
import { advanceOnEnter } from '../utils/onboardingKeys';
import { isGoogleBlockedBrowser, GOOGLE_IN_APP_MESSAGE } from '../utils/installPrompt';
import PhoneInput from '../components/ui/PhoneInput';
import { toPlus60, isValidMyPhone, MY_PHONE_ERROR } from '../lib/phone';

// White theme, same look as the dealer dashboard (premiumLight): white cards floating
// on a light grey page, red for the main button, no tints and no pill shapes.
//
// Where this page connects:
//   account step  -> supabase.auth.signUp -> confirm email -> /auth/callback -> back here
//   identity step -> profiles upsert + rpc set_my_ic
//   phone step    -> rpc become_dealer (the ONLY way an account becomes a dealer)
//   submit        -> profiles upsert -> "Application sent" -> /dashboard
//   stuck         -> WhatsApp support (waLink), on every screen
const CSS = `
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
.eo-root{display:flex;height:100vh;height:100dvh;overflow:hidden;background:${PL.canvas};color:${PL.text};font-family:var(--xd-font-body,system-ui,sans-serif);}
.eo-left{width:340px;min-width:340px;background:${PL.card};box-shadow:${PL.shadow};display:flex;flex-direction:column;padding:36px 32px;overflow-y:auto;flex-shrink:0;position:relative;z-index:1;}
.eo-right{flex:1;min-width:0;overflow-y:auto;display:flex;flex-direction:column;align-items:center;padding:40px 32px;}
.eo-logo{display:flex;align-items:center;gap:10px;margin-bottom:28px;}
.eo-logo-img{height:20px;width:auto;display:block;}
.eo-plan{font-size:14px;font-weight:700;color:${PL.text};margin-bottom:8px;}
.eo-changeplan{align-self:flex-start;background:${PL.card};border:1px solid #d1d5db;border-radius:8px;padding:7px 12px;font-size:12px;font-weight:600;color:${PL.textSec};cursor:pointer;margin-bottom:28px;font-family:inherit;}
.eo-changeplan:hover{border-color:${PL.accent};color:${PL.text};}
.eo-step-list{display:flex;flex-direction:column;flex:1;}
.eo-step{display:flex;align-items:flex-start;gap:14px;position:relative;}
.eo-step:not(:last-child)::after{content:'';position:absolute;left:13px;top:30px;bottom:-4px;width:1px;background:#e5e7eb;}
.eo-step-dot{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0;background:${PL.card};}
.eo-dot-active{background:${PL.accent};color:#fff;}
.eo-dot-done{color:${PL.accent};border:1px solid ${PL.accent};}
.eo-dot-pending{color:${PL.textMuted};border:1px solid #d1d5db;}
.eo-step-info{padding:5px 0 18px;}
.eo-step-name{font-size:13px;font-weight:600;}
.eo-name-active{color:${PL.text};}
.eo-name-done{color:${PL.textSec};}
.eo-name-pending{color:${PL.textMuted};font-weight:500;}
.eo-features{margin-top:8px;padding-top:18px;border-top:1px solid ${PL.line};}
.eo-feature{display:flex;align-items:center;gap:10px;padding:4px 0;font-size:13px;color:${PL.textSec};}
.eo-feature-dot{width:5px;height:5px;border-radius:50%;background:${PL.accent};flex-shrink:0;}
.eo-form{width:100%;max-width:520px;margin:auto 0;background:${PL.card};border-radius:${PL.radius.card}px;box-shadow:${PL.shadow};padding:32px;animation:eo-up 0.28s ease both;}
@keyframes eo-up{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
.eo-eyebrow{font-size:12px;font-weight:600;color:${PL.textMuted};margin-bottom:8px;}
.eo-heading{display:flex;align-items:center;gap:8px;font-size:24px;font-weight:700;letter-spacing:-0.01em;line-height:1.2;margin-bottom:12px;}
.eo-label{display:block;font-size:13px;font-weight:600;color:${PL.textSec};margin-bottom:6px;margin-top:16px;}
.eo-inp,.eo-select{width:100%;height:48px;background-color:${PL.card};border:1px solid #d1d5db;border-radius:12px;color:${PL.text};font-family:inherit;font-size:16px;padding:0 14px;outline:none;transition:border-color 0.15s;}
.eo-inp:focus,.eo-select:focus{border-color:${PL.accent};}
.eo-inp:focus-within{border-color:${PL.accent};}
.eo-inp::placeholder{color:#9ca3af;}
.eo-select{cursor:pointer;-webkit-appearance:none;appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 14px center;}
.eo-select:disabled{color:${PL.textMuted};cursor:default;}
.eo-btn{width:100%;height:50px;background:${PL.accent};border:none;border-radius:12px;color:#fff;font-family:inherit;font-size:15px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;margin-top:22px;text-decoration:none;}
.eo-btn:hover:not(:disabled){background:${PL.accentText};}
.eo-btn:disabled{opacity:0.4;cursor:not-allowed;}
.eo-ghost{width:100%;height:48px;background:${PL.card};border:1px solid #d1d5db;border-radius:12px;color:${PL.text};font-family:inherit;font-size:14px;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:8px;margin-top:10px;}
.eo-ghost:hover:not(:disabled){border-color:${PL.textMuted};}
.eo-ghost:disabled{opacity:0.5;cursor:not-allowed;}
.eo-divider{display:flex;align-items:center;gap:14px;margin:18px 0;color:${PL.textMuted};font-size:12px;}
.eo-divider::before,.eo-divider::after{content:'';flex:1;height:1px;background:#e5e7eb;}
.eo-legal-wrap{border:1px solid #d1d5db;border-radius:12px;overflow:hidden;display:flex;flex-direction:column;height:300px;}
.eo-legal-scroll{flex:1;overflow-y:auto;padding:18px;scrollbar-width:thin;}
.eo-legal-foot{padding:10px 18px;border-top:1px solid #e5e7eb;font-size:12px;color:${PL.textMuted};}
.eo-legal-foot-ok{color:${PL.up};}
.eo-review-wrap{border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;}
.eo-review-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid ${PL.line};}
.eo-review-row:last-child{border-bottom:none;}
.eo-review-key{font-size:13px;color:${PL.textMuted};}
.eo-review-val{font-size:14px;font-weight:600;text-align:right;min-width:0;word-break:break-word;}
.eo-error{font-size:13px;color:${PL.accentText};margin-top:12px;padding:10px 14px;background:${PL.card};border:1px solid ${PL.accent};border-radius:12px;line-height:1.5;}
.eo-hint{font-size:13px;color:${PL.textMuted};margin-top:7px;line-height:1.5;}
.eo-link{color:${PL.accentText};font-weight:600;text-decoration:none;}
.eo-help{text-align:center;margin-top:18px;font-size:13px;color:${PL.textMuted};}
.eo-mobile-bar{display:none;justify-content:space-between;align-items:center;gap:12px;padding:0 4px 16px;width:100%;max-width:520px;}
.eo-center{min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px 16px;background:${PL.canvas};color:${PL.text};font-family:var(--xd-font-body,system-ui,sans-serif);}
.eo-center .eo-form{max-width:420px;margin:0;text-align:center;}
.eo-center .eo-logo{justify-content:center;}
.eo-center .eo-heading{justify-content:center;}
.eo-email{font-size:16px;font-weight:600;word-break:break-all;}
.eo-q{width:26px;height:26px;border-radius:50%;border:1px solid #d1d5db;background:${PL.card};color:${PL.textSec};font-family:inherit;font-size:13px;font-weight:700;cursor:pointer;}
@media(max-width:820px){
  .eo-left{display:none;}
  .eo-right{padding:20px 14px 32px;}
  .eo-mobile-bar{display:flex;}
  .eo-form{padding:22px 18px;margin:0;}
}
`;

const STEPS = [
  { label: 'Terms' },
  { label: 'Account' },
  { label: 'Identity' },
  { label: 'Phone' },
  { label: 'Business' },
  { label: 'Location' },
  { label: 'Subdomain' },
  { label: 'Submit' },
];

const TIERS = {
  starter: {
    label: 'Dealer Starter',
    price: 'RM 299 / mo',
    trial: '14-day free trial',
    features: [
      'Up to 30 active listings',
      'Full dealer dashboard',
      'Lead CRM + pipeline',
      'Team of up to 4 salesmen',
      'Analytics & reports',
      'Custom subdomain',
    ],
  },
  growth: {
    label: 'Dealer Growth',
    price: 'RM 599 / mo',
    trial: '14-day free trial',
    features: [
      'Up to 80 active listings',
      'Everything in Starter',
      'Up to 8 salesmen',
      'Priority WhatsApp support',
      'Assisted onboarding & stock import',
    ],
  },
  pro: {
    label: 'Dealer Pro',
    price: 'RM 1,199 / mo',
    trial: '14-day free trial',
    features: [
      'Up to 150 active listings',
      'Everything in Growth',
      'Team of up to 15',
      'AI Sales Manager chat',
      'Dedicated account manager',
      'SLA-backed uptime',
    ],
  },
};


function validateIC(ic) {
  return /^\d{12}$/.test(ic.replace(/-/g, ''));
}

function StepDot({ state, num }) {
  const cls = state === 'active' ? 'eo-dot-active' : state === 'done' ? 'eo-dot-done' : 'eo-dot-pending';
  return (
    <div className={`eo-step-dot ${cls}`}>
      {state === 'done' ? (
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="2.2">
          <polyline points="1.5 5 3.8 7.5 8.5 2.5" />
        </svg>
      ) : (
        String(num).padStart(2, '0')
      )}
    </div>
  );
}

function LeftPanel({ step, tier, onChangePlan }) {
  const cfg = TIERS[tier] || TIERS.starter;
  return (
    <div className="eo-left">
      <div className="eo-logo">
        <img src="/drevo-logo-dark.png" alt="Drevo" width="688" height="120" className="eo-logo-img" />
      </div>
      <p className="eo-plan">{cfg.label} &middot; {cfg.price}</p>
      <button type="button" className="eo-changeplan" onClick={onChangePlan}>Change plan</button>
      <div className="eo-step-list">
        {STEPS.map((s, i) => {
          const state = i < step ? 'done' : i === step ? 'active' : 'pending';
          return (
            <div key={i} className="eo-step">
              <StepDot state={state} num={i + 1} />
              <div className="eo-step-info">
                <div className={`eo-step-name eo-name-${state}`}>{s.label}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="eo-features">
        <p className="eo-hint" style={{ margin: '0 0 6px', fontWeight: 600 }}>{cfg.trial}</p>
        {cfg.features.map((f, i) => (
          <div key={i} className="eo-feature">
            <div className="eo-feature-dot" />
            <span>{f}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DealerOnboarding() {
  // AUTH-6: signUp goes through /auth/v1/signup, which the Supabase captcha
  // guards. Inert until the site key + dashboard toggle are both set.
  const { getToken } = useAuthCaptcha();
  const navigate = useNavigate();
  const { tier: tierParam } = useParams();
  const tier = ['starter', 'growth', 'pro'].includes(tierParam) ? tierParam : 'starter';

  const [step, setStep] = useState(0);
  const [showPlans, setShowPlans] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [userId, setUserId] = useState(null);
  // AUTH-1: set when we drop a guest (anonymous) session on the way in, so the
  // signup form can say why they are being asked to create an account.
  const [guestNotice, setGuestNotice] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [legalScrolled, setLegalScrolled] = useState(false);
  const [agreePdpa, setAgreePdpa] = useState(false);
  const [showResumeChoice, setShowResumeChoice] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [subTaken, setSubTaken] = useState(false);
  const [subReserved, setSubReserved] = useState(false);
  const [subChecking, setSubChecking] = useState(false);

  const [showPw, setShowPw] = useState(false);
  const [awaitingConfirm, setAwaitingConfirm] = useState(false);
  const [resendMsg, setResendMsg] = useState('');
  const [showResend, setShowResend] = useState(false);
  // SIGNUP-1: "is this really a dealership?" asked once per tab before the Terms.
  const [bizOk, setBizOk] = useState(() => {
    try { return sessionStorage.getItem('ob_biz_ok') === '1'; } catch { return false; }
  });
  const confirmBusiness = () => {
    try { sessionStorage.setItem('ob_biz_ok', '1'); } catch { /* ignore */ }
    setBizOk(true);
  };

  // The ONE step that makes this login a dealer (DB: become_dealer, migration
  // 20261210c). It checks it is the caller's own account, still a buyer, not a
  // guest, and a Malaysian mobile number, then saves the phone straight away.
  const savePhone = async () => {
    setErr('');
    setLoading(true);
    try {
      const { error } = await supabase.rpc('become_dealer', { p_phone: toPlus60(form.phone) });
      // Until 20261210c is applied the function does not exist and the account is
      // already a dealer (old default), so the old flow carries on.
      if (error && error.code !== 'PGRST202') throw error;
      setStep(4);
    } catch (e) {
      const m = String(e?.message || '');
      if (m.includes('invalid_phone')) setErr(MY_PHONE_ERROR);
      else if (m.includes('not_a_buyer')) setErr('This login is already a salesman account. Use a different email for your dealership.');
      else if (m.includes('guest_account')) setErr('Sign in with Google or an email account first.');
      else if (m.includes('account_locked')) setErr('This account is suspended or deleted. Message us on WhatsApp and we will sort it out.');
      else setErr(m || 'Could not save your number. Please try again.');
    } finally {
      setLoading(false);
    }
  };
  const [form, setForm] = useState({
    email: '', password: '', confirmPassword: '',
    fullName: '', icNumber: '',
    phone: '+60',
    dealerName: '', ssmNumber: '',
    state: '', city: '', address: '',
    subdomain: '',
  });

  const legalRef = useRef(null);
  // SCREENSHOT BUILD ONLY. Never merged.
  const pv = new URLSearchParams(window.location.search).get('pv');
  useEffect(() => {
    if (!pv) return;
    setForm(p => ({ ...p, email: 'owner@contohauto.my', fullName: 'Ahmad bin Abdullah', icNumber: '900101-10-1234', phone: '+60123456789', dealerName: 'Contoh Auto', state: 'Selangor', address: 'No. 1, Jalan Contoh', subdomain: 'contohauto' }));
    setUserEmail('owner@contohauto.my');
    const steps = { gate: 0, terms: 0, account: 1, identity: 2, phone: 3, business: 4, location: 5, subdomain: 6, review: 7, error: 7 };
    if (pv in steps) setStep(steps[pv]);
    setBizOk(pv !== 'gate');
    if (pv === 'check') { setAwaitingConfirm(true); setShowResend(false); }
    if (pv === 'resume') setShowResumeChoice(true);
    if (pv === 'sent') setSubmitted(true);
    if (pv === 'error') setErr('That subdomain is already taken');
  }, []);
  const subTimer = useRef(null);

  const upd = (k) => (val) => setForm(p => ({ ...p, [k]: val }));

  // Mirror Supabase's password policy (8+ chars + one of each class) so users
  // never hit an opaque server-side rejection on sign-up.
  const pwChecks = [
    { label: 'At least 8 characters', ok: form.password.length >= 8 },
    { label: 'A lowercase letter (a-z)', ok: /[a-z]/.test(form.password) },
    { label: 'An uppercase letter (A-Z)', ok: /[A-Z]/.test(form.password) },
    { label: 'A number (0-9)', ok: /[0-9]/.test(form.password) },
    { label: 'A symbol (!@#$%…)', ok: /[^a-zA-Z0-9]/.test(form.password) },
  ];
  const pwValid = pwChecks.every(c => c.ok);
  const pwMatch = form.password.length > 0 && form.password === form.confirmPassword;

  useEffect(() => {
    const init = async () => {
      if (pv) return;
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      // AUTH-1. A guest buyer browsing the marketplace holds an ANONYMOUS
      // session (that is how in-app chat works without an account). Adopting it
      // here is what converted one of those guests into a salesman account with
      // no email address -- a live storefront nobody can ever sign back into,
      // because there is no address to send a password reset to. The DB now
      // refuses that write (prevent_profile_privilege_escalation), so adopting
      // the session would only fail later with a raw error mid-form.
      //
      // Drop the guest session instead and let them create a real account. This
      // does end their guest chats, which is the honest trade: a seller account
      // has to be something they can log back into.
      if (session.user?.is_anonymous) {
        await supabase.auth.signOut();
        setGuestNotice(true);
        return;
      }

      setUserId(session.user.id);
      setUserEmail(session.user.email || '');

      const { data: profile } = await supabase
        .from('profiles')
        .select('onboarding_complete, full_name, phone, ic_number, ic_verified_at, dealership, role')
        .eq('id', session.user.id)
        .maybeSingle();

      if (profile?.onboarding_complete && profile?.role === 'dealer') {
        navigate('/dashboard');
        return;
      }

      // Google (or any OAuth) hands back a display name — use it when the profile
      // doesn't already carry one, so a Google user doesn't retype what we have.
      const metaName = (session.user?.user_metadata?.full_name || session.user?.user_metadata?.name || '').trim();

      // Only offer "resume or start over" when there's actual saved progress. A
      // bare stub (the handle_new_user default row, or a Google sign-in that never
      // filled anything in) has nothing to resume — treat it as a fresh start
      // instead of prompting over an empty form.
      // A name copied from Google is not progress either.
      const hasProgress = !!(profile && (profile.dealership || profile.phone || profile.ic_number
        || profile.ic_verified_at || (profile.full_name && profile.full_name !== metaName)));
      if (profile && hasProgress) {
        setForm(p => ({
          ...p,
          fullName: profile.full_name || metaName || p.fullName,
          icNumber: profile.ic_number || p.icNumber,
          phone: profile.phone || p.phone,
          dealerName: profile.dealership || p.dealerName,
        }));
        setShowResumeChoice(true);
        return;
      }

      if (metaName) setForm(p => ({ ...p, fullName: p.fullName || metaName }));
      // Two independent signals, either is enough: sessionStorage (same-tab resume)
      // OR the durable `consent` flag stamped into user_metadata at signUp() below
      // (survives the email-confirm link opening in a NEW tab/app, which has its
      // own empty sessionStorage — this was the actual bug: every email-confirm
      // signup has no ob_agreed in the new tab and got bounced back to Terms even
      // though they'd already agreed to reach the signup form in the first place).
      const agreedThisTab = sessionStorage.getItem('ob_agreed') === '1';
      const agreedOnAccount = session.user?.user_metadata?.consent === true;
      setStep((agreedThisTab || agreedOnAccount) ? 2 : 0);
    };
    init();
  }, []);

  const handleLegalScroll = () => {
    const el = legalRef.current;
    if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 50) setLegalScrolled(true);
  };

  const agreeLegal = () => {
    if (!legalScrolled || !agreePdpa) return;
    sessionStorage.setItem('ob_agreed', '1');
    setErr('');
    setStep(1);
  };

  const signInWithGoogle = async () => {
    if (isGoogleBlockedBrowser()) { setErr(GOOGLE_IN_APP_MESSAGE); return; }
    sessionStorage.setItem('ob_plan_slug', tier);
    sessionStorage.setItem('ob_account_type', 'dealer');
    sessionStorage.setItem('ob_agreed', '1');
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  };

  const signUp = async () => {
    setErr('');
    if (!pwValid) { setErr('Password needs 8+ characters with an uppercase, lowercase, number and symbol.'); return; }
    if (form.password !== form.confirmPassword) { setErr('Passwords do not match.'); return; }
    setLoading(true);
    try {
      const captchaToken = await getToken();
      const { data, error } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        // Persist onboarding context on the ACCOUNT (user_metadata) so confirming
        // on another device resumes the correct (dealer) flow at the right tier.
        options: {
          captchaToken,
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          // consent: true is the durable backup for the sessionStorage 'ob_agreed'
          // flag read in the init() resume check above — this one lives on the
          // account itself, so it's still there when the email-confirm link opens
          // in a different tab/device than the one that filled out this form.
          data: { account_type: 'dealer', tier, consent: true },
        },
      });
      if (error) throw error;
      // Empty identities array (no error) = email already registered.
      if (data?.user && (data.user.identities?.length ?? 0) === 0) {
        setErr('An account with this email already exists. Please log in instead.');
        return;
      }
      // The email must be confirmed first: until then there is no session, so the next
      // step could not save anything (same screen as SalesmanOnboarding).
      if (data?.user && !data.session) {
        setUserEmail(data.user.email);
        setAwaitingConfirm(true);
        return;
      }
      if (data?.user) {
        setUserId(data.user.id);
        setUserEmail(data.user.email);
        setStep(2);
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  const resendConfirmation = async () => {
    setResendMsg('');
    try {
      const gate = await emailActionGate(form.email, EMAIL_ACTIONS.RESEND);
      if (!gate.allowed) { setResendMsg(gate.message); return; }
      const captchaToken = await getToken();
      const { error } = await supabase.auth.resend({ type: 'signup', email: form.email, options: { captchaToken } });
      if (error) throw error;
      setResendMsg('Sent. Check your inbox (and spam folder).');
    } catch (e) {
      setResendMsg(e.message);
    }
  };

  const saveIdentity = async () => {
    setErr('');
    if (!form.fullName.trim()) { setErr('Full name is required'); return; }
    if (!validateIC(form.icNumber)) { setErr('Enter a valid 12-digit IC number (e.g. 901231-10-1234)'); return; }
    // The MyKad already encodes the owner's date of birth — verify 18+ from it
    // rather than asking for age again (redundant collection under PDPA).
    if (isAdultFromIC(form.icNumber) === false) { setErr('The dealership owner must be at least 18 years old.'); return; }
    setLoading(true);
    try {
      if (userId) {
        const { error } = await supabase.from('profiles').upsert({
          id: userId,
          full_name: form.fullName.trim(),
          // No role here (SIGNUP-1): a Google account starts as a buyer, and only
          // become_dealer (the phone step) may turn it into a dealer.
          onboarding_complete: false,
        }, { onConflict: 'id' });
        if (error) throw error;
        // Hash + store the IC (never plaintext). set_my_ic writes ic_hash +
        // ic_last4 + ic_verified_at and nulls ic_number — same secure path the
        // salesman flow uses. Previously the dealer flow wrote the raw IC into
        // profiles.ic_number, leaving a national ID in the clear.
        const icDigits = form.icNumber.replace(/\D/g, '');
        if (icDigits.length === 12) {
          const { error: icErr } = await supabase.rpc('set_my_ic', { p_ic: icDigits });
          if (icErr) throw icErr;
        }
      }
      setStep(3);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  const checkSubdomain = async (sub) => {
    if (!sub || sub.length < 3) { setSubTaken(false); return; }
    setSubChecking(true);
    try {
      // SECURITY DEFINER RPC — profiles RLS hides other dealers' rows, so a plain
      // select would wrongly report every taken subdomain as available. Reserved
      // names are surfaced separately via subReserved, so exclude them here.
      const { data: available } = await supabase.rpc('is_subdomain_available', { p_sub: sub });
      setSubTaken(available === false && !isReservedSubdomain(sub));
    } finally {
      setSubChecking(false);
    }
  };

  const handleSubChange = (val) => {
    const clean = val.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 30);
    upd('subdomain')(clean);
    setSubReserved(isReservedSubdomain(clean));
    clearTimeout(subTimer.current);
    subTimer.current = setTimeout(() => checkSubdomain(clean), 450);
  };

  const submit = async () => {
    setErr('');
    if (!form.dealerName.trim()) { setErr('Dealership name is required'); return; }
    if (!form.subdomain || form.subdomain.length < 3) { setErr('Choose a subdomain (at least 3 characters)'); return; }
    if (isReservedSubdomain(form.subdomain)) { setErr('That subdomain is reserved — please choose another'); return; }
    if (subTaken) { setErr('That subdomain is already taken'); return; }
    if (!form.state) { setErr('Please select your state'); return; }
    setLoading(true);
    try {
      const planMap = { starter: 'dealer_starter', growth: 'dealer_growth', pro: 'dealer_pro' };
      const { error } = await supabase.from('profiles').upsert({
        id: userId,
        email: userEmail,
        full_name: form.fullName.trim(),
        phone: toPlus60(form.phone),
        // IC is already hashed via set_my_ic at the identity step — never write
        // the raw number here (leaving a national ID in the clear breaches PDPA).
        role: 'dealer',
        dealership: form.dealerName.trim(),
        subdomain: form.subdomain,
        state: form.state,
        city: form.city || null,
        location: form.address || null,
        ssm_number: form.ssmNumber || null,
        is_active: true,
        onboarding_complete: true,
        plan: planMap[tier] || 'dealer_starter',
        // No payment gate at signup — the DB defaults grant a real 14-day
        // trial (subscription_status='trial', trial_ends_at=now()+14d) to
        // match the "free trial, no card" promise. Payment is collected at
        // trial end via the DealerPendingApproval expired gate.
        pdpa_consent: true,
        pdpa_consent_at: new Date().toISOString(),
        ic_deadline: null,
      }, { onConflict: 'id' });
      if (error) throw error;
      sessionStorage.removeItem('ob_agreed');
      sessionStorage.removeItem('ob_plan_slug');
      sessionStorage.removeItem('ob_account_type');
      setSubmitted(true);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  const resetAndStart = async () => {
    await supabase.auth.signOut();
    setShowResumeChoice(false);
    setUserId(null);
    setUserEmail('');
    setForm({ email: '', password: '', confirmPassword: '', fullName: '', icNumber: '', phone: '+60', dealerName: '', ssmNumber: '', state: '', city: '', address: '', subdomain: '' });
    setStep(0);
  };

  const helpText = `Hi, I need help signing up my dealership on Drevo${form.dealerName ? ` (${form.dealerName.trim()})` : ''}.`;
  const help = (where) => (
    <p className="eo-help">
      Stuck? <a className="eo-link" target="_blank" rel="noopener noreferrer"
        href={waLink(`${helpText} I am at: ${where}.${err ? ` It says: ${err}` : ''}`)}>WhatsApp us</a>
    </p>
  );
  const logo = (
    <div className="eo-logo">
      <img src="/drevo-logo-dark.png" alt="Drevo" width="688" height="120" className="eo-logo-img" />
    </div>
  );
  const centered = (children) => (
    <>
      <style>{CSS}</style>
      <div className="eo-center">
        <div className="eo-form">{logo}{children}</div>
      </div>
    </>
  );

  if (pv === 'activate') return <DealerPendingApproval variant="expired" planKey="dealer_starter" dealershipName="Contoh Auto" />;

  if (showResumeChoice) return centered(
    <>
      <div className="eo-heading">Finish your sign-up</div>
      <p className="eo-email">{userEmail}</p>
      <button className="eo-btn" onClick={() => { setShowResumeChoice(false); setStep(2); }}>Continue</button>
      <button className="eo-ghost" onClick={resetAndStart}>Use a different account</button>
      {help('Finish your sign-up')}
    </>
  );

  if (awaitingConfirm) return centered(
    <>
      <div className="eo-heading">Check your email</div>
      <p className="eo-email">{userEmail}</p>
      <div style={{ marginTop: 18 }}>
        <button type="button" className="eo-q" aria-label="No email?" aria-expanded={showResend}
          onClick={() => setShowResend(v => !v)}>?</button>
      </div>
      {showResend && (
        <>
          <p className="eo-hint">No email? Look in your spam folder.</p>
          <button className="eo-ghost" onClick={resendConfirmation}>Send it again</button>
          {resendMsg && <p className="eo-hint">{resendMsg}</p>}
          {help('Check your email')}
        </>
      )}
    </>
  );

  // Sent. Approval is the owner's, so this is the place to reach him.
  if (submitted) return centered(
    <>
      <div className="eo-heading">
        Application sent
        <InfoHint light text="We check every dealership. You can already use your dashboard while you wait." />
      </div>
      <p className="eo-email">{form.dealerName}</p>
      <a className="eo-btn" target="_blank" rel="noopener noreferrer"
        href={waLink(`Hi, please activate my dealership on Drevo: ${form.dealerName.trim()} (${form.subdomain}.drevo.my).`)}>
        WhatsApp us to activate
      </a>
      {/* Full load, so the dashboard reads the new dealer profile from scratch. */}
      <button className="eo-ghost" onClick={() => { window.location.href = '/dashboard'; }}>Open dashboard</button>
    </>
  );

  const canSubContinue = form.subdomain.length >= 3 && !subTaken && !subReserved && !subChecking;
  const optional = <span style={{ color: PL.textMuted, fontWeight: 400 }}> (optional)</span>;

  return (
    <>
      <style>{CSS}</style>
      {showPlans && <PlanPickerModal currentTier={tier} onClose={() => setShowPlans(false)} />}
      <div className="eo-root">
        <LeftPanel step={step} tier={tier} onChangePlan={() => setShowPlans(true)} />
        <div className="eo-right">
          <div className="eo-mobile-bar">
            <img src="/drevo-logo-dark.png" alt="Drevo" width="688" height="120" className="eo-logo-img" />
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="eo-hint" style={{ margin: 0 }}>{step + 1} / {STEPS.length}</span>
              <button type="button" className="eo-changeplan" style={{ margin: 0 }} onClick={() => setShowPlans(true)}>Change plan</button>
            </div>
          </div>

          <div className="eo-form" key={step} onKeyDown={advanceOnEnter}>

            {step === 0 && !bizOk && (
              <>
                <div className="eo-heading">
                  Is this for a dealership?
                  <InfoHint light text="DrevoOS runs a dealership: staff accounts, stock and costs, handover and documents. It is not a personal page. You will need the owner's IC and mobile number, and every dealership is checked." />
                </div>
                <button className="eo-btn" onClick={confirmBusiness}>Yes, register my dealership</button>
                <button className="eo-ghost" onClick={() => navigate('/for-salesmen')}>I sell cars myself</button>
                <button className="eo-ghost" onClick={() => navigate('/')}>I'm buying a car</button>
              </>
            )}

            {step === 0 && bizOk && (
              <>
                <div className="eo-heading">
                  Terms and privacy
                  <InfoHint light text="Read the Terms of Service, Privacy Policy and Data Processing Agreement. Scroll to the end to continue." />
                </div>
                <div className="eo-legal-wrap">
                  <div className="eo-legal-scroll" ref={legalRef} onScroll={handleLegalScroll}>
                    <LegalContent light />
                  </div>
                  <div className={`eo-legal-foot ${legalScrolled ? 'eo-legal-foot-ok' : ''}`}>
                    {legalScrolled ? 'You can accept now' : 'Scroll to the bottom'}
                  </div>
                </div>
                <label style={{ display: 'flex', gap: 11, alignItems: 'flex-start', marginTop: 16, cursor: 'pointer', fontSize: 13, lineHeight: 1.55, color: PL.textSec }}>
                  <input type="checkbox" checked={agreePdpa} onChange={e => setAgreePdpa(e.target.checked)}
                    style={{ width: 17, height: 17, marginTop: 1, flexShrink: 0, accentColor: PL.accent, cursor: 'pointer' }} />
                  <span>I consent to DrevoOS collecting and processing my personal data (including the owner's IC and business details) for account verification, in accordance with the PDPA 2010, and confirm the owner is at least 18 years old.</span>
                </label>
                <button className="eo-btn" onClick={agreeLegal} disabled={!legalScrolled || !agreePdpa}>
                  I agree, continue
                </button>
              </>
            )}

            {step === 1 && (
              <>
                <div className="eo-heading">
                  Create account
                  <InfoHint light text="Use your work email or Google. 14-day free trial, no credit card." />
                </div>
                <button className="eo-ghost" style={{ marginTop: 0 }} onClick={signInWithGoogle} disabled={loading}>
                  <svg width="17" height="17" viewBox="0 0 24 24">
                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                  </svg>
                  Continue with Google
                </button>
                <div className="eo-divider">or</div>
                <label className="eo-label" style={{ marginTop: 0 }}>Work email</label>
                <input className="eo-inp" type="email" placeholder="owner@yourdealership.com" value={form.email}
                  onChange={e => upd('email')(e.target.value)} autoComplete="email" />
                <label className="eo-label">Password</label>
                <div style={{ position: 'relative' }}>
                  <input className="eo-inp" type={showPw ? 'text' : 'password'} placeholder="Create a strong password" value={form.password}
                    onChange={e => upd('password')(e.target.value)} autoComplete="new-password" style={{ paddingRight: 62 }} />
                  <button type="button" onClick={() => setShowPw(v => !v)} tabIndex={-1}
                    style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: PL.textMuted, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                    {showPw ? 'Hide' : 'Show'}
                  </button>
                </div>
                {form.password.length > 0 && !pwValid && (
                  <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {pwChecks.map(c => (
                      <div key={c.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: c.ok ? PL.up : PL.textMuted }}>
                        <span style={{ width: 13, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                          {c.ok
                            ? <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                            : <span style={{ width: 4, height: 4, borderRadius: '50%', background: '#9ca3af' }} />}
                        </span>
                        {c.label}
                      </div>
                    ))}
                  </div>
                )}
                <label className="eo-label">Confirm password</label>
                <input className="eo-inp" type={showPw ? 'text' : 'password'} placeholder="Re-enter your password" value={form.confirmPassword}
                  onChange={e => upd('confirmPassword')(e.target.value)} autoComplete="new-password" />
                {form.confirmPassword.length > 0 && !pwMatch && (
                  <div className="eo-hint" style={{ color: PL.accentText }}>Passwords don't match</div>
                )}
                {guestNotice && (
                  <div className="eo-hint" style={{ marginTop: 12 }}>
                    You were browsing as a guest. Create an account so you can sign back in.
                  </div>
                )}
                {err && <div className="eo-error">{err}</div>}
                <button className="eo-btn" onClick={signUp} disabled={loading || !form.email || !pwValid || !pwMatch}>
                  {loading ? 'Creating account…' : 'Create account'}
                </button>
                <p className="eo-help" style={{ marginTop: 16 }}>
                  Already have an account? <a className="eo-link" href="/login">Sign in</a>
                </p>
              </>
            )}

            {step === 2 && (
              <>
                <div className="eo-heading">
                  Owner identity
                  <InfoHint light text="We check who owns the dealership. We keep only the last 4 digits and a scrambled check code, never your full IC number." />
                </div>
                <label className="eo-label" style={{ marginTop: 0 }}>Full name (as on IC)</label>
                <input className="eo-inp" type="text" placeholder="Ahmad bin Abdullah" value={form.fullName}
                  onChange={e => upd('fullName')(e.target.value)} autoComplete="name" />
                <label className="eo-label">IC number (MyKad)</label>
                <input className="eo-inp" type="text" inputMode="numeric" placeholder="901231-10-1234" maxLength={14} value={form.icNumber}
                  onChange={e => upd('icNumber')(e.target.value.replace(/[^\d-]/g, ''))} />
                {err && <div className="eo-error">{err}</div>}
                <button className="eo-btn" onClick={saveIdentity}
                  disabled={loading || !form.fullName.trim() || !validateIC(form.icNumber)}>
                  {loading ? 'Saving…' : 'Save and continue'}
                </button>
              </>
            )}

            {step === 3 && (
              <>
                <div className="eo-heading">
                  Contact number
                  <InfoHint light text="Used for dealership notifications and WhatsApp enquiries from buyers. Malaysian numbers only." />
                </div>
                <label className="eo-label" style={{ marginTop: 0 }}>Owner mobile number</label>
                <PhoneInput mobileOnly className="eo-inp" value={form.phone} onChange={upd('phone')} />
                {err && <div className="eo-error">{err}</div>}
                <button className="eo-btn"
                  onClick={savePhone}
                  disabled={loading || !isValidMyPhone(form.phone, { mobileOnly: true })}>
                  {loading ? 'Saving…' : 'Continue'}
                </button>
              </>
            )}

            {step === 4 && (
              <>
                <div className="eo-heading">Business details</div>
                <label className="eo-label" style={{ marginTop: 0 }}>Dealership name</label>
                <input className="eo-inp" type="text" placeholder="Fast Track Auto Sdn Bhd" value={form.dealerName}
                  onChange={e => upd('dealerName')(e.target.value)} />
                <label className="eo-label">
                  SSM number{optional}{' '}
                  <InfoHint light text="Needed within 14 days for full verification and advanced features." />
                </label>
                <input className="eo-inp" type="text" placeholder="e.g. 1234567-A" value={form.ssmNumber}
                  onChange={e => upd('ssmNumber')(e.target.value)} />
                {err && <div className="eo-error">{err}</div>}
                <button className="eo-btn"
                  disabled={!form.dealerName.trim() || loading}
                  onClick={() => { setErr(''); setStep(5); }}>
                  Continue
                </button>
              </>
            )}

            {step === 5 && (
              <>
                <div className="eo-heading">
                  Location
                  <InfoHint light text="Helps buyers find your dealership on drevo.my." />
                </div>
                <label className="eo-label" style={{ marginTop: 0 }}>State</label>
                <select className="eo-select" value={form.state}
                  onChange={e => setForm(p => ({ ...p, state: e.target.value, city: '' }))}>
                  <option value="">Select state</option>
                  {MY_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <label className="eo-label">City / area{optional}</label>
                <select className="eo-select" value={form.city} disabled={!form.state}
                  onChange={e => upd('city')(e.target.value)}>
                  <option value="">{form.state ? 'Select city / area' : 'Select a state first'}</option>
                  {cityOptionsFor(form.state, form.city).map(c => <option key={c} value={c}>{c}</option>)}
                </select>
                <label className="eo-label">Showroom address{optional}</label>
                <input className="eo-inp" type="text" placeholder="No. 1, Jalan Utama" value={form.address}
                  onChange={e => upd('address')(e.target.value)} />
                {err && <div className="eo-error">{err}</div>}
                <button className="eo-btn" disabled={!form.state || loading}
                  onClick={() => { setErr(''); setStep(6); }}>
                  Continue
                </button>
                <button className="eo-ghost" onClick={() => { setErr(''); setStep(4); }}>Back</button>
              </>
            )}

            {step === 6 && (
              <>
                <div className="eo-heading">
                  Your Drevo address
                  <InfoHint light text="Your dealership's public page. Letters and numbers, 3 to 30 characters." />
                </div>
                <div style={{ position: 'relative' }}>
                  <input className="eo-inp" type="text" placeholder="yourbrand" aria-label="Subdomain" value={form.subdomain}
                    onChange={e => handleSubChange(e.target.value)}
                    style={{ paddingRight: 96 }} />
                  {form.subdomain.length >= 3 && (
                    <span style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', fontSize: 12, fontWeight: 700, color: (subTaken || subReserved) ? PL.accentText : subChecking ? PL.textMuted : PL.up }}>
                      {subReserved ? 'Reserved' : subChecking ? 'Checking' : subTaken ? 'Taken' : 'Available'}
                    </span>
                  )}
                </div>
                <p className="eo-hint">{form.subdomain || 'yourbrand'}.drevo.my</p>
                {err && <div className="eo-error">{err}</div>}
                <button className="eo-btn" disabled={!canSubContinue || loading}
                  onClick={() => { setErr(''); setStep(7); }}>
                  Continue
                </button>
                <button className="eo-ghost" onClick={() => { setErr(''); setStep(5); }}>Back</button>
              </>
            )}

            {step === 7 && (
              <>
                <div className="eo-heading">
                  Check and send
                  <InfoHint light text="We check every dealership, within 24 hours." />
                </div>
                <div className="eo-review-wrap">
                  {[
                    ['Plan', (TIERS[tier] || TIERS.starter).label],
                    ['Owner', form.fullName],
                    ['Email', userEmail],
                    ['IC number', form.icNumber ? '••••••-••-' + form.icNumber.replace(/-/g, '').slice(-4) : '—'],
                    ['Phone', toPlus60(form.phone)],
                    ['Dealership', form.dealerName],
                    ['State', form.state],
                    ['Address', form.subdomain + '.drevo.my'],
                  ].map(([k, v]) => (
                    <div key={k} className="eo-review-row">
                      <span className="eo-review-key">{k}</span>
                      <span className="eo-review-val">{v}</span>
                    </div>
                  ))}
                </div>
                {err && <div className="eo-error">{err}</div>}
                <button className="eo-btn" onClick={submit} disabled={loading}>
                  {loading ? 'Sending…' : 'Send application'}
                </button>
                <button className="eo-ghost" onClick={() => { setErr(''); setStep(6); }} disabled={loading}>Back</button>
                <p className="eo-hint" style={{ textAlign: 'center', marginTop: 14 }}>
                  By sending, you confirm the details are correct and you agreed to our Terms, Privacy Policy and DPA.
                </p>
              </>
            )}

            {help(bizOk || step > 0 ? STEPS[step].label : 'Start')}
          </div>
        </div>
      </div>
    </>
  );
}
