# Proton: spec collection report (2026-12-14)

Batch: `tools/specs/data/2026-12-14-batch-01.json` (schema 3.0). 12 generations, 43 trims, 3 lockable (high confidence).
Source of every figure: Proton's own owner's manuals on `cms-assets.proton.com` (Technical Data pages), named per trim in the batch.
Trim NAMES come from Proton's site feed, the manuals, or launch headlines; where they differ it is said in the trim's notes.

## Update: hand rows corrected (2026-12-14, later commit)
Saga 2019+ cc 1332, Persona 2016+ cc 1597, X90 177 PS, and S70 (from 2023), X90, X50 (from 2025), X70 (from 2026) split so the 2026 facelifts show 1499 cc 4-cyl 181 PS. X90 2026 PS is 181 because that is what the same engine gives in the X70 manual; sources disagree (178 vs 181).

## What this batch did NOT change (before that fix)
The CarForm prefill still reads the hand-curated Proton rows in `src/utils/carSpecs.js`. Every new row overlaps one of them, so
`npm run specs:build` leaves the form as it was (the trims sit in the catalogue until the form reads it).

## Where the hand-curated Proton rows disagree with the manuals (not changed, owner call)
| Row in carSpecs.js | Says | Manual says |
|---|---|---|
| Saga 2019+ | 1298 cc, 95 PS | 1332 cc 70 kW (95 PS) or 1299 cc 67 kW; never 1298 |
| Persona 2016+ | 1598 cc | 1597 cc (MC2) |
| S70 2024+ | 1498 cc, 3-cyl, 150 PS | 1477 cc 3-cyl (2023-25); 1499 cc 4-cyl from the 2026 facelift; first sold in 2023 |
| X90 2023+ | 1477 cc, 190 PS | 1477 cc, 130 kW = 177 PS; 1499 cc 4-cyl from 2026 |
| X50 2020+ | 1477 cc 3-cyl, 177 PS | right for Flagship only; Standard-Premium 150 PS; the 2025 facelift is 1499 cc 4-cyl |
| X70 2022+ | 1477 cc 3-cyl, 177 PS | right for MC1 1.5 / MC2; the MC1 1.8 TGDi (1799 cc) exists; MC3 (2026) is 1499 cc 4-cyl |
| Iriz 2019+ | 1332 cc only | the 1.6 Executive and Active (1597 cc, 109 PS) are missing |

## Superseded 2.0 batch rows (dead anyway, the hand rows win)
Persona 2007 and 2016, X70 2018, Iriz 2014, X90 2023.

## Not in this batch, and why
- Exora: RC manual calls the trims Executive and Executive +; Wikipedia says Executive and Premium. Specs seen: 1561 cc turbo, 103 kW, 205 Nm, 205/55 R16, 55 L tank.
- Saga 2008-2015, Persona 2007-2021, Iriz 2014-2021, X70 2018-2021 and MC1, e.MAS 5/7, Preve, Suprima S, older models: no manual or trim list read.
- Boot size: no Proton manual states it, so it is blank everywhere. Fuel tank and kerb weight are in each trim's notes.
- Tyres: manuals give "Type 1 / Type 2" with no trim mapping for X50, X70, X90, S70, new Saga, so tyres are blank there (those trims cannot be high).
- Power: kW converted to PS (x1.36). Where Proton quotes 181 PS (headline, not opened) and the manual says 128 kW net, 181 is used and the note says so.
- Lockable (high): the three Iriz trims only.
