export const color = {
  appBg:     '#F7F8FA',
  surface:   '#FFFFFF',
  ink:       '#0F172A',
  accent:    '#DC2626',
  textMuted: '#9AA1AD',
};

// Public storefront (dealer subdomain) dark theme — single source for the dark
// surfaces so storefront components don't hardcode hexes. Mirrors DESIGN.md.
export const storefront = {
  pageBg:       '#08090f',
  surface:      '#0d1117',
  surface2:     'rgba(255,255,255,0.04)',
  text:         '#f3f4f6',
  textSec:      'rgba(255,255,255,0.60)',
  textMuted:    'rgba(255,255,255,0.40)',
  border:       'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.14)',
  line:         'rgba(255,255,255,0.06)',
  accent:       '#dc2626',
  win:          '#4ade80',
};
// ── Salesman panel (dark) ───────────────────────────────────────────────────
// Single source for the dark salesman surfaces (Salesman Lite / Premium /
// dealer-linked panel). Three themes exist in this app and must never be mixed:
//   `color`      → dealer dashboard (LIGHT)
//   `storefront` → public dealer subdomain (dark, marketing)
//   `panel`      → salesman working panel (dark, dense, data-heavy)  ← this one
//
// Text is FOUR roles only. If something seems to need a fifth grey, that's a
// hierarchy smell — fold it into the nearest role instead of adding a hex.
export const panel = {
  // Surfaces
  bg:            'var(--sp-canvas,#080a12)',
  surface:       'var(--sp-card,#0d1117)',
  surfaceRaised: 'var(--sp-raised,#161b22)',
  fillSubtle:    'rgba(255,255,255,0.02)',
  fill:          'rgba(255,255,255,0.04)',
  fillStrong:    'rgba(255,255,255,0.06)',

  // Lines — three weights, not the seven that were in use
  line:         'rgba(255,255,255,0.05)',  // row dividers inside a card
  border:       'rgba(255,255,255,0.07)',  // card edge
  borderStrong: 'rgba(255,255,255,0.12)',  // inputs, focused controls

  // Text — four roles, brightest to faintest
  text:      'var(--sp-text,#f1f5f9)',  // values, names, headings
  textSec:   'var(--sp-sec,#94a3b8)',  // supporting sentences
  textMuted: 'var(--sp-muted,#64748b)',  // eyebrows, labels, meta
  textDim:   'var(--sp-dim,#475569)',  // disabled / placeholder only

  // Brand + state. The base hex is for FILLS, bars and icons; the `*Text`
  // variant is the lighter tint that stays legible as TEXT on a dark surface.
  accent:      'var(--sp-accent,#dc2626)',
  danger:      '#ef4444',
  dangerText:  '#f87171',
  success:     '#22c55e',
  successText: '#4ade80',
  info:        'var(--sp-accent,#3b82f6)',
  infoText:    'var(--sp-accent-text,#60a5fa)',
  // One step brighter than infoText — an intentional second tier for
  // escalating emphasis (e.g. a higher listing-price band), not a general
  // color. Never use this as a plain "info" text color.
  infoTextHi:  'var(--sp-accent-text,#93c5fd)',
  warn:        '#eab308',
  warnText:    '#fbbf24',
  // "Cooling off" — a lead going quiet or a follow-up going overdue. A third
  // state distinct from warn (reserved/pending) and danger (lost/rejected);
  // don't reuse this for a generic warning.
  stale:       '#fb923c',
  onAccent:    '#ffffff',
};

// "Premium dark" (SIMPLE-2, 2026-10-25): the refined panel palette, adopted one
// Premium tab at a time (Dashboard first). How it was chosen:
//  - Near-black with a faint cool cast, never #000 (Linear / Raycast canvases
//    sit at #08090a / #07080a; pure black makes shadows and edges vanish).
//  - Depth by TONE, not borders or shadows (Material dark theme): each layer
//    up is a lighter grey, so cards need no outline at all.
//  - One brand colour, Drevo red, for fills only. Its partner is mint, red's
//    complement on the wheel, desaturated (~300 tone) so it reads as "up" and
//    never competes with red. Nothing else is coloured: no blue, purple, amber.
//  - Text greys all pass 4.5:1 on `card`, the faintest included.
// Surfaces, text and accent are CSS variables with these values as fallbacks, so Seller Pro
// can warm them (theme/proSkin.css). Never add alpha by joining strings: use withAlpha().
export const premiumDark = {
  canvas:  'var(--sp-canvas,#08090c)',
  card:    'var(--sp-card,#111318)',   // layer 1: every card
  raised:  'var(--sp-raised,#181b21)', // layer 2: rows, chips, inputs inside a card
  hover:   'var(--sp-hover,#1f232a)',
  hero:    'var(--sp-hero,#1a1114)',                 // the greeting card: red at ~6% over card
  line:    'rgba(255,255,255,0.06)',  // the one divider weight
  text:    'var(--sp-text,#f2f4f7)',
  textSec: 'var(--sp-sec,#a3a9b5)',
  textMuted: 'var(--sp-muted,#848b98)',
  accent:  'var(--sp-accent,#dc2626)', // fills: Share, the goal bar, today's day
  accentText: '#f87171',              // red as TEXT on dark (missed booking)
  up:      '#6ee7b7',                 // "+3 today", the only green
  onAccent: '#ffffff',
  // The traffic chart's three lines, told apart by LIGHTNESS as well as hue
  // (views brightest, visits mid grey, taps the mint), so no blue or purple.
  chart:   { views: '#e4e7ec', visits: '#7d8596', taps: '#6ee7b7' },
  radius:  { card: 22, row: 14, pill: 999 },
};

