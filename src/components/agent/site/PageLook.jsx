import React, { useEffect } from 'react';

// The Premium page's look (owner, 2026-11-26: "I wanted it like this", a black advisor site he sent).
// We take its ORGANISATION and colouring, never its words or photos. Rules:
//  - WHITE page, ink words, 1px hairlines (owner, 2026-11-26, after a day in black). The hero stays a dark photo
//    band. Whatever is picked (a car, a variant, a tab, a chip) fills solid INK (the seller's colour) with words that read on it, never an outline. Outlined boxes have Apple's squircle corners (owner,
//    2026-11-26): `corner-shape: squircle` where the browser draws it, plain rounding elsewhere (--r-*).
//  - Type by contrast: labels are tiny, thin, spaced capitals in Inter (owner, 2026-11-26: Archivo expanded read unprofessional). The BOLD type
//    is the marketplace's (owner, 2026-11-26): headings in Bebas Neue, numbers and buttons in Outfit bold.
//    A heading is a bold part then a light grey part ("PICK YOUR <light>MODEL</light>").
//  - Main buttons and everything PICKED wear the SELLER'S colour (PAGE-COLOR, owner 2026-11-28; it was fixed Drevo
//    red). --ink and friends come from pagePalette (src/utils/pageAccent.js): the words on it are white or near-black,
//    whichever reads, so never write #fff on --ink here: use --on-ink / --on-rgb, and --ink-inv on an --on-ink tile.
//  - Things that float over the page (top buttons, section menu, bottom bar) are frosted glass.
// Premium only: rendered beside SiteStyle, every rule is under `.ap--pro`. The label face (Inter)
// loads only here, so Lite pages and the rest of Drevo never download it.
const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500&display=swap';

