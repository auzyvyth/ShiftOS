#!/usr/bin/env node

// Generates public/llms.txt — a curated, high-signal guide to Drevo for LLMs
// and AI search engines (ChatGPT, Perplexity, Claude, Gemini). This follows the
// llmstxt.org convention: an H1, a summary blockquote, then curated sections of
// links with real descriptions.
//
// NOTE: This is intentionally hand-curated, NOT auto-extracted from page source.
// The previous auto-extractor read <Helmet> titles, but most pages set their
// title from a JS variable ({SEO_TITLE}), which the extractor stripped — so every
// page collapsed to "Untitled Page / No description available" and the shipped
// llms.txt actively misrepresented the product. Curated copy keeps this accurate.
// When you add a public page or article, add a line to the relevant section below.

import fs from "fs";
import path from "path";
import { FEATURES, ORDER } from "../src/config/featurePagesCopy.js";
import { PLAN_CONFIG } from "../src/utils/planConfig.js";
import { SEO_MODELS } from "../src/config/newCarSeo.js";
import { newModelPath } from "../src/utils/newCars.js";

const LITE_CAP = PLAN_CONFIG.salesman_lite.listingCap;
const PREMIUM_CAP = PLAN_CONFIG.salesman_full.listingCap;

const SITE = "https://drevo.my";

// Public, indexable articles (Malay SEO content). Keep in sync with src/App.jsx.
const ARTICLES = [
  ["/articles/app-terbaik-dealer-kereta-terpakai-malaysia", "App terbaik untuk dealer kereta terpakai Malaysia — how ShiftOS compares to Excel and manual record-keeping."],
  ["/articles/apa-itu-dms-dealer-kereta", "What a dealer DMS (Dealer Management System) is and why used car dealers need one."],
  ["/articles/cara-urus-stok-kereta-terpakai-sistem-digital", "How to manage used car stock with a digital system instead of spreadsheets."],
  ["/articles/cara-kira-komisen-salesman-kereta", "How car salesman commission is calculated in Malaysia (percent-of-gross, flat, and tiered)."],
  ["/articles/cara-kira-loan-kereta-excel", "How to work out a car loan instalment in Excel or Google Sheets (PMT, flat rate to EIR with RATE), with a free template."],
  ["/articles/template-excel-rekod-prospek-salesman-kereta", "Free Excel prospect / lead tracker for car salesmen: columns, stages, follow-up routine and PDPA basics."],
  ["/articles/cara-ambil-gambar-kereta-untuk-jual", "How to photograph a car for a sale listing with a phone: the 12 shots buyers look for, light and location, what may and may not be edited, and background removal."],
  ["/articles/cara-buat-sales-agreement-kereta-terpakai", "How to write a used car sales agreement (Sales Agreement / Perjanjian Jual Beli) in Malaysia."],
  ["/articles/apa-itu-puspakom-b5-b7", "What Puspakom B5 and B7 inspections are, when each is required, and current fees."],
  ["/articles/cara-pindah-milik-kereta-mysikap", "How to transfer car ownership (pindah milik) via JPJ MySikap, step by step."],
  ["/articles/beza-kereta-recon-dan-terpakai", "The difference between recond (recon) and locally-used cars for Malaysian buyers."],
  ["/articles/cara-urus-dealership-kedai-kereta-terpakai", "How to run a used car dealership day to day: stock age, lead follow-up, salesman performance, paperwork and handover."],
  ["/articles/cara-jadi-salesman-kereta-freelance", "How to become a car salesman or freelance car agent in Malaysia: pay structures, skills and finding buyers."],
  ["/articles/akta-sewa-beli-2026-eir-pinjaman-kereta", "What the Hire-Purchase (Amendment) Act 2026 changed for car loans: flat rate and Rule of 78 abolished, EIR on reducing balance."],
  ["/articles/beli-kereta-ev-terpakai-apa-perlu-semak", "What to check before buying a used EV in Malaysia: battery health, warranty transfer, 2026 EV road tax, charging."],
  ["/articles/harga-alphard-recon-malaysia", "Recon Toyota Alphard prices in Malaysia: asking prices by year on Drevo, 2.5 SC (AH30) vs 2.5 Z (AH40), the official UMW Toyota price, and what to check before paying a deposit."],
  ["/articles/harga-harrier-recon-malaysia", "Recon Toyota Harrier prices in Malaysia: 2.0 G asking prices on Drevo, S/G/Z grades, and the official UMW Toyota Harrier 2.5 Hybrid compared."],
  ["/articles/cara-baca-auction-sheet-jepun", "How to read a Japanese auction sheet for a recon car: grades, interior letters and damage codes."],
  ["/articles/checklist-puspakom-b2-pembeli", "What the Puspakom B2 special inspection checks, how it differs from B5 and B7, and a buyer checklist."],
  ["/articles/risiko-beli-kereta-bawah-rm30000", "Risks when buying a car under RM30,000: scam patterns, flood damage and odometer signs."],
  ["/articles/harga-axia-myvi-saga-bezza-terpakai", "Used asking prices for Axia, Myvi, Saga and Bezza by year, from a dated sample of ads, with new prices for comparison."],
  ["/articles/cara-kira-ansuran-kereta-dan-dsr", "How to work out a car instalment and debt service ratio before applying for a loan."],
  ["/articles/bila-patut-beli-recon-atau-terpakai", "When a recon car makes sense and when a local used one does."],
  ["/articles/cari-kereta-tanpa-tengok-listing", "Naming the car you want instead of scrolling ads: how it works and when it is not the best way."],
  ["/articles/cara-minta-salesman-cari-kereta", "How to ask a salesman to find a car: what to tell them, a sample message and warning signs."],
  ["/articles/request-kereta-terpakai-malaysia", "How to post a used car request on Find Me, what sellers see and how to choose a reply."],
  ["/articles/facebook-group-vs-request-kereta", "Posting in a Facebook group compared with a request platform when looking for a car."],
];

