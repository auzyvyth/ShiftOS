// FIXED: auth-first account creation
// PLAN: uses account_plan enum for role differentiation
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
import { esc, senderName } from "../_shared/emailText.ts";

// Origin allowlist lives in ../_shared/cors.ts (MOBILE-4) — one list for every function.

// The project's auth policy requires a lowercase letter, an uppercase letter,
// a digit AND a symbol. The old generator drew letters and digits only, so
// createUser rejected it ("Password should contain at least one character of
// each") and no account could be made. Guarantee one of each class, then shuffle.
function generatePassword(length = 14): string {
  const classes = [
    "abcdefghjkmnpqrstuvwxyz",
    "ABCDEFGHJKLMNPQRSTUVWXYZ",
    "23456789",
    "!@#$%^&*-_",
  ];
  const all = classes.join("");
  const rand = (n: number) => {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] % n;
  };
  const chars = classes.map((c) => c[rand(c.length)]);
  while (chars.length < length) chars.push(all[rand(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

// Same allowed values as the profiles CHECK constraints
// (profiles_seller_type_check, profiles_new_car_brand_check). Checked here so a
// bad value is a clear invalid_input instead of a failed profile write, which
// deletes the half-made login and reads "profile_creation_failed".
const SELLER_TYPES = ["broker", "new_car", "private"];
const NEW_CAR_BRANDS = ["Proton", "Perodua", "Toyota", "BYD", "Honda", "Jaecoo", "Hyundai", "Jetour"];

// What a platform-set-up page holds, as label/value rows for the setup email,
// so the seller sees exactly what was filled in for them. Built from the
// SAVED profile row, never the request body, so the email can't list
// something the database refused.
const DETAIL_COLUMNS =
  "full_name, email, dealership, slug, whatsapp_number, state, city, location, seller_type, new_car_brand, plan, plan_expires_at, job_title, bio";
function setupDetails(p: any, base: string): Array<[string, string]> {
  const how = p.seller_type === "private" ? "Private seller"
    : [p.seller_type === "broker" ? "Broker / Agent" : null, p.new_car_brand ? `New car advisor (${p.new_car_brand})` : null]
      .filter(Boolean).join(" + ");
  const until = p.plan_expires_at
    ? new Date(p.plan_expires_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kuala_Lumpur" })
    : null;
  const plan = p.plan === "salesman_full" ? `Premium${until ? `, free until ${until}` : ""}` : "Lite (free)";
  const rows: Array<[string, string | null]> = [
    ["Name", p.full_name],
    ["Email", p.email],
    ["Business name", p.dealership],
    ["Your page", p.slug ? `${base}/s/${p.slug}` : null],
    ["WhatsApp", p.whatsapp_number],
    ["Area", [p.city, p.state].filter(Boolean).join(", ") || null],
    ["Shop address", p.location],
    ["How you sell", how || null],
    ["Plan", plan],
    ["Job title", p.job_title],
    ["Bio", p.bio],
  ];
  return rows.filter((r): r is [string, string] => !!r[1]);
}

// Emails the salesman a one-time recovery link to set their own password and
// finish onboarding. Uses the SAME Resend channel as send-document
// (RESEND_API_KEY) — NOT Supabase Auth SMTP. Returns whether the email was
// actually sent so the caller can fall back to a temp password. Shared by the
// create flow and the "resend setup email" action from the dealer Team tab.
async function sendSetupEmail(
  adminClient: any,
  email: string,
  fullName: string,
  dealershipName: string,
  // Standalone seller whose page the platform owner set up for them (console >
  // Create seller). There is no dealership, so "X has created your salesman
  // account" would name the seller as their own employer.
  standalone = false,
  // Where the "Set your password" button points. null = the old Supabase
  // action link (kept for clients deployed before the set-password page).
  setPasswordBase: string | null = null,
  details: Array<[string, string]> = [],
): Promise<boolean> {
  try {
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) return false;
    const { data: linkData } = await adminClient.auth.admin.generateLink({
      type: "recovery",
      email,
      // Route through /reset-password (a known-allowlisted redirect URL) with a
      // flow marker; ResetPasswordPage hands a first-time salesman off to the
      // /salesman-setup welcome page once the recovery session is established.
      options: { redirectTo: "https://drevo.my/reset-password?flow=setup" },
    });
    // The new link carries the hashed token to OUR page, which verifies it
    // only when the seller presses "Set password". Supabase's own action link
    // spends the token on the first GET, so a mail scanner or a second tap
    // burned it and the seller landed on a code screen they had no code for.
    const hashed = linkData?.properties?.hashed_token;
    const actionLink = setPasswordBase && hashed
      ? `${setPasswordBase}/salesman-setup?token_hash=${encodeURIComponent(hashed)}&type=recovery`
      : linkData?.properties?.action_link;
    if (!actionLink) return false;
    const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") || "onboarding@resend.dev";
    const brand = standalone ? "XDrive" : dealershipName;
    const heading = standalone ? "Your seller page is ready" : "Welcome to the team";
    const intro = standalone
      ? `Hi ${fullName}, XDrive has set up your seller page and added your cars.`
      : `Hi ${fullName}, ${dealershipName} has created your salesman account on ShiftOS.`;
    const ask = standalone
      // Cars go live without the ID check since 20261017b; it only earns the
      // Verified badge. This line used to say the opposite.
      ? "Set your own password to take it over. Your cars are already live on your page."
      : "Set your password to finish setting up and access your dashboard:";
    const detailsHtml = details.length
      ? `<p style="margin:0 0 8px;font-size:12px;color:#6b7280;">What we set up for you. You can change any of it in Settings.</p>
    <table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 24px;font-size:13px;">${details.map(([k, v]) =>
      `<tr><td style="padding:7px 12px 7px 0;color:#6b7280;vertical-align:top;white-space:nowrap;border-top:1px solid #f3f4f6;">${esc(k)}</td><td style="padding:7px 0;color:#111827;border-top:1px solid #f3f4f6;word-break:break-word;">${esc(v).replace(/\n/g, "<br>")}</td></tr>`).join("")}</table>`
      : "";
    const html = `<!DOCTYPE html><html><body style="margin:0;padding:24px 0;background:#f4f4f5;font-family:'Helvetica Neue',Arial,sans-serif;">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 16px rgba(0,0,0,0.08);">
  <div style="background:#111827;padding:28px 32px;color:#fff;">
    <p style="margin:0 0 4px;font-size:12px;color:#9ca3af;">${esc(brand)}</p>
    <h1 style="margin:0;font-size:22px;font-weight:700;">${heading}</h1>
  </div>
  <div style="padding:28px 32px;color:#374151;font-size:14px;line-height:1.6;">
    <p style="margin:0 0 16px;">${esc(intro)}</p>
    <p style="margin:0 0 24px;">${ask}</p>
    ${detailsHtml}
    <a href="${actionLink}" style="display:inline-block;background:#dc2626;color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:13px 28px;border-radius:8px;">Set your password</a>
    <p style="margin:24px 0 0;font-size:12px;color:#9ca3af;">This link works once and expires. If we send you another setup email, only the newest link works. If it no longer works, use &quot;Forgot password&quot; on the sign-in page.</p>
  </div>
  <div style="background:#f9fafb;padding:18px 32px;border-top:1px solid #e5e7eb;text-align:center;">
    <p style="margin:0;font-size:11px;color:#9ca3af;">Sent by ${esc(brand)} via ShiftOS</p>
  </div>
</div></body></html>`;
    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${senderName(brand)} <${fromEmail}>`,
        to: [email],
        subject: standalone ? "Your XDrive seller page is ready" : `Set up your ${senderName(dealershipName)} salesman account`,
        html,
      }),
    });
    if (!resendRes.ok) {
      console.error("[create-salesman] Resend error:", await resendRes.text());
    }
    return resendRes.ok;
  } catch (e) {
    console.error("[create-salesman] setup email failed:", e);
    return false;
  }
}

// Handover = the setup email goes out. Whoever set the account up (the platform
// owner adding cars) was signed in AS the seller, so the dashboard tour, the
// per-tab intros and the starter checklist already played for them and were
// marked done on the account (Yazeed, 2026-10-17). Put the account back to a
// fresh signup so the seller's first sign-in, by the setup link, Forgot
// password or the emailed credentials, starts with the tour.
// Only while setup_complete is not true: a seller who already took the account
// over and just asks for another link must not have their progress wiped.
async function freshFirstRun(adminClient: any, userId: string): Promise<void> {
  try {
    await adminClient
      .from("profiles")
      .update({ onboarding_tour_done: false, starter_tasks: {} })
      .eq("id", userId)
      .not("setup_complete", "is", true);
  } catch (e) {
    console.error("[create-salesman] fresh first run failed:", e);
  }
}

// An existing login the console may turn into a seller: an untouched buyer.
// reason: "seller" (already a seller/dealer/staff), "active" (a buyer who has
// used Drevo), "deleted", or "taken" (no profile row to judge by).
async function emptyBuyerShell(adminClient: any, email: string): Promise<{ id: string | null; reason: string }> {
  // Case-insensitive EXACT match. ilike treats _ and % as wildcards, so "ali_b@x.com" would also
  // match "alixb@x.com" and the console would set a password on the wrong person's login.
  // Escape them, then check the address again before touching anything.
  const want = email.trim().toLowerCase();
  const pattern = want.replace(/[\\%_]/g, (c) => "\\" + c);
  const { data: p } = await adminClient.from("profiles")
    .select("id, email, role, onboarding_complete, account_status")
    .ilike("email", pattern).maybeSingle();
  if (!p || String(p.email || "").trim().toLowerCase() !== want) return { id: null, reason: "taken" };
  if (p.role !== "buyer") return { id: null, reason: "seller" };
  if (p.account_status === "deleted") return { id: null, reason: "deleted" };
  if (p.onboarding_complete) return { id: null, reason: "active" };
  const used = [
    ["chat_threads", "buyer_id"], ["saved_cars", "user_id"], ["find_me_posts", "buyer_id"],
    ["reviews", "buyer_id"], ["listing_comments", "author_id"], ["car_listings", "dealer_id"],
  ];
  for (const [table, col] of used) {
    const { count, error } = await adminClient.from(table).select("id", { count: "exact", head: true }).eq(col, p.id);
    if (error || (count ?? 0) > 0) return { id: null, reason: "active" };
  }
  return { id: p.id, reason: "empty" };
}

// The set-password page lives on drevo.my. A staging preview gets links back
// to itself so the flow can be tested before it ships; a dealer subdomain does
// not (the salesman panel is on drevo.my).
function setPasswordBaseFor(origin: string | null): string {
  if (origin && /^https:\/\/shift-[a-z0-9-]+-shift-os\.vercel\.app$/.test(origin)) return origin;
  return "https://drevo.my";
}

// The plan's seat limit, checked HERE: the dashboard's check_seat_cap call is in the browser, so
// a direct call to this function skipped it. Same rule as check_seat_cap (active team members).
async function seatCapReached(adminClient: any, dealerId: string): Promise<{ cap: number; current: number } | null> {
  const { data: dealer } = await adminClient.from("profiles").select("plan").eq("id", dealerId).maybeSingle();
  if (!dealer?.plan) return null;
  const { data: pc } = await adminClient.from("plan_config").select("seat_cap").eq("plan", String(dealer.plan)).maybeSingle();
  if (pc?.seat_cap == null) return null;
  const { count } = await adminClient.from("profiles").select("id", { count: "exact", head: true })
    .eq("dealer_id", dealerId).eq("is_active", true);
  return (count ?? 0) >= pc.seat_cap ? { cap: pc.seat_cap, current: count ?? 0 } : null;
}

serve(async (req) => {
  // Echo the caller's real origin so dealer subdomains (*.drevo.my) pass the
  // browser CORS check. Reusing a null-origin header set here hardcoded the
  // allow-origin to https://xdrive.my, so every request from a dealer
  // storefront subdomain was blocked pre-flight -> "Server unreachable".
  const origin = req.headers.get("Origin");
  const cors = corsHeaders(origin);
  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }

  try {
    // ── Auth check ──────────────────────────────────────────────────────────
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "unauthorized" }, 401);

    const anonClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
    );
    const { data: { user }, error: authErr } = await anonClient.auth.getUser(
      authHeader.replace("Bearer ", ""),
    );
    if (authErr || !user) return json({ error: "unauthorized" }, 401);

    // ── Role check ──────────────────────────────────────────────────────────
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { data: callerProfile } = await adminClient
      .from("profiles")
      .select("role, id, dealership, dealer_id, is_active, full_name")
      .eq("id", user.id)
      .maybeSingle();

    // Owner / platform admin, or a MANAGER whose owner switched "Add staff" on (owner,
    // 2026-11-14). A manager adds salesmen to their own dealership only, always by setup email.
    const isManagerCaller = callerProfile?.role === "manager";
    if (!callerProfile || (!["dealer", "superadmin", "owner"].includes(callerProfile.role) && !isManagerCaller)) {
      return json({ error: "forbidden" }, 403);
    }
    if (isManagerCaller) {
      const { data: mgrRow } = await adminClient.from("role_permissions").select("permissions")
        .eq("dealer_id", callerProfile.dealer_id).eq("role", "manager").maybeSingle();
      const perms = mgrRow?.permissions || {};
      if (!callerProfile.dealer_id || callerProfile.is_active === false || perms.role_enabled === false || perms.add_staff !== true) {
        return json({ error: "not_allowed" }, 403);
      }
    }
    // The dealership this caller acts for: the owner IS it; a manager belongs to it.
    const callerDealer = isManagerCaller ? callerProfile.dealer_id : callerProfile.id;
    // Staff can be added (and setup emails sent) once the dealership is approved and active.
    if (callerProfile.role !== "superadmin") {
      const { data: home } = await adminClient.from("profiles")
        .select("approval_status, is_active").eq("id", callerDealer).maybeSingle();
      if (home?.approval_status !== "approved" || home?.is_active === false) {
        return json({ error: "not_approved" }, 403);
      }
    }

    // ── Parse body ──────────────────────────────────────────────────────────
    const body = await req.json().catch(() => ({}));
    // Clients that ship the set-password page say so; older builds still get
    // the old link, which their /reset-password page understands.
    const setPasswordBase = body.link === "set_password" ? setPasswordBaseFor(origin) : null;

    // ── Resend setup email (no new account) ─────────────────────────────────
    // The dealer's Team tab calls this when a salesman hasn't finished setup and
    // their emailed link has expired. Regenerates a fresh recovery link and
    // re-sends it; creates nothing.
    if (body.action === "resend_setup") {
      const targetEmail = body.email;
      if (!targetEmail) return json({ error: "invalid_input" }, 400);
      const { data: target } = await adminClient
        .from("profiles")
        .select("id, email, full_name, dealership, dealer_id, role")
        .eq("email", targetEmail)
        .maybeSingle();
      if (!target) return json({ error: "not_found" }, 404);
      // Authz: superadmin, or the salesman belongs to the caller's dealership
      // (owner/dealer are their own dealer, so their id IS the dealer_id).
      const isSuper = callerProfile.role === "superadmin";
      if (!isSuper && target.dealer_id !== callerDealer) {
        return json({ error: "forbidden" }, 403);
      }
      // Rate limit: every send REPLACES the link, so a double tap (no feedback
      // on the button, 2026-10-12: three sends in 12 seconds) killed the email
      // the seller then opened. Within a minute of the last send, keep it.
      const { data: authTarget } = await adminClient.auth.admin.getUserById(target.id);
      const lastSent = authTarget?.user?.recovery_sent_at ? Date.parse(authTarget.user.recovery_sent_at) : 0;
      if (lastSent && Date.now() - lastSent < 60_000) {
        return json({ success: true, email_sent: true, throttled: true });
      }
      const dealershipName = target.dealership || callerProfile.dealership || target.full_name || "Your dealership";
      let details: Array<[string, string]> = [];
      if (!target.dealer_id) {
        const { data: full } = await adminClient.from("profiles").select(DETAIL_COLUMNS).eq("id", target.id).maybeSingle();
        if (full) details = setupDetails(full, setPasswordBaseFor(origin));
      }
      await freshFirstRun(adminClient, target.id);
      const sent = await sendSetupEmail(adminClient, targetEmail, target.full_name || "there", dealershipName, !target.dealer_id, setPasswordBase, details);
      return json({ success: true, email_sent: sent });
    }

    const { email, full_name, dealer_id, plan, phone, slug } = body;
    // false = create the account but hold the setup email, so the platform
    // owner can add the seller's cars first and send it from the account
    // record ("Send setup email" -> resend_setup). Default keeps the dealer
    // Team tab's behaviour: email at once.
    const sendEmail = callerProfile.role !== "superadmin" || body.send_email !== false;

    if (!email || !full_name || !plan) {
      return json({ error: "invalid_input" }, 400);
    }
    if (!["salesman_full", "salesman_lite"].includes(plan)) {
      return json({ error: "invalid_input" }, 400);
    }

    const sellerType = body.seller_type ?? null;
    const newCarBrand = body.new_car_brand ?? null;
    if (sellerType !== null && !SELLER_TYPES.includes(sellerType)) return json({ error: "invalid_input" }, 400);
    if (newCarBrand !== null && !NEW_CAR_BRANDS.includes(newCarBrand)) return json({ error: "invalid_input" }, 400);
    const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

    // Authz: a dealer/owner caller may only create salesmen inside their OWN
    // tenant -- never trust a client-supplied dealer_id, or a dealer could
    // plant an account inside a competitor's tenant (cross-tenant IDOR).
    // Only superadmin may target an arbitrary dealer_id (or null, for a
    // standalone account).
    const isSuperCaller = callerProfile.role === "superadmin";
    const effectiveDealerId = isSuperCaller ? (dealer_id ?? null) : callerDealer;

    // Pay-first gate for solo Salesman Premium, mirrored from the DB trigger
    // prevent_profile_privilege_escalation's `gated` rule. That trigger no-ops
    // for this function's service-role writes (auth.uid() IS NULL short-
    // circuits it), so without this the row lands with payment_status NULL --
    // which SalesmanPremium.jsx treats as "grandfathered, pass" -- creating a
    // permanently free, unpaid Premium account.
    //
    // The one exception is the platform console's "Set up a seller" choosing
    // Premium (owner, 2026-10-18): that is the free month, granted the way
    // start_premium_trial() grants it (a paid-through date, the marker set so
    // it is never granted twice). Those triggers skip service-role writes, so
    // the fields are written here. Before this, the owner signed in as the
    // seller and started the free month from Lite settings by hand.
    //
    // Length (owner, 2026-10-25): 7 days, the same as a self-serve signup
    // (apply_premium_free_month). The console may pick 30 for a prospect who
    // was promised a month before the change; nothing else is accepted.
    const consoleFreeMonth = isSuperCaller && !effectiveDealerId && plan === "salesman_full";
    const trialDays = body.trial_days === 30 ? 30 : 7;
    const paymentStatus = plan === "salesman_full" && !effectiveDealerId && !consoleFreeMonth ? "pending" : null;
    const freeMonth = consoleFreeMonth
      ? {
        plan_expires_at: new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000).toISOString(),
        premium_trial_started_at: new Date().toISOString(),
      }
      : {};

    // Standalone page set up by the platform: what signup collects (how they
    // sell, where they are based, their trading name) plus what the seller
    // would otherwise type into Settings later. Used by both profile writes
    // below so the slow-trigger insert lands the same row.
    const standaloneFields = isSuperCaller && !effectiveDealerId
      ? {
        state: body.state ?? null,
        city: body.city ?? null,
        // Signup's rule: no business name -> the seller's own name
        // (SalesmanOnboarding.jsx activate()).
        dealership: text(body.dealership, 120) ?? full_name,
        seller_type: sellerType,
        new_car_brand: newCarBrand,
        location: text(body.location, 200),
        job_title: text(body.job_title, 60),
        bio: text(body.bio, 2000),
      }
      : {};

    if (!isSuperCaller && effectiveDealerId) {
      const full = await seatCapReached(adminClient, effectiveDealerId);
      if (full) return json({ error: "seat_cap", ...full }, 403);
    }

    const tempPassword = generatePassword();

    // ── Create auth user ────────────────────────────────────────────────────
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name,
        role: "salesman",
        plan,
        dealer_id: effectiveDealerId,
        // Same tags signUp() puts on an organic login (SalesmanOnboarding.jsx),
        // so anything that reads them treats both accounts alike.
        account_type: "salesman",
        tier: plan === "salesman_full" ? "premium" : "lite",
      },
    });

    let newUserId: string;
    let tookOver = false;
    if (createErr) {
      // Supabase says "A user with this email address has already been registered"
      // (code email_exists); the old "already registered" test never matched it.
      const m = createErr.message?.toLowerCase() ?? "";
      if ((createErr as any).code === "email_exists" || /already (been )?registered|already exists/.test(m)) {
        // TAKEOVER (owner, 2026-12-08): sellers often tap "Sign in with Google"
        // on Drevo before the owner sets them up, which leaves an empty BUYER
        // account holding their email, and the console could not set them up
        // at all. The platform console (standalone page only) turns such an
        // account into the seller instead. "Empty" = buyer, never finished
        // signup, not deleted, and nothing a buyer leaves behind (chats,
        // saved cars, Find me posts, reviews, questions, cars). Anything else
        // is still refused, with who holds the email.
        const shell = isSuperCaller && !effectiveDealerId
          ? await emptyBuyerShell(adminClient, email)
          : { id: null, reason: "taken" };
        if (!shell.id) return json({ error: "email_taken", holder: shell.reason }, 409);
        // The LOGIN must hold this exact address too (profiles.email can drift from auth).
        const { data: shellAuth } = await adminClient.auth.admin.getUserById(shell.id);
        if (String(shellAuth?.user?.email || "").trim().toLowerCase() !== email.trim().toLowerCase()) {
          return json({ error: "email_taken", holder: "taken" }, 409);
        }
        const { error: pwErr } = await adminClient.auth.admin.updateUserById(shell.id, {
          password: tempPassword,
          email_confirm: true,
          user_metadata: {
            full_name,
            role: "salesman",
            plan,
            account_type: "salesman",
            tier: plan === "salesman_full" ? "premium" : "lite",
          },
        });
        if (pwErr) {
          console.error("takeover updateUser error:", pwErr);
          return json({ error: pwErr.message }, 500);
        }
        newUserId = shell.id;
        tookOver = true;
      } else {
        console.error("createUser error:", createErr);
        return json({ error: createErr.message }, 500);
      }
    } else {
      newUserId = created.user.id;
    }

    // ── Update the auto-created profile ─────────────────────────────────────
    // handle_new_user trigger may not have fired yet; retry with a short wait
    let profileUpdated = false;
    for (let attempt = 0; attempt < 5; attempt++) {
      await new Promise((r) => setTimeout(r, 300));
      const { error: updateErr } = await adminClient
        .from("profiles")
        .update({
          full_name,
          role: "salesman",
          plan,
          dealer_id: effectiveDealerId,
          payment_status: paymentStatus,
          phone: phone ?? null,
          // Seed whatsapp_number from the dealer-entered phone — the salesman
          // panel Settings, storefront and enquiry buttons all read
          // whatsapp_number, so without this the dealer's number never surfaces.
          // The salesman can confirm/change it in the /salesman-setup onboarding.
          whatsapp_number: phone ?? null,
          slug: slug ?? null,
          dealership: callerProfile.role !== "superadmin"
            ? undefined  // will be set by the dealer's own dealership value below
            : undefined,
          ...standaloneFields,
          ...freeMonth,
          is_active: true,
          ...(tookOver ? { approval_status: "approved", onboarding_tour_done: false, starter_tasks: {} } : {}),
          // Dealer-created salesmen are fully provisioned here (tier, name, slug,
          // dealership all set by the dealer), so they must NOT be sent through the
          // self-serve tier-picker onboarding on first login. Mark them onboarded;
          // the emailed setup link below lets them set their own password.
          onboarding_complete: true,
        })
        .eq("id", newUserId);

      if (!updateErr) {
        profileUpdated = true;
        break;
      }
      // Profile row might not exist yet if trigger is slow
    }

    if (!profileUpdated && tookOver) {
      // The buyer row exists, so an insert would collide; never delete their login.
      return json({ error: "profile_creation_failed" }, 500);
    }

    if (!profileUpdated) {
      // Trigger never fired — create profile manually then clean up if it fails
      const { error: insertErr } = await adminClient.from("profiles").insert({
        id: newUserId,
        email,
        full_name,
        role: "salesman",
        plan,
        dealer_id: effectiveDealerId,
        payment_status: paymentStatus,
        phone: phone ?? null,
        whatsapp_number: phone ?? null,
        slug: slug ?? null,
        ...standaloneFields,
        ...freeMonth,
        is_active: true,
        onboarding_complete: true,
      });
      if (insertErr) {
        // Best-effort cleanup: delete auth user so no orphan is left
        await adminClient.auth.admin.deleteUser(newUserId);
        console.error("profile insert error:", insertErr);
        return json({ error: "profile_creation_failed" }, 500);
      }
    }

    // START-LOOK (owner, 2026-12-11; changed 2026-12-22): the page starts on a finished look, the same one a
    // self-signup gets (COPY of src/utils/pageSite.js startSiteFor, keep both the same): a brand advisor = the
    // Showroom + the advisor section order, everyone else = the Showroom with the default order (was the Recon
    // style until 2026-12-22; the Showroom now shows ordinary car photos in a uniform frame). Only when nothing is
    // saved (a takeover keeps any look). A Lite page ignores it until the seller goes Premium. Never fails the account.
    try {
      const start = newCarBrand && NEW_CAR_BRANDS.includes(newCarBrand)
        ? { v: 1, order: ["models", "cars", "promos", "delivery", "book", "calculator", "handover", "steps", "faq"], heroStart: "showroom" }
        : { v: 1, heroStart: "showroom" };
      await adminClient.from("profiles").update({ page_site: start }).eq("id", newUserId).is("page_site", null);
    } catch (e) {
      console.error("[create-salesman] start look failed:", e);
    }

    // Propagate dealership name from parent dealer
    let dealershipName = full_name;
    if (effectiveDealerId) {
      const { data: dealerRow } = await adminClient
        .from("profiles")
        .select("dealership")
        .eq("id", effectiveDealerId)
        .maybeSingle();
      if (dealerRow?.dealership) {
        dealershipName = dealerRow.dealership;
        await adminClient
          .from("profiles")
          .update({ dealership: dealerRow.dealership })
          .eq("id", newUserId);
      }
    }

    // Email the salesman a one-time link to set their own password, so they don't
    // depend on the dealer relaying the temp password. Non-fatal: if the Resend
    // key is unset or Resend errors, the dealer still gets temp_password to share.
    const { data: finalProfile } = await adminClient
      .from("profiles")
      .select("*")
      .eq("id", newUserId)
      .maybeSingle();

    const emailSent = sendEmail
      ? await sendSetupEmail(adminClient, email, full_name, dealershipName, !effectiveDealerId, setPasswordBase,
        !effectiveDealerId && finalProfile ? setupDetails(finalProfile, setPasswordBaseFor(origin)) : [])
      : false;

    // Only the platform admin ever sees a password: no setup email means no way in, so undo the account.
    if (!isSuperCaller && !emailSent) {
      await adminClient.auth.admin.deleteUser(newUserId);
      return json({ error: "email_failed", message: "The setup email could not be sent. Nothing was created." }, 502);
    }
    if (isManagerCaller) {
      // The owner hears about every account a manager makes (the row is also the push).
      await adminClient.from("dealer_notifications").insert({
        dealer_id: effectiveDealerId,
        type: "staff_added",
        title: "New salesman account",
        body: `${callerProfile.full_name || "Your manager"} added ${full_name} as a salesman.`,
        link_to: "/dashboard/team",
        ref_id: newUserId,
      });
    }

    return json({
      success: true,
      user_id: newUserId,
      temp_password: isSuperCaller ? tempPassword : undefined,
      email_sent: emailSent,
      took_over: tookOver,
      profile: finalProfile,
    });
  } catch (e) {
    console.error("create-salesman error:", e);
    return json({ error: "internal_error" }, 500);
  }
});
