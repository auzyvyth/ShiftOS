// Which visitors get the crawler page (api/og.js) instead of the app. ONE list, used by both:
//   middleware.js  sends a crawler that opens `/` to api/og, everyone else to the normal page;
//   api/og.js      sends anyone who is NOT a crawler back to the page they asked for.
// When the two had their own lists, anyone on the first and not the second went round for ever and the
// home page never opened ("redirected you too many times"), e.g. a link opened inside Telegram on Android.
// vercel.json's crawler rewrite needs its own copy (it cannot import); every name there must match here,
// which tests/crawlers.test.mjs checks. `cubot` is a phone brand, not a bot.
export const CRAWLER_UA =
  /(?<!cu)bot|crawler|spider|slurp|embedly|bingpreview|skypeuripreview|facebookexternalhit|whatsapp|google-inspectiontool|inspectiontool|googleother|perplexity-user|chatgpt|claude-user|anthropic-ai|cohere-ai|meta-externalagent|meta-externalfetcher|ia_archiver/i;

export const isCrawler = (ua) => CRAWLER_UA.test(ua || '');
