// Sample data for the Apex sections on /for-salesmen (ApexSections.jsx). Nothing here is a real
// seller's number; the section says "Sample data" beside it. Shapes match what the app reads:
// traffic rows = get_seller_pro_traffic() (components/pro/dashboard/proTraffic.js), post stats =
// zernio-seller `post_stats`, autopost = seller_autopost_settings / seller_social_queue.
import { addDays, todayKey } from "../../pro/dashboard/proTraffic";

// A year of visits, the same on every load. Deliberately level: a sample that climbs would read as
// a promise of more visitors.
export function trafficRows(today = todayKey()) {
  const share = [["facebook", 0.34], ["tiktok", 0.26], ["instagram", 0.2], ["whatsapp", 0.1], ["google", 0.06], ["direct", 0.04]];
  const rows = [];
  for (let i = 0; i < 366; i += 1) {
    const d = addDays(today, -i);
    const day = Math.round(36 + 10 * Math.sin(i / 3.1) + 6 * Math.sin(i / 1.7) + 3 * Math.sin(i / 17));
    share.forEach(([ch, part], n) => {
      const v = Math.round(day * part);
      if (v) rows.push({ d, ch, v, t: (i + n) % 4 === 0 ? Math.round(v / 6) : 0 });
    });
  }
  return rows;
}

export const AUTOPOST = {
  accounts: ["facebook", "instagram", "tiktok"].map((platform) => ({ platform, state: "connected" })),
  demo: {
    row: { enabled: true, platforms: ["facebook", "instagram", "instagram_story", "tiktok"], post_new: true, post_price: true },
    queue: [
      { id: 1, kind: "new", status: "sent" },
      { id: 2, kind: "price", status: "sent" },
      { id: 3, kind: "sold", status: "sent" },
    ],
  },
};

const post = (id, title, when, nets) => ({
  post_id: id, slug: null, title, when,
  views: Object.values(nets).reduce((n, x) => n + x.views, 0),
  likes: Object.values(nets).reduce((n, x) => n + x.likes, 0),
  nets,
});

export function postStats(today = todayKey()) {
  const posts = [
    post("a", "2025 Toyota GR86", addDays(today, -3), { facebook: { views: 1840, likes: 41 }, instagram: { views: 960, likes: 58 }, tiktok: { views: 2710, likes: 134 } }),
    post("b", "2024 Mazda MX-5", addDays(today, -8), { facebook: { views: 1120, likes: 27 }, instagram: { views: 640, likes: 39 }, tiktok: { views: 1480, likes: 71 } }),
    post("c", "2025 Honda Civic", addDays(today, -12), { facebook: { views: 760, likes: 18 }, instagram: { views: 410, likes: 22 }, tiktok: { views: 890, likes: 36 } }),
  ];
  const totals = {};
  ["facebook", "instagram", "tiktok"].forEach((k) => {
    totals[k] = posts.reduce((n, p) => ({ views: n.views + p.nets[k].views, likes: n.likes + p.nets[k].likes }), { views: 0, likes: 0 });
  });
  return { ok: true, posts, totals, needs_grant: [] };
}
