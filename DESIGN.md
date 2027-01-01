# DESIGN.md — Public Marketplace Design Language

Scope: the public Drevo surfaces — `MarketplacePage`, `MarketplaceHeader`,
`CarListingPage` (showroom), `CarDetailPage` (marketplace light theme), `CarCard`,
homepage/marketing. The **dealer dashboard** has its own light theme documented
in `CLAUDE.md` (Theme section) — do not apply this file to dashboard panels.

Read this before touching any public-facing UI. It exists to stop generic
"AI-slop" drift: every value below is already in the codebase — match it, don't
invent a new one.

## Anti-slop rules (non-negotiable)
- **No decorative filler.** Banned: pulsing/glowing dots as ornament, gradient
  "glow blob" backdrops added for vibe, glassmorphism pills, emoji in UI, faux
  badges that carry no data. Decoration must encode real information.
- **Use the scales below.** No arbitrary one-off paddings/sizes. If a value
  isn't on a scale, you're guessing — pick the nearest scale step.
- **One headline system.** Display = Bebas Neue, everything else = Outfit (or
  system-ui on car detail/card). Never introduce a third UI font.
- **Color by role, exact hex.** No washed-out light-on-light. Pick the token
  for the surface you're on (light vs dark) — see Color.
- **Restrained elevation.** Two shadow levels only (resting + hover). No unique
  shadow per component.
- **One search field in the hero, with two buttons.** Owner, 2026-12-29: the
  field, "Carian lanjutan" (outlined, ink) and "Cari Kereta" (red). No
  budget/state pill row under it. "Carian lanjutan" opens
  `AdvancedSearchPanel` (white, never dark), the same panel the header search
  opens; it is the hero's only entry to it, so it must never be deleted along
  with the chrome around it. Every field in it narrows `/showroom` on its own.
- **Search-forward, not image-forward.** The hero's job is headline + obvious
  search — and the search input itself must be visible without scrolling.
  Imagery and effects are secondary; the live inventory tiles are the hero's
  photography, not a stock car shot behind the headline.
- **No radial "glow" behind a light hero.** A red glow over a light ground is a
  pink wash, which is the pastel clash the palette rules exist to prevent.
- **The hero's ONE decoration is the wave field** (`.mp-hero-waves`,
  MarketplacePage) — three offset SVG bands in warm neutrals. It is not pure
  ornament: a flat white field under a black bar has no bottom edge, so the hero
  reads as an unbounded void; the waves give it a horizon. Rules:
  - Warm neutrals only (`#F3F0E9`–`#E9E4D8` family). **No red, no pink** — see
    the glow rule above; a red wave breaks it exactly the same way.
  - The frontmost band is `#F7F6F2`, the quick-filter strip's colour, so the
    section ends ON the next section's ground. Change one, change the other.
  - The section's own `background` ramp must stop ABOVE the page colour
    (`#FAF9F6`), or it and the waves both try to reach `#F7F6F2` and the handoff
    bands.
  - Neighbouring bands shade on OPPOSITE gradient axes. Parallel shading makes
    layered waves collapse back into one flat linear ramp.
  - Bottom-anchored with a capped height, never `inset: 0` — a tall mobile hero
    stretches full-height curves into vertical smears.
  - `<defs>` ids are document-global: prefix them (`mpWaveA`…) or a second inline
    SVG on the page silently steals the fill.
  - It REPLACED the dot-grid overlay. One decoration system in the hero, not two.

