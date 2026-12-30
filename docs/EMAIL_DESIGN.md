# Drevo email design (owner, 2026-12-13: "keep that design from now on")

Every email Drevo sends uses this one look. Resend-style dark, with a matte-gloss picture at the top:
a red squircle tile with a chrome Drevo "D", fine grain and a soft glow. Reference emails:
`email-templates/confirm-signup.html` and `email-templates/reset-password.html`.
Screenshots (sample data): `docs/mockups/email/confirm-signup-phone.jpg`, `reset-password-phone.jpg`.

When converting an email: keep its WORDS and its variables, swap its markup for the skeleton below, fill the
slots, and check it against the list at the end. Do not invent a new layout, colour or component for one email.
If something does not fit, add a component HERE first, then use it.

---

## 1. Rules that keep it working in every email app

1. **Tables + inline styles only.** No `<style>` block, no classes, no CSS variables, no flexbox/grid. Gmail
   and Outlook strip or ignore them.
2. **Effects live in the picture, never in code.** Grain, glow, gradients and the chrome tile are baked into
   `public/email/hero.jpg`. Code gradients, `background-image` and `filter` are stripped by Outlook and some Gmail apps.
3. **Everything readable with pictures blocked.** The card is a solid colour; the hero has `alt=""` (decoration),
   the logo has `alt="Drevo"`. With images off the email is still complete.
4. **Pictures load from drevo.my only** (`https://drevo.my/...`). Never from a preview URL, Supabase storage
   or another site. A new picture goes in `public/email/` and must be in a PRODUCTION release before any
   template that uses it is pasted or deployed.
5. **One column, max 480px wide.** It is read on phones first.
6. **Red appears twice: the logo and the hero tile.** No red text, red button or red border in the body. One
   white button per email.
7. **Stay under ~100 KB of HTML** (Gmail cuts the email off at 102 KB with "[Message clipped]").
8. **Words follow `docs/VOICE.md`:** plain, short, answer first. Never promise what the platform does not check
   (no "verified", "inspected", "guaranteed" unless a check really exists). Numbers only from real data.

---

## 2. Tokens

| Token | Value | Used for |
|---|---|---|
| Page | `#000000` | `<body>` and the outer table |
| Card | `#0a0a0a` | the card cell (same colour the hero fades into) |
| Border / divider | `#1f1f1f` | card border (1px), divider line inside the card |
| Heading | `#fafafa` | `<h1>`, highlighted words inside body text (e.g. the email address) |
| Emphasis | `#e4e4e7` | small bold heading of the note block |
| Body | `#a1a1aa` | intro paragraph, backup link |
| Muted | `#71717a` | label, link note, note body |
| Faint | `#52525b` | "Button not working?" line, footer reason |
| Faintest | `#3f3f46` | footer brand line |
| Button | bg `#fafafa`, text `#0a0a0a` | the one button |

| Font | Stack |
|---|---|
| SANS | `-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif` |
| MONO | `ui-monospace,SFMono-Regular,Menlo,Consolas,monospace` |

No web fonts (most email apps refuse them, Outlook falls back to Times).

| Element | Size / weight / spacing |
|---|---|
| Label | MONO 11px, `letter-spacing:0.12em`, UPPERCASE, Muted, margin-bottom 14px |
| Title `<h1>` | SANS 28px / 1.15, weight 600, `letter-spacing:-0.02em`, Heading, margin-bottom 14px |
| Intro | SANS 15px / 1.65, Body, margin-bottom 28px |
| Button | SANS 14px 600, padding 13px 24px, radius 12px, ends with ` &rarr;` |
| Link note | SANS 13px / 1.6, Muted, 16px under the button |
| Note heading / body | SANS 13px 600 Emphasis / SANS 13px 1.6 Muted |
| Backup link | MONO 12px / 1.6, Body, underlined, `word-break:break-all` |
| Footer reason | SANS 12px / 1.6, Faint |
| Footer brand | MONO 11px, `letter-spacing:0.04em`, Faintest: `DREVO.MY · USED CARS, MALAYSIA` |
| Card | radius 16px, border 1px Border, padding 0; content padding `4px 32px 32px`, centred |
| Outer | page padding `48px 16px 40px`; logo 96x17 centred, 28px above the card |

---

## 3. Layout (top to bottom)

```
 page #000
   Drevo logo (red wordmark, 96x17, centred)
   ┌ card #0a0a0a, 1px #1f1f1f, radius 16 ────────────┐
   │ HERO picture (full card width, fades into card)  │
   │            LABEL (mono, uppercase)               │
   │                 Title (h1)                       │
   │        Intro, 1-3 short sentences                │
   │            [ Button text → ]                     │
   │          link note (expiry / once)               │
   │ ──────────── divider ─────────────               │
   │            Note heading                          │
   │   note body (safety: "didn't ask for this?")     │
   │     Button not working? Paste this...            │
   │          backup link (mono)                      │
   └──────────────────────────────────────────────────┘
   footer reason (why you got this [+ unsubscribe])
   DREVO.MY · USED CARS, MALAYSIA
```