export default function PageLook({ dark = false }) {
  useEffect(() => {
    if (document.querySelector('link[data-pl-font]')) return;
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = FONT_HREF; l.dataset.plFont = '1';
    document.head.appendChild(l);
  }, []);
  // The page is white edge to edge: body is the marketplace's near-black, which showed as a strip above the hero.
  useEffect(() => {
    // index.css paints body with !important, so this must be important too.
    const b = document.body, was = b.style.getPropertyValue('background-color'), prio = b.style.getPropertyPriority('background-color');
    b.style.setProperty('background-color', dark ? '#0b0c0e' : '#e9ebef', 'important');
    return () => { if (was) b.style.setProperty('background-color', was, prio); else b.style.removeProperty('background-color'); };
  }, [dark]);
  return (
    <style>{`
      .ap.ap--pro { --k0: #e9ebef; --k1: #f6f7f9; --k2: #dcdfe5; --line: rgba(10,10,11,.1); --line2: rgba(10,10,11,.2);
        --t1: #0a0a0b; --t2: rgba(10,10,11,.66); --t3: rgba(10,10,11,.48); --ink: var(--ap-a, #dc2626); --ink-2: var(--ap-b2, #b91c1c); --ink-3: var(--ap-b3, #991b1b); --on-ink: var(--ap-on, #ffffff); --on-rgb: var(--ap-on-rgb, 255,255,255); --ink-inv: var(--ap-inv, #dc2626);
        --wide: 'Inter', var(--xd-font-body); --head: 'Bebas Neue', var(--xd-font-body); --bold: var(--xd-font-body);
        --r-card: 16px; --r-btn: 12px; --r-chip: 9px; --ap-bg: var(--k0); --ap-surf: var(--k1);
        /* LIGHT GRADIENTS (owner, 2026-12-14: Dark had them, Light was flat): the same faint light from the top in the seller's colour as Dark,
           over a soft sheet that falls from near-white to the page grey. */
        background: radial-gradient(1100px 620px at 50% -140px, rgba(var(--ap-rgb, 220,38,38), .26), rgba(var(--ap-rgb, 220,38,38), 0) 74%), radial-gradient(700px 420px at 100% 38%, rgba(var(--ap-rgb, 220,38,38), .10), rgba(var(--ap-rgb, 220,38,38), 0) 70%), linear-gradient(180deg, #ffffff 0, #f1f2f6 520px, var(--k0) 1100px), var(--k0); color: var(--t1); }
      .ap--pro * { scrollbar-color: #c8c8cc transparent; }
      /* GLOSS (owner, 2026-12-13: "matte gloss finish but the borders are shiny", the hero's finish carried down the page).
         ONE recipe, as tokens, so Light and Dark each get their own version and every section reads the same ones:
         --gl-surf card, --gl-surf2 a control inside it, --gl-shadow the card's lift, --gl-rim the shiny edge (a gradient
         drawn as a 1px ring, see .gl-rim), --gl-text glossy big type, --gl-btn the sheen laid over a button's own colour. */
      .ap.ap--pro { --gl-surf: linear-gradient(180deg, #ffffff 0%, #f6f7fa 38%, #e6e8ee 100%); --gl-surf2: #f4f5f7; --gl-hover: #eef0f3;
        --gl-shadow: 0 1px 2px rgba(10,10,11,.05), 0 22px 46px -24px rgba(10,10,11,.30);
        --gl-shadow-hi: 0 1px 2px rgba(10,10,11,.06), 0 30px 56px -24px rgba(10,10,11,.40);
        --gl-rim: linear-gradient(160deg, #ffffff 0%, rgba(10,10,11,.08) 34%, rgba(10,10,11,.07) 70%, rgba(10,10,11,.16) 100%);
        --gl-text: linear-gradient(180deg, #4a4e57 0%, #0a0a0b 58%, #23262c 100%);
        --gl-btn: linear-gradient(180deg, rgba(255,255,255,.26) 0%, rgba(255,255,255,.05) 50%, rgba(0,0,0,.12) 100%);
        --gl-btn-shadow: inset 0 1px 0 rgba(255,255,255,.34), 0 12px 26px -12px rgba(var(--ap-rgb, 220,38,38), .6);
        --gl-stage: radial-gradient(ellipse 72% 58% at 50% 40%, #ffffff 0%, #f2f3f5 52%, #e2e4e9 100%);
        --gl-glow: rgba(var(--ap-rgb, 220,38,38), .16); --gl-refl: .16;
        --gl-grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"); --gl-grain-o: .035; }
      .ap--pro .gl-rim { position: relative; }
      .ap--pro .gl-rim::before, .ap.ap--pro:not(.ap--recon) :is(.ap-car, .ap-empty, .ap-seg, .ap-brands button)::before { content: ''; position: absolute; inset: 0; border-radius: inherit; corner-shape: inherit; padding: 1px; pointer-events: none; z-index: 3;
        background: var(--gl-rim); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
        mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); mask-composite: exclude; }


      /* ---------- DARK (PAGE-DARK, owner 2026-11-29): the seller's one Light | Dark switch ----------
         Only the tokens change; the seller's colour (--ink) is the same in both. The hero is a dark band already. */
      .ap.ap--pro[data-mode="dark"] { --k0: #0b0c0e; --k1: #131519; --k2: #1c1f24; --line: rgba(255,255,255,.1); --line2: rgba(255,255,255,.2);
        --t1: #f4f5f7; --t2: rgba(244,245,247,.72); --t3: rgba(244,245,247,.58); color-scheme: dark;
        /* a faint light from the top in the seller's own colour, so the page is not one flat plane */
        background: radial-gradient(900px 460px at 50% -120px, rgba(var(--ap-rgb, 220,38,38), .16), rgba(var(--ap-rgb, 220,38,38), 0) 72%), var(--k0); }
      .ap--pro[data-mode="dark"] * { scrollbar-color: #3a3d44 transparent; }
      .ap.ap--pro[data-mode="dark"] { --gl-surf: linear-gradient(180deg, #15171b 0%, #0f1013 100%); --gl-surf2: #1a1c21; --gl-hover: #1f2227;
        --gl-shadow: inset 0 1px 0 rgba(255,255,255,.05), 0 26px 52px -22px rgba(0,0,0,.85);
        --gl-shadow-hi: inset 0 1px 0 rgba(255,255,255,.08), 0 32px 60px -20px rgba(0,0,0,.95);
        --gl-rim: linear-gradient(160deg, rgba(255,255,255,.42) 0%, rgba(255,255,255,.09) 28%, rgba(255,255,255,.04) 62%, rgba(255,255,255,.16) 100%);
        --gl-text: linear-gradient(180deg, #ffffff 30%, #a8a8b0 100%);
        --gl-stage: radial-gradient(ellipse 72% 58% at 50% 40%, #2a2d33 0%, #17191d 55%, #0c0d10 100%);
        --gl-glow: rgba(var(--ap-rgb, 220,38,38), .30); --gl-refl: .26; --gl-grain-o: .07; }
      .ap--pro[data-mode="dark"] .aph { --k0: #0a0a0b; --k1: #111113; --k2: #18181b; --line: rgba(255,255,255,.12); --line2: rgba(255,255,255,.22);
        --t1: #ffffff; --t2: rgba(255,255,255,.72); --t3: rgba(255,255,255,.5); }
      .ap--pro[data-mode="dark"] .pn { background: rgba(11,12,14,.82); }
      .ap--pro[data-mode="dark"] .ap-sticky { background: rgba(11,12,14,.88) !important; }
      .ap--pro[data-mode="dark"] .ap-map iframe { filter: grayscale(1) invert(.92) contrast(.9); }
      .ap--pro[data-mode="dark"] .ps-stage, .ap--pro[data-mode="dark"] .ps-dark .ps-stage, .ap--pro[data-mode="dark"] .cfg-stage { background: radial-gradient(ellipse 70% 55% at 50% 38%, #24272d 0%, #17191d 55%, #0f1114 100%); }
      .ap--pro[data-mode="dark"] .ps-col, .ap--pro[data-mode="dark"] .ps-dark .ps-col { box-shadow: 0 0 0 1px rgba(255,255,255,.22) inset; }
      .ap--pro[data-mode="dark"] .pc-range::-webkit-slider-runnable-track { background: linear-gradient(90deg, var(--ap-a, #dc2626) var(--pc-fill, 0%), rgba(255,255,255,.16) var(--pc-fill, 0%)); }
      .ap--pro[data-mode="dark"] .pc-range::-moz-range-track { background: rgba(255,255,255,.16); }
      .ap--pro[data-mode="dark"] .cfg { --c-line: rgba(255,255,255,.1); --c-line2: rgba(255,255,255,.2); --c-t1: #f4f5f7; --c-t2: rgba(244,245,247,.7); --c-t3: rgba(244,245,247,.48); }
      .ap--pro[data-mode="dark"] .cfg-shots button { background: var(--k1); }
      .ap--pro[data-mode="dark"] .bk-f em, .ap--pro[data-mode="dark"] .bk-ok em { color: #f87171; }
      /* Depth by tone (three layers: page, card, control), never by border alone */
      .ap--pro[data-mode="dark"] .ap-card, .ap--pro[data-mode="dark"] .ps-card, .ap--pro[data-mode="dark"] .ap-car, .ap--pro[data-mode="dark"] .pc,
      .ap--pro[data-mode="dark"] .ps-help, .ap--pro[data-mode="dark"] .ps-model, .ap--pro[data-mode="dark"] .ps-dark .ps-card,
      .ap--pro[data-mode="dark"] .bk-form, .ap--pro[data-mode="dark"] .ps-del { background: var(--k1);
        box-shadow: inset 0 1px 0 rgba(255,255,255,.07), 0 1px 2px rgba(0,0,0,.5), 0 14px 32px -12px rgba(0,0,0,.65); }
      .ap--pro[data-mode="dark"] .ap-car:hover { border-color: var(--line2); box-shadow: inset 0 1px 0 rgba(255,255,255,.09), 0 18px 36px -12px rgba(0,0,0,.75); }
      .ap--pro[data-mode="dark"] .ap-ph, .ap--pro[data-mode="dark"] .ap-live-ph, .ap--pro[data-mode="dark"] .pc-ph { background: var(--k2); }
      .ap--pro[data-mode="dark"] .ap-facts li, .ap--pro[data-mode="dark"] .ps-pill, .ap--pro[data-mode="dark"] .ps-towns button, .ap--pro[data-mode="dark"] .ps-q-o button,
      .ap--pro[data-mode="dark"] .ps-steps button, .ap--pro[data-mode="dark"] .pc-car, .ap--pro[data-mode="dark"] .pc-seg, .ap--pro[data-mode="dark"] .pc-tabs,
      .ap--pro[data-mode="dark"] .sb-rail button, .ap--pro[data-mode="dark"] .bk-f input, .ap--pro[data-mode="dark"] .bk-f select, .ap--pro[data-mode="dark"] .bk-phone,
      .ap--pro[data-mode="dark"] .bk-chips button, .ap--pro[data-mode="dark"] .bk-days button, .ap--pro[data-mode="dark"] .ap-seg { background: var(--k2); }
      /* ...but a PICKED control stays the seller's colour (the fill above must never beat it) */
      .ap--pro[data-mode="dark"] :is(.sb-rail button[aria-selected="true"], .bk-chips button[aria-checked="true"], .bk-days button[aria-checked="true"],
        .ps-q-o button[aria-checked="true"], .ps-towns button[aria-pressed="true"], .ps-steps button[aria-pressed="true"]) { background: var(--ink); border-color: var(--ink); color: var(--on-ink); }
      .ap--pro[data-mode="dark"] .pc-out, .ap--pro[data-mode="dark"] .bk-pass { box-shadow: inset 0 1px 0 rgba(255,255,255,.22), 0 18px 44px -14px rgba(var(--ap-rgb, 220,38,38), .5); }
      /* What fits your budget (BudgetFinder) wears hex colours of its own */
      .ap--pro[data-mode="dark"] .bf-head, .ap--pro[data-mode="dark"] .bf-in input, .ap--pro[data-mode="dark"] .bf-note b, .ap--pro[data-mode="dark"] .bf-row,
      .ap--pro[data-mode="dark"] .bf-chips button { color: var(--t1); }
      .ap--pro[data-mode="dark"] .bf-head small, .ap--pro[data-mode="dark"] .bf-chev, .ap--pro[data-mode="dark"] .bf-lbl, .ap--pro[data-mode="dark"] .bf-in span,
      .ap--pro[data-mode="dark"] .bf-note, .ap--pro[data-mode="dark"] .bf-res span, .ap--pro[data-mode="dark"] .bf-sub, .ap--pro[data-mode="dark"] .bf-mo-above,
      .ap--pro[data-mode="dark"] .bf-cta, .ap--pro[data-mode="dark"] .bf-above, .ap--pro[data-mode="dark"] .bf-fine, .ap--pro[data-mode="dark"] .bf-seg button { color: var(--t2); }
      .ap--pro[data-mode="dark"] .bf-body, .ap--pro[data-mode="dark"] .bf-res, .ap--pro[data-mode="dark"] .bf-fine { border-color: var(--line); }
      .ap--pro[data-mode="dark"] .bf-seg { background: var(--k2); }
      .ap--pro[data-mode="dark"] .bf-seg button[aria-pressed="true"], .ap--pro[data-mode="dark"] .bf-chips button[aria-pressed="true"] { background: var(--ink); border-color: var(--ink); color: var(--on-ink); box-shadow: none; }
      .ap--pro[data-mode="dark"] .bf-in, .ap--pro[data-mode="dark"] .bf-chips button { background: var(--k2); border-color: var(--line2); }
      .ap--pro[data-mode="dark"] .bf-in:focus-within { border-color: var(--t1); box-shadow: 0 0 0 1px var(--t1); }
      .ap--pro[data-mode="dark"] .bf-row:hover { background: var(--k2); }
      .ap--pro[data-mode="dark"] .bf-thumb { background: var(--k2); }

      /* ---------- Type ---------- */
      .ap--pro .ap-sec h2, .ap--pro .ps-head h2 { font-family: var(--head); font-weight: 400; text-transform: uppercase;
        font-size: clamp(28px, 3.2vw, 42px); line-height: 1; letter-spacing: .02em; color: var(--t1); }
      .ap--pro .ps-head h2 span, .ap--pro .ap-sec h2 small { font-family: var(--head); font-weight: 400; font-size: 1em; letter-spacing: inherit; color: var(--t3); }
      .ap--pro .ap-sec h2 > span { font-family: var(--xd-font-body); font-weight: 400; font-size: .5em; color: var(--t3); vertical-align: middle; }
      .ap--pro .ps-head p { margin-top: 10px; font-size: 14px; line-height: 1.55; color: var(--t2); max-width: 54ch; }
      /* The label: tiny, light, wide-spaced capitals. The value under it carries the weight. */
      .ap--pro .ps-lbl, .ap--pro .ps-spec dt, .ap--pro .pc-lbl, .ap--pro .pc-k, .ap--pro .aph-stats span, .ap--pro .ps-q-l,
      .ap--pro .ps-big div span, .ap--pro .ps-steps, .ap--pro .ap-live-h, .ap--pro .ap-eyebrow {
        font-family: var(--wide); font-size: 10.5px !important; font-weight: 400; letter-spacing: .16em; text-transform: uppercase; color: var(--t3) !important; }
      .ap--pro .ps-lbl b { font-family: var(--bold); font-weight: 700; color: var(--t1); letter-spacing: .12em; }
      .ap--pro .ap-sec { margin: 64px 0 18px; }
      .ap--pro .ps, .ap--pro .pc-wrap { margin-top: 64px; }
      @media (max-width: 899px) {
        .ap--pro .ap-sec, .ap--pro .ps, .ap--pro .pc-wrap { margin-top: 44px; }
        .ap--pro .ap-sec h2, .ap--pro .ps-head h2 { font-size: 28px; }
      }

      /* ---------- Surfaces: hairlines, square ---------- */
      .ap--pro .ap-card, .ap--pro .ps-card { background: transparent; border: 1px solid var(--line); border-radius: var(--r-card); box-shadow: none; }
      .ap--pro .ap-car { border-radius: var(--r-card); }
      .ap--pro .ap-car:hover { box-shadow: none; transform: none; border-color: var(--line2); }
      .ap--pro .ap-ph, .ap--pro .ap-live-ph { background: var(--k1); border-radius: var(--r-card); }
      .ap--pro .ap-cn, .ap--pro .ap-bhead, .ap--pro .ap-pr b, .ap--pro .ap-mo b, .ap--pro .ap-sold span:first-child, .ap--pro .ap-ml b,
      .ap--pro .ap-ml span, .ap--pro .ap-who b, .ap--pro .ap-foot a, .ap--pro .ap-promise p, .ap--pro .ap-spec, .ap--pro .ap-more { color: var(--t1); }
      .ap--pro .ap-cs, .ap--pro .ap-mo, .ap--pro .ap-st, .ap--pro .ap-sold span:last-child, .ap--pro .ap-who, .ap--pro .ap-foot,
      .ap--pro .ap-safe p, .ap--pro .ap-bhead span, .ap--pro .ap-about-bio { color: var(--t2); }
      .ap--pro .ap-pr { border-top-color: var(--line); }
      .ap--pro .ap-ov { border-radius: var(--r-card); background: rgba(0,0,0,.7); }
      .ap--pro .ap-sold div + div { border-top: 1px solid var(--line); }
      .ap--pro .ap-sold div:nth-child(even) { background: transparent; }
      .ap--pro .ap-sold div { padding: 12px 16px; }
      .ap--pro .ap-facts li { background: transparent; border: 1px solid var(--line); border-radius: var(--r-chip); color: var(--t1); }
      .ap--pro .ap-facts svg { color: var(--t1); }
      .ap--pro .ap-about-bio + .ap-facts { border-top: 1px solid var(--line); padding-top: 16px; }
      .ap--pro .ap-spec svg { background: var(--ink); color: var(--on-ink); border-radius: var(--r-chip); }
      .ap--pro .ap-promise span { color: var(--line2); }
      .ap--pro .ap-terms, .ap--pro .ap-terms * { color: var(--t2); }
      .ap--pro .ap-map iframe { filter: grayscale(1); }
      .ap--pro .ap-reviews { margin-top: 44px; }
      .ap--pro .ap-reviews, .ap--pro .ap-reviews p, .ap--pro .ap-reviews span, .ap--pro .ap-reviews h2, .ap--pro .ap-reviews h3 { color: var(--t1) !important; }
      .ap--pro .ap-reviews [style*="background"] { background: transparent !important; }
      .ap--pro .ap-reviews button { background: transparent !important; color: var(--t1) !important; border: 1px solid var(--line2) !important; border-radius: var(--r-btn) !important; }
      .ap--pro .ap-reviews button.ih-btn { border: none !important; }

      /* Switches, brand tabs, sort */
      .ap--pro .ap-seg { background: transparent; border: 1px solid var(--line); border-radius: var(--r-chip); }
      .ap--pro .ap-seg button { color: var(--t2); }
      .ap--pro .ap-seg button[aria-pressed="true"], .ap--pro .ap-brands button[aria-pressed="true"] { background: var(--ink); color: var(--on-ink); border-color: var(--ink); }
      .ap--pro .ap-brands button { border-radius: var(--r-chip); background: transparent !important; color: var(--t2); border-color: var(--line); }
      .ap--pro .ap-brands button[aria-pressed="true"] { background: var(--ink) !important; }

      /* ---------- Buttons ---------- */
      .ap--pro .ap-btn, .ap--pro .ps-wa { border-radius: var(--r-btn) !important; background: var(--ink) !important; color: var(--on-ink) !important; box-shadow: none !important;
        font-family: var(--bold); font-weight: 700 !important; font-size: 12.5px !important; letter-spacing: .1em; text-transform: uppercase; }
      /* Long seller / town names: the label wraps inside the button instead of running past it. */
      .ap--pro .pc-out .ap-btn, .ap--pro .ps-wa { box-sizing: border-box; max-width: 100%; height: auto !important; min-height: 48px; padding: 12px 16px; white-space: normal !important; overflow: visible !important; text-align: center; line-height: 1.3 !important; letter-spacing: .06em; overflow-wrap: anywhere; }
      .ap--pro .pc-out .ap-btn span { white-space: normal; overflow: visible; text-overflow: clip; }
      .ap--pro .ps-del > * { min-width: 0; }
      .ap--pro .ps-del > div > .ps-wa { display: flex; width: 100%; }
      .ap--pro .ap-btn:hover, .ap--pro .ps-wa:hover { background: var(--ink-2) !important; }
      
      .ap--pro .ap-btn:active, .ap--pro .ps-wa:active { translate: 0 1px; background: var(--ink-3) !important; }
      .ap--pro .ps-ghost { border-radius: var(--r-btn); background: transparent; color: var(--t1); border-color: var(--line2);
        font-family: var(--bold); font-weight: 700; font-size: 12.5px; letter-spacing: .1em; text-transform: uppercase; }
      .ap--pro .ps-ask { color: var(--t1); }

      /* ---------- Hero ---------- */
      /* The hero stays a DARK photo band on the white page: white words over the cover photo need the dark fade. */
      .ap--pro .aph { --k0: #0a0a0b; --k1: #111113; --k2: #18181b; --line: rgba(255,255,255,.12); --line2: rgba(255,255,255,.22);
        --t1: #ffffff; --t2: rgba(255,255,255,.72); --t3: rgba(255,255,255,.5); color: var(--t1);
        border-radius: var(--r-card); background: var(--k0); border: none; }
      .ap--pro .aph-glow { background: radial-gradient(circle, rgba(255,255,255,.10) 0%, rgba(255,255,255,0) 65%); }
      .ap--pro .aph--cover::before { background: linear-gradient(180deg, rgba(10,10,11,.6), rgba(10,10,11,.94) 58%); }
      .ap--pro .aph-me { border-radius: var(--r-card); box-shadow: 0 30px 60px rgba(0,0,0,.6), 0 0 0 1px var(--line2); }
      .ap--pro .aph-pic--cut .aph-me { box-shadow: none; }
      .ap--pro .aph-mono { background: var(--k2); color: var(--t1); }
      .ap--pro .aph-chips span { border-radius: var(--r-chip); border-color: var(--line2); background: transparent; font-family: var(--wide);
        font-size: 10.5px; font-weight: 500; letter-spacing: .12em; text-transform: uppercase; color: var(--t2); }
      .ap--pro .aph-role { font-family: var(--wide); font-size: 11px; font-weight: 400; letter-spacing: .16em; text-transform: uppercase; color: var(--t3); }
      .ap--pro .aph .aph-name { font-family: var(--head); font-weight: 400; text-transform: uppercase; letter-spacing: .015em;
        font-size: clamp(40px, 11vw, 86px); line-height: .92; }
      .ap--pro .aph .aph-name .ap-last { font-family: inherit; font-weight: inherit; font-size: inherit; letter-spacing: inherit; }
      .ap--pro .aph-ico { border-radius: var(--r-chip); background: transparent; border-color: var(--line2); }
      .ap--pro .aph-stats b { font-family: var(--bold); font-weight: 700; font-size: 26px; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
      .ap--pro .aph-stats b.aph-small { font-family: var(--xd-font-body); font-weight: 600; font-size: 14px; }
      .ap--pro .aph-stats { border-top: 1px solid var(--line); padding-top: 14px; }
      /* Frosted glass on what floats over the photo */
      .ap--pro .ap-back, .ap--pro .ap-share { background: rgba(255,255,255,.12) !important; color: #fff !important; border: 1px solid rgba(255,255,255,.18) !important;
        -webkit-backdrop-filter: blur(14px) saturate(1.4); backdrop-filter: blur(14px) saturate(1.4); box-shadow: none !important; border-radius: var(--r-btn) !important; }
      .ap--pro .ap-back:active, .ap--pro .ap-share:active { background: rgba(255,255,255,.2) !important; translate: 0 1px; }

      /* ---------- Section menu + bottom bar: frosted strips ---------- */
      .ap--pro .pn { background: rgba(255,255,255,.82); -webkit-backdrop-filter: blur(16px) saturate(1.4); backdrop-filter: blur(16px) saturate(1.4);
        border-bottom: 1px solid var(--line); gap: 0; padding: 0; margin: 0 0 4px; }
      .ap--pro .pn a { height: 46px; padding: 0 16px; border-radius: var(--r-btn); background: transparent; box-shadow: none; color: var(--t2);
        font-family: var(--bold); font-size: 11px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
      .ap--pro .pn a:hover { background: transparent; color: var(--t1); box-shadow: inset 0 -2px 0 var(--ap-t, var(--ap-a)); }
      .ap--pro .ap-sticky { background: rgba(255,255,255,.84) !important; -webkit-backdrop-filter: blur(16px) saturate(1.4); backdrop-filter: blur(16px) saturate(1.4);
        border-top: 1px solid var(--line); box-shadow: none; }
      .ap--pro .ap-sticky .ap-mini { border-radius: var(--r-card); background: var(--ink); color: var(--on-ink); }
      .ap--pro .ap-sticky .ap-btn { padding: 0 18px; }

      /* ---------- Promos + ticker ---------- */
      .ap--pro .ps-tick { color: var(--t1); background: transparent; border-radius: 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
      .ap--pro .ps-tick-it { color: var(--t1); font-family: var(--wide); font-size: 11px; font-weight: 400; letter-spacing: .14em; text-transform: uppercase; }
      .ap--pro .ps-tick-it i { border-radius: var(--r-chip); background: var(--ap-a); }
      /* The promo is the car card: matte surface, a lift, the shiny 1px edge (.gl-rim on the element), the car in a studio well. */
      .ap.ap--pro .ps-promo-row { background: var(--gl-surf); border: 0; box-shadow: var(--gl-shadow); border-radius: var(--r-card); padding: 6px; }
      .ap.ap--pro .ps-pbody { padding: 12px 12px 10px; }
      .ap.ap--pro .ps-dots button { background: var(--line2); border-radius: var(--r-chip); }
      .ap.ap--pro .ps-dots button[aria-current="true"] { background: var(--gl-btn), var(--ink); }
      .ap--pro .ps-pm, .ap--pro .ps-pp, .ap--pro .ps-reb { color: var(--t1); }
      .ap--pro .ps-pm { font-family: var(--head); font-weight: 400; text-transform: uppercase; letter-spacing: .02em; font-size: 28px; }
      .ap--pro .ps-reb strong { font-family: var(--bold); font-weight: 700; }
      .ap--pro .ps-pk, .ap--pro .ps-gifts li { color: var(--t2); }
      .ap--pro .ps-gi { color: var(--t1); --oi-a: var(--ap-t, var(--ap-a)); }
      .ap.ap--pro .ps-pcar { border-radius: calc(var(--r-card) - 6px); background: radial-gradient(ellipse 46% 20% at 50% 84%, var(--gl-glow), rgba(0,0,0,0) 72%), var(--gl-stage); }
      .ap.ap--pro .ps-pcar::after { content: ''; position: absolute; inset: 0; pointer-events: none; background-image: var(--gl-grain); opacity: var(--gl-grain-o); }
      .ap.ap--pro .ps-pcar .cfg-refl { top: 100%; bottom: auto; height: 100%; filter: none; transform: scaleY(-1); opacity: var(--gl-refl);
        -webkit-mask-image: linear-gradient(to top, #000 0%, rgba(0,0,0,0) 46%); mask-image: linear-gradient(to top, #000 0%, rgba(0,0,0,0) 46%); }
      .ap.ap--pro .ps-pm, .ap.ap--pro .ps-reb strong { background: var(--gl-text); -webkit-background-clip: text; background-clip: text; color: transparent; padding-right: .06em; }
      .ap.ap--pro .ps-reb span, .ap.ap--pro .ps-reb em { color: var(--t1); }
      .ap.ap--pro .ps-gi { background: var(--gl-surf2); box-shadow: var(--gl-shadow); }
      /* Wide screens: the type grows with the card and the gifts sit in tiles that fill the column (SiteStyle sets the layout). */
      @media (min-width: 1000px) {
        .ap--pro .ps-pm { font-size: 48px; }
        .ap--pro .ps-gifts li { background: rgba(10,10,11,.045); }
        .ap--pro[data-mode="dark"] .ps-gifts li { background: rgba(255,255,255,.055); }
      }
      .ap--pro .ps-pt, .ap--pro .ps-fine, .ap--pro .ps-pp small { color: var(--t2); }
      .ap--pro .ps-pill { border-radius: var(--r-chip); background: transparent; border: 1px solid var(--line); color: var(--t2); }
      .ap--pro .ps-pill b { color: var(--t1); }

      /* ---------- Delivery ---------- */
      .ap--pro .ps-del { padding: 20px; }
      .ap--pro .ps-towns button { border-radius: var(--r-chip); background: transparent; border-color: var(--line2); color: var(--t2); }
      .ap--pro .ps-towns button[aria-pressed="true"] { background: var(--ink); border-color: var(--ink); color: var(--on-ink); }
      .ap--pro .ps-route b, .ap--pro .ps-big div b { color: var(--t1); }
      .ap--pro .ps-big div b { font-family: var(--bold); font-weight: 700; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
      .ap--pro .ps-route i { background: repeating-linear-gradient(90deg, var(--line2) 0 6px, transparent 6px 12px); }
      .ap--pro .ps-dot { border-color: var(--ink); background: var(--k0); border-radius: var(--r-chip); }
      .ap--pro .ps-dot--end { background: var(--ap-a); border-color: var(--ap-a); }

      /* ---------- Pick your model (the page itself is the surface, so the block is just a section) ---------- */
      .ap--pro .ps-dark { background: transparent; color: var(--t1); border-radius: 0; padding: 0; }
      .ap--pro .ps-dark .ps-head h2 { color: var(--t1); }
      .ap--pro .ps-mtabs { border-bottom-color: var(--line); }
      .ap--pro .ps-mtabs button { color: var(--t3); }
      .ap--pro .ps-mtabs button b { font-family: var(--bold); font-size: 12px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
      .ap--pro .ps-mtabs button[aria-pressed="true"] { color: var(--t1); border-bottom-color: var(--ap-t, var(--ap-a)); }
      .ap--pro .ps-dark .ps-card, .ap--pro .ps-model { background: transparent; border: 1px solid var(--line); }
      .ap--pro .ps-media, .ap--pro .ps-dark .ps-media, .ap--pro .ps-dark .ps-shots, .ap--pro .ps-shots { background: var(--k0); border-radius: var(--r-card); }
      .ap--pro .ps-stage, .ap--pro .ps-dark .ps-stage { background: radial-gradient(ellipse 70% 55% at 50% 38%, #ffffff 0%, #f1f1f3 55%, #e6e6e9 100%); }
      .ap--pro .ps-stage-tag { border-radius: var(--r-chip); background: transparent; border: 1px solid var(--line2); font-family: var(--wide);
        font-size: 10px; font-weight: 500; letter-spacing: .16em; text-transform: uppercase; }
      .ap--pro .ps-shots button { border-radius: var(--r-chip); }
      .ap--pro .ps-mname, .ap--pro .ps-price, .ap--pro .ps-help-pick, .ap--pro .ps-help-price, .ap--pro .ps-q-t, .ap--pro .ps-help-h h3 { color: var(--t1); }
      .ap--pro .ps-mname, .ap--pro .ps-help-pick, .ap--pro .ps-help-h h3 { font-family: var(--head); font-weight: 400; text-transform: uppercase; letter-spacing: .02em; }
      .ap--pro .ps-price { font-family: var(--bold); font-weight: 700; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
      .ap--pro .ps-mvar, .ap--pro .ps-est, .ap--pro .ps-colname, .ap--pro .ps-help-h p, .ap--pro .ps-help-price small, .ap--pro .ps-help-facts { color: var(--t2); }
      .ap--pro .ps-spec { background: transparent; gap: 0; border-radius: 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
      .ap--pro .ps-spec div, .ap--pro .ps-dark .ps-spec div { background: transparent; border-radius: 0; padding: 12px 14px 12px 0; }
      .ap--pro .ps-spec div + div { border-left: 1px solid var(--line); padding-left: 14px; }
      .ap--pro .ps-spec dd { color: var(--t1); font-weight: 700; }
      .ap--pro .ps-var, .ap--pro .ps-dark .ps-var { background: transparent; border: none; border-bottom: 1px solid var(--line); border-radius: 0; color: var(--t2); }
      .ap--pro .ps-var span:last-child, .ap--pro .ps-dark .ps-var span:last-child { color: var(--t2); }
      .ap--pro .ps-var[aria-checked="true"], .ap--pro .ps-dark .ps-var[aria-checked="true"] { background: var(--ink); border-color: var(--ink); box-shadow: none; color: var(--on-ink); }
      .ap--pro .ps-var[aria-checked="true"] span:last-child { color: var(--on-ink); }
      .ap--pro .ps-col, .ap--pro .ps-dark .ps-col { box-shadow: 0 0 0 1px rgba(10,10,11,.18) inset; }
      .ap--pro .ps-col[aria-checked="true"], .ap--pro .ps-dark .ps-col[aria-checked="true"] { border-color: var(--k0); outline: 1.5px solid var(--ink); }
      .ap--pro .ps-note, .ap--pro .ps-dark .ps-note { background: transparent; border-left: 1px solid var(--line2); border-radius: 0; padding: 4px 0 4px 14px; }
      .ap--pro .ps-note p:last-child { color: var(--t2); }

      /* ---------- Not sure which model ---------- */
      .ap--pro .ps-help { background: transparent; border: 1px solid var(--line); }
      .ap--pro .ps-q { border-top: 1px solid var(--line) !important; }
      .ap--pro .ps-q-o button, .ap--pro .ps-steps button { border-radius: var(--r-chip); background: transparent; color: var(--t2); border-color: var(--line2); }
      .ap--pro .ps-q-o button[aria-checked="true"] { background: var(--ink); border-color: var(--ink); color: var(--on-ink); }
      .ap--pro .ps-help-r, .ap--pro .ps-dark .ps-help-r { background: transparent; border: 1px solid var(--line) !important; border-radius: var(--r-card); padding: 16px; }

      /* ---------- Calculator ---------- */
      .ap--pro .pc { background: transparent; color: var(--t1); border-radius: var(--r-card); border: 1px solid var(--line); }
      .ap--pro .pc-tabs { background: transparent; border: 1px solid var(--line); border-radius: var(--r-chip); }
      .ap--pro .pc-tabs button { color: var(--t2); border-radius: var(--r-chip); }
      .ap--pro .pc-tabs button[aria-pressed="true"] { background: var(--ink); color: var(--on-ink); box-shadow: none; }
      .ap--pro .pc-car { background: transparent; color: var(--t1); border: 1px solid var(--line); border-radius: var(--r-card); }
      /* The picked car: the WHOLE card turns ink (owner, 2026-11-26: an outline "looks cheap") */
      .ap--pro .pc-car[aria-pressed="true"] { background: transparent; border-color: transparent; color: var(--on-ink); box-shadow: none; }
      /* No coloured ring round the photo (owner, 2026-11-26: "remove top outline"): only the name + price part fills */
      .ap--pro .pc-car[aria-pressed="true"] .pc-ct { background: var(--ink); }
      .ap--pro .pc-car[aria-pressed="true"] .pc-n { background: var(--on-ink); color: var(--ink-inv); }
      /* The calculator's car strip wears the same studio stage as the cars-for-sale cards (owner, 2026-12-15: white boxes behind the cut-outs);
         the site-wide white box behind see-through photos (index.css) is off here, as on .ap-ph */
      .ap--pro .pc-ph, .ap--pro[data-mode="dark"] .pc-ph { background: radial-gradient(ellipse 36% 4.5% at 50% 82%, rgba(0,0,0,.24), rgba(0,0,0,0) 72%),
          radial-gradient(ellipse 46% 16% at 50% 83%, var(--gl-glow), rgba(0,0,0,0) 72%), var(--gl-stage); }
      .ap--pro .pc-ph img { background: transparent; }
      .ap--pro .pc-n { border-radius: var(--r-chip); }
      .ap--pro .pc-field { background: transparent; border-radius: 0; border-bottom: 1px solid var(--line); }
      .ap--pro .pc-fh b { color: var(--t1); }
      .ap--pro .pc-ticks { color: var(--t3); }
      .ap--pro .pc-range::-webkit-slider-runnable-track { background: linear-gradient(90deg, var(--ap-a, #dc2626) var(--pc-fill, 0%), rgba(10,10,11,.12) var(--pc-fill, 0%)); }
      .ap--pro .pc-range::-moz-range-track { background: rgba(10,10,11,.12); }
      .ap--pro .pc-seg { background: transparent; border: 1px solid var(--line); border-radius: var(--r-chip); }
      .ap--pro .pc-seg button { color: var(--t2); border-radius: var(--r-chip); }
      .ap--pro .pc-seg button[aria-checked="true"] { background: var(--ink); color: var(--on-ink); box-shadow: none; }
      /* Variant pills follow the loan-length switch: outlined at rest, the seller's colour when picked (also in dark mode) */
      .ap--pro .pc-vars button { background: transparent; border: 1px solid var(--line); border-radius: var(--r-chip); color: var(--t1); }
      .ap--pro .pc-vars button[aria-checked="true"] { background: var(--ink); border-color: var(--ink); color: var(--on-ink); box-shadow: none; }
      .ap--recon .pc-vars button { border-radius: 0; }
      /* The answer is the black band */
      .ap--pro .pc-out { background: var(--ink); color: var(--on-ink); border-radius: var(--r-card); }
      .ap--pro .pc-out .pc-k { color: rgba(var(--on-rgb), .92) !important; text-shadow: var(--ap-shadow, none); }
      .ap--pro .pc-big { font-family: var(--bold); font-weight: 700; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
      .ap--pro .pc-sum, .ap--pro .pc-rows dt, .ap--pro .pc-big small { color: rgba(var(--on-rgb), .86); }
      .ap--pro .pc-rows { border-top: 1px solid rgba(var(--on-rgb), .3); padding-top: 10px; }
      /* A main button INSIDE the coloured answer band inverts (it was colour on colour, invisible). */
      .ap--pro .pc-out .ap-btn { background: var(--on-ink) !important; color: var(--ink-inv) !important; }
      .ap--pro .pc-out .ap-btn:hover { background: var(--on-ink) !important; opacity: .9; }
      .ap--pro .pc-link { background: var(--on-ink); color: var(--ink-inv); border-radius: var(--r-btn); font-family: var(--wide); font-size: 12px; letter-spacing: .1em; text-transform: uppercase; }
      .ap--pro .pc-fine, .ap--pro .pc-fine[style] { color: var(--t3); }
      .ap--pro .pc-none { color: var(--t1); }
      /* ---------- Recon stock (RECON-PAGE P0): a ruled ledger, no boxes. Photos are the only shaped objects, square corners. ---------- */
      .ap--pro .rc { margin-top: 64px; }
      .ap--pro .rc-eyebrow { font-family: var(--wide); font-size: 10.5px; font-weight: 400; letter-spacing: .16em; text-transform: uppercase; color: var(--t3); margin: 0; }
      .ap--pro .rc-eyebrow span { color: var(--t2); margin-left: 6px; }
      .ap--pro .rc-title { font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: clamp(34px, 6vw, 56px); line-height: .95; letter-spacing: .02em; text-transform: uppercase; color: var(--t1); margin: 12px 0 10px; }
      .ap--pro .rc-sub { font-size: 14px; line-height: 1.5; color: var(--t2); margin: 0; max-width: 560px; }
      .ap--pro .rc-list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 44px 0; margin-top: 32px; }
      @media (min-width: 720px) { .ap--pro .rc-list { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 52px 40px; } }
      @media (min-width: 1000px) { .ap--pro .rc-list { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
      .ap--pro .rc-row { display: block; color: inherit; text-decoration: none; min-width: 0; }
      .ap--pro .rc-ph { position: relative; aspect-ratio: 4 / 3; background: var(--k2); border-radius: 0; overflow: hidden; }
      .ap--pro .rc-ph img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
      .ap--pro .rc-no { position: absolute; left: 0; top: 0; padding: 5px 9px; font-family: var(--bold); font-weight: 700; font-size: 11px; background: var(--ink); color: var(--on-ink); }
      .ap--pro .rc-name { font-family: var(--bold); font-weight: 700; font-size: 15px; line-height: 1.3; color: var(--t1); margin: 14px 0 0; }
      .ap--pro .rc-name span { display: block; margin-top: 2px; font-weight: 500; font-size: 12.5px; color: var(--t3); }
      .ap--pro .rc-led { display: grid; grid-template-columns: 1fr 1.35fr 1fr; margin-top: 14px; border-top: 1px solid var(--line2); border-bottom: 1px solid var(--line); }
      .ap--pro .rc-led > div { padding: 11px 0 12px 14px; border-left: 1px solid var(--line); min-width: 0; }
      .ap--pro .rc-led > div:first-child { padding-left: 0; border-left: 0; }
      .ap--pro .rc-led > div > span:first-child { display: block; font-family: var(--bold); font-weight: 700; font-size: 10px; line-height: 1; letter-spacing: .16em; text-transform: uppercase; color: var(--t3); }
      .ap--pro .rc-led b { display: block; white-space: nowrap; margin-top: 7px; font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: 28px; line-height: 1; letter-spacing: .02em; color: var(--t1); font-variant-numeric: tabular-nums; }
      .ap--pro .rc-led .rc-g b { font-size: 44px; margin-top: 4px; }
      .ap--pro .rc-led > div:last-child b { font-family: var(--bold); font-weight: 700; font-size: 16px; letter-spacing: 0; margin-top: 11px; }
      .ap--pro .rc-led small { font-family: var(--bold); font-weight: 700; font-size: 12px; letter-spacing: .02em; color: var(--t2); }
      .ap--pro .rc-led i { display: block; font-style: normal; font-family: var(--bold); font-weight: 700; font-size: 12px; letter-spacing: .02em; color: var(--t2); margin-top: 4px; }
      .ap--pro .rc-led b:has(.rc-none) { margin-top: 11px !important; }
      .ap--pro .rc-led .rc-none { font-family: var(--bold); font-weight: 500; font-size: 12px; letter-spacing: 0; text-transform: none; color: var(--t3); margin: 0; }
      .ap--pro .rc-pr { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding-top: 12px; min-height: 44px; }
      .ap--pro .rc-pr b { font-family: var(--bold); font-weight: 800; font-size: 22px; line-height: 1; color: var(--t1); font-variant-numeric: tabular-nums; }
      .ap--pro .rc-pr b small { font-size: 12px; font-weight: 700; margin-right: 3px; color: var(--t3); }
      .ap--pro .rc-st { font-family: var(--bold); font-weight: 700; font-size: 12.5px; display: inline-flex; align-items: center; gap: 8px; flex-shrink: 0; color: #15803d; }
      .ap--pro .rc-st.wait { color: var(--t2); }
      .ap--pro .rc-st svg { width: 14px; height: 14px; stroke: currentColor; fill: none; stroke-width: 2; }
      .ap--pro[data-mode="dark"] .rc-st:not(.wait) { color: #4ade80; }
      .ap--pro .rc-row:hover .rc-name { text-decoration: underline; text-underline-offset: 3px; }
      .ap--pro .rc-cta { margin-top: 64px; padding-top: 28px; border-top: 1px solid var(--line2); display: flex; flex-wrap: wrap; gap: 16px 28px; align-items: center; justify-content: space-between; }
      .ap--pro .rc-cta p { font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: clamp(28px, 4.4vw, 40px); line-height: 1; letter-spacing: .02em; text-transform: uppercase; color: var(--t1); margin: 0; }
      .ap--pro .rc-cta .ap-btn { flex: 0 0 auto; padding: 0 22px; }
      /* ---------- GLOSS, section 3: Cars for sale (owner, 2026-12-13) ----------
         The car card is the model picker's card: matte surface, a lift, the shiny 1px edge (the rim rule above). The photo sits
         in a studio well with a glow in the seller's colour where the car stands. Never on a Recon page: its cars are ruled rows. */
      .ap.ap--pro:not(.ap--recon) :is(.ap-car, .ap-empty) { position: relative; border: 0; background: var(--gl-surf); box-shadow: var(--gl-shadow); }
      .ap.ap--pro:not(.ap--recon) .ap-car { transition: transform .22s ease, box-shadow .22s ease; }
      @media (hover: hover) { .ap.ap--pro:not(.ap--recon) .ap-car:not(.ap-skel):hover { transform: translateY(-3px); box-shadow: var(--gl-shadow-hi); } }
      .ap.ap--pro:not(.ap--recon) .ap-car .ap-ph { margin: 6px 6px 0; border-radius: calc(var(--r-card) - 6px);
        /* a cut-out is saved with its tyres on 82% of the frame (FLOOR, src/utils/cutoutFrame.js): the contact shadow and the glow stand there */
        background: radial-gradient(ellipse 36% 4.5% at 50% 82%, rgba(0,0,0,.24), rgba(0,0,0,0) 72%),
          radial-gradient(ellipse 46% 16% at 50% 83%, var(--gl-glow), rgba(0,0,0,0) 72%), var(--gl-stage); }
      /* A cut-out car stands on the studio well itself: the site-wide white box behind see-through photos (index.css) is
         switched off here only. A photo with its own background covers the well, as before. */
      .ap.ap--pro:not(.ap--recon) .ap-car .ap-ph img { background: transparent; }
      /* grain under the photo: shows on a cut-out car, hidden behind a full photo */
      .ap.ap--pro:not(.ap--recon) .ap-car .ap-ph::before { content: ''; position: absolute; inset: 0; pointer-events: none; background-image: var(--gl-grain); opacity: var(--gl-grain-o); }
      /* the number + condition and the photo count: a dark glass chip with a lit top edge */
      .ap.ap--pro:not(.ap--recon) .ap-car .ap-ov { border-radius: 8px; background: rgba(10,10,11,.62); -webkit-backdrop-filter: blur(8px) saturate(1.3); backdrop-filter: blur(8px) saturate(1.3);
        box-shadow: inset 0 1px 0 rgba(255,255,255,.2), 0 4px 10px -4px rgba(0,0,0,.4); letter-spacing: .02em; }
      /* Cards in a row line up: the price block sits on the bottom whether the name takes one line or two */
      .ap.ap--pro:not(.ap--recon) .ap-car { display: flex; flex-direction: column; }
      .ap.ap--pro:not(.ap--recon) .ap-car .ap-ph { flex-shrink: 0; }
      .ap.ap--pro:not(.ap--recon) .ap-car .ap-cb { flex: 1; display: flex; flex-direction: column; padding: 12px 14px 14px; }
      .ap.ap--pro:not(.ap--recon) .ap-car .ap-pr { margin-top: auto; }
      .ap.ap--pro:not(.ap--recon) .ap-car .ap-cs { margin-bottom: 10px; }
      /* Specs stay on ONE line (a wrapped line started with a stray dot); the last fact is cut with "..." if it has to be */
      .ap.ap--pro:not(.ap--recon) .ap-car .ap-cs { flex-wrap: nowrap; white-space: nowrap; overflow: hidden; }
      .ap.ap--pro:not(.ap--recon) .ap-car .ap-cs span { flex-shrink: 0; }
      .ap.ap--pro:not(.ap--recon) .ap-car .ap-cs span:last-child { flex-shrink: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
      .ap.ap--pro:not(.ap--recon) .ap-car .ap-pr > div > b { background: var(--gl-text); -webkit-background-clip: text; background-clip: text; color: transparent; padding-right: .06em; }
      .ap.ap--pro:not(.ap--recon) .ap-car .ap-st i { box-shadow: 0 0 0 3px rgba(21,128,61,.16); }
      .ap.ap--pro:not(.ap--recon) .ap-skel .ap-cb i { background: var(--gl-hover); }
      .ap.ap--pro:not(.ap--recon) .ap-empty { color: var(--t2) !important; }
      @media (max-width: 639px) {
        .ap.ap--pro:not(.ap--recon) .ap-car .ap-ph { margin: 5px 5px 0; border-radius: calc(var(--r-card) - 5px); }
        .ap.ap--pro:not(.ap--recon) .ap-car .ap-cb { padding: 10px 11px 12px; }
      }
      /* Sort switch + brand tabs: a matte key with the shiny edge; the picked one is the seller's colour with the sheen */
      .ap.ap--pro:not(.ap--recon) .ap-seg { position: relative; display: flex; gap: 2px; padding: 4px; border: 0; background: var(--gl-surf); box-shadow: var(--gl-shadow); overflow: visible; }
      .ap.ap--pro:not(.ap--recon) .ap-seg button { min-height: 36px; padding: 0 14px; border-radius: calc(var(--r-chip) - 3px); color: var(--t2); background: transparent; }
      .ap.ap--pro:not(.ap--recon) .ap-seg button:not([aria-pressed="true"]):hover { background: var(--gl-hover); color: var(--t1); }
      .ap.ap--pro:not(.ap--recon) .ap-seg button[aria-pressed="true"] { background: var(--gl-btn), var(--ink); color: var(--on-ink); box-shadow: inset 0 1px 0 rgba(255,255,255,.3), 0 6px 14px -8px rgba(var(--ap-rgb, 220,38,38), .7); }
      .ap.ap--pro:not(.ap--recon) .ap-brands { padding: 4px 2px 10px; margin-bottom: 10px; }
      .ap.ap--pro:not(.ap--recon) .ap-brands button { position: relative; border: 0; background: var(--gl-surf) !important; box-shadow: 0 1px 2px rgba(10,10,11,.06), 0 10px 20px -14px rgba(10,10,11,.35); }
      .ap.ap--pro:not(.ap--recon) .ap-brands button[aria-pressed="true"] { background: var(--gl-btn), var(--ink) !important; color: var(--on-ink); box-shadow: inset 0 1px 0 rgba(255,255,255,.3), 0 8px 18px -10px rgba(var(--ap-rgb, 220,38,38), .7); }
      .ap.ap--pro:not(.ap--recon) .ap-brands button[aria-pressed="true"]::before { opacity: .5; }
      /* Apple's continuous corners where the browser can draw them (corner-shape), round corners elsewhere.
         A squircle reads smaller than a circle arc of the same radius, so the radius grows with it. */
      /* RECON-STYLE (owner, 2026-12-04): the bottom of a Recon page reads as ruled rows, one under the other,
         set apart by a hairline and a larger heading, not as boxes side by side. Only under .ap--recon. */
      .ap--recon .ps-row { display: block !important; }
      .ap--recon .ps-row > * { padding-top: 40px; margin-top: 40px; border-top: 1px solid var(--line2); }
      .ap--recon .ps-row:first-child > *:first-child { border-top: 0; padding-top: 0; margin-top: 0; }
      .ap--recon .ps-row > * + * { margin-top: 40px; }
      .ap--recon .ps-row h2, .ap--recon .ps-row h3 { font-family: 'Bebas Neue', sans-serif; font-weight: 400; letter-spacing: .02em; }
      @supports (corner-shape: squircle) {
        .ap.ap--pro { --r-card: 26px; --r-btn: 20px; --r-chip: 15px; }
        .ap--pro .ap-card, .ap--pro .ps-card, .ap--pro .ap-car, .ap--pro .ap-ph, .ap--pro .ap-live-ph, .ap--pro .ap-ov, .ap--pro .ap-facts li,
        .ap--pro .ap-spec svg, .ap--pro .ap-reviews button, .ap--pro .ap-seg, .ap--pro .ap-brands button, .ap--pro .ap-btn, .ap--pro .ps-wa,
        .ap--pro .ps-ghost, .ap--pro .aph, .ap--pro .aph-me, .ap--pro .aph-chips span, .ap--pro .aph-ico, .ap--pro .ap-back, .ap--pro .ap-share,
        .ap--pro .pn a, .ap--pro .ap-sticky .ap-mini, .ap--pro .ps-tick-it i, .ap--pro .ps-pill, .ap--pro .ps-towns button, .ap--pro .ps-dot,
        .ap--pro .ps-media, .ap--pro .ps-shots, .ap--pro .ps-stage-tag, .ap--pro .ps-shots button, .ap--pro .ps-q-o button, .ap--pro .ps-steps button,
        .ap--pro .ps-help-r, .ap--pro .pc, .ap--pro .pc-tabs, .ap--pro .pc-tabs button, .ap--pro .pc-car, .ap--pro .pc-n, .ap--pro .pc-seg,
        .ap--pro .pc-seg button, .ap--pro .pc-out, .ap--pro .pc-link, .ap--pro .cfg-sq { corner-shape: squircle; }
      }
      /* RECON-STYLE: square corners, no boxes, no squircle: a ruled ledger, not the advisor's rounded cards.
         Sits after the squircle block so it wins. Circles (social icons, dots) keep their own 50%. */
      .ap.ap--pro.ap--recon { --r-card: 0px; --r-btn: 0px; --r-chip: 0px; }
      .ap--recon, .ap--recon * { corner-shape: round !important; }
      .ap--recon .ap-card, .ap--recon .ps-card, .ap--recon .ap-car, .ap--recon .ap-ph, .ap--recon .ap-ov,
      .ap--recon .ap-btn, .ap--recon .ps-wa, .ap--recon .ps-ghost, .ap--recon .ap-seg, .ap--recon .ap-brands button,
      .ap--recon .pc, .ap--recon .pc-car, .ap--recon .pc-out, .ap--recon .pc-link, .ap--recon .pc-seg, .ap--recon .pc-seg button,
      .ap--recon .pc-tabs, .ap--recon .pc-tabs button, .ap--recon .ap-facts li, .ap--recon .ps-help-r, .ap--recon .aph-chips span { border-radius: 0 !important; }
      .ap--recon .ap-card, .ap--recon .ap-car { border: 0; border-top: 1px solid var(--line2); background: transparent; }
      .ap--recon .ap-grid { display: block; }
      .ap--recon .ap-grid > * { display: block; }
      .ap--recon .ap-sec h2, .ap--recon .ap-bhead { font-family: 'Bebas Neue', sans-serif; font-weight: 400; font-size: clamp(30px, 5vw, 44px); letter-spacing: .02em; text-transform: uppercase; }
      /* PROFILE-STYLE: Recon's square look, softened a little (owner, 2026-12-05: "rounded a little, not too much"). */
      .ap.ap--pro.ap--profile { --r-card: 12px; --r-btn: 10px; --r-chip: 8px; }
      .ap--profile .ap-card, .ap--profile .ps-card, .ap--profile .ap-car, .ap--profile .ap-ph, .ap--profile .ap-ov,
      .ap--profile .pc, .ap--profile .pc-car, .ap--profile .pc-out, .ap--profile .ps-help-r { border-radius: 12px !important; }
      .ap--profile .ap-btn, .ap--profile .ps-wa, .ap--profile .ps-ghost, .ap--profile .pc-link, .ap--profile .pc-seg,
      .ap--profile .pc-seg button, .ap--profile .pc-tabs, .ap--profile .pc-tabs button, .ap--profile .ap-seg, .ap--profile .ap-brands button,
      .ap--profile .ap-facts li, .ap--profile .aph-chips span { border-radius: 10px !important; }
      .ap--pro .ap-sticky .ap-mini { border-radius: 50% !important; }
      .ap--recon .pc { border: 0; border-top: 1px solid var(--line2); padding-top: 28px; }
    `}</style>
  );
}
