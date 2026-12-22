import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Daily cron worker (CHAT-PHOTOS, 2026-12-20). Deletes chat photos that are no
// longer kept. WHICH files is decided in the database, by
// public.chat_images_due_for_purge() (migration 20261222a_chat_photos.sql):
//   - photos in a closed or blocked chat with no message for 90 days,
//   - photos whose chat no longer exists,
//   - photos uploaded but never sent.
// This function only deletes them, through the Storage API, because SQL may not
// delete storage files directly (storage.protect_delete).
//
// Connected to:
//   cron job purge-chat-images (same migration) -> POST here daily
//   bucket chat-images                           -> files removed in batches
//   notify_ops                                   -> failures reach Telegram
//
// AUTH: same rule as purge-deleted-accounts (read its header). Accepts the
// Vault key the cron sends (get_cron_edge_key) or the service-role key, fails
// closed. Deploy with verify_jwt OFF, like the other cron workers.
// `?dry=1` lists what WOULD be deleted and deletes nothing.

const BATCH = 100;

// deno-lint-ignore no-explicit-any
async function alertOps(admin: any, text: string) {
  try {
    await admin.rpc("notify_ops", { p_key: "err:chat_image_purge", p_text: text.slice(0, 900) });
  } catch (e) {
    console.error("[purge-chat-images] notify_ops failed:", e);
  }
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

serve(async (req) => {
  try {
    const serviceKey = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey);

    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
    let cronKey = "";
    try {
      const { data, error } = await admin.rpc("get_cron_edge_key");
      if (error) console.error("[purge-chat-images] cron key lookup:", error.message);
      cronKey = (data || "").trim();
    } catch (e) {
      console.error("[purge-chat-images] cron key lookup threw:", e);
    }
    const accepted = [cronKey, serviceKey].filter((k) => k.length > 0);
    if (accepted.length === 0 || !token || !accepted.includes(token)) return json(401, { error: "unauthorized" });

    const dry = new URL(req.url).searchParams.get("dry") === "1";

    const { data: due, error: listErr } = await admin.rpc("chat_images_due_for_purge", { p_limit: 1000 });
    if (listErr) {
      console.error("[purge-chat-images] list error:", listErr);
      await alertOps(admin, `Chat photo clean-up failed\nCould not list files: ${listErr.message}`);
      return json(500, { error: "list_failed" });
    }
    const paths: string[] = (due || []).map((r: { path: string }) => r.path).filter(Boolean);

    if (dry) {
      console.log(`[purge-chat-images] dry run: ${paths.length} due`);
      return json(200, { success: true, dry: true, candidates: paths.length });
    }

    let removed = 0;
    const failures: string[] = [];
    for (let i = 0; i < paths.length; i += BATCH) {
      const batch = paths.slice(i, i + BATCH);
      const { error } = await admin.storage.from("chat-images").remove(batch);
      if (error) failures.push(`${batch.length} files: ${error.message}`);
      else removed += batch.length;
    }

    console.log(`[purge-chat-images] candidates ${paths.length}, removed ${removed}, failed batches ${failures.length}`);
    if (failures.length) {
      await alertOps(admin, `Chat photo clean-up: ${failures.length} batch(es) failed\n${failures.join("\n")}`);
    }
    return json(200, { success: true, candidates: paths.length, removed, failures });
  } catch (e) {
    console.error("[purge-chat-images] error:", e);
    return json(500, { error: "internal_error" });
  }
});