const CONTENT = `# Drevo

> Drevo is a Malaysian used-car platform with two sides: a public marketplace at
> drevo.my where buyers browse used and recon cars for sale, and new car models from each brand's sales advisors, and ShiftOS,
> a used-car dealer management system (DMS) that dealers and salesmen use to run
> their inventory, leads CRM, sales records, salesman commission and profit analytics.

Drevo serves three audiences: car **buyers** (the marketplace), used-car **dealers**
(the ShiftOS software, sold on monthly plans), and individual **salesmen** (a free
and a low-cost paid tier to manage their own listings, leads and commission). The
software is purpose-built for Malaysian workflows: Puspakom B5/B7 inspections, JPJ
pindah milik (ownership transfer), hire-purchase (HP) financing and F&I add-ons.

## For car buyers
- [Marketplace](${SITE}/): Browse used and recon cars for sale in Malaysia from local dealers and agents, with asking prices and seller details.
- New car models: a catalogue each brand's sales advisors use to show buyers prices and specs. They are not stock that Drevo or its sellers hold, so do not count them as cars for sale.
${Object.values(SEO_MODELS).map((m) => `- [${m.brand} ${m.model} price, variants and specs](${SITE}/en${newModelPath(m.brand, m.model)}) ([Bahasa Melayu](${SITE}${newModelPath(m.brand, m.model)}))`).join("\n")}
Each new car model page above has official prices with the date checked, monthly estimates, a variant comparison and questions.
- [Find Me](${SITE}/find-me): A buyer names the car they want; sellers who have it reply. Free for buyers, not every request is answered.
- Model buying guides (a page each, whether or not a car is listed): ${SITE}/used-cars/perodua/axia, ${SITE}/used-cars/perodua/myvi, ${SITE}/used-cars/perodua/bezza, ${SITE}/used-cars/proton/saga, ${SITE}/used-cars/proton/iriz
- [Showroom / all listings](${SITE}/showroom): Full searchable inventory with filters for price, mileage, year, transmission, condition and location.
- [Used cars by brand and model](${SITE}/used-cars): Every brand and model currently for sale on Drevo, each with its own page (e.g. /used-cars/toyota/alphard) listing live cars, the asking-price range, model years and locations.
- [Compare cars](${SITE}/compare): Compare up to 4 used cars side by side on price, monthly instalment, mileage, running costs and an overall value score.
- [Loan calculator](${SITE}/calculator): Estimate monthly hire-purchase instalments for a used car (interest, tenure, down payment).

## For dealers — Drevo DMS software
- [Drevo DMS for dealers](${SITE}/dms): Used-car dealer software (DMS) for Malaysia — inventory management, leads CRM, sales records, salesman commission tracking, per-unit profit (P&L), F&I and the full Malaysian handover checklist. Every dealer plan comes with its own website.
- What it replaces: Excel stock sheets, WhatsApp lead chats, manual JPJ/Puspakom tracking, printed paperwork and scattered Telegram posts — in one platform.
${ORDER.map((slug) => `- [${FEATURES[slug].kicker}](${SITE}/features/${slug}): ${FEATURES[slug].seo}`).join("\n")}
- [Plans & pricing](${SITE}/plans): Every salesman and dealer plan side by side, with listing caps and seats.
- Key modules: real per-unit gross profit, auto customer records on a won deal, post-sale handover board (loan settlement, insurance, Puspakom B5/B7, JPJ pindah milik, road tax, geran, handover), road tax & insurance renewal reminders, and a public dealer storefront on a drevo.my subdomain.

## For salesmen
- [Drevo for salesmen](${SITE}/for-salesmen): For Malaysian car salesmen who sell on TikTok and Facebook Live. Drevo Drive (RM35/month, first 7 days free) includes Live presentation: an instalment calculator that shows every car numbered, with price, deposit, loan and the monthly over 9, 7 and 5 years, updating when the deposit changes. Drive also adds a sorted call list with follow-up messages drafted, follow-up reminders and call logging, a loan desk, the post-sale handover checklist, AI captions and chat reply drafts, commission tracking and a Performance view. Drevo Spark (free): a page at drevo.my/s/yourname, up to ${LITE_CAP} cars on the marketplace (each checked before it goes public), buyer enquiries by WhatsApp, in-app chat and booking requests, alerts on new leads, and a simple lead list with stages. The page itself is in Bahasa Melayu first, with an English switch.
- [Example salesman page](${SITE}/s/premiummotors): Drevo's example Drevo Drive page, showing what a buyer sees when a salesman shares their link.

## Guides & articles
- [Guides](${SITE}/guides): Practical guides for Malaysian used-car buyers and dealers.
- [Buyer FAQ](${SITE}/guides/faq): Answers on recon cars, OTR price, negotiating, loan documents and fees.
- [Buyer's guide](${SITE}/guides/buying): Budgeting, new vs used vs recon, financing and what to check before signing.
- [All articles](${SITE}/articles): Index of dealer and buyer guides.
${ARTICLES.map(([url, desc]) => `- [${url.split("/").pop()}](${SITE}${url}): ${desc}`).join("\n")}

## Pricing (RM/month, prices in Malaysian Ringgit)
- Drevo Spark — RM0 (free): up to ${LITE_CAP} listings, 1 seat.
- Drevo Drive — RM35/month, first 7 days free: up to ${PREMIUM_CAP} listings, 1 seat, plus a TikTok / Facebook Live instalment presenter, a follow-up call list, follow-up reminders and call logging, a loan desk, the post-sale handover checklist, AI captions and chat reply drafts, and commission tracking.
- Dealer Starter — RM299/month: up to 100 cars, 4 seats.
- Dealer Growth — RM599/month: up to 300 cars, 8 seats.
- Dealer Pro — RM1,199/month: up to 800 cars, 15 seats.
- Dealer Group — RM2,999/month: unlimited listings and seats (multi-branch).

## About
- Drevo is based in Malaysia and built for the Malaysian used-car market.
- The marketplace lives at ${SITE}; each dealer also gets a storefront at <dealer>.drevo.my.
- Drevo DMS is the dealer software; salesmen have Drevo Spark, Drive and Apex; Drevo is the consumer marketplace brand.
`;

function main() {
  const outputPath = path.join(process.cwd(), "public", "llms.txt");
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, CONTENT, "utf8");
  console.log(`Wrote ${outputPath} (${CONTENT.length} bytes)`);
}

const isMainModule = import.meta.url === `file://${process.argv[1]}`;
if (isMainModule) main();
