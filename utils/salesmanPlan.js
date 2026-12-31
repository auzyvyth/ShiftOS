/**
 * isPremiumSalesman(profile) MUST mirror the DB's _salesman_is_premium(id) / is_salesman_premium()
 * (never drift) — same rule as getDealerIdFromProfile / get_my_dealer_id().
 *
 * Why this exists: every surface used to ask `profile.plan === 'salesman_full'`,
 * and `plan` is a column the salesman can write to their OWN profiles row. The
 * escalation trigger deliberately allows a salesman to move their plan between
 * 'salesman_lite' and 'salesman_full' (that is how the upgrade screen works), so
 * one line in the browser console handed a Lite user the whole paid tier. The
 * DB gate now requires a signal the user cannot write; the UI has to ask the
 * same question or the two disagree and a self-flipper lands on a Premium panel
 * where every feature is refused by RLS.
 *
 * Pinned against self-service edits by prevent_profile_privilege_escalation:
 *   dealer_id       - tenant moves are blocked outright
 *   plan_expires_at - reset to its old value on any user update
 *   payment_status  - reset to its old value / NULL on any user update
 */
export function isPremiumSalesman(profile) {
    if (!profile)
        return false;
    if (profile.role !== 'salesman')
        return false;
    if (profile.is_active === false)
        return false;
    if (profile.plan !== 'salesman_full')
        return false;
    // Granted by their dealer — no expiry, revoked when they are unlinked.
    if (profile.dealer_id)
        return true;
    // Self-paid and still inside the paid window.
    if (profile.plan_expires_at && new Date(profile.plan_expires_at) > new Date())
        return true;
    // Self-paid or comped, confirmed off-platform.
    return profile.payment_status === 'received';
}
/**
 * READ THIS FIRST (LITE-TASTE, owner 2026-12-21: "the code or database code is confusing").
 * `profile.plan` is what the seller CHOSE, not what they HAVE. When Premium (trial or paid) ends, nothing rewrites
 * the row: it keeps plan = 'salesman_full' and only `plan_expires_at` is in the past. That seller is LITE.
 * So never test `plan === 'salesman_full'` on its own; ask isPremiumSalesman / salesmanPlanState.
 * DB twin: _salesman_is_premium(id) (is_salesman_premium() = the same for the caller), migration 20261226a.
 *
 * salesmanPlanState(profile) -> { tier: 'premium' | 'lite' | null, why }
 *   why: 'dealer'   Premium, covered by their dealer (dealer_id)
 *        'paid'     Premium, plan_expires_at still ahead (trial or paid, see accountState.js for which)
 *        'comped'   Premium, payment_status = 'received'
 *        'ended'    Lite, plan says salesman_full but the paid/trial time is over
 *        'lite'     Lite, never had Premium (or chose Lite)
 *        'inactive' Lite, account switched off
 *   tier null = not a salesman.
 */
export function salesmanPlanState(profile) {
    if (!profile || profile.role !== 'salesman')
        return { tier: null, why: null };
    if (profile.is_active === false)
        return { tier: 'lite', why: 'inactive' };
    if (isPremiumSalesman(profile)) {
        return { tier: 'premium', why: profile.dealer_id ? 'dealer' : profile.payment_status === 'received' ? 'comped' : 'paid' };
    }
    return { tier: 'lite', why: profile.plan === 'salesman_full' ? 'ended' : 'lite' };
}
/** A salesman who is not Premium is Lite — there is no third tier. */
export function isLiteSalesman(profile) {
    return profile?.role === 'salesman' && !isPremiumSalesman(profile);
}
/**
 * LINKED-PREMIUM (owner, 2026-11-11): a salesman under a dealer should get the
 * Salesman Premium panel, with the data shared to the dealer's DMS. It is built as a
 * "linked mode" inside SalesmanPremium.jsx and stays OFF until switched on per device
 * (open /salesman-premium?linked=1 once; ?linked=0 turns it off) so the dealer
 * SalesmanPanel stays the default until the owner has click-tested it on staging.
 */
export function linkedPremiumOptedIn() {
    try {
        const q = new URLSearchParams(window.location.search).get('linked');
        if (q === '1')
            localStorage.setItem('xd_linked_premium', '1');
        if (q === '0')
            localStorage.removeItem('xd_linked_premium');
        return localStorage.getItem('xd_linked_premium') === '1';
    }
    catch {
        return false;
    }
}
