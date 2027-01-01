// Which "page" an address is, for Console > Usage (USAGE-PAGE). Pure, tested: npm run test:usage.
// Used by src/hooks/useUsageRecorder.js. Public pages are counted as visits; a dashboard tab is
// counted for the signed-in seller (record_usage, migration 20270123a), never as a visit.

// Old dashboard addresses that open another tab.
const SELLER_ALIAS = { bookings: "enquiries", leadhistory: "enquiries", merge: "settings", socials: "settings" };
const STAFF = { manager: "manager_panel", accountant: "accountant_panel", fi: "fi_panel", admin: "admin_panel", accounts: "accounts_panel" };

// { app: 's' | 'd', key } for a dashboard, { app: 'public' } for a public page,
// null for what is not counted (the owner's console, the style guide, the old /salesman router).
export function usageTarget(pathname) {
  const [first = "", second = ""] = String(pathname || "").toLowerCase().split("/").filter(Boolean);
  if (first === "salesman-premium" || first === "salesman-lite") {
    const tab = second || "dashboard";
    return { app: "s", key: SELLER_ALIAS[tab] || tab };
  }
  if (first === "dashboard") return { app: "d", key: second || "overview" };
  if (STAFF[first]) return { app: "d", key: STAFF[first] };
  if (first === "platform" || first === "salesman" || first === "style-guide") return null;
  return { app: "public" };
}
