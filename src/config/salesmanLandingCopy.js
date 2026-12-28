// Copy for the /for-salesmen landing page, shared by the SPA
// (src/pages/SalesmanLiteLanding.jsx + src/components/salesmanLanding/*) and
// the crawler prerender (api/og.js). Googlebot and every AI crawler are routed
// to api/og.js by vercel.json and never run the SPA, so this file IS what
// search engines and AI answers read.
// Keep it plain data (no JSX, no icons) — api/og.js runs on the edge.
//
// MALAY FIRST (owner, 2026-10-13). The page opens in Bahasa Melayu and offers
// "Change to English"; the choice is remembered per device (LANG_KEY). Both
// languages live HERE, side by side, in LANDING_COPY.ms / LANDING_COPY.en —
// never type a string into the JSX. The crawler serves the Malay copy
// (lang="ms"), so FAQ_LD is the Malay FAQ. This page's language is its own
// switch, independent of the app-wide i18n language (a salesman can run the
// dashboard in English and still land here in BM).
// BM tone: how a Malaysian car salesman talks. "Anda", and the English words
// salesmen actually use (lead, follow up, page, booking, live, WhatsApp).
// Not stiff Dewan BM, no "bro". No emojis.
//
// Every claim here must be something the product does today; the Premium
// feature list is NOT typed here, it comes from src/utils/plans.js, and the
// listing caps come from PLAN_CONFIG (src/utils/planConfig.js).
//
// Audience (owner, 2026-10-06): salesmen who work out instalments on TikTok /
// Facebook lives. The headline sells Live presentation; a BASIC version is free on Lite
// (LIVE-BASIC, 2026-11-01: Budget, Viewer, Docs are Premium; rebate + insurance free again 2026-11-10)
// (owner, 2026-10-18: Live gets agents in, the lead tools make them pay), so
// the main buttons sign up to Lite. Lite = "get found, get the lead, go live";
// working the lead (follow-up reminders, call log, Performance) is Premium
// (owner, 2026-10-13). Facts the
// copy leans on, so nobody "simplifies" them away:
//  - Every salesman car is checked before it is public (CarForm.jsx
//    needsApproval -> 'pending_approval'). Never promise "live the moment you
//    publish" or "same day".
//  - Public pages never print the seller's number (CDP-3); WhatsApp opens after
//    the buyer leaves a name (ContactGate). Never promise "your number on it".
//  - Premium's first 7 days are free (owner, 2026-10-25; was a month) and nothing auto-bills
//    (trg_zz_premium_free_month); unpaid, the account routes back to Lite
//    (routeForProfile) and existing cars stay.
//  - No claims about named competitors.

import { SALESMAN_PREMIUM_FEATURES, SALESMAN_PREMIUM_FEATURES_MS } from "../utils/plans.js";
import { PLAN_CONFIG } from "../utils/planConfig.js";
import { LITE_POSTERS_PER_MONTH } from "../utils/loanPoster.js";

const LITE_CAP = PLAN_CONFIG.salesman_lite.listingCap;
const PREMIUM_CAP = PLAN_CONFIG.salesman_full.listingCap;
const LITE_POSTERS = LITE_POSTERS_PER_MONTH;
const PREMIUM_PRICE = PLAN_CONFIG.salesman_full.price;
const TRIAL_DAYS = PLAN_CONFIG.salesman_full.trialDays;
// "About RM1.20 a day": the price over a 30-day month, rounded to 10 sen.
const PER_DAY = (Math.round((PREMIUM_PRICE / 30) * 10) / 10).toFixed(2);

export const DEFAULT_LANG = "ms";
// Per-device memory of the visitor's choice on THIS page only.
export const LANG_KEY = "xd_for_salesmen_lang";

export const CANON = "https://drevo.my/for-salesmen";
// Bump when the copy changes: it feeds dateModified (webpageLd) and the
// "last reviewed" line, a freshness signal search and AI answers both read.
export const REVIEWED_ISO = "2026-12-16";
// Drevo's own example Salesman Premium page, linked so agents and crawlers can
// see the product rather than a mock-up. Must stay an active account with cars.
export const EXAMPLE_PAGE = { url: "https://drevo.my/s/premiummotors", path: "/s/premiummotors", label: "drevo.my/s/premiummotors" };
export const SEO_KEYWORDS = [
  "kalkulator loan kereta", "kira loan kereta", "kira loan kereta excel", "formula excel loan kereta",
  "kira ansuran kereta", "kalkulator ansuran bulanan kereta", "kira ansuran kereta live",
  "CRM salesman kereta", "rekod prospek pelanggan", "template prospek excel", "cara follow up customer kereta",
  "app salesman kereta Malaysia", "jual kereta TikTok live", "salesman kereta live",
  "car loan calculator Malaysia", "car salesman CRM Malaysia", "TikTok live car salesman",
  // Independent agents' tool searches (owner, 2026-10-30). Kept word for word,
  // typo included ("untk"): the FAQ answers carry the readable versions.
  "create free car catalog link", "web page untk ejen kereta",
  "aplikasi urus stok kereta secondhand", "cara buat digital showroom recon car",
  "free online inventory tracker for car salesmen", "cheaper alternative to Mudah for car agents",
  "free vehicle listing page for solo agents", "how to share car stock without listing fees",
  "ad-free personal car showroom link", "share car stock directly to WhatsApp status",
].join(", ");

