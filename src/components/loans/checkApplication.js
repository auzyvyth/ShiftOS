// Which bank application came from this loan check?
// `loan_applications` has no check column, so the link is: the same lead, or
// for a walk-in (no lead) the same buyer name + car, made after the check.
// Newest wins. Used by the Loans tab list and the check's "apply" button, so a
// check already sent to a bank opens its application instead of the form again.
const norm = (s) => String(s || "").trim().toLowerCase();

export function applicationForCheck(check, applications = []) {
  if (!check) return null;
  const made = check.created_at ? Date.parse(check.created_at) : 0;
  const hits = applications.filter((a) => {
    // Same lead, unless the buyer moved to another car (a new case for the bank).
    if (check.lead_id) return a.lead_id === check.lead_id && !(check.listing_id && a.listing_id && check.listing_id !== a.listing_id);
    if (a.lead_id) return false;
    const name = norm(check.buyer_name);
    if (!name || norm(a.buyer_name) !== name) return false;
    if (norm(a.car_model) !== norm(check.answers?.car_name)) return false;
    return !made || !a.created_at || Date.parse(a.created_at) >= made;
  });
  return hits.sort((x, y) => String(y.created_at || "").localeCompare(String(x.created_at || "")))[0] || null;
}
