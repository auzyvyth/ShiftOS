import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getBotToken } from "../_shared/telegramToken.ts";

// This post keeps its bold lines, so marks that would break Telegram's Markdown are taken out of the seller's own words.
const plain = (v: unknown) => String(v ?? "").replace(/[*_`[\]]/g, " ").replace(/ {2,}/g, " ").trim();

// wa.me needs 60 + the number once. Saved numbers already start with 60 (or 0 in old rows).
const waNumber = (v: unknown) => {
  const d = String(v ?? "").replace(/\D/g, "");
  return d.startsWith("60") ? d : "60" + d.replace(/^0+/, "");
};

serve(async (req) => {
  // Verify this came from Supabase, not an arbitrary caller. Fails CLOSED: the
  // old `if (secret && ...)` let everyone through whenever WEBHOOK_SECRET was
  // unset, and the body is a caller-supplied listing posted with the dealer's
  // own bot to the dealer's own channel.
  const secret = (Deno.env.get("WEBHOOK_SECRET") || "").trim();
  if (secret.length === 0 || req.headers.get("x-webhook-secret") !== secret) {
    return new Response("unauthorized", { status: 401 });
  }

  try {
    const payload = await req.json();
    const listing = payload.record;
    if (!listing) return new Response("no record", { status: 200 });

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, role, plan, dealer_id, full_name, telegram_channel_id, telegram_auto_post, dealership, whatsapp_number")
      .eq("id", listing.dealer_id)
      .maybeSingle();

    if (!profile) return new Response("no profile", { status: 200 });

    // A listing's dealer_id only points to a *salesman* profile when that
    // salesman owns themselves (Salesman Lite — no parent dealer). Linked
    // salesmen's listings carry the parent dealer's id instead, so this flag
    // cleanly identifies a Salesman Lite post.
    const isSalesmanLite = profile.role === "salesman";

    // Resolve the recipient channel + an oversight note:
    //  - Salesman Lite -> ping the platform superadmin's channel.
    //  - Everyone else -> their own configured channel (existing behaviour).
    // The bot token is read from profile_secrets (SEC-TG), never from profiles.
    let recipient = { telegram_channel_id: profile.telegram_channel_id, telegram_bot_token: "" };
    let posterNote = "";
    if (isSalesmanLite) {
      const { data: admins } = await supabase
        .from("profiles")
        .select("id, telegram_channel_id")
        .eq("role", "superadmin")
        .not("telegram_channel_id", "is", null);
      let found = null;
      for (const a of admins || []) {
        const token = await getBotToken(supabase, a.id);
        if (token && (a.telegram_channel_id || "").trim()) {
          found = { telegram_channel_id: a.telegram_channel_id, telegram_bot_token: token };
          break;
        }
      }
      if (!found) return new Response("no superadmin telegram", { status: 200 });
      recipient = found;
      posterNote = `🆕 *New Salesman Lite listing* — by ${plain(profile.full_name) || "a salesman"}\n\n`;
    } else {
      if (!profile.telegram_auto_post) return new Response("auto-post off", { status: 200 });
      recipient.telegram_bot_token = await getBotToken(supabase, profile.id);
      if (!recipient.telegram_bot_token || !profile.telegram_channel_id)
        return new Response("missing creds", { status: 200 });
    }

    const l = listing;
    const discount = l.original_price && l.selling_price && l.original_price > l.selling_price
      ? `\n🔥 *Hot Deal* — Save RM ${(l.original_price - l.selling_price).toLocaleString()} (${Math.round(((l.original_price - l.selling_price) / l.original_price) * 100)}% off)`
      : "";

    const lines = [
      `🚗 *${plain([l.year, l.brand, l.model, l.variant].filter(Boolean).join(" "))}*`,
      `━━━━━━━━━━━━━━━━━━━━━━`,
      ``,
      `📋 *DETAILS*`,
      l.mileage ? `• Mileage: ${Number(l.mileage).toLocaleString()} km` : null,
      l.engine_cc ? `• Engine: ${Number(l.engine_cc).toLocaleString()} cc` : null,
      l.transmission ? `• Transmission: ${plain(l.transmission)}` : null,
      l.colour ? `• Colour: ${plain(l.colour)}` : null,
      l.condition ? `• Condition: ${l.condition.charAt(0).toUpperCase() + l.condition.slice(1)}` : null,
      l.city || l.state ? `• Location: ${plain([l.city, l.state].filter(Boolean).join(", "))}` : null,
      ``,
      `💰 *PRICE: RM ${(l.selling_price || 0).toLocaleString()}*`,
      l.original_price && l.original_price > l.selling_price
        ? `~Was: RM ${l.original_price.toLocaleString()}~` : null,
      discount || null,
      l.features ? `\n✨ *FEATURES*\n${plain(l.features)}` : null,
      l.specs ? `\n🔧 *SPECS*\n${plain(l.specs)}` : null,
      l.options ? `\n📝 *ABOUT*\n${plain(l.options)}` : null,
      ``,
      profile.whatsapp_number
        ? `📲 *Enquire:* https://wa.me/${waNumber(profile.whatsapp_number)}`
        : null,
      ``,
      [l.brand, l.model, l.condition, l.state, "UsedCars", "Malaysia", "CarForSale"]
        .filter(Boolean)
        .map((t) => `#${plain(t).replace(/\s+/g, "")}`)
        .join(" "),
    ].filter((x) => x !== null).join("\n");

    const text = posterNote + lines;

    const hasPhoto = l.images && l.images.length > 0;
    const telegramUrl = `https://api.telegram.org/bot${recipient.telegram_bot_token}/${hasPhoto ? "sendPhoto" : "sendMessage"}`;

    const body = hasPhoto
      ? { chat_id: recipient.telegram_channel_id, photo: l.images[0], caption: text, parse_mode: "Markdown" }
      : { chat_id: recipient.telegram_channel_id, text: text, parse_mode: "Markdown" };

    const tgRes = await fetch(telegramUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const tgData = await tgRes.json();
    if (!tgData.ok) console.error("Telegram error:", tgData);

    return new Response("ok", { status: 200 });
  } catch (e) {
    console.error(e);
    return new Response("error", { status: 200 });
  }
});
