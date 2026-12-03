import { supabase } from "../supabaseClient";
import { markStarterTask } from "./starterTasks";

// BRAND-SEED (owner, 2026-12-03): a seller who picked a brand ("I am a Proton sales advisor")
// must open their panel with that brand's model cards already on their page, however the
// account was made. Signup fills them (SalesmanOnboarding), but it skipped them when the
// model list had not loaded yet, and a console-made account never got them at all
// (new_car_add_cards needs the seller's OWN session, and the console has none). So the
// panel finishes the job on its first open, once:
//  - only a standalone seller with `new_car_brand` set (linked salesmen sell the dealer's cars),
//  - only when they have NEVER had a model card, archived included (a seller who removed
//    them on purpose never gets them back),
//  - stamped `starter_tasks.brand_cards_seeded` afterwards, so it runs once per account.
// The same function and the same eligible-model rule as signup and Settings > New cars.

// Models new_car_add_cards can make a card for: platform photos + at least one active variant.
export async function loadStarterModels(brand) {
  if (!brand) return [];
  const [media, rows] = await Promise.all([
    supabase.from("new_car_model_media").select("model, images").eq("brand", brand),
    supabase.from("new_car_models").select("model").eq("brand", brand).eq("is_active", true),
  ]);
  if (media.error || rows.error) return null; // null = could not check, try again next open
  const count = {};
  for (const r of rows.data || []) count[r.model] = (count[r.model] || 0) + 1;
  return (media.data || [])
    .filter((m) => count[m.model] && m.images?.length)
    .map((m) => ({ model: m.model, photo: m.images[0], variants: count[m.model] }))
    .sort((a, b) => a.model.localeCompare(b.model));
}

const running = new Set();

// Returns how many cards were added (0 when nothing to do).
export async function seedBrandCards(userId, profile) {
  if (!userId || !profile?.new_car_brand || profile.dealer_id) return 0;
  if (profile.starter_tasks?.brand_cards_seeded) return 0;
  if (running.has(userId)) return 0;
  running.add(userId);
  try {
    const { count, error } = await supabase.from("car_listings")
      .select("id", { count: "exact", head: true })
      .eq("dealer_id", userId).not("new_car_model_id", "is", null);
    if (error) return 0;
    if (count > 0) { await markStarterTask(userId, "brand_cards_seeded", profile.starter_tasks); return 0; }
    const models = await loadStarterModels(profile.new_car_brand);
    // No model with photos yet (the console has not uploaded them): try again next open.
    if (!models?.length) return 0;
    const { data, error: e } = await supabase.rpc("new_car_add_cards", { p_models: models.map((m) => m.model) });
    if (e) { console.error("seedBrandCards:", e); return 0; }
    const added = (data || []).filter((r) => r.result === "added").length;
    await markStarterTask(userId, "brand_cards_seeded", profile.starter_tasks);
    return added;
  } finally {
    running.delete(userId);
  }
}
