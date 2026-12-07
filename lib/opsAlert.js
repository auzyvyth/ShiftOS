/* eslint-env node */
// One way for an api/ route to tell the owner something broke: notify_ops
// (Telegram + superadmin push, 15-min throttle per key). Used where a buyer's
// lead could otherwise be lost with nothing shown (the buyer is already on
// WhatsApp, so the page cannot tell them).
// NEVER put a buyer's name, phone or message in the text: ops alerts leave the
// database (Telegram). An error code and the route are enough to look it up.
export async function opsAlert(supabase, key, text) {
  try {
    const { error } = await supabase.rpc('notify_ops', { p_key: key, p_text: String(text).slice(0, 900) });
    if (error) console.error('[opsAlert]', key, error.message);
  } catch (e) {
    console.error('[opsAlert]', key, e?.message);
  }
}
