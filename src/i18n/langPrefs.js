// The visitor's EXPLICIT language choice (they pressed BM or EN). Kept apart from
// i18next's own guess so a phone set to English does not quietly turn the site
// English: with no choice made, the site is Malay (owner rule, 2026-12-02).
//
// Stored in localStorage AND a year-long cookie (storage can be blocked or wiped;
// the cookie is shared with storefront subdomains). Signing up or in never
// clears it, so a buyer or seller keeps the language they were reading in.
// useLanguageAccountSync copies it onto the account for other devices.

export const DEFAULT_LANG = "ms";
const KEY = "drevo_lang";

const clean = (v) => {
  const c = String(v || "").toLowerCase().split("-")[0];
  return c === "ms" || c === "en" ? c : null;
};
export const normalizeLang = clean;

export function getChosenLang() {
  try {
    const v = clean(window.localStorage.getItem(KEY));
    if (v) return v;
  } catch { /* storage blocked: fall through to the cookie */ }
  try {
    const m = document.cookie.match(/(?:^|;\s*)drevo_lang=(ms|en)/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

export function setChosenLang(lng) {
  const v = clean(lng);
  if (!v) return;
  try { window.localStorage.setItem(KEY, v); } catch { /* cookie below still holds it */ }
  try {
    const host = window.location.hostname;
    const domain = /(^|\.)(drevo|xdrive)\.my$/.test(host) ? `; domain=.${host.match(/(drevo|xdrive)\.my$/)[0]}` : "";
    document.cookie = `drevo_lang=${v}; max-age=31536000; path=/; SameSite=Lax${domain}`;
  } catch { /* not persisted, still switches for this visit */ }
}