// ─── English ────────────────────────────────────────────────────────────────
const EN = {
  htmlLang: "en",
  inLanguage: "en-MY",
  switchTo: "ms",
  switchLabel: "Tukar ke Bahasa Melayu",

  // Search terms (2026-10-28): "car loan calculator", "Excel", "CRM / lead"
  // for car salesmen. No Malaysian page answered the Excel loan and prospect
  // tracker searches; those are the gap this page and its FAQ go after.
  seoTitle: "Car Loan Calculator & Lead CRM for Car Salesmen | Drevo",
  seoDesc:
    "For Malaysian car salesmen: work out car loan instalments on your live, keep every lead in one CRM, follow up until the deal closes. Replaces Excel. Start free.",

  heroEyebrow: "For car salesmen who sell on TikTok, Facebook and WhatsApp",
  heroH1Lines: ["Car loan calculator and lead CRM", "for car salesmen"],
  heroIntro:
    "Your live ends, the buyers don't. Drevo puts every buyer who chats, books or taps WhatsApp on your Drevo page into one list: who to call today, who has gone quiet. Plus a car loan calculator for your lives, the monthly over 9, 7 and 5 years for every car with the deposit changed in one tap. It replaces the Excel loan sheet and the prospect list.",
  liveCta: "Go live free",
  premiumCta: "Try Drive free for 7 days",
  liteCta: "Start free on Spark",
  band: { before: "Every car you list also goes on the ", strong: "drevo.my", after: " marketplace" },

  demo: {
    label: "Live presentation, working demo with real cars",
    caption: "Real cars, starting with a new Proton Saga: tap a variant and every number follows. Change the deposit, or tap Budget or Docs (Drive). Estimates only, the bank decides.",
    captionUsed: "Real cars from an Drevo seller. Change the deposit, or tap Budget or Docs (Drive). Estimates only, the bank decides.",
    sampleCaption: "Sample car. Change the deposit, or tap Budget or Docs (Drive). Estimates only, the bank decides.",
  },

  // "Live selling" detail section (LiveSellingSection.jsx) — what Live
  // presentation (src/components/live/LivePresenter.jsx) does, point by point.
  live: {
    kicker: "Live presentation",
    title: "Built for the questions viewers actually ask.",
    lead:
      "Agents on live hold up a spreadsheet of monthly instalments, one car at a time, retyped for every unit. We build that poster for every car you list: the basic version free on Spark, the full one on Drive. Open Live presentation, film your screen, and answer from the screen.",
    points: [
      "Every car numbered #1, #2, #3, so viewers comment the number they want",
      "Price, deposit, loan and rate worked out, then 9, 7 and 5 year monthly instalments",
      "Change the deposit or type the bank's flat rate and every number updates",
      "Budget mode: type a viewer's salary or monthly budget, see which of your cars fit (Drive)",
      "A rebate for this live only, taken off the price without touching your listing (Drive)",
      "Insurance in the loan if you quote it that way, with the viewer's NCD in one tap (Drive)",
      "Docs screen: what the bank asks a buyer for, employee or own business (Drive)",
      "Your contact box shows only when you tap it, so you decide what goes on stream",
      "The car on screen is pinned on your page as \"Live now\" for viewers who tap your bio",
    ],
    note: "Estimates on the reducing balance (EIR). Subject to bank approval.",
  },

  // "Sound familiar?" — the poster by hand vs Live presentation. Owner's call
  // 2026-10-06: compare against the agent's own routine, never a named platform.
  compare: {
    kicker: "Sound familiar?",
    title: "Selling on live shouldn't mean retyping a poster.",
    oldLabel: "By hand",
    newLabel: "Live presentation",
    rows: [
      { label: "Every car", old: "Retype the spreadsheet poster for each unit", now: "Built from the cars you list, numbered #1, #2, #3" },
      { label: "Viewer asks for a lower deposit", old: "Redo the maths on a calculator while the live waits", now: "Tap the deposit, every monthly updates" },
      { label: "Bank quotes a flat rate", old: "Work out the conversion yourself", now: "Type the flat rate, it is converted to EIR for you" },
      { label: "Your phone number", old: "Printed on the poster for the whole live", now: "Hidden until you tap to show it" },
    ],
  },

  // "What you get with each plan" (PlanTour.jsx). Text only; images and order
  // live in PlanTour. Copy rule: no invented numbers, no income figure.
  tour: {
    kicker: "Inside the app",
    title: "What you get with each plan",
    toggleAria: "Choose a plan",
    plus: "Everything in Spark, plus more on every tab.",
    seeLite: "See Spark",
    more: "See {n} more",
    less: "Show less",
    shotPending: "Screenshot coming",
    plans: {
      lite: { label: "Spark", price: "Free", cta: "Sign up free" },
      premium: { label: "Drive", price: "RM35/mo", cta: "Start Drive" },
    },
    sections: {
      liteLeads: {
        tab: "Leads",
        alt: "Spark lead list: buyers with their car, price and stage, and a WhatsApp button on each",
        title: "Every buyer in a stage, not lost in a chat.",
        line: "An alert on your phone when a new buyer comes in.",
      },
      dashboard: {
        tab: "Dashboard",
        alt: "Drive dashboard: leads waiting for follow-up, today's bookings, and counts of leads, WhatsApp taps, page visits and cars sold this month",
        title: "Open the app. Know who needs you today.",
        line: "Follow-ups that are due and today's bookings, right at the top.",
      },
      assistant: {
        tab: "Assistant",
        alt: "Assistant feed: a booking to confirm, a buyer who asked about a car, a car with no views in 3 days with share and poster buttons, and a morning brief",
        title: "One feed for what needs you today.",
        line: "Bookings to confirm, buyers waiting and cars gone quiet, with a button for each.",
      },
      listings: {
        tab: "My Listings",
        alt: "Listings tab: a car card with photo, price, status, views and enquiries, and Caption and Edit buttons",
        title: "Every car on one card.",
        line: "Status, views, enquiries and what to fix next, per car.",
      },
      chat: {
        tab: "Chat",
        alt: "Chat tab: buyer conversations, each with the car they asked about and an unread count",
        title: "Buyers message you inside the app.",
        line: "Each chat shows the car it is about, and joins your lead list.",
      },
      premiumLeads: {
        tab: "Leads",
        alt: "Lead pipeline with stage filters and buyer cards flagged not contacted, with how many days they waited",
        title: "Every buyer in a stage, not lost in a chat.",
        line: "Buyers nobody replied to are flagged, with how long they waited.",
      },
      inbox: {
        tab: "Inbox",
        alt: "Inbox tab: a booking waiting for confirmation and a week calendar of test drives and viewings",
        title: "Every test drive in one calendar.",
        line: "Confirm a booking or move it in one tap.",
      },
      sold: {
        tab: "Sold",
        alt: "Sold tab: a won deal in handover with its progress and the next step, JPJ ownership transfer",
        title: "Won is not done. The handover, step by step.",
        line: "A won deal gets its 8-step handover checklist.",
      },
      analytics: {
        tab: "Analytics",
        alt: "Analytics tab: commission and cars sold, the step where most deals stop, and the close rate",
        title: "Find out where you are losing deals.",
        line: "Close rate, commission and the step where deals stop.",
      },
      loans: {
        tab: "Loans",
        alt: "Loans tab: a loan check that needs fixing and two bank applications, one pending and one approved",
        title: "Check the loan before the bank says no.",
        line: "What to fix first, then every bank application in one list.",
      },
      outreach: {
        tab: "Outreach",
        alt: "Outreach tab: hot, warm and cold leads, contacted today, and a button to message all hot leads",
        title: "Quiet leads? Message them all at once.",
        line: "The message is written for you. You press send.",
      },
    },
  },

  pageVideo: {
    kicker: "Your Drive page",
    title: "Scroll through a real Drive page.",
    line: "Pick a model and variant, a loan calculator, a booking form and your story, all on one link you put in your bio.",
    open: "Open the example page",
    note: "Recorded on a computer from the example page, showing its Perodua models. Parts stamped EXAMPLE show sample content.",
    alt: "A Drive seller page on a computer, scrolling from the top to the footer: profile, model picker, cars, loan calculator, booking form, about me and reviews",
  },

  // Free on Lite. Order matches FEATURE_ICONS in SalesmanLiteLanding.jsx.
  features: {
    kicker: "Free on Spark",
    title: "Get found. Get the lead. Pay nothing.",
    items: [
      { title: "A page that's yours", body: "A basic page at drevo.my/s/yourname with every car you're selling. Send it once and buyers see your whole stock with your name on it." },
      { title: `List up to ${LITE_CAP} cars, free`, body: "Photos, price and specs on the Drevo marketplace once we've checked them. No per-listing fee, no paying to be seen." },
      { title: "Buyers reach you three ways", body: "WhatsApp, in-app chat, or a booking request to come and view the car. Every enquiry comes straight to you. No shared inbox, no lead resold to other agents." },
      { title: "Know the moment a buyer asks", body: "An alert on your phone for new leads, so the buyer who messages at 11pm doesn't wait until tomorrow." },
      { title: "Every buyer in one list", body: "Each enquiry becomes a lead with a stage: New, Contacted, Viewing, Test drive, Won. You see at a glance who is where." },
      { title: "One link for everything", body: "Drop it in your WhatsApp status, Instagram or TikTok bio. Every buyer, one tap from your entire stock." },
      { title: "Free, and it stays free", body: "RM0 forever on Spark, basic Live presentation included. No credit card, no trial timer. Want follow-up reminders and call logs? That's Drive, when you're ready." },
    ],
  },

  showcase: {
    example: "See an example page:",
    phoneAria: "Sample agent page",
    phoneRole: "Car Agent",
    phoneArea: "Klang Valley",
    caption: "Sample page",
    cars: [
      { name: "2019 Honda Civic 1.5 TC-P", price: "RM 98,800", tag: "Low mileage" },
      { name: "2021 Perodua Ativa 1.0 AV", price: "RM 62,500", tag: "Under warranty" },
      { name: "2018 Toyota Vellfire 2.5", price: "RM 218,000", tag: "1 owner" },
    ],
  },

  how: {
    kicker: "How it works",
    title: "Live in three steps.",
    steps: [
      { n: "01", title: "Sign up", body: "Email or Google. Free, no card." },
      { n: "02", title: "Add your cars", body: "Photos, price, specs. We check each one first." },
      { n: "03", title: "Go live", body: "Open Live presentation. Answer \"monthly berapa?\" with one tap." },
    ],
  },

  // Order matches WHY_ICONS in SalesmanLiteLanding.jsx.
  // The visible page (owner, 2026-10-23, after SA Studio's page): one short
  // line per idea, a real picture beside it. The long sections above (live,
  // compare, features) are what the crawler render reads (api/og.js); the
  // SPA no longer prints them.
  short: {
    painKicker: "Has this happened to you?",
    pains: [
      "A buyer messaged on WhatsApp last night. By morning, the reply is forgotten.",
      "A viewer asks, \"What's the monthly with an RM5k deposit?\" The calculator is still opening and the viewer has moved on.",
      "Testimonial screenshots go out one by one, and the next buyer asks the same question.",
    ],
    painFixes: [
      "By morning, the list of who to reply to is ready.",
      "Tap a deposit, the monthly shows on camera.",
      "One link: every car, review and sold car.",
    ],
    // Owner's pain-first angles (2026-12-10): one block per main feature, the
    // seller's own chore as the headline, the feature as the way out. Words in
    // the owner's voice (docs/VOICE.md). Mockups are labelled samples.
    angles: {
      items: [
        {
          key: "page",
          title: "Tired of sending testimonial screenshots one by one?",
          body: [
            "One link is enough. Your cars, buyer reviews and sold cars are all in one place. Put it in your TikTok bio, or send it to anyone who asks.",
            "A sold car shows only the car and the month. The price and the buyer's name are never shown.",
          ],
          tag: "Reviews and sold cars: Drive",
          cta: "Make your page free",
        },
        {
          key: "followup",
          title: "A buyer has messaged. You remember only tomorrow.",
          body: [
            "Buyers from WhatsApp, chat and bookings arrive in one place. Each morning, the list of people to contact today is ready. Anyone silent for a week is marked red.",
            "Past buyers are kept too. When their road tax or insurance is nearly due, you get a reminder. Your next sale may come from someone who already trusts you.",
          ],
          tag: "Drive",
          cta: "Try Drive free for 7 days",
        },
        {
          key: "live",
          title: "A viewer asks, \"How much a month?\" Don't keep them waiting.",
          body: [
            "Change the deposit and every instalment is recalculated at once. When a viewer mentions their salary, the cars that fit appear straight away (Drive). There is no need to retype a poster for each car.",
            `Want to post a loan calculation image? It comes with your own name on it. Spark includes ${LITE_POSTERS} cars a month, free.`,
          ],
          tag: "Estimates only. The bank decides.",
          cta: "Go live free",
        },
      ],
      close: "Free for a week, no card needed. If anything doesn't work, tell us on WhatsApp and we'll fix it.",
      mock: {
        sample: "Sample, not a real seller",
        review: "Easy to deal with. The car was as shown.",
        sold: "Sold",
        today: "Today",
        rows: [
          { who: "Aiman", car: "Myvi", why: "Not replied yet" },
          { who: "Siti", car: "Saga", why: "Silent 8 days", hot: true },
          { who: "Kumar", car: "Vios", why: "Insurance due in 12 days" },
        ],
        comment: "Deposit RM5k, how much a month?",
        carName: "Sample car",
        loan: "Loan",
        years: "years",
        note: "Estimate at 6.5% EIR. The bank decides.",
      },
    },
    // Feature reels (owner, 2026-12-11): the three features sellers use most,
    // ranked by 60 days of real use (Live 257 sessions, leads 48, posters 11).
    // Scenario chat bubbles, one per pillar: see the note on MS.short.scenarios.
    scenarios: {
      kicker: "A typical SA's day",
      title: "Three everyday jobs, after Drevo.",
      note: "A typical SA situation, written by Drevo. Not a review from a real user.",
      items: [
        {
          key: "loan",
          label: "Loan check · DSR",
          before: "Weeks of serving a buyer, then finding out the loan will never be approved.",
          says: "Since using Drevo, I spend less time on buyers who are only testing the SA. I know early who to serve and who not to.",
          how: "The buyer fills in the loan check themselves: DSR, credit record and applications elsewhere.",
          fine: "The buyer's own answers, not a bank check.",
          tag: "Drive",
        },
        {
          key: "deals",
          label: "Brand deals · Rebate",
          before: "This month's rebate and gifts sent to each buyer, one by one.",
          says: "Since signing up with Drevo, work is calmer and customers come to me.",
          how: "Your rebate and gifts show on Drevo Deals, where buyers compare offers.",
          fine: "",
          tag: "Drive",
        },
        {
          key: "live",
          label: "Live · Monthly instalment",
          before: "A viewer asks the monthly, the calculator is still opening, the viewer is gone.",
          says: "Now when a viewer asks how much a month, I answer right there on the live. They don't have time to leave.",
          how: "Change the deposit and the 9, 7 and 5 year instalments update at once.",
          fine: "Estimate only. The bank decides.",
          tag: "Free on Spark",
        },
      ],
      beforeLabel: "Before",
    },
    feedback: {
      kicker: "Real feedback",
      title: "From SAs who use Drevo.",
      note: "Real screenshots from SAs on Drevo.",
      pageLink: "See this SA's page",
    },
    reels: {
      kicker: "See it work",
      title: "Three jobs, done in seconds.",
      replay: "Play again",
      perMonth: "/mo",
      commit: "Commitment {p}% of pay",
      items: {
        live: {
          kicker: "Live · Budget",
          title: "A viewer asks, \u201cI take home 3.5k, which car fits?\u201d",
          line: "Type their pay. The cars that fit the budget show on camera, by their # number.",
          note: "Real Live screen, sample cars. Estimate at 35% of take-home pay. The bank decides.",
          aria: "Live Budget: take-home pay RM3,500 typed in, three cars that fit listed with their monthly",
        },
        leads: {
          kicker: "Buyer list",
          title: "A buyer silent for 8 days? Not lost any more.",
          line: "WhatsApp, chat and bookings land in one list. Anyone left waiting turns red, with the message already written. You press send.",
          note: "Real Drive screen, sample buyers.",
          aria: "Lead list: a buyer waiting 8 days is messaged on WhatsApp and moves to Contacted",
        },
        poster: {
          kicker: "Loan poster",
          title: "One car, one loan poster. Ready in seconds.",
          line: "Price, deposit and the 9, 7 and 5 year monthly, with your own name. Post it to TikTok or your status.",
          note: "Real poster from the app. Sample seller, number hidden.",
          aria: "Loan poster for a Proton S70 with 9, 7 and 5 year instalments, downloaded",
        },
      },
      hero: {
        today: "Today",
        chatLabel: "WhatsApp · 23 chats",
        question: "RM5k deposit, how much a month?",
        sheetLabel: "Excel · prospects.xlsx",
        calcLabel: "Calculator",
        noteLabel: "Note",
        noteText: "Call Aiman tomorrow!",
        liveLabel: "#1 · Live · Proton S70",
        liveSub: "Deposit RM 8,080 · 7 years",
        replyToday: "Reply today",
        answered: "Answered · in the buyer list",
        caption: "Illustration. The real screens are below.",
        bookDay: "SAT", bookTitle: "Viewing · 11am", bookSub: "Siti · Proton Saga", bookOk: "Confirmed",
      },
      live: {
        tabCars: "Cars", tabBudget: "Budget", tabDocs: "Docs",
        title: "Cars that fit your budget",
        comment: "Comment your budget",
        monthly: "Monthly budget", pay: "Take-home pay",
        commitments: "Commitments",
        upTo: "up to RM 1,225/mo",
        settings: "No deposit · 7 years · 4.8% / 6.5% EIR",
        change: "Change",
        fits: "Comfortable · 5",
        viewer: "I take home 3.5k, which car fits?",
      },
      leads: {
        title: "Lead pipeline (10)", add: "+ Add lead", search: "Search name, phone, car...",
        stageNew: "New", stageContacted: "Contacted", stageViewing: "Viewing",
        cold: "cold", contacted: "Contacted",
        waiting: "Not contacted · {n} days",
        doneToday: "Contacted today",
        sheetTitle: "WhatsApp Siti", ready: "Message ready",
        draft: "Hi Siti, the Saga you looked at is still here. Want to come and see it this weekend?",
        send: "Send on WhatsApp", edit: "Change the words first if you like.",
      },
      poster: {
        tag: "Instalment estimate", year: "2026 · New", price: "Car price",
        working: "Deposit RM 8,100 · Loan RM 72,700 · 6.50% EIR",
        years: "years", perMonth: "mo", role: "Car agent", contact: "Contact me",
        fine: "Estimate only. The bank decides.",
        download: "Download", saved: "Saved to your gallery",
      },
    },
    getKicker: "What you get, free",
    poster: {
      title: "A loan poster in seconds.",
      line: "Price, deposit and the 9, 7 and 5 year monthly, with your name and number on it.",
      chips: [`Spark: ${LITE_POSTERS} cars a month`, "Drive: unlimited", "Flat rate converted to EIR"],
      caption: "Drawn live by the app from a real car. Sample seller, number hidden.",
      aria: "Sample loan poster",
    },
    page: {
      title: "One link. All your cars.",
      line: "Put it in your TikTok bio or WhatsApp status. Buyers tap a car and reach you.",
      chips: ["Your own page", "On the marketplace", "WhatsApp, chat, booking"],
    },
    // The Apex sections on /for-salesmen (salesmanLanding/ApexSections.jsx); also read by the
    // crawler page in api/og.js. The DM, button and reply words are the ones _shared/commentDm.js sends.
    apex: {
      kicker: "Drevo Apex",
      title: "Add a car. The post goes up by itself.",
      line: "Everything in Drive, plus a Facebook Page and Instagram that work by themselves. For recon and used car sellers.",
      per: "a month",
      accounts: "3 social accounts included: Facebook Page, Instagram and TikTok.",
      sample: "Sample data",
      compare: {
        title: "Drive or Apex: what changes",
        task: "Job",
        rows: [
          ["Cars on Facebook and Instagram", "You post each one", "Posts itself"],
          ["Price goes down", "You post it again", "Posted again for you"],
          ["A buyer comments “harga”", "You reply one by one", "Link sent to their DM"],
          ["Buyers from comments and DMs", "You type them in", "Added to your list"],
          ["Replying on Facebook and Instagram", "In another app", "Inside Drevo"],
          ["Views and likes of each post", "Not shown", "Shown"],
        ],
      },
      post: {
        kicker: "Auto-post",
        title: "Add the car once. It is on your pages.",
        points: [
          "New cars and price drops post to your own Facebook Page and Instagram",
          "As a normal post, a Story, or both",
          "TikTok posts are ready to approve with one tap",
          "Car sold: its Facebook post comes down",
        ],
      },
      chat: {
        kicker: "Comments",
        title: "Someone comments “harga”? The link is already in their DM.",
        line: "Comment harga, loan, minat or info on a car post. Drevo sends the car's link, replies under the comment, and the buyer lands in your list.",
        comment: "harga?",
        dm: "Hi, thanks for your interest in this Toyota GR86. Full photos, the price and the loan calculator are at this link.",
        button: "View car",
        reply: "Sent to your DM, please check your inbox.",
        lead: "New buyer",
        leadLine: "Answer them inside Drevo",
      },
      stats: {
        kicker: "Post numbers",
        title: "See which post brought the views.",
        line: "Views and likes for every car post, on each network, for the last 30 days.",
      },
      dash: {
        kicker: "Apex dashboard",
        title: "Visits, popular cars and where buyers come from. One screen.",
        line: "Try it: change the period, or swipe the cars.",
      },
    },
    plansKicker: "Pricing",
    plansTitle: "Pay monthly, or once a year.",
    // Hero (owner, 2026-10-28): laid out like a product-box ad. Two leads
    // asked "is it monthly?" and took the product for a calculator, so the
    // hero names the three parts with a real screen of each, the price, and
    // how billing works. The screens are the real app on sample data.
    offer: {
      tag: "Ready to use",
      // Hero (owner, 2026-12-11): the seller's own mess first, then the fix.
      // sub sits above the headline as its kicker, inside the h1 for search.
      h1a: "Stop switching between WhatsApp, Excel and a calculator.",
      h1b: "One app, all done.",
      sub: "For car salesmen",
      lead: "A viewer asks the monthly on your live, you answer on the spot. After the live, every buyer lands in one list, not lost in your chats.",
      tryLink: "Try the calculator first",
      note: `No card. After ${TRIAL_DAYS} days, RM${PREMIUM_PRICE} a month, or keep using Spark free.`,
      sticky: `Start ${TRIAL_DAYS} days free`,
      line: "A car loan calculator for your lives, a dashboard, and a CRM for every lead. Follow up until the deal closes. One app, no more Excel.",
      parts: [
        { title: "Live calculator", line: "Monthly, deposit and tenure, worked out in front of your viewers.", alt: "Live presentation: a car numbered #1 with its monthly instalment over 9, 7 and 5 years and deposit buttons" },
        { title: "Dashboard", line: "Who to call today, page visits and WhatsApp taps.", alt: "Drive dashboard: leads waiting for follow-up, today's bookings, lead and WhatsApp tap counts" },
        { title: "Leads", line: "Every buyer has a stage, never lost in your chats.", alt: "Lead pipeline: buyers sorted by stage, each with the car, price and a WhatsApp button" },
      ],
      proofSellers: "salesmen use Drevo",
      proofPaying: "pay for Drive",
      proofCars: "live cars on Drevo",
      shotsNote: "Real app screens, sample data.",
      badges: ["No credit card", "No contract", "Nothing charged automatically", `Up to ${PREMIUM_CAP} cars`],
      priceKicker: "Drive",
      price: `RM${PREMIUM_PRICE}`,
      per: "/month",
      priceNote: `First ${TRIAL_DAYS} days free`,
      billing: `Paid month by month. ${TRIAL_DAYS} days free, then RM${PREMIUM_PRICE} a month (about RM${PER_DAY} a day) if you keep it.`,
      cta: `Start ${TRIAL_DAYS} days free`,
      liteLink: "Or start free on Spark",
      tryKicker: "Try it",
      tryTitle: "Tap a deposit. Watch the monthly change.",
    },
    // Plan cards (owner, 2026-10-28): the hero's three parts on both cards,
    // so Lite vs Premium reads part by part, then how paying works in three
    // steps, because two leads could not tell whether Premium is monthly.
    planCards: {
      payKicker: "How paying works",
      paySteps: [
        { when: `Day 1 to ${TRIAL_DAYS}`, title: "Free", line: "All of Drive. No card asked." },
        { when: `Day ${TRIAL_DAYS + 1}`, title: `Pay RM${PREMIUM_PRICE}`, line: "Scan the DuitNow QR in the app and WhatsApp us. Drive runs another month." },
        { when: "Every month after", title: "Pay again, or stop", line: "Not paid? You go back to free Spark. Your page, cars and leads stay." },
      ],
    },
  },
  plans: {
    kicker: "Pick your plan",
    title: "Go live free on Spark. Drive to follow up every lead.",
    premiumName: "Drevo Drive",
    premiumPer: "/month",
    premiumNote: "7 days free",
    liteName: "Drevo Spark",
    litePer: "/forever",
    premiumBullets: ["Everything in Spark", `Up to ${PREMIUM_CAP} active listings`, ...SALESMAN_PREMIUM_FEATURES],
    liteBullets: [
      `Up to ${LITE_CAP} active listings`,
      "Your own page at drevo.my/s/yourname",
      "Your cars on the Drevo marketplace",
      "Buyers reach you by WhatsApp, chat and booking requests",
      "Basic Live presentation for TikTok / FB lives",
      "Alerts on new leads",
      "A simple lead list with stages",
      "No credit card required",
    ],
  },

  faq: {
    kicker: "Questions",
    title: "Good to know.",
    more: "More questions ({n})",
    less: "Fewer questions",
    reviewed: "Page last reviewed",
    reviewedLabel: "October 2026",
    items: [
      { q: "Is Drive a one-off payment or monthly?",
        a: `Monthly. Drive is RM${PREMIUM_PRICE} a month, and the first ${TRIAL_DAYS} days are free. There is no contract and we never take a card, so nothing is charged automatically: you pay for the next month when you want to keep it. If you stop, your account goes back to free Spark and your page, cars and leads stay.` },
      { q: "Do I only get the instalment calculator?",
        a: `No. The calculator (Live presentation and loan posters) is one of three parts. You also get your own sales page with your cars, listed on the marketplace, and a lead dashboard: every buyer who contacts you lands there with a stage. Drive adds the full CRM on top: who to call today, follow-up reminders and call log, WhatsApp to all your quiet leads, commission tracking and the handover checklist.` },
      { q: "Can I work out a car loan in Excel?",
        a: "Yes. The monthly is =PMT(rate/12, years*12, -loan amount), with the rate as an EIR (interest on the reducing balance). Since the Hire-Purchase (Amendment) Act 2026 took effect on 1 June 2026, new hire-purchase agreements are on EIR, so a flat rate has to be converted first or the sheet shows a monthly that is too low. A sheet also has to be retyped for every car and every deposit. Live presentation does this for every car you list: flat rates are converted to EIR, and deposit and tenure change with one tap. Figures are estimates; the bank decides." },
      { q: "How do I keep track of prospects and leads?",
        a: "Most salesmen use an Excel sheet or a notebook: name, number, the car they want, where they came from, stage and the next follow-up date. A sheet never reminds you to follow up, and every lead from WhatsApp, chat or a booking has to be typed in by hand. Here every buyer who contacts you lands in your lead list by themselves, with a stage and an alert on your phone, free on Spark. Drive adds follow-up reminders, a call log and a \"This week\" list of who to call." },
      { q: "Can Drevo work out monthly instalments for my TikTok Live?",
        a: "Yes. Drevo Spark has it free in a basic form: one car per screen with a number (#1, #2, #3) for viewers to comment, the price, deposit, rebate, an insurance estimate with NCD, loan and rate, and the monthly instalment over 9, 7 and 5 years. Change the deposit or type the bank's flat rate and every figure updates. Drive adds budget mode, which lists which of your cars fit a viewer's salary or monthly budget, plus the Docs screen. Figures are estimates on the reducing balance (EIR) and subject to bank approval. Your contact details only appear when you tap to show them." },
      { q: "What happens after the 7 free days?",
        a: "Nothing is charged automatically, and we never ask for a card. Pay RM35 to keep Drive for another month. If you don't, your account goes back to free Drevo Spark: your page, cars and leads stay, and the Drive tools (follow-up reminders, call logging and the rest) switch off until you renew. Live presentation stays on in its basic form; Budget, Docs, rebates and insurance switch off." },
      { q: "Which cars appear in my live presentation?",
        a: "The cars on your Drevo page. We check every car before it goes public, so a car you have just added joins your page and your presentation once it is approved." },
      { q: "Is Drevo Spark really free?",
        a: `Yes. Drevo Spark costs RM0, with no credit card, no contract and no trial that quietly bills you later. You get up to ${LITE_CAP} active car listings, a basic page of your own at drevo.my/s/yourname, your cars on the Drevo marketplace, buyer enquiries by WhatsApp, in-app chat and booking requests, an alert for new leads, a simple lead list with stages, and a basic Live presentation for your TikTok and Facebook lives. Follow-up reminders and call logging are on Drive.` },
      { q: "What is Drevo Spark?",
        a: `Drevo Spark is the free Drevo account for car salesmen and agents in Malaysia. You get a page of your own on drevo.my, list up to ${LITE_CAP} cars, and buyers reach you by WhatsApp, in-app chat or a booking request, at no cost and with no credit card.` },
      { q: "Do I need to build a website?",
        a: "No. You get a ready-made page at drevo.my/s/yourname with all your cars on it. No hosting, no domain, no design work: add your cars and share the link." },
      { q: "How do buyers contact me?",
        a: "Three ways: WhatsApp, in-app chat, or a booking request to view the car. For WhatsApp the buyer types their name, then a chat opens with you. Every enquiry lands in your lead list and you get an alert. Your number is not printed on the page, so it cannot be copied off it. No shared inbox and no lead sold to other agents: the enquiry is yours." },
      { q: "Can I still use Mudah and Carlist?",
        a: "Yes. Drevo works alongside them. The difference is this page is yours, it lives on the Drevo marketplace, and it doesn't charge you per listing." },
      { q: `What happens when I have more than ${LITE_CAP} cars?`,
        a: `Drevo Drive (RM35/month, first 7 days free) raises your cap to ${PREMIUM_CAP} listings and adds an Assistant that gathers the bookings to confirm, the buyers waiting and the cars gone quiet in one feed, a sorted "This week" call list with follow-up messages already drafted, follow-up reminders and call logging, WhatsApp to all your quiet leads in one go, a loan desk that checks affordability and compares banks, the post-sale handover checklist and customer list, commission tracking, Telegram booking reminders, a services and add-ons catalogue, a page you can customise with your bio and social links, and a Performance view that shows your close rate and where your deals are lost. Your Spark page and cars carry straight over: upgrade any time from your panel.` },
      { q: "Is there an example page I can see?",
        a: "Yes. drevo.my/s/premiummotors is Drevo's example Drevo Drive page: stock, prices and a contact button on every car, exactly what a buyer sees when you share your link." },
      { q: "How long does setup take?",
        a: "A few minutes. Sign up with email or Google, add your phone and a link name, and you're in your panel. You're asked for your IC number when you add your first car, and each car goes public once we've checked it." },
      // Independent agents' tool searches (owner, 2026-10-30): each question is
      // the searcher's own words, so Google snippets and AI answers can match it.
      // New copy says Drevo (BRAND-1). No claims about Mudah's prices.
      { q: "What is the best free inventory app for independent car dealers in Malaysia?",
        a: `For a solo agent or a small independent dealer, Drevo Spark is a free online inventory tracker for car salesmen. Add up to ${LITE_CAP} cars with photos, price and specs, mark each one available, reserved or sold, and every car shows on your own page and the Drevo marketplace. It costs RM0 with no time limit. Drive raises the cap to ${PREMIUM_CAP} cars.` },
      { q: "Is there a free app for car salesmen with no trial limit?",
        a: `Yes. Drevo Spark is free with no trial and no end date, up to ${LITE_CAP} cars: a page of your own with your cars, a place on the Drevo marketplace, and a lead list for every buyer who contacts you. It is a selling tool for one salesman, not a dealer management system: there is no stock costing and no team accounts. Dealerships use DrevoOS, which has its own plans.` },
      { q: "How do I create a custom landing page for my used car inventory?",
        a: "Sign up for Drevo Spark and add your cars. You get a ready page with a link ending in /s/yourname: every car with photos, price and a contact button. That is your free car catalog link for your TikTok or Instagram bio, WhatsApp and Facebook groups. It is an ad-free personal car showroom link: only your cars, no ads and no other agents' cars. It works the same as a digital showroom for recon cars. No website, hosting or design work." },
      { q: "How do I share car stock without listing fees?",
        a: `Drevo charges no fee per listing. Drevo Spark is a free vehicle listing page for solo agents: up to ${LITE_CAP} cars on your own page, and each car also appears on the Drevo marketplace. Share one link and buyers see all your stock.` },
      { q: "Is there a cheaper alternative to Mudah for car agents?",
        a: `Drevo Spark costs RM0: up to ${LITE_CAP} cars, your own page and no fee per listing. We don't compare prices with other platforms, so check their current rates. Many agents use both: keep your Mudah ads and share your Drevo link with buyers who want to see all your stock in one place.` },
      { q: "Can I share car stock directly to WhatsApp status?",
        a: `Yes. Each car can be turned into a loan poster: one image with the photo, price and monthly instalments over 9, 7 and 5 years, saved to your phone to post on WhatsApp Status, TikTok or Facebook. Spark includes posters for ${LITE_POSTERS} cars a month; Drive has no limit. You can also share your page link straight into a WhatsApp chat or Status.` },
      { q: "How can a solo car salesman track leads and WhatsApp clicks?",
        a: "On Drevo, every buyer who taps WhatsApp, sends a chat or books a viewing lands in your lead list with a stage, and you get an alert. Each car shows its views and WhatsApp taps, so you can see which cars pull buyers. Free on Spark. Drive adds follow-up reminders, a call log and a Performance view that shows where deals are lost." },
    ],
  },

  // Shown instead of the signup buttons inside TikTok / Instagram / Facebook's
  // own browser (owner, 2026-11-05): Google sign-in is blocked there and the
  // email signup ends in a confirm link that opens somewhere else, so ad
  // traffic gets a person on WhatsApp who sets the account up for them.
  inApp: {
    cta: "WhatsApp me, I'll set it up for you",
    note: "Free to start. Prefer to sign up yourself? Tap the three dots (...) at the top, then Open in browser.",
    waText: "Hi, I'm a car salesman. I saw Drevo on TikTok and want to try it. Can you set it up for me?",
  },

  final: {
    titleLines: ["Your next live,", "already worked out."],
    body: "Every car you list becomes a screen with its monthlies ready.",
    liteLink: "Or try Drive free for 7 days",
    trust: ["Free on Spark", "Number hidden until you tap", "One link for your bio"],
  },

  // Crawler-only headings (api/og.js).
  crawler: {
    pricing: "Pricing",
    premiumPrice: "Drevo Drive: RM35/month, first 7 days free",
    litePrice: "Drevo Spark: RM0, free forever",
    faq: "FAQ",
    browse: "Browse cars on Drevo",
    dealers: "DrevoOS for dealers",
  },
};