Everything in the card is centred. Optional blocks: link note, note block, backup link (only when there is a button
link), list rows (section 5) between intro and button.

---

## 4. The skeleton (copy this, fill the `[[SLOTS]]`)

`[[LINK]]` is the button URL: `{{ .ConfirmationURL }}` in Supabase templates, a `${...}` value in edge functions.
`[[PREHEADER]]` is the grey preview line the inbox shows next to the subject (one sentence, not repeated in the body).

```html
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>[[TITLE]]</title></head>
<body style="margin:0;padding:0;background:#000000;-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#000000;">[[PREHEADER]]</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#000000;">
<tr><td align="center" style="padding:48px 16px 40px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
    <tr><td align="center" style="padding:0 4px 28px;">
      <img src="https://drevo.my/drevo-logo-white.png" width="96" height="17" alt="Drevo" style="display:block;margin:0 auto;border:0;width:96px;height:17px;">
    </td></tr>
    <tr><td style="background:#0a0a0a;border:1px solid #1f1f1f;border-radius:16px;padding:0;">
      <img src="https://drevo.my/email/hero.jpg" width="478" alt="" style="display:block;border:0;width:100%;max-width:478px;height:auto;border-radius:15px 15px 0 0;">
      <div style="padding:4px 32px 32px;text-align:center;">
      <p style="margin:0 0 14px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:#71717a;">[[LABEL]]</p>
      <h1 style="margin:0 0 14px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;font-size:28px;line-height:1.15;font-weight:600;letter-spacing:-0.02em;color:#fafafa;">[[TITLE]]</h1>
      <p style="margin:0 0 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.65;color:#a1a1aa;">[[INTRO]]</p>
      <!-- optional: list rows (section 5) go here -->
      <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>
        <td style="border-radius:12px;background:#fafafa;box-shadow:0 1px 0 rgba(255,255,255,.4) inset;">
          <a href="[[LINK]]" target="_blank" style="display:inline-block;padding:13px 24px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;color:#0a0a0a;text-decoration:none;border-radius:12px;">[[BUTTON]] &rarr;</a>
        </td></tr></table>
      <p style="margin:16px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:#71717a;">[[LINK_NOTE]]</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:32px 0 0;">
        <tr><td style="border-top:1px solid #1f1f1f;padding:24px 0 0;">
          <p style="margin:0 0 6px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;font-size:13px;font-weight:600;color:#e4e4e7;">[[NOTE_TITLE]]</p>
          <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:#71717a;">[[NOTE_BODY]]</p>
        </td></tr>
        <tr><td style="padding:20px 0 0;">
          <p style="margin:0 0 8px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;font-size:12px;color:#52525b;">Button not working? Paste this into your browser:</p>
          <p style="margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;line-height:1.6;word-break:break-all;"><a href="[[LINK]]" style="color:#a1a1aa;text-decoration:underline;">[[LINK]]</a></p>
        </td></tr>
      </table>
      </div>
    </td></tr>
    <tr><td style="padding:24px 4px 0;text-align:center;">
      <p style="margin:0 0 6px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#52525b;">[[FOOTER_REASON]]</p>
      <p style="margin:0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;letter-spacing:0.04em;color:#3f3f46;"><a href="https://drevo.my" style="color:#52525b;text-decoration:none;">DREVO.MY</a> &middot; USED CARS, MALAYSIA</p>
    </td></tr>
  </table>
</td></tr></table>
</body></html>
```

### Slot rules

| Slot | Rule | Example |
|---|---|---|
| LABEL | 2-3 words, what kind of email | `Password reset`, `New message`, `Price alert` |
| TITLE | Under ~32 characters, says the action or the news | `Set a new password` |
| INTRO | 1-3 short sentences. Highlight the one key value with `<span style="color:#fafafa;">...</span>` (email, car name, seller name) | "Someone asked to reset the password for {email}." |
| BUTTON | 2-3 words, a verb, no "click here" | `Confirm email`, `Open the chat` |
| LINK_NOTE | Only if true: expiry or one-time use. Delete the `<p>` otherwise | `This link works for 1 hour, and only once.` |
| NOTE_TITLE / NOTE_BODY | The "not you?" safety note for account emails; for alerts, what to do if it is unwanted. Delete the whole `<tr>` if not needed | "Didn't ask for this?" |
| Backup link | Keep for every account/sign-in email; may be dropped for alerts whose button is a plain page link | |
| FOOTER_REASON | Why they got it. Opt-in emails MUST end with an unsubscribe link (section 6) | "You got this because someone signed up for Drevo with this email." |
| PREHEADER | One sentence that adds to the subject | "The link works for 1 hour." |

