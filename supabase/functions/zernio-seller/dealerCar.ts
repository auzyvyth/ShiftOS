// A broker may post a dealer's car only while it is on the broker's own page: active link with
// that dealer, broker paid up, dealer in good standing, car still available. The database
// decides (_page_broker, service role only), the same rule that routes a buyer's enquiry to
// the broker. Returns the broker's page name when allowed; the post's designs are signed with it.
export async function brokerSlugFor(admin: any, userId: string, slug: string | null, car: any): Promise<string | null> {
  if (!car || car.dealer_id === userId || !slug) return null;
  const { data, error } = await admin.rpc("_page_broker", { p_slug: slug, p_listing: car.id });
  return !error && data === userId ? slug : null;
}
