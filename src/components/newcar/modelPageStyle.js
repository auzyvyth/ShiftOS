// The one place for the look of every new-car model page (/new-cars/:brand/:model): colours,
// spacing, type and the order of the blocks (grid-template-areas). Change it here and every model
// follows. NewCarModelPage uses it, including the search sections (SeoSections).
// Owner design rules: white page, no tints, no pills, no badges.
export const MODEL_PAGE_CSS = `
  .ncm { background: #fff; min-height: 100vh; font-family: var(--xd-font-body, 'Outfit', system-ui); color: #111827; padding-bottom: 76px; }
  .ncm-wrap { max-width: 1180px; margin: 0 auto; padding: 14px 16px 40px; }
  .ncm-msg { padding-top: 40px; color: #6b7280; }
  .ncm-crumb { font-size: 12.5px; font-weight: 600; color: #6b7280; margin-bottom: 10px; }
  .ncm-crumb a { color: #6b7280; text-decoration: none; }
  .ncm-crumb b { color: #111827; }
  .ncm-grid { display: grid; gap: 18px; grid-template-columns: minmax(0, 1fr);
    grid-template-areas: "gal" "head" "var" "cost" "advs" "seo" "other"; }
  .ncm-side { display: contents; }
  .ncm-gal-wrap { grid-area: gal; min-width: 0; } .ncm-head { grid-area: head; min-width: 0; } .ncm-var { grid-area: var; min-width: 0; }
  .ncm-cost { grid-area: cost; min-width: 0; } .ncm-advs { grid-area: advs; min-width: 0; } .ncm-other { grid-area: other; min-width: 0; }
  .ncm-card { background: #fff; border-radius: 16px; box-shadow: 0 1px 3px rgba(15,23,42,.1), 0 6px 20px -10px rgba(15,23,42,.14); }
  .ncm-gal { position: relative; border-radius: 18px; overflow: hidden; aspect-ratio: 16 / 10; background: #f3f4f6; }
  .ncm-strip { display: flex; height: 100%; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; }
  .ncm-strip::-webkit-scrollbar { display: none; }
  .ncm-strip img { flex: 0 0 100%; width: 100%; height: 100%; object-fit: cover; scroll-snap-align: start; }
  .ncm-nophoto { height: 100%; display: grid; place-items: center; color: #9ca3af; }
  .ncm-tag { position: absolute; left: 10px; top: 10px; background: rgba(255,255,255,.95); font-size: 11.5px; font-weight: 700; padding: 5px 9px; border-radius: 8px; }
  .ncm-cnt { position: absolute; right: 10px; bottom: 10px; background: rgba(15,17,21,.72); color: #fff; font-size: 12px; font-weight: 700; padding: 4px 8px; border-radius: 7px; }
  .ncm-paints { display: flex; align-items: center; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
  .ncm-paints button { width: 26px; height: 26px; border-radius: 999px; border: 0; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(0,0,0,.15); padding: 0; }
  .ncm-paints button[aria-pressed="true"] { box-shadow: 0 0 0 2px #fff, 0 0 0 4px #0f1115; }
  .ncm-paints span { font-size: 13px; font-weight: 600; color: #4b5563; margin-left: 2px; }
  .ncm-ey { margin: 0; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: #de1c3e; }
  .ncm-h1 { margin: 2px 0 0; font-size: clamp(24px, 4vw, 34px); font-weight: 800; letter-spacing: -.01em; line-height: 1.15; }
  .ncm-lead { margin: 6px 0 0; font-size: 14.5px; line-height: 1.5; color: #374151; }
  .ncm-price { margin-top: 12px; padding: 14px 16px; background: #fff; border-radius: 16px; box-shadow: 0 1px 3px rgba(15,23,42,.1), 0 6px 20px -10px rgba(15,23,42,.14); }
  .ncm-big { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
  .ncm-big span { font-size: 28px; font-weight: 800; letter-spacing: -.01em; font-variant-numeric: tabular-nums; }
  .ncm-big small { font-size: 14px; font-weight: 600; color: #6b7280; }
  .ncm-mo { margin: 2px 0 0; font-size: 13.5px; color: #6b7280; }
  .ncm-mo b { color: #111827; }
  .ncm-zone { margin-top: 9px; padding-top: 9px; border-top: 1px solid rgba(15,23,42,.08); font-size: 12.5px; color: #6b7280; }
  .ncm-zone-pick { position: relative; font-weight: 700; color: #111827; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
  .ncm-zone-pick [data-select], .ncm-states-more [data-select] { position: absolute; inset: 0; opacity: 0; width: 100%; height: 100%; cursor: pointer; font-size: 16px; }
  .ncm-facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-top: 12px; }
  .ncm-facts div { background: #fff; border-radius: 14px; padding: 10px 6px; text-align: center; box-shadow: 0 1px 3px rgba(15,23,42,.1), 0 6px 20px -10px rgba(15,23,42,.14); min-width: 0; }
  .ncm-facts b { display: block; font-size: 15px; font-weight: 800; }
  .ncm-facts span { font-size: 11px; font-weight: 600; color: #6b7280; }
  .ncm-h2 { margin: 0 0 9px; font-size: 16px; font-weight: 800; display: flex; align-items: baseline; gap: 7px; }
  .ncm-h2 small { font-size: 13px; font-weight: 600; color: #6b7280; }
  .ncm-vchips { display: flex; gap: 7px; overflow-x: auto; scrollbar-width: none; padding: 2px; }
  .ncm-vchips::-webkit-scrollbar { display: none; }
  .ncm-vchips button { flex-shrink: 0; text-align: left; padding: 9px 12px; border-radius: 12px; border: 0; background: #fff; box-shadow: 0 0 0 1px rgba(15,23,42,.09); font: inherit; font-size: 13.5px; font-weight: 700; color: #111827; cursor: pointer; line-height: 1.25; }
  .ncm-vchips button small { display: block; font-size: 12px; font-weight: 600; color: #6b7280; margin-top: 2px; }
  .ncm-vchips button[aria-pressed="true"] { background: #0f1115; color: #fff; box-shadow: none; }
  .ncm-vchips button[aria-pressed="true"] small { color: rgba(255,255,255,.72); }
  .ncm-adds { margin-top: 10px; background: #fff; border-radius: 14px; padding: 12px 14px; box-shadow: 0 1px 3px rgba(15,23,42,.1), 0 6px 20px -10px rgba(15,23,42,.14); }
  .ncm-adds p { margin: 0; font-size: 12.5px; font-weight: 600; color: #6b7280; }
  .ncm-adds ul { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
  .ncm-adds li { font-size: 12.5px; font-weight: 600; background: #fff; box-shadow: 0 0 0 1px rgba(15,23,42,.09); padding: 6px 9px; border-radius: 8px; }
  .ncm-note { margin: 8px 0 0; font-size: 12px; line-height: 1.5; color: #6b7280; }
  .ncm-costs { padding: 2px 14px; }
  .ncm-costs div { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 11px 0; font-size: 13.5px; font-weight: 600; }
  .ncm-costs div + div { border-top: 1px solid rgba(15,23,42,.07); }
  .ncm-costs small { display: block; font-size: 11.5px; font-weight: 500; color: #6b7280; }
  .ncm-costs b { font-weight: 800; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .ncm-states { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
  .ncm-states button, .ncm-states-more { position: relative; height: 36px; padding: 0 13px; border-radius: 10px; border: 0; background: #fff; box-shadow: 0 0 0 1px rgba(15,23,42,.09); font: inherit; font-size: 13px; font-weight: 700; color: #111827; cursor: pointer; display: inline-flex; align-items: center; }
  .ncm-states button[aria-pressed="true"], .ncm-states-more.on { background: #0f1115; color: #fff; box-shadow: none; }
  .ncm-alist { display: flex; flex-direction: column; gap: 10px; }
  .ncm-a { padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  .ncm-a-row { display: flex; align-items: center; gap: 12px; min-width: 0; }
  /* Owner design rules: no tint, no pill, no badge. White box, colour on the border only. */
  .ncm-off { display: flex; align-items: flex-start; gap: 10px; background: #fff; border: 1px solid rgba(222,28,62,.45); border-radius: 12px; padding: 10px 12px; }
  .ncm-off-i { color: #de1c3e; flex-shrink: 0; margin-top: 1px; }
  .ncm-off-t { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .ncm-off-t b { font-size: 14px; font-weight: 700; line-height: 1.35; overflow-wrap: anywhere; }
  .ncm-off-t small { font-size: 12px; color: #6b7280; }
  .ncm-off-u { font-size: 12.5px; font-weight: 700; color: #de1c3e; line-height: 1.4; }
  .ncm-off-n { font-size: 13px; color: #111827; font-variant-numeric: tabular-nums; }
  /* OFFER-PRICE: the best same-zone offer beside the list price. */
  .ncm-deal { display: flex; flex-direction: column; gap: 3px; margin: 10px 0 0; padding: 10px 12px; background: #fff; border: 1px solid #de1c3e; border-radius: 12px; }
  .ncm-deal b { font-size: 15px; font-weight: 700; color: #111827; font-variant-numeric: tabular-nums; }
  .ncm-deal span { font-size: 14px; color: #111827; font-variant-numeric: tabular-nums; }
  .ncm-deal .ncm-deal-from a { color: #de1c3e; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
  .ncm-deal small { font-size: 12px; color: #6b7280; line-height: 1.5; }
  .ncm-off-t strong { color: #111827; font-variant-numeric: tabular-nums; }
  .ncm-off-none { margin: 0; font-size: 12px; color: #9ca3af; padding-left: 2px; }
  .ncm-offsw { display: inline-flex; gap: 4px; padding: 4px; border-radius: 12px; background: #fff; box-shadow: 0 0 0 1px rgba(15,23,42,.09); margin-bottom: 10px; }
  .ncm-offsw button { height: 34px; padding: 0 12px; border: 0; border-radius: 9px; background: transparent; font: inherit; font-size: 13px; font-weight: 700; color: #4b5563; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
  .ncm-offsw button b { font-variant-numeric: tabular-nums; color: #9ca3af; }
  .ncm-offsw button[aria-pressed="true"] { background: #0f1115; color: #fff; }
  .ncm-offsw button[aria-pressed="true"] b { color: #de1c3e; }
  .ncm-a-top { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; color: inherit; text-decoration: none; }
  .ncm-av { width: 48px; height: 48px; border-radius: 50%; object-fit: cover; flex-shrink: 0; background: #f3f4f6; }
  .ncm-av-i { display: inline-flex; align-items: center; justify-content: center; font-weight: 800; color: #fff; background: #334155; font-size: 18px; }
  .ncm-a-who { min-width: 0; display: flex; flex-direction: column; }
  .ncm-name { font-size: 15px; font-weight: 700; display: flex; align-items: center; gap: 5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ncm-tick { color: #de1c3e; flex-shrink: 0; }
  .ncm-sub { font-size: 12.5px; color: #6b7280; margin-top: 1px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ncm-fact { align-self: flex-start; display: inline-flex; align-items: center; gap: 4px; margin-top: 5px; font-size: 12px; font-weight: 700; background: #fff; box-shadow: 0 0 0 1px rgba(15,23,42,.09); padding: 3px 7px; border-radius: 6px; }
  .ncm-wa { flex-shrink: 0; height: 44px; padding: 0 14px; border-radius: 12px; border: 0; background: #0f1115; color: #fff; display: inline-flex; align-items: center; gap: 7px; font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; }
  @media (max-width: 340px) { .ncm-wa span { display: none; } .ncm-wa { width: 46px; padding: 0; justify-content: center; } }
  .ncm-more { margin: 10px auto 0; display: flex; align-items: center; gap: 2px; background: none; border: 0; font: inherit; font-size: 13.5px; font-weight: 700; color: #111827; cursor: pointer; min-height: 40px; }
  .ncm-ask-price { margin-top: 12px; width: 100%; height: 50px; border: 0; border-radius: 10px; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; }
  .ncm-cmp { margin-top: 8px; width: 100%; height: 48px; border-radius: 10px; border: 1px solid #111827; background: #fff; color: #111827; display: flex; align-items: center; justify-content: center; gap: 8px; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; }
  .ncm-cmp.on { border-color: #dc2626; color: #dc2626; }
  .ncm-cmp:disabled { opacity: .5; cursor: default; }
  .ncm-ask { margin-top: 12px; height: 48px; border-radius: 13px; background: #fff; box-shadow: 0 0 0 1px rgba(15,23,42,.09); display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 14px; font-weight: 700; color: #111827; text-decoration: none; }
  .ncm-ask small { font-weight: 600; color: #6b7280; font-size: 13px; }
  .ncm-safe { margin-top: 12px; padding: 12px 14px; border-radius: 14px; background: #fff; box-shadow: 0 0 0 1px rgba(15,23,42,.09); display: flex; gap: 10px; align-items: flex-start; }
  .ncm-safe svg { flex-shrink: 0; margin-top: 1px; }
  .ncm-safe p { margin: 0; font-size: 12.5px; line-height: 1.5; color: #374151; }
  .ncm-empty { padding: 18px 16px; font-size: 14px; color: #4b5563; }
  .ncm-empty p { margin: 0; } .ncm-empty p + p { margin-top: 6px; }
  .ncm-empty a, .ncm-foot a { color: #111827; font-weight: 700; }
  .ncm-orow { display: grid; grid-auto-flow: column; grid-auto-columns: 150px; gap: 10px; overflow-x: auto; scrollbar-width: none; padding: 2px; }
  .ncm-orow::-webkit-scrollbar { display: none; }
  .ncm-oc { background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 1px 3px rgba(15,23,42,.1), 0 6px 20px -10px rgba(15,23,42,.14); text-decoration: none; color: #111827; display: flex; flex-direction: column; }
  .ncm-oimg { aspect-ratio: 4 / 3; background: #f3f4f6 center / cover no-repeat; display: grid; place-items: center; color: #9ca3af; }
  .ncm-on { padding: 9px 11px 0; font-size: 14px; font-weight: 700; }
  .ncm-op { padding: 2px 11px 11px; font-size: 14px; font-weight: 800; width: fit-content; }
  .ncm-foot { margin-top: 28px; font-size: 14px; color: #6b7280; }
  .ncm-sticky { position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; padding: 10px 16px calc(12px + env(safe-area-inset-bottom)); background: linear-gradient(transparent, #fff 35%); }
  .ncm-sticky a { height: 50px; border-radius: 14px; background: #0f1115; color: #fff; display: flex; align-items: center; justify-content: center; gap: 9px; font-weight: 700; font-size: 15px; text-decoration: none; box-shadow: 0 8px 20px -8px rgba(0,0,0,.45); max-width: 520px; margin: 0 auto; }
  @media (min-width: 980px) {
    .ncm { padding-bottom: 0; }
    .ncm-wrap { padding: 18px 32px 56px; }
    .ncm-grid { grid-template-columns: minmax(0, 1fr) 400px; column-gap: 28px; row-gap: 22px;
      grid-template-areas: "gal side" "var side" "cost side" "seo side" "other side"; grid-template-rows: repeat(4, max-content) 1fr; align-items: start; }
    .ncm-side { grid-area: side; display: flex; flex-direction: column; gap: 22px; }
    .ncm-gal { aspect-ratio: 16 / 9; }
    .ncm-sticky { display: none; }
  }

  /* Price list, comparison and questions (SeoSections). */
  .ncm-seo { grid-area: seo; min-width: 0; }
  .ncm-seo .ncm-h2 { margin-top: 24px; }
  .ncm-seo-intro { margin: 0; font-size: 14.5px; line-height: 1.65; color: #374151; }
  .ncm-scroll { overflow-x: auto; }
  .ncm-scroll table { width: 100%; border-collapse: collapse; font-size: 13.5px; font-variant-numeric: tabular-nums; }
  .ncm-scroll th, .ncm-scroll td { padding: 11px 12px; text-align: left; white-space: nowrap; }
  .ncm-scroll thead th { font-size: 12px; font-weight: 700; color: #6b7280; }
  .ncm-scroll tbody th { font-weight: 700; position: sticky; left: 0; background: #fff; }
  .ncm-scroll tbody tr + tr > * { border-top: 1px solid rgba(15,23,42,.07); }
  .ncm-pad { padding: 4px 16px; font-size: 14px; line-height: 1.55; }
  .ncm-size { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; padding: 6px 16px; column-gap: 24px; }
  .ncm-size div { display: flex; justify-content: space-between; gap: 8px; padding: 9px 0; font-size: 13.5px; }
  .ncm-size dt { color: #6b7280; } .ncm-size dd { margin: 0; font-weight: 700; }
  .ncm-faq { padding: 2px 16px; }
  .ncm-faq details + details { border-top: 1px solid rgba(15,23,42,.07); }
  .ncm-faq summary { list-style: none; cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 13px 0; }
  .ncm-faq summary::-webkit-details-marker { display: none; }
  .ncm-faq h3 { margin: 0; font-size: 14px; font-weight: 700; line-height: 1.4; }
  .ncm-faq svg { flex-shrink: 0; transition: transform .2s; }
  .ncm-faq details[open] svg { transform: rotate(180deg); }
  .ncm-faq p { margin: 0 0 13px; font-size: 13.5px; line-height: 1.65; color: #374151; }
  .ncm-rel { margin-top: 18px; font-size: 13.5px; color: #6b7280; display: flex; flex-wrap: wrap; gap: 6px 14px; }
  .ncm-seo a { color: #111827; font-weight: 700; text-underline-offset: 3px; }
`;