// The dealer dashboard's take on premiumDark (owner, 2026-11-09: "reference
// salesman premium, use that style but light"). Same rules, light surface:
// depth by SHADOW (white cards floating on a light grey page, grey rows inside a card), no
// borders on cards, no tinted background with a matching solid border, red for
// FILLS (and a dot / urgent count), one green (up) used as text only.
// Rolled out one tab at a time (Overview first); do not mix it with the old
// bordered cards inside one tab.
export const premiumLight = {
  // Owner, 2026-11-09: white blocks FLOAT on a soft shadow, no border. The
  // cards are plain white (a tint rising from the bottom was tried in red, then
  // slate, and dropped: "revert to just white"); the COLOUR is the page behind
  // them, `canvas`. One setting; DashboardPage paints body with it.
  canvas:  '#eef0f4',                 // cool light grey
  card:    '#ffffff',                 // layer 1: every card (always with `shadow`)
  cardBg:  '#ffffff',
  // Owner, 2026-11-09: "not enough, use darker shade" (was 0.05 / 0.07).
  shadow:  '0 2px 4px rgba(17,24,39,0.08), 0 10px 28px rgba(17,24,39,0.16)',
  shadowHover: '0 3px 6px rgba(17,24,39,0.10), 0 14px 36px rgba(17,24,39,0.22)',
  raised:  '#f5f6f8',                 // layer 2: rows, chips, icon wells inside a card
  hover:   '#eceef1',
  line:    'rgba(17,24,39,0.06)',     // the one divider weight (inside a card only)
  text:    '#111827',
  textSec: '#4b5563',
  textMuted: '#6b7280',
  accent:  '#dc2626',                 // fills: primary buttons, the revenue line, urgent dots
  accentText: '#b91c1c',              // red as TEXT (a fall, an urgent count)
  up:      '#047857',                 // the only green, as text ("+12%", "Online")
  onAccent: '#ffffff',
  // Charts: told apart by lightness, not hue (no blue / purple / amber).
  ramp:    ['#111827', '#4b5563', '#9ca3af', '#d1d5db', '#e5e7eb', '#f3f4f6'],
  radius:  { card: 20, row: 12, pill: 999 },
};

// Pipeline-stage hues for the dark panel. Colour-codes a lead row by where it
// sits in the funnel. TODO: SalesmanLite's own STAGE_COLOR map (pill bg/border/
// text for the leads board) still lives inline — fold it in here on the leads
// pass so "won green" is defined once.
export const panelStageHue = {
  new:            '#3b82f6',
  contacted:      '#eab308',
  viewing_booked: '#a78bfa',
  test_drive:     '#34d399',
  negotiating:    '#fb923c',
  deposit_taken:  '#22c55e',
  won:            '#22c55e',
  closed_won:     '#22c55e',
  lost:           '#6b7280',
  closed_lost:    '#6b7280',
  fallback:       '#94a3b8',
};

// Type scale for the dark panel. Eight steps, down from the fifteen that were
// in use (9 / 9.5 / 10 / 10.5 / 11 / 12 ... were all live at once — sizes a
// reader cannot tell apart are not hierarchy levels, they're noise).
// Weight is the scarce signal: body stays `normal`, only labels go `semibold`
// and only numbers/headings go `bold`. Nothing is heavier than 700.
export const panelType = {
  size: {
    xs:     10,  // eyebrow / uppercase label / badge
    sm:     11,  // meta, secondary line
    base:   13,  // body, names
    lg:     16,  // inputs, emphasis body
    xl:     20,  // card headline
    stat:   22,  // KPI number
    statLg: 26,  // hero KPI number
    hero:   30,  // the one headline number on the page
  },
  weight: { normal: 400, medium: 500, semibold: 600, bold: 700 },
  track:  { tight: '-0.03em', label: '0.08em' },
};

export const panelRadius = { sm: 6, md: 8, lg: 14, pill: 99 };

// rgba() from a token hex + alpha, so tinted fills stay tied to their token
// instead of being re-typed as a raw rgba() literal that nothing can find.
// withAlpha(panel.danger, 0.12) -> 'rgba(239, 68, 68, 0.12)'
export const withAlpha = (hex, a) => {
  if (String(hex).startsWith('var(')) return `color-mix(in srgb, ${hex} ${Math.round(a * 100)}%, transparent)`;
  const h = String(hex).replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

export const border = {
  default: '1px solid #EAECF0',
  strong:  '1px solid #D1D5DB',
};
export const radius = { md: 7, lg: 12 };
export const font = {
  family: "system-ui, sans-serif",
  size: { xs: 10, sm: 13, base: 14, lg: 15, xl: 20, '2xl': 26, '3xl': 34 },
  weight: { regular: 400, medium: 500, semibold: 600, bold: 700 },
};
export const stageColors = {
  Negotiating:   { bg: '#FEF9EC', text: '#92400E', bar: '#F59E0B' },
  'Test Drive':  { bg: '#EFF6FF', text: '#1E40AF', bar: '#3B82F6' },
  'Deposit Paid':{ bg: '#F0FDF4', text: '#065F46', bar: '#10B981' },
  Enquiry:       { bg: '#F8FAFC', text: '#475569', bar: '#94A3B8' },
};
export const activityDot = {
  enquiry:  '#DC2626',
  listing:  '#10B981',
  booking:  '#3B82F6',
  alert:    '#F59E0B',
  closed:   '#10B981',
};
