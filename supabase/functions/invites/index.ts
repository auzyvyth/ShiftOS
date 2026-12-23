import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders as sharedCors } from "../_shared/cors.ts";
import { esc, senderName } from "../_shared/emailText.ts";

// Origin allowlist lives in ../_shared/cors.ts (MOBILE-4) — one list for every function.
const corsHeaders = (origin: string | null) => sharedCors(origin, "POST, DELETE, OPTIONS");

function json(data: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
  });
}

// The project's password policy needs a lowercase letter, an uppercase letter, a digit AND a
// symbol (create-salesman learned this first): letters + digits alone are rejected by createUser,
// which would fail every invite made without a typed password (every manager-made one).
function generatePassword(length = 14): string {
  const classes = ["abcdefghjkmnpqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789", "!@#$%^&*-_"];
  const all = classes.join("");
  const rand = (n: number) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
  const chars = classes.map((c) => c[rand(c.length)]);
  while (chars.length < length) chars.push(all[rand(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) { const j = rand(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join("");
}

const ALLOWED_ROLES = ["manager", "accountant", "fi_officer", "admin"];

const ROLE_LABELS: Record<string, string> = {
  manager: "manager",
  admin: "admin",
  accountant: "accountant",
  fi_officer: "F&I officer",
};

// Emails a newly-invited back-office team member a one-time link to set their
// own password. Uses the SAME Resend channel as create-salesman/send-document
// (RESEND_API_KEY) — NOT Supabase Auth SMTP. Routes to /reset-password (the
// standard set-a-new-password page); once set they log in and are redirected by
// role. Returns whether the email actually sent so the caller can fall back to
// the temp password.
async function sendTeamSetupEmail(
  adminClient: any,
  email: string,
  fullName: string,
  dealershipName: string,
  roleLabel: string,
): Promise<boolean> {
  try {
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) return false;
    const { data: linkData } = await adminClient.auth.admin.generateLink({
      type: "recovery",
      email,
      options: { redirectTo: "https://drevo.my/reset-password" },
    });
    const actionLink = linkData?.properties?.action_link;
    if (!actionLink) return false;
    const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") || "onboarding@resend.dev";
    const html = `<!DOCTYPE html><html><body style="margin:0;padding:24px 0;background:#f4f4f5;font-family:'Helvetica Neue',Arial,sans-serif;">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 16px rgba(0,0,0,0.08);">
  <div style="background:#111827;padding:28px 32px;color:#fff;">
    <p style="margin:0 0 4px;font-size:12px;color:#9ca3af;">${esc(dealershipName)}</p>
    <h1 style="margin:0;font-size:22px;font-weight:700;">Welcome to the team</h1>
  </div>
  <div style="padding:28px 32px;color:#374151;font-size:14px;line-height:1.6;">
    <p style="margin:0 0 16px;">Hi ${esc(fullName)}, ${esc(dealershipName)} has created your ${roleLabel} account on ShiftOS.</p>
    <p style="margin:0 0 24px;">Set your password to finish setting up and access your dashboard:</p>
    <a href="${actionLink}" style="display:inline-block;background:#dc2626;color:#fff;text-decoration:none;font-weight:600;font-size:14px;padding:13px 28px;border-radius:8px;">Set your password</a>
    <p style="margin:24px 0 0;font-size:12px;color:#9ca3af;">This link is single use and expires. If it no longer works, use &quot;Forgot password&quot; on the ShiftOS login page and we will email you a 6-digit code.</p>
  </div>
  <div style="background:#f9fafb;padding:18px 32px;border-top:1px solid #e5e7eb;text-align:center;">
    <p style="margin:0;font-size:11px;color:#9ca3af;">Sent by ${esc(dealershipName)} via ShiftOS</p>
  </div>
</div></body></html>`;
    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${senderName(dealershipName)} <${fromEmail}>`,
        to: [email],
        subject: `Set up your ${senderName(dealershipName)} ${roleLabel} account`,
        html,
      }),
    });
    if (!resendRes.ok) {
      console.error("[invites] Resend error:", await resendRes.text());
    }
    return resendRes.ok;
  } catch (e) {
    console.error("[invites] setup email failed:", e);
    return false;
  }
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
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(origin) });
  }

  try {
    // ── Auth check ──────────────────────────────────────────────────────────
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "unauthorized" }, 401, origin);

    const anonClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
    );
    const { data: { user }, error: authErr } = await anonClient.auth.getUser(
      authHeader.replace("Bearer ", ""),
    );
    if (authErr || !user) return json({ error: "unauthorized" }, 401, origin);

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // ── Role check ──────────────────────────────────────────────────────────
    const { data: callerProfile } = await adminClient
      .from("profiles")
      .select("role, id, dealership, dealer_id, full_name")
      .eq("id", user.id)
      .maybeSingle();

    // The OWNER (and the platform admin) adds and removes staff. A MANAGER may add an admin only
    // when the owner has switched "Add staff" on for managers (owner, 2026-11-14), and never
    // removes anyone, never picks a password, never makes a manager / accountant / F&I officer.
    const isOwnerCaller = !!callerProfile && ["dealer", "superadmin", "owner"].includes(callerProfile.role);
    const isManagerCaller = callerProfile?.role === "manager";
    if (!callerProfile || (!isOwnerCaller && !isManagerCaller)) {
      return json({ error: "forbidden" }, 403, origin);
    }

    // ── DELETE /invites/:id ─────────────────────────────────────────────────
    // The dealership every write below belongs to comes from the CALLER, never
    // the request body. Taking dealer_id from the body let any dealer create a
    // "manager" under a competitor's dealership (get_my_dealer_id() would then
    // hand that account the competitor's leads), and the DELETE branch removed
    // any auth user by id, including other dealers and the superadmin.
    const isSuper = callerProfile.role === "superadmin";
    const callerDealerId = ["dealer", "owner", "superadmin"].includes(callerProfile.role)
      ? callerProfile.id
      : callerProfile.dealer_id;
    if (!isSuper && !callerDealerId) return json({ error: "forbidden" }, 403, origin);

    const url = new URL(req.url);
    const pathParts = url.pathname.split("/").filter(Boolean);
    const targetId = pathParts[pathParts.length - 1];

    if (req.method === "DELETE" && targetId && targetId !== "invites") {
      if (!isOwnerCaller) return json({ error: "owner_only" }, 403, origin);
      const { data: target } = await adminClient
        .from("profiles")
        .select("id, role, dealer_id")
        .eq("id", targetId)
        .maybeSingle();
      // Only a member of the caller's own team, never an owner-level account
      // and never yourself. A superadmin may remove any team member.
      const deletable = target
        && target.id !== user.id
        && !["dealer", "owner", "superadmin"].includes(target.role)
        && (isSuper || target.dealer_id === callerDealerId);
      if (!deletable) return json({ error: "forbidden" }, 403, origin);
      const { error: deleteErr } = await adminClient.auth.admin.deleteUser(targetId);
      if (deleteErr) {
        // Profile-only deletion if auth user not found
        await adminClient.from("profiles").delete().eq("id", targetId);
      }
      return json({ success: true }, 200, origin);
    }

    // ── POST /invites ────────────────────────────────────────────────────────
    if (req.method !== "POST") {
      return json({ error: "method_not_allowed" }, 405, origin);
    }

    const body = await req.json().catch(() => ({}));
    const { email, full_name, phone, dealership, slug, password, role } = body;
    // Superadmin may create a team member for a named dealership; everyone else
    // only ever creates one for their own.
    const dealer_id = isSuper ? (body.dealer_id ?? null) : callerDealerId;

    let ownDealership: string | null = null;

    if (!email || !full_name || !role) {
      return json({ error: "invalid_input" }, 400, origin);
    }
    if (!ALLOWED_ROLES.includes(role)) {
      return json({ error: "invalid_role" }, 400, origin);
    }

    // A manager: the owner's switch must be on, the manager active, and only an admin.
    if (isManagerCaller) {
      if (role !== "admin") return json({ error: "manager_role_limit" }, 403, origin);
      const [{ data: me }, { data: mgrRow }] = await Promise.all([
        adminClient.from("profiles").select("is_active").eq("id", user.id).maybeSingle(),
        adminClient.from("role_permissions").select("permissions")
          .eq("dealer_id", callerDealerId).eq("role", "manager").maybeSingle(),
      ]);
      const perms = mgrRow?.permissions || {};
      if (me?.is_active === false || perms.role_enabled === false || perms.add_staff !== true) {
        return json({ error: "not_allowed" }, 403, origin);
      }
    }

    // Staff can be added once the dealership is approved and active.
    if (!isSuper) {
      const { data: home } = await adminClient.from("profiles")
        .select("approval_status, is_active, dealership").eq("id", dealer_id).maybeSingle();
      if (home?.approval_status !== "approved" || home?.is_active === false) {
        return json({ error: "not_approved" }, 403, origin);
      }
      ownDealership = home.dealership ?? null;
    }

    // "Do you have a manager?" = No (Settings > Team): this dealership has no manager role.
    if (role === "manager" && dealer_id) {
      const { data: mgrRow } = await adminClient
        .from("role_permissions")
        .select("permissions")
        .eq("dealer_id", dealer_id)
        .eq("role", "manager")
        .maybeSingle();
      if (mgrRow?.permissions?.role_enabled === false) {
        return json({ error: "manager_role_off" }, 400, origin);
      }
    }

    if (!isSuper && dealer_id) {
      const full = await seatCapReached(adminClient, dealer_id);
      if (full) return json({ error: "seat_cap", ...full }, 403, origin);
    }

    // Only the platform admin may set a starting password. Everyone else's new staff get a random one
    // nobody sees, and set their own from the emailed link.
    const pw = isSuper && password && password.length >= 8 ? password : generatePassword();

    // ── Create auth user ────────────────────────────────────────────────────
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email,
      password: pw,
      email_confirm: true,
      user_metadata: { full_name, role, dealer_id: dealer_id ?? null },
    });

    if (createErr) {
      if (
        createErr.message?.toLowerCase().includes("already registered") ||
        createErr.message?.toLowerCase().includes("already exists")
      ) {
        return json({ error: "email_taken", message: "Email already in use." }, 409, origin);
      }
      console.error("createUser error:", createErr);
      return json({ error: createErr.message }, 500, origin);
    }

    const newUserId = created.user.id;

    // ── Upsert profile (wait for trigger) ───────────────────────────────────
    let profileOk = false;
    for (let attempt = 0; attempt < 5; attempt++) {
      await new Promise((r) => setTimeout(r, 300));
      const { error: updateErr } = await adminClient
        .from("profiles")
        .update({
          full_name,
          role,
          dealer_id: dealer_id ?? null,
          phone: phone ?? null,
          slug: slug ?? null,
          dealership: dealership ?? null,
          is_active: true,
        })
        .eq("id", newUserId);
      if (!updateErr) { profileOk = true; break; }
    }

    if (!profileOk) {
      const { error: insertErr } = await adminClient.from("profiles").insert({
        id: newUserId, email, full_name, role,
        dealer_id: dealer_id ?? null,
        phone: phone ?? null,
        slug: slug ?? null,
        dealership: dealership ?? null,
        is_active: true,
      });
      if (insertErr) {
        await adminClient.auth.admin.deleteUser(newUserId);
        return json({ error: "profile_creation_failed" }, 500, origin);
      }
    }

    // Email the new team member a link to set their own password (parity with
    // the salesman flow). If it cannot be sent, the
    // account is undone below (the platform admin gets temp_password instead).
    const dealershipName = (isSuper ? dealership : ownDealership) || callerProfile.dealership || "Your dealership";
    const emailSent = await sendTeamSetupEmail(
      adminClient, email, full_name, dealershipName, ROLE_LABELS[role] || "team",
    );

    // An account with no setup email would have no way in: undo it rather than hand out a password.
    if (!isSuper && !emailSent) {
      await adminClient.auth.admin.deleteUser(newUserId);
      return json({ error: "email_failed", message: "The setup email could not be sent. Nothing was created." }, 502, origin);
    }
    // The owner hears about every account a manager makes (this row is also the push).
    if (isManagerCaller) {
      await adminClient.from("dealer_notifications").insert({
        dealer_id: callerDealerId,
        type: "staff_added",
        title: "New staff account",
        body: `${callerProfile.full_name || "Your manager"} added ${full_name} (${ROLE_LABELS[role] || role}).`,
        link_to: "/dashboard/team",
        ref_id: newUserId,
      });
    }

    const { data: finalProfile } = await adminClient
      .from("profiles")
      .select("*")
      .eq("id", newUserId)
      .maybeSingle();

    return json({ success: true, invite: finalProfile, temp_password: isSuper ? pw : undefined, email_sent: emailSent }, 200, origin);
  } catch (e) {
    console.error("invites error:", e);
    // Return CORS for the caller's real origin so a dealer subdomain surfaces the
    // actual 500 instead of a browser CORS block masquerading as "server unreachable".
    return json({ error: "internal_error" }, 500, req.headers.get("Origin"));
  }
});
