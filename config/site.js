// The site's domain, in ONE place (BRAND-1, 2026-10-16).
// The brand is moving from xdrive.my to drevo.my. Every check of "is this our
// own site?" and every storefront host goes through here, so switch day is a
// change to this file, not a hunt through the code: a missed hostname check
// is a broken sign-in (captcha, post-login redirect) that only shows in prod.
// Plain data + pure functions, no imports: api/og.js, api/sitemap.js and
// api/robots.js run on the edge and import this file too.
//
// Switched to drevo.my on 2026-11-04 (BRAND-1 step 2). ROOT_DOMAIN is the
// canonical one (links, canonical tags, sitemap). The old domain, xdrive.my, is
// being dropped and is not trusted: it is not one of OWN_DOMAINS. Its redirects
// in vercel.json only send visitors here and grant nothing.
export const ROOT_DOMAIN = "drevo.my";
export const SITE_URL = `https://${ROOT_DOMAIN}`;
// The staging preview's FIXED address (Vercel's branch alias for `staging`). Every push also
// gets a random one-off address (shift-<random>-shift-os.vercel.app); sign-in cannot work on
// those, because Cloudflare Turnstile only runs on hostnames listed on the widget. List THIS
// one once in Cloudflare and always test staging here.
export const STAGING_HOST = "shift-os-git-staging-shift-os.vercel.app";
// Every domain we serve (or redirect) from. ROOT_DOMAIN first.
// Where "log out" lands. A Vercel preview (staging or a per-push build) must stay on itself:
// it was sending everyone to production drevo.my/login, so testing on staging kept ending up
// on the live site. Production and the dealer subdomains keep going to drevo.my.
export function loginUrl() {
    try {
        if (typeof window !== "undefined" && window.location.hostname.endsWith(".vercel.app"))
            return "/login";
    }
    catch { /* no window */ }
    return `https://${ROOT_DOMAIN}/login`;
}
export const OWN_DOMAINS = [...new Set([ROOT_DOMAIN, "drevo.my"])];
function clean(hostname) {
    return String(hostname || "").toLowerCase();
}
// True on any of our domains or one of their subdomains (www, dealer
// storefronts). False on localhost, Vercel previews and everything else.
export function isOwnHost(hostname) {
    const h = clean(hostname);
    return OWN_DOMAINS.some((d) => h === d || h.endsWith(`.${d}`));
}
// The dealer storefront label in "<sub>.<domain>", or null for the bare domain,
// www, a nested name, or a host that is not ours.
export function storefrontSubdomain(hostname) {
    const h = clean(hostname);
    for (const d of OWN_DOMAINS) {
        if (h === d || h === `www.${d}`)
            return null;
        if (h.endsWith(`.${d}`)) {
            const sub = h.slice(0, -(d.length + 1));
            return sub && !sub.includes(".") ? sub : null;
        }
    }
    return null;
}
// Does a referrer URL (or bare host) point at one of our own pages?
export function isOwnUrl(url) {
    if (!url)
        return false;
    try {
        return isOwnHost(new URL(url).hostname);
    }
    catch {
        return isOwnHost(url);
    }
}
