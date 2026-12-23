// Did this unfinished account CHOOSE to sell? (`npm run test:sellerstub`)
//
// Used by ensureBuyerProfile (src/lib/buyerAuth.js), which every buyer sign-in runs, Google One Tap included.
// It used to turn any unfinished seller account into a buyer. That was right while the database gave every new
// Google account a default "dealer" row; since 20261210c a new account starts as a buyer, so an unfinished seller
// row now almost always belongs to someone part-way through seller sign-up, and a tap on One Tap threw that away.
// A salesman row is only ever written by the salesman wizard or an email seller sign-up. A dealer row counts when
// the account says so (account_type) or the wizard already saved something. A name alone does not: Google fills it.
export const SELLER_STUB_COLUMNS = 'phone, dealership, ic_last4';

export function choseToSell(profile, userMetadata) {
  if (!profile || !['dealer', 'owner', 'salesman'].includes(profile.role)) return false;
  if (profile.role === 'salesman') return true;
  const type = userMetadata?.account_type || userMetadata?.role;
  if (type === 'dealer' || type === 'salesman') return true;
  return !!(profile.phone || profile.dealership || profile.ic_last4);
}