// ─── Bahasa Melayu (default) ────────────────────────────────────────────────
const MS = {
  htmlLang: "ms",
  inLanguage: "ms-MY",
  switchTo: "en",
  switchLabel: "Change to English",

  seoTitle: "Kalkulator Loan Kereta & CRM Lead untuk Salesman | Drevo",
  seoDesc:
    "Untuk salesman kereta: kira loan kereta dan ansuran bulanan masa live, rekod semua lead dalam satu CRM, follow up sampai deal. Ganti Excel. Mula percuma.",

  heroEyebrow: "Untuk salesman kereta yang jual di TikTok, Facebook dan WhatsApp",
  heroH1Lines: ["Kalkulator loan kereta dan CRM lead", "untuk salesman kereta"],
  heroIntro:
    "Live habis, pembeli masih ada. Drevo kumpul setiap pembeli yang chat, tempah atau tap WhatsApp di page Drevo jadi satu senarai: siapa nak di-call hari ni, siapa dah senyap. Ada juga kalkulator loan kereta untuk live, ansuran bulanan 9, 7 dan 5 tahun untuk setiap kereta, deposit tukar dengan satu tap. Ganti sheet Excel kira loan dan senarai prospek.",
  liveCta: "Mula live percuma",
  premiumCta: "Cuba Drive percuma 7 hari",
  liteCta: "Mula percuma dengan Spark",
  band: { before: "Setiap kereta yang di-listing juga masuk marketplace ", strong: "drevo.my", after: "" },

  demo: {
    label: "Live presentation, demo sebenar dengan kereta sebenar",
    caption: "Kereta sebenar, bermula dengan Proton Saga baru: tap varian dan semua nombor ikut. Tukar deposit, atau tap Bajet atau Dokumen (Drive). Anggaran sahaja, bank yang putuskan.",
    captionUsed: "Kereta sebenar dari seller Drevo. Tukar deposit, atau tap Bajet atau Dokumen (Drive). Anggaran sahaja, bank yang putuskan.",
    sampleCaption: "Contoh kereta. Tukar deposit, atau tap Bajet atau Dokumen (Drive). Anggaran sahaja, bank yang putuskan.",
  },

  live: {
    kicker: "Live presentation",
    title: "Dibina untuk soalan yang penonton betul-betul tanya.",
    lead:
      "Ramai salesman masa live angkat spreadsheet ansuran bulanan, satu kereta satu masa, taip semula untuk setiap unit. Kami siapkan poster tu untuk setiap kereta yang anda listing, versi asas percuma dengan Spark, versi penuh dengan Drive. Buka Live presentation, rakam skrin anda, dan jawab terus dari skrin.",
    points: [
      "Setiap kereta bernombor #1, #2, #3, jadi penonton komen nombor kereta yang dia nak",
      "Harga, deposit, loan dan kadar faedah dah dikira, terus keluar monthly 9, 7 dan 5 tahun",
      "Tukar deposit atau masukkan kadar flat bank, semua nombor terus dikira semula",
      "Budget mode: masukkan gaji atau bajet bulanan penonton, terus nampak kereta mana yang muat (Drive)",
      "Rebate khas untuk live ni sahaja, ditolak dari harga tanpa ubah listing anda (Drive)",
      "Insurans dalam loan kalau anda kira macam tu, dengan NCD penonton dalam satu tap (Drive)",
      "Skrin Dokumen: apa yang bank minta dari pembeli, makan gaji atau buat bisnes sendiri (Drive)",
      "Kotak contact anda hanya keluar bila anda tap, jadi anda yang tentukan apa masuk dalam stream",
      "Kereta yang tengah di skrin di-pin di page anda sebagai \"Live now\" untuk penonton yang tap link bio anda",
    ],
    note: "Anggaran atas baki berkurangan (EIR). Tertakluk kepada kelulusan bank.",
  },

  compare: {
    kicker: "Biasa jadi macam ni?",
    title: "Jual masa live tak sepatutnya kena taip semula poster.",
    oldLabel: "Cara manual",
    newLabel: "Live presentation",
    rows: [
      { label: "Setiap kereta", old: "Taip semula poster spreadsheet untuk setiap unit", now: "Siap dari kereta yang anda listing, bernombor #1, #2, #3" },
      { label: "Penonton minta deposit lebih rendah", old: "Kira semula guna kalkulator, live pula kena tunggu", now: "Tap deposit, semua monthly terus berubah" },
      { label: "Bank bagi kadar flat", old: "Kena convert sendiri", now: "Masukkan kadar flat, sistem tukar ke EIR untuk anda" },
      { label: "Nombor telefon anda", old: "Terpampang atas poster sepanjang live", now: "Tersembunyi sampai anda tap untuk tunjuk" },
    ],
  },

  tour: {
    kicker: "Dalam app",
    title: "Apa yang ada dalam setiap pelan",
    toggleAria: "Pilih pelan",
    plus: "Semua yang ada dalam Spark, dan lebih lagi di setiap tab.",
    seeLite: "Tengok Spark",
    more: "Tengok {n} lagi",
    less: "Tunjuk sikit",
    shotPending: "Screenshot akan datang",
    plans: {
      lite: { label: "Spark", price: "Percuma", cta: "Daftar percuma" },
      premium: { label: "Drive", price: "RM35/bln", cta: "Mula Drive" },
    },
    sections: {
      liteLeads: {
        tab: "Lead",
        alt: "Senarai lead Spark: pembeli dengan kereta, harga dan stage, dan butang WhatsApp pada setiap satu",
        title: "Setiap pembeli ada stage, tak hilang dalam chat.",
        line: "Alert di telefon bila pembeli baru masuk.",
      },
      dashboard: {
        tab: "Dashboard",
        alt: "Dashboard Drive: lead yang tunggu follow-up, booking hari ini, dan bilangan lead, tap WhatsApp, lawatan page dan kereta terjual bulan ini",
        title: "Buka app. Terus tahu siapa nak dilayan hari ni.",
        line: "Follow up yang dah sampai masa dan booking hari ini, paling atas.",
      },
      assistant: {
        tab: "Pembantu",
        alt: "Feed Pembantu: satu booking nak disahkan, pembeli yang tanya pasal kereta, kereta tiada view 3 hari dengan butang kongsi dan poster, dan ringkasan pagi",
        title: "Satu feed untuk semua yang perlu dibuat hari ni.",
        line: "Booking nak disahkan, pembeli menunggu dan kereta senyap, dengan butang untuk setiap satu.",
      },
      listings: {
        tab: "Listing Saya",
        alt: "Tab listing: kad kereta dengan gambar, harga, status, views dan pertanyaan, serta butang Caption dan Edit",
        title: "Setiap kereta dalam satu kad.",
        line: "Status, views, pertanyaan dan apa nak dibaiki, untuk setiap kereta.",
      },
      chat: {
        tab: "Chat",
        alt: "Tab chat: perbualan pembeli, setiap satu dengan kereta yang ditanya dan bilangan mesej belum dibaca",
        title: "Pembeli chat terus dalam app.",
        line: "Setiap chat tunjuk kereta yang ditanya, dan terus masuk senarai lead.",
      },
      premiumLeads: {
        tab: "Lead",
        alt: "Pipeline lead dengan filter stage dan kad pembeli ditanda belum dihubungi berserta berapa hari dia tunggu",
        title: "Setiap pembeli ada stage, tak hilang dalam chat.",
        line: "Pembeli yang belum dibalas ditanda, dengan berapa hari dia tunggu.",
      },
      inbox: {
        tab: "Peti Masuk",
        alt: "Tab peti masuk: booking yang tunggu pengesahan dan kalendar seminggu untuk test drive dan viewing",
        title: "Semua test drive dalam satu kalendar.",
        line: "Sahkan booking atau tukar masa dengan satu tap.",
      },
      sold: {
        tab: "Terjual",
        alt: "Tab terjual: deal yang dah won dalam handover dengan kemajuan dan langkah seterusnya, pindah milik JPJ",
        title: "Won belum bermakna selesai. Handover, langkah demi langkah.",
        line: "Deal won terus dapat senarai semak handover 8 langkah.",
      },
      analytics: {
        tab: "Analitik",
        alt: "Tab analitik: komisen dan kereta terjual, langkah di mana paling banyak deal berhenti, dan kadar closing",
        title: "Cari di mana deal terlepas.",
        line: "Kadar closing, komisen dan langkah di mana deal berhenti.",
      },
      loans: {
        tab: "Pinjaman",
        alt: "Tab pinjaman: semakan loan yang perlu dibaiki dan dua permohonan bank, satu dalam proses dan satu lulus",
        title: "Semak loan dulu, sebelum bank tolak.",
        line: "Apa nak dibaiki dulu, lepas tu setiap permohonan bank dalam satu senarai.",
      },
      outreach: {
        tab: "Outreach",
        alt: "Tab outreach: lead panas, suam dan sejuk, yang dihubungi hari ini, dan butang untuk mesej semua lead panas",
        title: "Lead senyap? Mesej semua sekali gus.",
        line: "Mesej dah siap ditulis. Tekan hantar sendiri.",
      },
    },
  },

  pageVideo: {
    kicker: "Page Drive",
    title: "Tengok page Drive sebenar, dari atas sampai bawah.",
    line: "Pilih model dan varian, kalkulator loan, borang booking dan cerita sendiri, semua dalam satu link untuk bio.",
    open: "Buka page contoh",
    note: "Dirakam di komputer dari page contoh, menunjukkan model Perodua. Bahagian bertanda EXAMPLE ialah kandungan contoh.",
    alt: "Page seller Drive di komputer, ditatal dari atas ke bawah: profil, pilihan model, kereta, kalkulator loan, borang booking, tentang saya dan ulasan",
  },

  features: {
    kicker: "Percuma dengan Spark",
    title: "Senang dicari. Dapat lead. Tak perlu bayar.",
    items: [
      { title: "Page anda sendiri", body: "Page asas di drevo.my/s/namaanda dengan semua kereta yang anda jual. Hantar sekali, pembeli nampak semua stok anda dengan nama anda di atas." },
      { title: `Listing sampai ${LITE_CAP} kereta, percuma`, body: "Gambar, harga dan spec masuk marketplace Drevo lepas kami semak. Tiada caj setiap listing, tak perlu bayar untuk dilihat." },
      { title: "Pembeli boleh hubungi anda tiga cara", body: "WhatsApp, chat dalam app, atau booking untuk datang tengok kereta. Setiap enquiry terus masuk kepada anda. Tiada inbox kongsi, lead tak dijual kepada ejen lain." },
      { title: "Terus tahu bila pembeli tanya", body: "Alert di telefon anda untuk lead baru, jadi pembeli yang mesej pukul 11 malam tak perlu tunggu sampai esok." },
      { title: "Semua pembeli dalam satu senarai", body: "Setiap enquiry jadi lead dengan stage: New, Contacted, Viewing, Test drive, Won. Sekali pandang, anda tahu siapa di tahap mana." },
      { title: "Satu link untuk semua", body: "Letak di status WhatsApp, bio Instagram atau TikTok anda. Setiap pembeli, satu tap saja dari semua stok anda." },
      { title: "Percuma, dan kekal percuma", body: "RM0 selamanya dengan Spark, termasuk Live presentation asas. Tiada kad kredit, tiada tempoh trial. Nak reminder follow up dan log panggilan? Itu Drive, bila anda dah sedia." },
    ],
  },

  showcase: {
    example: "Tengok contoh page:",
    phoneAria: "Contoh page ejen",
    phoneRole: "Ejen Kereta",
    phoneArea: "Lembah Klang",
    caption: "Contoh page",
    cars: [
      { name: "2019 Honda Civic 1.5 TC-P", price: "RM 98,800", tag: "Mileage rendah" },
      { name: "2021 Perodua Ativa 1.0 AV", price: "RM 62,500", tag: "Masih ada warranty" },
      { name: "2018 Toyota Vellfire 2.5", price: "RM 218,000", tag: "1 pemilik" },
    ],
  },

  how: {
    kicker: "Cara ia berfungsi",
    title: "Sedia live dalam tiga langkah.",
    steps: [
      { n: "01", title: "Daftar", body: "Email atau Google. Percuma, tak perlu kad." },
      { n: "02", title: "Masukkan kereta", body: "Gambar, harga, spec. Kami semak dulu setiap satu." },
      { n: "03", title: "Mula live", body: "Buka Live presentation. Jawab \"monthly berapa?\" dengan satu tap." },
    ],
  },

  short: {
    painKicker: "Pernah jadi begini?",
    pains: [
      "Pembeli hantar mesej di WhatsApp malam tadi. Pagi ini terlupa balas.",
      "Penonton tanya, \"Deposit RM5k, berapa sebulan?\" Kalkulator masih dibuka, penonton sudah pergi.",
      "Gambar testimoni dihantar satu demi satu, dan pembeli seterusnya tanya soalan yang sama.",
    ],
    painFixes: [
      "Pagi ni, senarai siapa nak dibalas dah siap.",
      "Tap deposit, monthly keluar depan kamera.",
      "Satu link: semua kereta, ulasan dan kereta terjual.",
    ],
    angles: {
      items: [
        {
          key: "page",
          title: "Penat hantar gambar testimoni satu demi satu?",
          body: [
            "Cukup satu link. Semua kereta, ulasan pembeli dan kereta yang sudah terjual ada di situ. Letak di bio TikTok, atau hantar kepada sesiapa yang tanya.",
            "Kereta terjual hanya tunjuk kereta dan bulan jualan. Harga dan nama pembeli tidak pernah ditunjuk.",
          ],
          tag: "Ulasan dan kereta terjual: Drive",
          cta: "Buat page percuma",
        },
        {
          key: "followup",
          title: "Pembeli sudah hantar mesej. Esok baru teringat untuk balas.",
          body: [
            "Pembeli daripada WhatsApp, chat dan tempahan masuk ke satu tempat. Setiap pagi, senarai orang untuk dihubungi sudah siap. Pembeli yang senyap seminggu ditandakan merah.",
            "Pembeli lama turut ada. Bila road tax atau insurans hampir tamat, ada peringatan. Jualan seterusnya mungkin datang daripada pelanggan yang sudah percaya.",
          ],
          tag: "Drive",
          cta: "Cuba Drive percuma 7 hari",
        },
        {
          key: "live",
          title: "Penonton tanya, \"Berapa sebulan?\" Jangan biar dia tunggu.",
          body: [
            "Tukar deposit, semua ansuran dikira semula serta-merta. Bila penonton sebut gaji, kereta yang sesuai terus nampak (Drive). Poster tidak perlu ditaip semula untuk setiap kereta.",
            `Mahu post gambar kiraan loan? Siap dengan nama sendiri. Spark beri ${LITE_POSTERS} kereta sebulan, percuma.`,
          ],
          tag: "Anggaran sahaja. Bank yang tentukan.",
          cta: "Mula live percuma",
        },
      ],
      close: "Percuma seminggu, tanpa kad. Kalau ada yang tidak jalan, beritahu di WhatsApp dan kami baiki.",
      mock: {
        sample: "Contoh, bukan seller sebenar",
        review: "Senang berurusan. Kereta sama seperti gambar.",
        sold: "Terjual",
        today: "Hari ini",
        rows: [
          { who: "Aiman", car: "Myvi", why: "Belum dibalas" },
          { who: "Siti", car: "Saga", why: "Senyap 8 hari", hot: true },
          { who: "Kumar", car: "Vios", why: "Insurans tamat 12 hari lagi" },
        ],
        comment: "Deposit RM5k, berapa sebulan?",
        carName: "Contoh kereta",
        loan: "Loan",
        years: "tahun",
        note: "Anggaran pada 6.5% EIR. Bank yang tentukan.",
      },
    },
    // Scenario chat bubbles, one per pillar (owner, 2026-12-16: "as scenarios").
    // These are what a typical SA would say, written by Drevo. Never add a name,
    // photo, star rating or anything that makes one read as a real person's review:
    // the label (scenarios.note) must stay on screen with them. Real words from real
    // sellers go in FEEDBACK_SHOTS (src/config/salesmanFeedback.js) as screenshots.
    // Formal Malay (owner, 2026-12-16): no "dah", "tak", "kat", "ni"; no English
    // except words Malaysians use as is (DSR, SA, live).
    scenarios: {
      kicker: "Situasi biasa SA",
      title: "Tiga kerja harian SA, selepas menggunakan Drevo.",
      note: "Situasi lazim seorang SA, ditulis oleh Drevo. Bukan ulasan pengguna sebenar.",
      items: [
        {
          key: "loan",
          label: "Semak loan · DSR",
          before: "Berminggu-minggu melayan pembeli, kemudian baru tahu loan tidak akan lulus.",
          says: "Selepas menggunakan Drevo, saya kurang melayan pembeli yang hanya menguji SA. Saya tahu lebih awal siapa yang perlu dilayan dan siapa yang tidak.",
          how: "Pembeli isi semakan loan sendiri: DSR, rekod kredit dan permohonan di tempat lain.",
          fine: "Jawapan pembeli sendiri, bukan semakan bank.",
          tag: "Drive",
        },
        {
          key: "deals",
          label: "Tawaran jenama · Rebat",
          before: "Rebat dan hadiah bulan ini dihantar kepada pembeli satu demi satu.",
          says: "Sejak mendaftar dengan Drevo, kerja menjadi lebih tenang dan pelanggan datang sendiri.",
          how: "Rebat dan hadiah anda dipaparkan di Drevo Deals, tempat pembeli membandingkan tawaran.",
          fine: "",
          tag: "Drive",
        },
        {
          key: "live",
          label: "Live · Ansuran bulanan",
          before: "Penonton bertanya ansuran bulanan, kalkulator masih dibuka, penonton sudah pergi.",
          says: "Sekarang, apabila penonton bertanya berapa sebulan, saya terus menjawab semasa live. Penonton tidak sempat beredar.",
          how: "Tukar deposit, ansuran 9, 7 dan 5 tahun dikira semula serta-merta.",
          fine: "Anggaran sahaja. Bank yang tentukan.",
          tag: "Percuma dengan Spark",
        },
      ],
      beforeLabel: "Sebelum",
    },
    // Real feedback screenshots (FEEDBACK_SHOTS). The section stays hidden until
    // there is at least one.
    feedback: {
      kicker: "Maklum balas sebenar",
      title: "Daripada SA yang menggunakan Drevo.",
      note: "Tangkap layar sebenar daripada SA di Drevo.",
      pageLink: "Lihat page SA ini",
    },
    reels: {
      kicker: "Tengok sendiri",
      title: "Tiga kerja, siap dalam beberapa saat.",
      replay: "Main semula",
      perMonth: "/bulan",
      commit: "Komitmen {p}% gaji",
      items: {
        live: {
          kicker: "Live · Bajet",
          title: "Penonton tanya, \u201cGaji 3.5k, dapat kereta apa?\u201d",
          line: "Taip gaji dia. Kereta yang muat bajet keluar terus depan kamera, ikut nombor #.",
          note: "Skrin sebenar Live, kereta contoh. Anggaran pada 35% gaji bersih. Bank yang tentukan.",
          aria: "Bajet Live: gaji bersih RM3,500 ditaip, tiga kereta yang muat disenaraikan dengan monthly",
        },
        leads: {
          kicker: "Senarai pembeli",
          title: "Pembeli senyap 8 hari? Tak terlepas lagi.",
          line: "WhatsApp, chat dan tempahan masuk satu senarai. Yang lama tak dibalas jadi merah, mesej dah siap ditulis. Tekan hantar sendiri.",
          note: "Skrin sebenar Drive, pembeli contoh.",
          aria: "Senarai lead: pembeli yang tunggu 8 hari dihantar WhatsApp dan masuk Dihubungi",
        },
        poster: {
          kicker: "Poster loan",
          title: "Satu kereta, satu poster kiraan. Siap dalam beberapa saat.",
          line: "Harga, deposit dan ansuran 9, 7, 5 tahun, dengan nama sendiri. Terus post ke TikTok atau status.",
          note: "Poster sebenar dari app. Contoh seller, nombor disorok.",
          aria: "Poster loan Proton S70 dengan ansuran 9, 7 dan 5 tahun, dimuat turun",
        },
      },
      hero: {
        today: "Hari ni",
        chatLabel: "WhatsApp · 23 chat",
        question: "Deposit 5k, berapa sebulan?",
        sheetLabel: "Excel · prospek.xlsx",
        calcLabel: "Kalkulator",
        noteLabel: "Nota",
        noteText: "Telefon Aiman esok!",
        liveLabel: "#1 · Live · Proton S70",
        liveSub: "Deposit RM 8,080 · 7 tahun",
        replyToday: "Balas hari ni",
        answered: "Dijawab · masuk senarai pembeli",
        caption: "Ilustrasi. Skrin sebenar ada di bawah.",
        bookDay: "SAB", bookTitle: "Viewing · 11 pagi", bookSub: "Siti · Proton Saga", bookOk: "Disahkan",
      },
      live: {
        tabCars: "Kereta", tabBudget: "Bajet", tabDocs: "Dokumen",
        title: "Kereta ikut bajet",
        comment: "Komen bajet",
        monthly: "Bajet bulanan", pay: "Gaji bersih",
        commitments: "Komitmen",
        upTo: "sehingga RM 1,225/bulan",
        settings: "Tanpa deposit · 7 tahun · 4.8% / 6.5% EIR",
        change: "Ubah",
        fits: "Selesa · 5",
        viewer: "Gaji 3.5k, dapat kereta apa?",
      },
      leads: {
        title: "Pipeline Lead (10)", add: "+ Tambah Lead", search: "Cari nama, telefon, kereta...",
        stageNew: "Baru", stageContacted: "Dihubungi", stageViewing: "Viewing",
        cold: "sejuk", contacted: "Dihubungi",
        waiting: "Belum dihubungi · {n} hari",
        doneToday: "Dihubungi hari ni",
        sheetTitle: "WhatsApp Siti", ready: "Mesej dah siap",
        draft: "Salam Siti, Saga yang tengok hari tu masih ada. Nak datang tengok hujung minggu ni?",
        send: "Hantar di WhatsApp", edit: "Tukar ayat dulu kalau nak.",
      },
      poster: {
        tag: "Anggaran ansuran", year: "Tahun 2026 · Baru", price: "Harga kereta",
        working: "Deposit RM 8,100 · Jumlah loan RM 72,700 · 6.50% EIR",
        years: "tahun", perMonth: "bln", role: "Ejen Kereta", contact: "Hubungi saya",
        fine: "Anggaran sahaja. Bank yang tentukan.",
        download: "Muat turun", saved: "Disimpan ke galeri",
      },
    },
    getKicker: "Apa yang ada, percuma",
    poster: {
      title: "Poster loan dalam beberapa saat.",
      line: "Harga, deposit dan monthly 9, 7 dan 5 tahun, dengan nama dan nombor anda.",
      chips: [`Spark: ${LITE_POSTERS} kereta sebulan`, "Drive: tanpa had", "Kadar flat ditukar ke EIR"],
      caption: "Dilukis terus oleh app dari kereta sebenar. Contoh seller, nombor disorok.",
      aria: "Contoh poster loan",
    },
    page: {
      title: "Satu link. Semua kereta anda.",
      line: "Letak di bio TikTok atau status WhatsApp. Pembeli tap kereta, terus sampai ke anda.",
      chips: ["Page anda sendiri", "Masuk marketplace", "WhatsApp, chat, booking"],
    },
    apex: {
      kicker: "Drevo Apex",
      title: "Tambah kereta. Siaran naik sendiri.",
      line: "Semua yang ada dalam Drive, ditambah Halaman Facebook dan Instagram yang bergerak sendiri. Untuk seller kereta recon dan terpakai.",
      per: "sebulan",
      accounts: "3 akaun media sosial termasuk: Halaman Facebook, Instagram dan TikTok.",
      sample: "Contoh data",
      compare: {
        title: "Drive atau Apex: apa bezanya",
        task: "Kerja",
        rows: [
          ["Kereta di Facebook dan Instagram", "Siar satu demi satu", "Naik sendiri"],
          ["Harga turun", "Siar semula sendiri", "Disiarkan semula"],
          ["Pembeli komen “harga”", "Balas satu demi satu", "Pautan terus ke DM"],
          ["Pembeli daripada komen dan DM", "Taip masuk sendiri", "Masuk senarai terus"],
          ["Balas di Facebook dan Instagram", "Dalam app lain", "Dalam Drevo"],
          ["Tontonan dan suka setiap siaran", "Tidak ditunjuk", "Ditunjuk"],
        ],
      },
      post: {
        kicker: "Siar automatik",
        title: "Tambah kereta sekali. Terus naik di page sendiri.",
        points: [
          "Kereta baru atau harga turun disiarkan ke Halaman Facebook dan Instagram sendiri",
          "Sebagai siaran biasa, Story, atau kedua-duanya",
          "Siaran TikTok siap untuk diluluskan dengan satu ketikan",
          "Kereta terjual: siaran Facebook diturunkan",
        ],
      },
      chat: {
        kicker: "Komen",
        title: "Ada yang komen “harga”? Pautan sudah sampai ke DM.",
        line: "Komen harga, loan, minat atau info pada siaran kereta. Drevo hantar pautan kereta, balas di bawah komen, dan pembeli masuk senarai.",
        comment: "harga?",
        dm: "Salam, terima kasih atas minat terhadap Toyota GR86 ini. Gambar penuh, harga dan kalkulator loan ada di pautan ini.",
        button: "Lihat kereta",
        reply: "Sudah dihantar ke DM, sila semak peti mesej.",
        lead: "Pembeli baru",
        leadLine: "Boleh dibalas dalam Drevo",
      },
      stats: {
        kicker: "Nombor siaran",
        title: "Tahu siaran mana yang bawa tontonan.",
        line: "Tontonan dan suka setiap siaran kereta, di setiap platform, untuk 30 hari lepas.",
      },
      dash: {
        kicker: "Dashboard Apex",
        title: "Lawatan, kereta popular dan asal pembeli. Satu skrin.",
        line: "Cuba sendiri: tukar tempoh, atau leret kereta.",
      },
    },
    plansKicker: "Harga",
    plansTitle: "Bayar bulanan, atau sekali setahun.",
    offer: {
      tag: "App siap guna",
      h1a: "Berhenti lompat antara WhatsApp, Excel dan kalkulator.",
      h1b: "Satu app, semua dah siap.",
      sub: "Untuk salesman kereta",
      lead: "Pembeli tanya monthly masa live, terus jawab. Lepas live, setiap pembeli masuk satu senarai, tak hilang dalam chat.",
      tryLink: "Cuba kalkulator dulu",
      note: `Tak perlu kad. Lepas ${TRIAL_DAYS} hari, RM${PREMIUM_PRICE} sebulan atau terus guna Spark percuma.`,
      sticky: `Mula ${TRIAL_DAYS} hari percuma`,
      line: "Kalkulator loan kereta untuk live, dashboard, dan CRM untuk semua lead. Follow up sampai deal. Satu app, tak perlu Excel lagi.",
      parts: [
        { title: "Kalkulator Live", line: "Monthly, deposit dan tempoh, dikira terus depan penonton.", alt: "Live presentation: kereta bernombor #1 dengan ansuran bulanan 9, 7 dan 5 tahun serta butang deposit" },
        { title: "Dashboard", line: "Siapa perlu di-call hari ni, lawatan page dan tap WhatsApp.", alt: "Dashboard Drive: lead yang tunggu follow-up, booking hari ini, bilangan lead dan tap WhatsApp" },
        { title: "Leads", line: "Setiap pembeli ada stage, tak hilang dalam chat.", alt: "Pipeline lead: pembeli disusun ikut stage, setiap satu dengan kereta, harga dan butang WhatsApp" },
      ],
      proofSellers: "salesman guna Drevo",
      proofPaying: "bayar Drive",
      proofCars: "kereta aktif di Drevo",
      shotsNote: "Skrin app sebenar, data contoh.",
      badges: ["Tak perlu kad kredit", "Tiada kontrak", "Tiada caj automatik", `Sampai ${PREMIUM_CAP} kereta`],
      priceKicker: "Drive",
      price: `RM${PREMIUM_PRICE}`,
      per: "/bulan",
      priceNote: `${TRIAL_DAYS} hari pertama percuma`,
      billing: `Bayar bulan ke bulan. ${TRIAL_DAYS} hari percuma, lepas tu RM${PREMIUM_PRICE} sebulan (lebih kurang RM${PER_DAY} sehari) kalau nak teruskan.`,
      cta: `Mula ${TRIAL_DAYS} hari percuma`,
      liteLink: "Atau mula percuma dengan Spark",
      tryKicker: "Cuba sendiri",
      tryTitle: "Tap deposit. Tengok monthly berubah.",
    },
    planCards: {
      payKicker: "Cara bayaran",
      paySteps: [
        { when: `Hari 1 hingga ${TRIAL_DAYS}`, title: "Percuma", line: "Semua Drive. Tak minta kad." },
        { when: `Hari ${TRIAL_DAYS + 1}`, title: `Bayar RM${PREMIUM_PRICE}`, line: "Scan DuitNow QR dalam app dan WhatsApp kami. Drive aktif sebulan lagi." },
        { when: "Setiap bulan lepas tu", title: "Bayar lagi, atau berhenti", line: "Tak bayar? Akaun balik ke Spark yang percuma. Page, kereta dan lead kekal." },
      ],
    },
  },
  plans: {
    kicker: "Pilih pelan",
    title: "Live percuma dengan Spark. Drive untuk follow up setiap lead.",
    premiumName: "Drevo Drive",
    premiumPer: "/bulan",
    premiumNote: "7 hari percuma",
    liteName: "Drevo Spark",
    litePer: "/selamanya",
    premiumBullets: ["Semua yang ada dalam Spark", `Sampai ${PREMIUM_CAP} listing aktif`, ...SALESMAN_PREMIUM_FEATURES_MS],
    liteBullets: [
      `Sampai ${LITE_CAP} listing aktif`,
      "Page sendiri di drevo.my/s/namaanda",
      "Kereta anda di marketplace Drevo",
      "Pembeli hubungi anda melalui WhatsApp, chat dan booking",
      "Live presentation asas untuk live TikTok / FB",
      "Alert untuk lead baru",
      "Senarai lead ringkas dengan stage",
      "Tak perlu kad kredit",
    ],
  },

  faq: {
    kicker: "Soalan",
    title: "Perlu tahu.",
    more: "Soalan lain ({n})",
    less: "Kurangkan soalan",
    reviewed: "Page ini kali terakhir disemak",
    reviewedLabel: "Oktober 2026",
    items: [
      { q: "Drive ni bayar sekali atau bulanan?",
        a: `Bulanan. Drive RM${PREMIUM_PRICE} sebulan, dan ${TRIAL_DAYS} hari pertama percuma. Tiada kontrak dan kami tak pernah ambil kad, jadi tiada caj automatik: anda bayar bulan seterusnya bila nak teruskan. Kalau berhenti, akaun balik ke Spark yang percuma dan page, kereta serta lead anda kekal.` },
      { q: "Saya dapat kalkulator ansuran saja ke?",
        a: `Tidak. Kalkulator (Live presentation dan poster loan) cuma satu daripada tiga bahagian. Anda juga dapat page jualan sendiri dengan kereta anda, masuk marketplace sekali, dan dashboard lead: setiap pembeli yang hubungi anda masuk ke situ dengan stage. Drive tambah CRM penuh: siapa perlu di-call hari ni, reminder follow up dan log panggilan, WhatsApp semua lead yang senyap, jejak komisen dan senarai semak handover.` },
      { q: "Boleh ke kira loan kereta guna Excel?",
        a: "Boleh. Monthly ialah =PMT(kadar/12, tahun*12, -jumlah pinjaman), dengan kadar dalam EIR (faedah atas baki berkurangan). Sejak Akta Sewa Beli (Pindaan) 2026 berkuat kuasa pada 1 Jun 2026, perjanjian sewa beli baru guna EIR, jadi kadar flat kena ditukar dulu, kalau tak sheet anda tunjuk monthly yang terlalu rendah. Sheet Excel juga kena taip semula untuk setiap kereta dan setiap deposit. Live presentation buat semua ni untuk setiap kereta yang anda listing: kadar flat ditukar ke EIR, deposit dan tempoh bertukar dengan satu tap. Anggaran sahaja; keputusan di tangan bank." },
      { q: "Macam mana nak rekod prospek dan lead pelanggan?",
        a: "Ramai salesman guna Excel atau buku nota: nama, nombor, kereta yang diminati, dari mana dia datang, stage dan tarikh follow up. Sheet tak pernah ingatkan anda bila nak follow up, dan setiap lead dari WhatsApp, chat atau booking kena taip sendiri. Di sini setiap pembeli yang hubungi anda masuk sendiri ke senarai lead, dengan stage dan alert di telefon, percuma dengan Spark. Drive tambah reminder follow up, log panggilan dan senarai \"Minggu ini\" siapa perlu di-call." },
      { q: "Boleh kira ansuran bulanan kereta masa live TikTok?",
        a: "Boleh. Drevo Spark ada versi asas, percuma: Live presentation tunjuk satu kereta satu skrin dengan nombor (#1, #2, #3) untuk penonton komen, harga, deposit, rebat, anggaran insurans dengan NCD, jumlah loan, kadar faedah dan ansuran bulanan untuk 9, 7 dan 5 tahun. Tukar deposit atau masukkan kadar flat bank, semua angka dikira semula. Drive tambah Budget mode, yang senaraikan kereta anda yang muat dengan gaji atau bajet bulanan penonton, serta skrin Dokumen. Semua angka ialah anggaran atas baki berkurangan (EIR) dan tertakluk kepada kelulusan bank. Maklumat contact anda hanya keluar bila anda tap untuk tunjuk." },
      { q: "Apa jadi lepas 7 hari percuma habis?",
        a: "Tiada caj automatik, dan kami tak pernah minta kad. Bayar RM35 untuk teruskan Drive sebulan lagi. Kalau tak bayar, akaun anda kembali ke Drevo Spark yang percuma: page, kereta dan lead anda kekal, dan tool Drive (reminder follow up, log panggilan dan lain-lain) ditutup sampai anda renew. Live presentation kekal dalam versi asas; Bajet, Dokumen, rebat dan insurans ditutup." },
      { q: "Kereta mana yang keluar dalam live presentation saya?",
        a: "Kereta yang ada di page Drevo anda. Kami semak setiap kereta sebelum ia keluar untuk umum, jadi kereta yang baru anda masukkan akan muncul di page dan presentation anda selepas diluluskan." },
      { q: "Drevo Spark betul-betul percuma ke?",
        a: `Ya. Drevo Spark RM0, tiada kad kredit, tiada kontrak dan tiada trial yang diam-diam caj anda kemudian. Anda dapat sampai ${LITE_CAP} listing kereta aktif, page asas anda sendiri di drevo.my/s/namaanda, kereta anda di marketplace Drevo, enquiry pembeli melalui WhatsApp, chat dalam app dan booking, alert untuk lead baru, senarai lead ringkas dengan stage, dan Live presentation asas untuk live TikTok dan Facebook anda. Reminder follow up dan log panggilan ada dalam Drive.` },
      { q: "Apa itu Drevo Spark?",
        a: `Drevo Spark ialah akaun percuma untuk salesman dan ejen kereta di Malaysia. Anda dapat page sendiri di drevo.my, listing sampai ${LITE_CAP} kereta, dan pembeli boleh hubungi anda melalui WhatsApp, chat dalam app atau booking, tanpa sebarang kos atau kad kredit.` },
      { q: "Perlu buat website sendiri ke?",
        a: "Tak perlu. Anda dapat page siap di drevo.my/s/namaanda dengan semua kereta anda. Tiada hosting, tiada domain, tiada kerja design: masukkan kereta dan share link." },
      { q: "Macam mana pembeli hubungi saya?",
        a: "Tiga cara: WhatsApp, chat dalam app, atau booking untuk datang tengok kereta. Untuk WhatsApp, pembeli taip nama dulu, lepas tu chat dengan anda terus terbuka. Setiap enquiry masuk senarai lead anda dan anda dapat alert. Nombor anda tak dipaparkan di page, jadi orang tak boleh copy. Tiada inbox kongsi dan lead tak dijual kepada ejen lain: enquiry tu milik anda." },
      { q: "Masih boleh guna Mudah dan Carlist?",
        a: "Boleh. Drevo boleh guna sekali dengan platform tu. Bezanya, page ni milik anda, ia ada di marketplace Drevo, dan tiada caj untuk setiap listing." },
      { q: `Kalau saya ada lebih dari ${LITE_CAP} kereta?`,
        a: `Drevo Drive (RM35 sebulan, 7 hari pertama percuma) naikkan had anda ke ${PREMIUM_CAP} listing dan tambah Pembantu yang kumpulkan booking nak disahkan, pembeli yang menunggu dan kereta senyap dalam satu feed, senarai call "Minggu ini" yang tersusun dengan mesej follow up siap ditulis, reminder follow up dan log panggilan, WhatsApp semua lead yang senyap sekali gus, loan desk yang semak kemampuan dan banding bank, senarai semak handover dan senarai customer, jejak komisen, reminder booking di Telegram, katalog servis dan add-on, page yang boleh diubah suai dengan bio dan link media sosial, serta Performance yang tunjuk close rate dan di mana deal anda terlepas. Page dan kereta Spark anda terus dibawa: upgrade bila-bila masa dari panel anda.` },
      { q: "Ada contoh page yang saya boleh tengok?",
        a: "Ada. drevo.my/s/premiummotors ialah contoh page Drevo Drive dari Drevo: stok, harga dan butang contact di setiap kereta, sama macam yang pembeli nampak bila anda share link anda." },
      { q: "Berapa lama nak setup?",
        a: "Beberapa minit sahaja. Daftar dengan email atau Google, masukkan nombor telefon dan nama link, dan anda terus masuk panel. Nombor IC diminta bila anda masukkan kereta pertama, dan setiap kereta keluar untuk umum selepas kami semak." },
      // Same seven questions as the English list, in the searcher's own BM.
      { q: "Apa aplikasi urus stok kereta secondhand percuma untuk ejen bebas?",
        a: `Untuk ejen solo atau dealer kecil, Drevo Spark ialah aplikasi urus stok kereta secondhand yang percuma. Masukkan sampai ${LITE_CAP} kereta dengan gambar, harga dan spec, tanda setiap satu available, reserved atau sold, dan setiap kereta keluar di page anda sendiri dan marketplace Drevo. RM0, tiada had masa. Drive naikkan had ke ${PREMIUM_CAP} kereta.` },
      { q: "Ada app percuma untuk salesman kereta tanpa had trial?",
        a: `Ada. Drevo Spark percuma, tiada trial dan tiada tarikh tamat, sampai ${LITE_CAP} kereta: page sendiri dengan kereta anda, tempat di marketplace Drevo, dan senarai lead untuk setiap pembeli yang hubungi anda. Ia alat menjual untuk seorang salesman, bukan sistem pengurusan dealer: tiada kos stok dan tiada akaun team. Dealership guna DrevoOS, yang ada pelan sendiri.` },
      { q: "Cara buat digital showroom recon car atau web page untuk ejen kereta?",
        a: "Daftar Drevo Spark dan masukkan kereta anda. Anda terus dapat page siap dengan link yang berakhir /s/namaanda: setiap kereta dengan gambar, harga dan butang contact. Itulah digital showroom anda, untuk recon car atau kereta terpakai, dan link katalog kereta percuma untuk bio TikTok, Instagram, WhatsApp dan group Facebook. Page ni hanya ada kereta anda: tiada iklan dan tiada kereta ejen lain. Tak perlu website, hosting atau design." },
      { q: "Macam mana nak share stok kereta tanpa bayar listing?",
        a: `Drevo tak caj untuk setiap listing. Drevo Spark ialah page listing kereta percuma untuk ejen solo: sampai ${LITE_CAP} kereta di page anda sendiri, dan setiap kereta keluar juga di marketplace Drevo. Share satu link, pembeli nampak semua stok anda.` },
      { q: "Ada alternatif lebih murah daripada Mudah untuk ejen kereta?",
        a: `Drevo Spark RM0: sampai ${LITE_CAP} kereta, page sendiri dan tiada caj setiap listing. Kami tak banding harga dengan platform lain, jadi semak kadar semasa mereka. Ramai ejen guna dua-dua: teruskan iklan Mudah anda dan share link Drevo kepada pembeli yang nak tengok semua stok di satu tempat.` },
      { q: "Bagaimana cara ejen kereta promosi stok guna WhatsApp?",
        a: `Setiap kereta boleh jadi poster loan: satu gambar dengan foto, harga dan ansuran bulanan 9, 7 dan 5 tahun, disimpan ke telefon untuk post di WhatsApp Status, TikTok atau Facebook. Spark dapat poster untuk ${LITE_POSTERS} kereta sebulan; Drive tiada had. Anda juga boleh share link page terus ke chat atau Status WhatsApp, dan pembeli yang tap WhatsApp masuk terus ke senarai lead anda.` },
      { q: "Macam mana salesman solo nak jejak lead dan klik WhatsApp?",
        a: "Di Drevo, setiap pembeli yang tap WhatsApp, hantar chat atau buat booking masuk ke senarai lead anda dengan stage, dan anda dapat alert. Setiap kereta tunjuk jumlah view dan tap WhatsApp, jadi anda nampak kereta mana yang tarik pembeli. Percuma dengan Spark. Drive tambah reminder follow up, log panggilan dan Performance yang tunjuk di mana deal terlepas." },
    ],
  },

  inApp: {
    cta: "WhatsApp saya, saya tolong setupkan",
    note: "Percuma untuk mula. Nak daftar sendiri? Tekan tiga titik (...) di atas, kemudian Open in browser.",
    waText: "Hi, saya salesman kereta. Saya nampak Drevo di TikTok dan nak cuba. Boleh tolong setupkan?",
  },

  final: {
    titleLines: ["Live seterusnya,", "semua dah siap dikira."],
    body: "Setiap kereta yang di-listing jadi satu skrin dengan monthly yang dah siap.",
    liteLink: "Atau cuba Drive percuma 7 hari",
    trust: ["Percuma dengan Spark", "Nombor tersembunyi sampai di-tap", "Satu link untuk bio"],
  },

  crawler: {
    pricing: "Harga",
    premiumPrice: "Drevo Drive: RM35 sebulan, 7 hari pertama percuma",
    litePrice: "Drevo Spark: RM0, percuma selamanya",
    faq: "Soalan lazim",
    browse: "Tengok kereta di Drevo",
    dealers: "DrevoOS untuk dealer",
  },
};

