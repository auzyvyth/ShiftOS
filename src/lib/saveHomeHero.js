// The one writer of marketplace_settings.home_hero, from the console (superadmin only by RLS). Two cards share
// that column (HeroSlidesCard: headline + slides; FestiveTicksCard: festive), so each sends only its own keys
// and they are merged onto what is saved now. Returns { home_hero } or { error }.
import { platformClient as supabase } from "./platformClient";
import { invalidateMarketplaceSettingsCache } from "../hooks/useMarketplaceSettings";

const MKT_ID = "00000000-0000-0000-0000-000000000001";

export async function readHomeHero() {
  const { data, error } = await supabase.from("marketplace_settings").select("home_hero").eq("id", MKT_ID).maybeSingle();
  if (error || !data) return { error: error?.message || "Could not read the settings." };
  return { home_hero: data.home_hero || {} };
}

export async function saveHomeHero(patch) {
  const now = await readHomeHero();
  if (now.error) return now;
  const { data: { user } } = await supabase.auth.getUser();
  const home_hero = { ...now.home_hero, ...patch };
  const { data, error } = await supabase.from("marketplace_settings")
    .update({ home_hero, updated_at: new Date().toISOString(), updated_by: user?.id || null })
    .eq("id", MKT_ID)
    .select("id");
  if (error || !data?.length) return { error: error?.message || "Not saved. Only a superadmin can change this." };
  invalidateMarketplaceSettingsCache();
  return { home_hero };
}
