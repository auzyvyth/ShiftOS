// Which pages a dealer subdomain (<sub>.drevo.my) may serve (SUBDOMAIN-1, owner 2026-12-11).
// Every route in App.jsx used to open on EVERY subdomain, real or made up: chew.drevo.my/terms,
// sentimas.drevo.my/terms (no such dealer), even anyname.drevo.my/login, a believable phishing
// address showing our real sign-in page. middleware.js applies these two rules before the page loads:
//   1. A Drevo page (legal, sign-in, sign-up, plans, dashboards, articles...) on any subdomain
//      is sent to the same path on drevo.my. It is Drevo's page, not the dealer's.
//   2. Any other path on a subdomain that is NOT a live dealer is sent to drevo.my.
// Everything else stays on the dealer's site: the storefront (/ /cars /stories /calculator
// /compare), buyer pages that keep per-site state (/account /saved), and links that carry a
// token in the hash or a code from an email (/auth/* /reset-password /unsubscribe /loan /deal).
// Plain data + pure functions, no imports: the edge middleware imports this file.
// Tests: `npm run test:storefrontroutes`.

// First path segment of every Drevo-only page. A NEW Drevo page that a dealer site should not
// serve goes here; a new storefront page needs nothing.
export const DREVO_ONLY = new Set([
  "terms", "privacy", "delete-account",
  "login", "buyer-login", "buyer-signup", "signup", "register",
  "onboarding", "salesman-onboarding", "dealer-onboarding", "salesman-setup",
  "plans", "choose-plan", "shiftos", "dms", "features", "for-salesmen", "waitlist", "sensus-ai",
  "mindmap", "style-guide", "articles", "guides", "s", "find-me", "marketplace",
  "kalkulator-loan", "vehicle-services", "automotive-products", "deals", "en", "u", "q", "sales-advisors",
  "dashboard", "salesman", "salesman-lite", "salesman-premium",
  "manager", "accountant", "fi", "admin", "accounts", "platform",
]);

function firstSegment(pathname) {
  return String(pathname || "/").split("/")[1]?.toLowerCase() || "";
}

// True when this path is a Drevo page that must not be served on a dealer subdomain.
export function isDrevoOnlyPath(pathname) {
  // CMP-PAIRS: /compare is the buyer's own tray and stays on a dealer site; /compare/<pair> is Drevo's page.
  if (/^\/compare\/[^/]/i.test(String(pathname || ""))) return true;
  return DREVO_ONLY.has(firstSegment(pathname));
}

// Where a path on a subdomain that is not a dealer should land on drevo.my.
// Storefront car pages map to the marketplace's own addresses; the rest keep their path.
export function mainPathForUnknown(pathname) {
  const p = String(pathname || "/");
  if (p === "/cars" || p === "/cars/") return "/showroom";
  if (p.startsWith("/cars/")) return `/showroom/${p.slice(6)}`;
  return p;
}

// Only page loads are moved: never an API call, a POST, or an asset.
export function isPageRequest(method, pathname) {
  if (method !== "GET" && method !== "HEAD") return false;
  return !String(pathname || "").startsWith("/api/");
}
