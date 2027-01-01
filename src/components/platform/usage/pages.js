// USAGE-PAGE: the names of every page and button Console > Usage shows. Every one is listed even
// with zero, so a page nobody opens is visible. A new route needs a line HERE and in the SQL
// function _usage_page() (migration 20270123a); a new dashboard tab needs a line here only.
import { ARTICLES } from "../../../config/articleList";

// [key, name]
export const PUBLIC_PAGES = [
  ["home", "Home"], ["showroom", "Showroom"], ["car", "Car pages"], ["used_cars", "Used cars"],
  ["new_car_brand", "New cars: brand"], ["new_car_model", "New cars: model"], ["deals", "Deals"],
  ["find_me", "Find me"], ["advisors", "Sales advisors"], ["seller_page", "Seller pages"],
  ["dealer_page", "Dealer websites"], ["compare", "Compare"], ["compare_pair", "Compare: popular pairs"],
  ["saved", "Saved cars"], ["calculator", "Loan calculator"], ["brand_loan", "Loan calculator by brand"],
  ["quote_page", "Quote link"], ["loan_check", "Loan check link"], ["loan_docs", "Loan documents link"],
  ["deal_page", "Deal link"], ["stories", "Stories"], ["your-story", "Your story"], ["guides", "Guides"],
  ["articles", "Articles list"],
  ["account", "Buyer account"], ["account_messages", "Buyer messages"], ["buyer_profile", "Buyer profile"],
  ["buyer_login", "Buyer sign in and sign up"], ["login", "Seller sign in"], ["plans", "Plans"],
  ["seller_signup", "Seller sign up"], ["dealer_signup", "Dealer sign up"], ["auth", "Email and password links"],
  ["shiftos", "For dealers page"], ["for-salesmen", "For salesmen page"], ["features", "Feature pages"],
  ["waitlist", "Waitlist"], ["sensus-ai", "Sensus AI"], ["mindmap", "Mind map"],
  ["vehicle-services", "Vehicle services"], ["automotive-products", "Automotive products"],
  ["terms", "Terms"], ["privacy", "Privacy"], ["delete-account", "Delete account"], ["unsubscribe", "Unsubscribe"],
  ...ARTICLES.map((a) => [`article:${a.slug}`, `Article: ${a.title}`]),
  ["other", "Other addresses"],
];

export const SELLER_TABS = [
  ["dashboard", "Dashboard"], ["listings", "My listings"], ["leads", "Leads"], ["chat", "Chat"],
  ["analytics", "Analytics"], ["performance", "Performance"], ["enquiries", "Inbox"], ["sold", "Sold"],
  ["handover", "Handover"], ["customers", "Customers"], ["loans", "Loans"], ["quote", "Quote"],
  ["outreach", "Outreach"], ["services", "Services"], ["brokers", "Dealer stock"], ["incoming", "Incoming"],
  ["inventory", "Inventory"], ["team", "Team"], ["feedback", "Feedback"], ["help", "Help"], ["settings", "Settings"],
];

export const DEALER_TABS = [
  ["overview", "Overview"], ["listings", "Listings"], ["stock", "Stock and costs"], ["market", "Market demand"],
  ["crm", "CRM"], ["handover", "Handover"], ["customers", "Customers"], ["documents", "Documents"],
  ["analytics", "Analytics"], ["team", "Team"], ["storefront", "Storefront"], ["settings", "Settings"],
  ["manager_panel", "Manager panel"], ["accountant_panel", "Accountant panel"], ["fi_panel", "Finance panel"],
  ["admin_panel", "Admin panel"], ["accounts_panel", "Accounts panel"],
];

export const SELLER_TAPS = [["wa_link", "WhatsApp opened"], ["share_car", "Share"], ["post_social", "Post to socials"], ["poster", "Make a poster"]];
export const DEALER_TAPS = [["wa_link", "WhatsApp opened"], ["share_car", "Share"]];

export const PUBLIC_TAPS = [
  ["whatsapp_click", "WhatsApp a seller"], ["call_click", "Call a seller"], ["booking_click", "Book a viewing"],
  ["share", "Share a car"], ["car_saved", "Save a car"], ["compare", "Compare a car"],
  ["ask_open", "Ask the assistant"], ["find_me_sent", "Find me sent"],
];

// The home page's search box, drawn as itself.
export const HERO_TAPS = { offers: "hero_new_offers", search: "hero_search", advanced: "hero_advanced", typed: "search_run" };

// What sellers and dealers save (the names come from get_usage_metrics).
export const SELLER_FEATURES = [
  "Cars listed", "Leads added", "Calls and stage moves logged", "Bookings made", "Loan check", "Loan application",
  "Loan poster", "Live presentation", "Studio design saved", "Follow-up reminder", "AI caption",
  "AI WhatsApp reply", "Handover step ticked", "Seller note", "Featured a dealer car",
];
export const DEALER_FEATURES = [
  "Cars listed", "Leads added", "Calls and stage moves logged", "Bookings made", "Loan application",
  "Live presentation", "Handover step ticked", "Dealer document", "Add-on product",
];
export const BUYER_FEATURES = ["Saved a car", "Price alert", "Find me", "Chat with a seller"];

// "How to improve", one line per thing. Anything not named gets the general line.
export const TIPS = {
  whatsapp_click: "Check the most opened car pages: price shown, clear photos, and the WhatsApp button visible without scrolling.",
  contacted: "Check the most opened car pages: price shown, clear photos, and the WhatsApp button visible without scrolling.",
  visitors: "Post one car or offer each day with a share link from Marketplace > Overview, so you can see which post brings people.",
  opened_car: "Check that the cars at the top of the home page have clear photos and a price.",
  engaged: "Open the home page on a phone on mobile data and see what a visitor waits for.",
  hero_advanced: "Check it on a phone. If buyers rarely need it, make it a small text link under the search box.",
  hero_new_offers: "Check the offers are current. An empty or old offers page stops people tapping it again.",
  "Live presentation": "Message the sellers who stopped with their Live link and one reason to open it.",
  quote: "Show it from a lead's screen, where a seller needs a price to send. If it stays unused next month, remove the tab.",
  "Price alert": "Offer the alert right after a buyer saves a car, in one tap.",
};
export const TIP_TAB = "Show it once where sellers already are, and ask two who never open it what they expected there.";
export const TIP_FEATURE = "Ask two sellers who stopped what got in the way, then fix that one thing.";
export const TIP_PAGE = "Open the page on a phone, then post its link once and see whether visits come back.";
export const TIP_TAP = "Check the button is easy to see on a phone and does what its words say.";
