// SEC-TG (2026-12-15): a profile's Telegram bot token lives in `profile_secrets`, which only the
// service role can read. Never select it from `profiles` in new code and never send it to a browser.
// The fallback to the old `profiles.telegram_bot_token` column keeps this working in the gap between
// deploying this function and applying 20261215a; after 20261215b that column is always empty.
// Pass the SERVICE ROLE client: no other client can read profile_secrets.
// deno-lint-ignore no-explicit-any
export async function getBotToken(supabase: any, profileId: string | null | undefined): Promise<string> {
  if (!profileId) return "";
  const { data: secret } = await supabase
    .from("profile_secrets")
    .select("telegram_bot_token")
    .eq("profile_id", profileId)
    .maybeSingle();
  const fromSecrets = (secret?.telegram_bot_token || "").trim();
  if (fromSecrets) return fromSecrets;
  const { data: legacy } = await supabase
    .from("profiles")
    .select("telegram_bot_token")
    .eq("id", profileId)
    .maybeSingle();
  return (legacy?.telegram_bot_token || "").trim();
}
