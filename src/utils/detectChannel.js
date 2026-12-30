// Auto-detects which platform a visitor arrived from, so a single share link
// (drevo.my/cars/<slug>?ref=<salesman>) self-attributes without the sharer
// having to pick a channel button.
//
// Primary signal: the in-app browser User-Agent. When a link is tapped inside
// Instagram/Facebook/TikTok/WhatsApp etc., the app opens it in its own webview
// whose UA carries the app's fingerprint. Secondary signal: document.referrer
// (works for desktop / real-browser opens). Anything we can't classify returns
// null and is treated as "direct" downstream.
//
// Honest ceiling: this is best-effort. WhatsApp on iOS often opens Safari (no
// marker, no referrer) and plain copy-pasted links clicked from a normal tab
// have no signal — both fall through to "direct". That bucket is expected.

const UA_RULES = [
  // order matters: Instagram/Messenger UAs also contain FB tokens, so test the
  // more specific app first.
  // Threads' in-app browser calls itself "Barcelona" (its code name). It is
  // FIRST (MKT-OVERVIEW, 2026-12-21): Threads is a Meta app and its webview can
  // also carry Instagram / Facebook tokens, which would claim the visit if they
  // were tested before it. "barcelona" appears in no other app's UA.
  [/barcelona/i, "threads"],
  [/instagram/i, "instagram"],
  [/messenger|fban\/messenger|orca-android/i, "messenger"],
  [/fban|fbav|fb_iab|fbios|\[fb/i, "facebook"],
  [/bytedancewebview|musical_ly|tiktok|trill|ttwebview|aweme/i, "tiktok"],
  // The Google app (iPhone "GSA/", Android "GoogleApp") opens search results
  // and Discover inside itself and sends no referrer: that visit is Google.
  [/\bgsa\/|googleapp/i, "google"],
  [/whatsapp/i, "whatsapp"],
  [/telegram/i, "telegram"],
  [/\bline\//i, "line"],
  [/micromessenger/i, "wechat"],
  [/snapchat/i, "snapchat"],
  [/twitter|twitterandroid/i, "twitter"],
  [/xhs|xiaohongshu|discover\//i, "xiaohongshu"],
];

const REFERRER_RULES = [
  // AI answers first: gemini.google.com would otherwise read as Google search.
  [/(^|\.)(chatgpt\.com|chat\.openai\.com|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|claude\.ai|meta\.ai)$/i, "ai"],
  [/(^|\.)(threads\.net|threads\.com|l\.threads\.com)$/i, "threads"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|m\.facebook\.com|l\.facebook\.com|lm\.facebook\.com)$/i, "facebook"],
  [/(^|\.)(instagram\.com|l\.instagram\.com)$/i, "instagram"],
  [/(^|\.)(tiktok\.com)$/i, "tiktok"],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/i, "twitter"],
  [/(^|\.)(whatsapp\.com|wa\.me|chat\.whatsapp\.com)$/i, "whatsapp"],
  [/(^|\.)(t\.me|telegram\.org|telegram\.me)$/i, "telegram"],
  [/(^|\.)(line\.me)$/i, "line"],
  [/(^|\.)(google\.[a-z.]+)$/i, "google"],
  [/(^|\.)(bing\.com|search\.yahoo\.com|yahoo\.com|duckduckgo\.com|ecosia\.org|baidu\.com|yandex\.[a-z]+|search\.brave\.com)$/i, "search"],
];

/**
 * @param {string} ua  - user agent (defaults to navigator.userAgent)
 * @param {string} ref - referrer (defaults to document.referrer)
 * @returns {string|null} channel key, or null (→ treated as "direct")
 */
export function detectChannel(ua, ref) {
  const agent =
    ua != null ? ua : typeof navigator !== "undefined" ? navigator.userAgent : "";
  const referrer =
    ref != null ? ref : typeof document !== "undefined" ? document.referrer : "";

  for (const [re, key] of UA_RULES) {
    if (re.test(agent)) return key;
  }

  try {
    if (referrer) {
      const host = new URL(referrer).hostname;
      const sameHost =
        typeof window !== "undefined" && host === window.location.hostname;
      if (!sameHost) {
        for (const [re, key] of REFERRER_RULES) {
          if (re.test(host)) return key;
        }
      }
    }
  } catch {
    /* malformed referrer — ignore */
  }

  return null;
}

// Presentation config for the analytics UI. "direct" is the catch-all for
// untagged / organic / unclassifiable traffic.
export const CHANNEL_META = {
  whatsapp:    { label: "WhatsApp",    color: "#25D366" },
  facebook:    { label: "Facebook",    color: "#1877F2" },
  messenger:   { label: "Messenger",   color: "#0084FF" },
  instagram:   { label: "Instagram",   color: "#E4405F" },
  tiktok:      { label: "TikTok",      color: "#EE1D52" },
  telegram:    { label: "Telegram",    color: "#26A5E4" },
  twitter:     { label: "X / Twitter", color: "#1DA1F2" },
  line:        { label: "LINE",        color: "#06C755" },
  wechat:      { label: "WeChat",      color: "#07C160" },
  snapchat:    { label: "Snapchat",    color: "#FFFC00" },
  xiaohongshu: { label: "RED (Xiaohongshu)", color: "#FF2442" },
  threads:     { label: "Threads",     color: "#111111" },
  google:      { label: "Google",      color: "#4285F4" },
  search:      { label: "Other search", color: "#64748b" },
  ai:          { label: "AI answers",  color: "#10a37f" },
  copy:        { label: "Copied link", color: "#6b7280" },
  share:       { label: "Shared link", color: "#a78bfa" },
  autopost:    { label: "Auto-post",   color: "#f59e0b" },
  // AD-COST: links made in the seller's Ad cost tab (utils/adLink.js).
  fbads:       { label: "Facebook ads", color: "#1877F2" },
  googleads:   { label: "Google ads",  color: "#4285F4" },
  sticker:     { label: "Window sticker", color: "#6b7280" },
  // LIVE-QR (owner 2026-12-22): the QR on the Live presenter, /s/<slug>?src=live (live/liveQr.js).
  live:        { label: "Live QR",     color: "#E8341B" },
  direct:      { label: "Direct",      color: "#94a3b8" },
};

// TRACK-REAL: which channels are ORGANIC (found us on their own, nobody sent
// them a link). Google + other search + AI answers. Everything else is either a
// seller's link (social / share / sticker) or unknown. The console's "Organic
// by seller" report uses the same list (platform_traffic_by_seller, SQL).
export const ORGANIC_CHANNELS = ["google", "search", "ai"];

export const channelMeta = (key) =>
  CHANNEL_META[key] || { label: key ? key[0].toUpperCase() + key.slice(1) : "Direct", color: "#94a3b8" };

// Channels that only arrive when someone passed the link to someone else: the
// mini page's Share button (?src=share), a copied link, WhatsApp, Telegram.
// Facebook / Instagram / TikTok are left out: most of those visits come from a
// bio link or a post, not a share.
export const SHARE_CHANNELS = ["share", "copy", "whatsapp", "telegram"];
