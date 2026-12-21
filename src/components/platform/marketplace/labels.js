// MKT-OVERVIEW: plain names for what the database calls a page group. The groups themselves are
// decided in ONE place, the SQL function _mkt_page_group() (migration 20261225a). A new kind of
// marketplace page needs a line there AND here.
export const PAGE_LABEL = {
  showroom: "Showroom and home",
  cars: "Car pages",
  deals: "Deals",
  find_me: "Find me",
  new_cars: "New cars",
  used_cars: "Used cars",
  advisors: "Sales advisors",
  seller_pages: "Seller pages",
  loan_tools: "Loan calculators",
  articles: "Articles and guides",
  buyer_tools: "Compare and saved",
};
export const PAGE_ORDER = Object.keys(PAGE_LABEL);
export const pageLabel = (k) => PAGE_LABEL[k] || k || "Other";

// Where a share link is going to be posted. The value is the ?src= the link carries.
export const SHARE_TARGETS = [
  { src: "threads", label: "Threads" },
  { src: "facebook", label: "Facebook" },
  { src: "instagram", label: "Instagram" },
  { src: "tiktok", label: "TikTok" },
  { src: "whatsapp", label: "WhatsApp" },
  { src: "telegram", label: "Telegram" },
];

// Pages the share link box offers first. Any other drevo.my path can be typed in.
export const SHARE_PAGES = [
  { path: "/deals", label: "Deals" },
  { path: "/find-me", label: "Find me" },
  { path: "/used-cars", label: "Used cars" },
  { path: "/showroom", label: "Showroom" },
];
