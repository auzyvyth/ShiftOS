# Brief: Loan check 30 s (BM), RM30 test ad (draft, waiting for the owner's OK)

Audience: car sellers (Premium). Built on the v10 engine: `marketing/ads/drevo-ad-dsr30/`.
Storyboard (one frame per scene): `marketing/ads/drevo-ad-dsr30/final/dsr30-storyboard-ms.jpg`.

## The one idea
A seller's video brings in lots of messages, but many of those buyers can't get a loan. One link
filters them: the buyer checks themselves in about a minute, and the seller's lead list shows who
is ready, who must fix something first, and who to hold. That saves time and shows what kind of buyers
the seller's content brings.

## Script
| Time | Picture | Caption (BM) |
|---|---|---|
| 0–2.4 | Buyer questions pile up as chat bubbles (frame 0) | Mesej banyak. **Siapa boleh beli?** |
| 2.4–4.2 | Chat icon, 99+ | Video naik, **mesej masuk** |
| 4.2–5.4 | DITOLAK stamp (the one dark beat) | Tapi loan **tak lepas.** |
| 5.4–7.5 | Logo hit, phone rises | Semakan loan. **Tapis dulu.** |
| 7.5–10.5 | `w1`: the pautan (link) sent on WhatsApp, zoom on the message | Hantar satu pautan. **Pembeli semak sendiri.** |
| 10.5–13.5 | `b4`: buyer types pay and commitments | Kira-kira **seminit** / Tanpa IC **atau slip gaji** |
| 13.5–17.8 | `b11`: zoom RM 836, then DSR 26% "Dalam had" | Anggaran **RM 836 sebulan** / DSR 26%. **Dalam had.** |
| 17.8–24.6 | `q1` (new): seller's lead list, Sedia / Betulkan dulu / Tangguh, scroll to Tangguh 71%, tap "Sedia 2" | Siapa sedia, **siapa belum** / Nampak kualiti **pembeli yang masuk** / Layan yang sedia. **Jimat masa.** |
| 24.6–31.2 | CTA (lines held 1.2 s longer, owner 2026-12-13) | Bukan semua mesej **pembeli.** / Tapis dulu. **Baru layan.** → Drevo, Jualan lebih tersusun, RM35 / bulan, 7 hari percuma, drevo.my |

Fine print over every number (7.5–24.6 s): "Contoh data. Keputusan loan dibuat oleh bank."

## Every claim, checked in the code (2026-12-13)
| Claim | Source |
|---|---|
| About one minute, no IC or payslips | buyer page copy, `src/components/loans/loanLinkCopy.js:70` |
| RM 836 / DSR 26% / "Dalam had" | the app's own output on the sample buyer (clip `b11`) |
| Lead list sorts by Sedia / Betulkan dulu / Tangguh | `src/components/loans/loanCheckCopy.js:343,360` |
| Loan check is Premium | locked in Lite, `src/pages/SalesmanLite.jsx:4016` |
| RM35 / month, 7 days free | `src/utils/planConfig.js:16,45` |

## Limits to keep honest
- "Nampak kualiti pembeli yang masuk" means loan readiness across ALL incoming leads. The list does
  not say which video brought which buyer; never caption it that way.
- Never "lulus" or "approved". The bank decides (fine print stays).
- Sample buyers only (fixture `rec/fx_seller.js`).

## New footage
`q1` recorded from local staging with `drevo-ad-v10/rec/plan_list.js` (fixtures `fx_common.js` + `fx_seller.js`).