- **Hero search ring — the ONE sanctioned exception to "no looping animation"
  and "no red glow on light" (owner's call, 2026-09-23).** `.mp-ring` in
  MarketplacePage: a 1.5px conic border, red / white / ink `#0f1115` each three
  times, rotating once per 9s, with a blurred copy of the same gradient behind
  the field as a bloom. Guard rails that keep it inside the spirit of the rules:
  the bloom sits BEHIND the opaque `#F4F3EF` field so it only shows outside the
  edge, blur 7px at opacity .28 (.45 on focus) so red never spreads into a pink
  wash, and `prefers-reduced-motion` stops the spin. It marks the one control
  the hero exists for, so it is not ornament. Do not copy it to a second
  element; a second glowing ring is decoration.

- **Error screens — the SECOND sanctioned looping animation (owner's call,
  2026-10-28, ERR-1).** Every full-page error is `src/components/ErrorScreen.jsx`
  (variants `load` / `gone` / `404` / `crash`): light page, dark bar (DREVO, or
  the dealer's name on a storefront), Bebas headline, casual English copy, and
  a small red car looping in a scene that says what happened (stuck in
  traffic, drove off, wrong turn, broke down). Plain CSS so the crash screen
  still animates when the JS broke; never gates a button;
  `prefers-reduced-motion` freezes it. Do not hand-roll an error page again and
  do not copy the car scenes elsewhere: a third loop is decoration. A failed
  lookup is `load` ("try again"), never `gone`/`404`.

- **Festive looks — the THIRD exception (owner's approved mockup, 2026-12-31,
  FESTIVE).** Chinese New Year (red and gold) and Hari Raya (emerald and gold)
  on the home hero and `/deals`, only while ticked in the console
  (`src/config/seasons.js`): swaying lanterns or ketupat, twinkling bursts,
  curved edges and arched cards, gold gradient buttons, plus one decorative
  script font per season (Chinese greeting / "Selamat Hari Raya").
  `prefers-reduced-motion` stops the motion. All of it lives in
  `src/components/season/`; do not borrow it for everyday screens.

## Type
- **Display / headlines:** `'Bebas Neue', sans-serif` — uppercase, tight
  line-height (0.92–1.0), letter-spacing ~0.02em. Hero h1 `clamp(38px,10vw,96px)`.
  Section h2 `clamp(22px,3vw,44px)`.
- **Body / UI:** `'Outfit', sans-serif`. Card/detail bodies may use
  `system-ui, sans-serif` (CarCard, CarDetailPage) — keep per-surface consistency.
- **Roles:** eyebrow 10–11px / 700 / uppercase / letter-spacing 0.12–0.18em;
  body 13–15px / 400–500; label 13px / 600; price (card) 20px / 800.

## Color
Light surfaces (marketplace pages including the hero GROUND — see the fold rules
below for the two dark objects on it — and car detail on the marketplace):
- Page bg `#F7F6F2`; alt section bg `#F2F0EC` / `#EDEAE3` / `#EDE9E3`
- Hero ramp `#FFFFFF → #FAF9F6 → #F7F6F2` (lands on the page bg, so the fold and
  the body below are one surface with no seam to patch)
- Card `#ffffff`; card-2 `#F0EEE8`
- Text: primary `#111827`, secondary `#4b5563`, muted `#6b7280`, faint `#9ca3af`
- Border: `rgba(0,0,0,0.06)` hairline → `rgba(0,0,0,0.12)` input
- Price-band text on light: below `#15803d`, fair `#1d4ed8`, above `#b45309`
  (the light/saturated `#4ade80`/`#93c5fd`/`#fbbf24` are DARK-theme only — they
  read as near-white on light. This bit twice.)

### The marketplace fold: light ground, two dark objects, ONE dark hex
The hero GROUND is light. It was a near-black block over a light body, and that
is a SaaS/gaming convention, not a car one — every marketplace a Malaysian buyer
already uses is light, and listing photos are shot on light backgrounds. So the
ground, the headline band, the trust strip and the quick-filter chips are light.

Dark belongs to ONE thing: the masthead — announcement bar (`#15171c`, one step
off) + `MarketplaceHeader`, both on **`#0f1115`**. Everything below the masthead
is light, the hero's own controls included.

`#0f1115` is also the page's INK — the hero headline, the mega-menu link titles,
the wordmark — so the bar is the brand black rather than an invented colour.
Charcoal `#2B323D` was tried in between and rejected: on a light page a grey bar
reads as washed rather than as deliberate chrome. The bar could go back to
near-black precisely BECAUSE it is now the only dark surface — while the hero
controls were also dark, the two had to colour-match and near-black was too
heavy at control scale, which is what forced the grey. One dark object has no
such constraint.

**Dark was tried in the hero three times and reverted three times** — a filled
panel behind the search controls, then near-black controls, then charcoal
controls. Every version turned the hero into a dark band sitting in a light
page, whatever the hex or the size. Do not try a fourth. The search bar earns
attention by being the one **inset** field on the surface (`#F4F3EF`, the same
value as the header's `.mh-search-field`), not by being a dark object.

**Dark the CONTROLS, never a panel behind them.** Wrapping those controls in a
filled dark card was tried and reverted: at that size a filled rectangle is
perceived as a background, so the hero read as a dark SECTION bolted into a
light page — the stacked-band problem this file exists to prevent. A dark
control on a light ground reads as an object; a dark slab reads as a surface.
The size at which one becomes the other is roughly "bigger than the thing you
click", so keep dark fills at control scale.

Rules that follow:
- A new dark element in the fold uses `#0f1115` or it does not get to be dark.
  `#15171c` is the only other value on the dark ramp (announcement cap, the
  mega-menu promo card's gradient top).
- A control keeps the palette of its CONTAINER, not the one it was written in.
  Moving a control between the masthead and the hero means restyling it, and
  that has bitten in both directions.
- A `<select>` inside the masthead needs explicit `<option>` backgrounds
  (`#15171c`) or the dropdown LIST renders the browser's light default and
  flashes white when opened.
- A text `input` on a dark control needs an explicit `::placeholder` colour for
  the same reason.
- Header dropdown panels (mega menu, sign-in menu) stay LIGHT — they are
  floating overlays with their own shadow, which is the standard pattern and
  reads correctly off a dark bar. The mobile sheet does NOT: it is full-bleed
  and part of the bar, so it is `#0f1115`.

Dark surfaces (masthead, hero search console, lightbox, modals over the
marketplace, dark car detail on subdomains):
- Bg `#08090f` / `#0d1117`; text `#ffffff`, secondary `rgba(255,255,255,0.45)`,
  muted `rgba(255,255,255,0.35)`; border `rgba(255,255,255,0.07)`→`0.12`

Accent (both): `#dc2626`, hover `#b91c1c`; soft fills `rgba(220,38,38,0.06–0.12)`.

**Crimson (owner, 2026-11-16, "Glossy Crimson" swatch): ONE flat gradient, the same
everywhere.** `--xd-crimson` in `src/index.css` (`#ff4f63 -> #de1c3e -> #ac082d`, 120deg).
Use the classes, never a new gradient: `.xd-crimson-fill` on a main red button,
`.xd-crimson-text` on a price. No shine, no glow, no lighter/darker copies per surface
(owner: "do not make other darker and other lighter"). Where: card prices, Get Started,
Find Cars, See all, Book a Viewing, the agent sign-up button. Selected chips stay INK.

## Spacing
Use this scale (px): **4, 6, 8, 10, 12, 16, 20, 24, 28, 32, 40, 48, 72**.
Section vertical rhythm ~72px desktop / ~48px mobile.

## Layout / grid
- **Container:** `max-width: 1360px; margin: 0 auto`.
- **Horizontal gutter (one token everywhere):** `clamp(20px, 4vw, 48px)`.
  Header, hero, trust strip, brand strip, body-type strip, and the cars wrap all
  share it so every section's left/right edge lines up. Do not reintroduce
  per-section gutters (20/24/36/60) — that misalignment is the "clanky" look.
- **Card grid = `.sc-grid` (src/index.css), the ONE grid for car cards, and ONE card,
  `ShowroomCard` (2026-11-16).** Columns of at least 240px, 20px gap; a phone gets two
  per row, 12px gap. The card sizes its text off its own width (container queries), so
  it reads the same in a 4-wide grid and a 2-wide phone row. Never add a second card
  component or a per-page grid.

## Elevation / radius
- Resting card shadow `0 1px 3px rgba(15,23,42,0.08), 0 1px 2px rgba(15,23,42,0.05)`
- Hover `0 12px 32px rgba(15,23,42,0.14)`, lift `translateY(-3px)`
- Radius: cards 16, buttons/inputs 10, filter chips / segments 6–8, badges /
  tags 4. **No pill (fully rounded) shapes on anything that holds text** — the
  soft red-tinted pill (red 8% fill + red border + red text) was on every chip,
  tag and badge and is the most generic look this surface had. Circles stay for
  icon-only buttons, avatars and status dots.
- Selected state (filter chip, segment, tab) = INK fill (`#0f1115` on light,
  `#fff` on dark) with inverse text. Red is the primary action; a selected
  filter is not one.
- Removable active-filter tags are neutral (`#ECEAE4` fill, `#111827` text,
  muted ×), never red.
- Status ("Available", warranty) = a 6px dot in the status colour + text, no
  bubble behind it.
- Overlays on photos (photo count, discount) are solid dark at 0.78 alpha, no
  `backdrop-filter` blur — that is the glassmorphism rule above.

## Motion
- Transitions 0.15–0.25s ease. Hover = subtle lift + shadow + accent border.
- No looping ambient animation as decoration.

## Breakpoints
480 / 520 (card compact) / 600 / 640 / 720 (header mobile) / 768 / 900 (hero
two-col) / 1024 (filter sidebar). Touch targets ≥ 40px. Verify at 375px.

A drop-down or tip pinned to one side of its button takes `ref={keepOnScreen}` (`src/utils/keepOnScreen.js`), or it
runs off a narrow phone. `components/popups/PopupPanel` already stays on screen by itself.

## Nav state
Active nav underline (`#dc2626`) shows ONLY on the exact route — e.g. Showroom
is active on `/showroom`, not on `/marketplace`. Don't broaden the active match.

## Find me page (FINDME-4, 2026-12-20)
`/find-me` and `/find-me/:id` (src/pages/findme/, styles in `findme.css`). Owner: "Use our design
layouts and themes. The whole page." So the look is the marketplace home's
(`src/components/marketplace/home.css`), the layout is the owner's reference screen.
- Headline: Bebas Neue, upright, ink `#0f1115`, second line red (as `.hh-h1`). Everything else Outfit.
  Section titles Outfit 600 with the short red underline (as `.hm-head h2.hm-ul`); "Lihat semua"
  muted with a red arrow (as `.hm-all`). Form questions also Bebas.
- No italics anywhere on the site (owner, 2026-12-29). The logo wordmark is the only slanted lettering.
- **Redesign 2026-12-26 (owner: "made to be in mobile only... redesign the whole page, make it
  look cleaner, more premium, but keep the white theme").** This replaces the 20 Dec sketch
  layout, its cream ground and smudges, and the boxes that ran off the screen edge.
  - White ground; 1px `#e6e7ea` hairlines and space carry the structure. Cards radius 18, a soft
    shadow only on hover. Main button = the home page's red button (`.hh-cta`).
  - Phone: one column (headline, New | Used, requests, steps, questions). From 900px: 1160px
    page, hero in two columns (action left, "How it works" panel right), request cards two to a
    row, questions beside their title. Never one narrow column on desktop.
  - An empty new / used section is one card with that kind's button.
  - Still no tints, no badges, no pills, no car picture in the hero, no search box, no dark
    strip. Red only on the headline's second line and the Kereta baharu button. "Saya ada" /
    "Lihat" stay underlined links. On a phone a request card is only the photo, name and year.
- Words: the buyer NAMES a car and sellers who have it contact them. Never "pilih kereta":
  there is nothing to choose from on this page.
- Form = one question per screen, big tap cards, a tap moves on (no Next) except free-text answers.

