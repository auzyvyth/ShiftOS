// Vercel Serverless Function — dynamic robots.txt per tenant subdomain

import { ROOT_DOMAIN, storefrontSubdomain } from "../src/config/site.js";

const INTERNAL_PATHS = [
  "/dashboard",
  "/salesman",
  "/manager",
  "/accountant",
  // "$" = exactly /fi. A bare "/fi" is a prefix and also blocked /find-me.
  "/fi$",
  "/fi/",
  "/admin",
  "/accounts",
  "/platform",
  "/onboarding",
  "/auth",
  "/api/wa",
];

// AI SEARCH / answer crawlers: they send buyers to a car (they cite the page),
// so they are allowed on purpose, not only by falling through to "*". Same
// private paths stay closed to them.
const AI_SEARCH_BOTS = ["OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User"];

// AI TRAINING crawlers: they copy the listings into a model and send nobody
// back (BOTS-1, owner 2026-12-09). Shut out of the whole site. Google-Extended
// is only Google's AI-training switch: blocking it does NOT touch Google Search
// (that is Googlebot, above). robots.txt is a request; a scraper that ignores it
// meets the Vercel firewall's bot challenge instead.
const AI_TRAINING_BOTS = ["GPTBot", "ClaudeBot", "Google-Extended", "CCBot", "Applebot-Extended", "Bytespider", "Meta-ExternalAgent"];

export default function handler(req, res) {
  const host = (req.headers.host ?? ROOT_DOMAIN).split(":")[0];
  // The canonical domain, whichever of ours was asked (see api/sitemap.js).
  const sub = storefrontSubdomain(host);
  const baseUrl = sub ? `https://${sub}.${ROOT_DOMAIN}` : `https://${ROOT_DOMAIN}`;

  const disallowLines = INTERNAL_PATHS.map((p) => `Disallow: ${p}`).join("\n");

  const aiBlocks = AI_SEARCH_BOTS.map((b) => `User-agent: ${b}\nAllow: /\n${disallowLines}\n`).join("\n");
  const trainingBlocks = AI_TRAINING_BOTS.map((b) => `User-agent: ${b}\nDisallow: /\n`).join("\n");

  const body = `User-agent: Googlebot
Allow: /
${disallowLines}

User-agent: Bingbot
Allow: /
${disallowLines}

${aiBlocks}
${trainingBlocks}
User-agent: *
${disallowLines}

Sitemap: ${baseUrl}/sitemap.xml
`;

  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.send(body);
}