export const LANDING_COPY = { ms: MS, en: EN };

export function landingCopy(lang) {
  return LANDING_COPY[lang] || LANDING_COPY[DEFAULT_LANG];
}

// Kept for anything that wants the English FAQ on its own.
export const FAQS_EN = EN.faq.items;
export const FAQS_MS = MS.faq.items;

export function faqLd(items) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question", name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}
// The crawler page is Malay, so the default FAQ JSON-LD is the Malay FAQ.
export const FAQ_LD = faqLd(FAQS_MS);
export const FAQ_LD_EN = faqLd(FAQS_EN);
// The crawler page prints both lists (BM, then English), so its FAQPage holds
// both. One FAQPage per page: never send FAQ_LD and FAQ_LD_EN side by side.
export const FAQ_LD_BOTH = faqLd([...FAQS_MS, ...FAQS_EN]);

export function webpageLd(lang = DEFAULT_LANG) {
  const c = landingCopy(lang);
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: c.seoTitle,
    url: CANON,
    description: c.seoDesc,
    inLanguage: c.inLanguage,
    dateModified: REVIEWED_ISO,
    isPartOf: { "@type": "WebSite", name: "Drevo", url: "https://drevo.my" },
    about: { "@type": "SoftwareApplication", name: "Drevo for Salesmen", url: CANON },
    breadcrumb: { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Drevo", item: "https://drevo.my" },
      { "@type": "ListItem", position: 2, name: lang === "en" ? "For salesmen" : "Untuk salesman", item: CANON },
    ] },
  };
}