Escape every value that comes from a user (names, car titles, message previews) before it goes into the HTML.

---

## 5. Components for emails with a list (alerts, lead digests)

Place between INTRO and the button. Rows are left-aligned inside a full-width table, so the centred layout keeps
a clean list. Max 5 rows; more goes behind the button ("See all 12").

**Text row** (seller lead digest, chat reply preview):

```html
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;text-align:left;">
  <tr><td style="padding:14px 0;border-top:1px solid #1f1f1f;">
    <p style="margin:0 0 4px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#71717a;">[[ROW_LABEL]] &middot; [[ROW_TIME]]</p>
    <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;font-size:14px;line-height:1.55;color:#e4e4e7;">[[ROW_TEXT]]</p>
  </td></tr>
  <!-- repeat <tr> per row; the last row also gets border-bottom:1px solid #1f1f1f -->
</table>
```

**Car row** (price alerts): photo 72x54, radius 8, name + price.

```html
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;text-align:left;">
  <tr><td style="padding:12px 0;border-top:1px solid #1f1f1f;">
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
      <td width="72" style="padding-right:14px;vertical-align:middle;"><img src="[[PHOTO]]" width="72" height="54" alt="" style="display:block;border:0;width:72px;height:54px;object-fit:cover;border-radius:8px;background:#1f1f1f;"></td>
      <td style="vertical-align:middle;">
        <a href="[[CAR_LINK]]" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;color:#fafafa;text-decoration:none;">[[CAR_NAME]]</a>
        <p style="margin:4px 0 0;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;color:#a1a1aa;">[[PRICE]] &middot; [[MILEAGE]] &middot; [[STATE]]</p>
      </td>
    </tr></table>
  </td></tr>
</table>
```

Price stays grey, not red (rule 6). A missing value is left out with its `&middot;`, never shown as "null" or "0 km".

---

## 6. Footer for opt-in emails (alerts, digests, reminders)

Every email a person can turn off ends the footer reason with a working one-tap unsubscribe link
(the existing `email_unsubscribe` / `price_alert_unsubscribe` tokens). Same style, underlined:

```html
You got this because you saved a search on Drevo. <a href="[[UNSUB_URL]]" style="color:#71717a;text-decoration:underline;">Turn these emails off</a>.
```

Account emails (confirm, reset, invite, change email) have no unsubscribe: they are sent once, on request.

---

## 7. The hero picture

- File: `public/email/hero.jpg` (960x456 JPEG, quality 93, ~56 KB), shown at 478px wide.
  URL: `https://drevo.my/email/hero.jpg`.
- Source: `tools/email-hero/hero.html`. Render: `node tools/email-hero/render.cjs` from the repo root (Playwright).
  Never edit the JPEG by hand; change the HTML and re-render.
- What is in it (480x228 CSS px, rendered at 2x):
  - background `#0a0a0a`; white glow from the top (`radial-gradient(60% 70% at 50% 0%, rgba(255,255,255,.09) ...)`);
    red glow behind the tile (`radial-gradient(28% 46% at 50% 47%, rgba(220,38,38,.22) ...)`)
  - grain: SVG `feTurbulence` fractalNoise, baseFrequency 1.1, 3 octaves, greyscale, opacity .085
  - tile: 112px squircle (superellipse n=5), red gradient `#f2423a → #e8221c → #b30f0c → #7d0807` (top-left to
    bottom-right), top sheen white .17 fading out by 45%, rim stroke (white .55 top to black .45 bottom), its own
    grain at .13, drop shadows `0 22px 26px rgba(0,0,0,.75)` + `0 6px 10px rgba(0,0,0,.55)`
  - mark: the Split D paths from `public/drevo-mark.svg`, filled with a chrome gradient
    (`#fff → #e4e4e6 → #8a8a8e → #55555a → #9a9a9e → #f4f4f5 → #b8b8bc`), thin white edge, dark red shadow under it
  - bottom 70px fades to `#0a0a0a`, so the picture melts into the card
- ONE hero for every email (the label + title tell them apart). A new logo = re-trace the paths here too.
- If it changes, give it a NEW file name (`hero-2.jpg`) and update the templates: email apps cache pictures, and
  emails already sent keep pointing at the old address.

---

## 8. Supabase auth templates

Paste in Supabase Dashboard -> Authentication -> Email Templates (needs a computer; mobile cannot paste the whole code).
The repo file starts with a comment block saying where it goes and the subject; paste only what is below it.