export const SOFTWARE_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Drevo for Salesmen (Drevo Spark and Drive)",
  alternateName: ["Drevo Live presentation", "Drevo Spark", "Drevo Drive"],
  applicationCategory: "BusinessApplication",
  applicationSubCategory: "Car sales CRM",
  operatingSystem: "Web, Android, iOS (browser)",
  url: CANON,
  description: MS.seoDesc,
  screenshot: "https://drevo.my/for-salesmen/tour-dashboard-ms.webp",
  featureList: [
    "Live presentation: car instalment calculator for TikTok and Facebook lives",
    "Own car listing page at drevo.my/s/yourname",
    `Up to ${LITE_CAP} listings free, ${PREMIUM_CAP} on Drive`,
    "Buyer enquiries by WhatsApp, in-app chat and booking requests",
    "Alerts on new leads and a simple lead list with stages",
    "Free online inventory tracker and car catalog link for independent agents",
    "Per-car views and WhatsApp taps",
    "Loan poster images for WhatsApp Status, TikTok and Facebook",
    ...SALESMAN_PREMIUM_FEATURES,
  ],
  offers: [
    { "@type": "Offer", name: "Drevo Spark", price: "0", priceCurrency: "MYR", url: "https://drevo.my/salesman-onboarding/lite" },
    { "@type": "Offer", name: "Drevo Drive", price: "35", priceCurrency: "MYR", url: "https://drevo.my/salesman-onboarding/premium",
      description: "First 7 days free.",
      priceSpecification: { "@type": "UnitPriceSpecification", price: "35", priceCurrency: "MYR", unitCode: "MON", referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "MON" } } },
  ],
  audience: { "@type": "BusinessAudience", audienceType: "Car salesmen and car agents in Malaysia" },
  areaServed: "MY",
  inLanguage: ["ms-MY", "en-MY"],
  publisher: { "@type": "Organization", name: "Drevo", url: "https://drevo.my" },
};