| Template | Subject | Variables it may use | Repo file | Status |
|---|---|---|---|---|
| Confirm signup | Confirm your Drevo email | `{{ .ConfirmationURL }}` `{{ .Email }}` `{{ .TokenHash }}` `{{ .SiteURL }}` | `email-templates/confirm-signup.html` | Live in Supabase (pasted 2026-12-13) |
| Reset Password | Reset your Drevo password | same | `email-templates/reset-password.html` | Live in Supabase (pasted 2026-12-13) |
| Invite user | - | - | - | Not used: staff invites and salesman setup emails are sent by the `invites` / `create-salesman` edge functions through Resend (section 9). Leave as is |
| Magic Link | Your Drevo sign-in link | `{{ .ConfirmationURL }}` `{{ .Email }}` | `email-templates/magic-link.html` | Live in Supabase (pasted 2026-12-13; `signInWithOtp`: LoginPage, BuyerAuthPage) |
| Change Email Address | - | - | - | Not used since the chat email prompt saves `profiles.notify_email` instead of changing the login email (`BuyerEmailPrompt.jsx`). Leave as is |
| Reauthentication | - | - | - | Not used (nothing calls it). Leave as is |

A code email (`{{ .Token }}`) shows the code in place of the button: MONO 32px, `letter-spacing:0.3em`, Heading
colour, centred, no link. LINK_NOTE says how long it works.

Links still point at `<project>.supabase.co` until AUTH-EMAIL-1 (TODO.md) moves them to drevo.my.

---

## 9. Emails sent by edge functions

These build their HTML inside the function. Converting them = the same skeleton, ideally from ONE shared helper
(`supabase/functions/_shared/emailLayout.ts`, not built yet) so the look cannot drift between functions. Follow the
edge-function rule in CLAUDE.md: diff the deployed source before every redeploy.

| Function | Sends | From | Status |
|---|---|---|---|
| `notify-chat-unread` | Buyer: a seller replied | `Drevo <alerts@drevo.my>` | Old light look |
| `notify-seller-unread` | Seller: leads waiting (text rows) | `DrevoOS <alerts@drevo.my>` | Old light look |
| `notify-price-alerts` | Buyer: new cars match a saved search (car rows) | `Drevo Alerts <alerts@drevo.my>` | Old light look |
| `notify-saved-sold` | Buyer: a saved car has sold (car rows of similar cars) | `Drevo Alerts <alerts@drevo.my>` | This design (queued, not deployed) |
| `send-signup-reminder` | Seller who stopped signing up | `RESEND_FROM_EMAIL` | Old look |
| `create-salesman` | Seller account setup link | `RESEND_FROM_EMAIL`, dealer brand name | Old look |
| `invites` | Staff invite | `RESEND_FROM_EMAIL`, dealership name | Old look |
| `send-document` | A dealer's issued document to its buyer | `RESEND_FROM_EMAIL`, dealership name | Old look. OPEN: Drevo hero or the dealer's own branding? Owner to decide before converting |

Rules that already exist and stay: `notify-chat-unread` quotes `body_ai`, never `body`, and gives unverified
addresses a content-free email; `notify-seller-unread` sends the notification TITLE only. Read the comment at the
top of each function before touching it.

---

## 10. How to convert one email (the routine)

1. Get the current code: the owner pastes a Supabase template in chat; for an edge function, read the repo file AND
   `get_edge_function` (they drift).
2. Keep what it does: every `{{ .Variable }}`, link, code and rule. Only the look and the words change. Words follow
   `docs/VOICE.md`: short, plain, no invented promises (the first draft said "no account is created", which was false).
3. Copy the section 4 skeleton and fill the slots. Need something it lacks (a code, a list)? Use section 5, or the
   code variant in section 8. Never a new colour or component.
4. Screenshots: `node tools/email-hero/shot.cjs <file.html> <scratchpad dir>` (phone 375 + desktop 1280, sample data,
   pictures from `public/`). It warns about an unfilled variable or a picture that did not load. Look at both, then
   send them with SendUserFile and say the data is sample data. Iterate until the owner approves.
5. Save to `email-templates/<name>.html` with the header comment the two existing files have (where to paste,
   subject, variables, "paste only after the hero is live"). Copy the approved phone shot to `docs/mockups/email/`
   as a JPEG (~75 KB, not the PNG).
6. Update the section 8 / 9 table, commit, merge `origin/staging` and push `HEAD:staging` (never force).

---

## 11. Before an email counts as done

- [ ] Built from the skeleton; no new colours, fonts or components outside this file
- [ ] Phone (375px) and desktop screenshots sent to the owner (sample data, said so)
- [ ] A real test send arrives in Gmail (app + web), sender @drevo.my, not in Spam
- [ ] Pictures show; with pictures blocked the email still reads fine
- [ ] Every link opens the right page on drevo.my; the backup link matches the button
- [ ] HTML under ~100 KB; no `<style>`, no CSS variables
- [ ] User values escaped; opt-in emails have a working unsubscribe link
- [ ] The section 8 / 9 table updated
