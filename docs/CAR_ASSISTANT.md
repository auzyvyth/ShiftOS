# Drevo car assistant engine (ASK-4)

**Switched off (owner, 26 Dec 2026, ASK-7).** Nothing mounts `AskBot`, so no page shows the chat. The code and tests
stay for when AI is added. To turn it back on, mount it in `App.jsx` for `/` and `/showroom`, never on a dealer
subdomain. The rest of this file describes it as built.

The floating assistant on `/` and `/showroom`. Rule-based: no AI model, no LLM API, nothing leaves the browser
except the cleaned search line in analytics. It only picks cars that are listed and quotes their real price.

## Audit (before ASK-4)
- `src/utils/askCar.js`: sentence -> filters, matcher (PASS / FAIL / UNKNOWN). Good; kept as the hard-filter layer.
- `src/utils/askNlu.js` + `src/utils/askBot.js`: understanding + conversation in one untyped blob. Problems seen on
  staging: a previous car carried into a new request, plain words ("were", "total") searched as car words, no
  corrections, no "the second one", one intent per message. Both are deleted.

## Layers (`src/lib/carAssistant/`)
| File | Job |
|---|---|
| `types.ts` | Every shape: Understanding, ConversationState, Reply, Action |
| `lexicon.ts` | Phrase lists EN + BM: negators, priorities, remove / budget up-down, yes / show now |
| `normalize.ts` | Lower-case, shorthand, typo fixes against the stock's own words (with a confidence), head counts |
| `knowledge.ts` | Checked general answers (loan, EIR, NCD, insurance, road tax, Puspakom, CVT, DCT, hybrid, EV, recon...) |
| `understand.ts` | One message -> intents with confidence, constraints, priorities, removals, references, corrections |
| `state.ts` | Merges into the conversation: corrections replace, exclusions add up, temporary "cheaper than" constraints |
| `search.ts` | Hard filters via askCar, then soft ranking (`RANK_WEIGHTS`); blockers + nearest cars when nothing fits |
| `dialogue.ts` | The next question, only if its answer would split the stock; max 3; never one already answered |
| `copy.ts` | Every reply line EN + MS, several variants, never the same one twice in a row |
| `engine.ts` | `handleMessage`, `handleAction`, `termsNeeded`: the only entry points the chat window uses |

## Rules
- A blank seller field makes a car a "maybe", never a fail.
- A no-match names the requirement that blocks ("8+ seats is the part nothing meets. Drop it and there are 2").
- A low-confidence guess (unsure typo) is said back so the buyer can correct it.
- General answers never give a rate, price, warranty or approval; car facts come only from the listing row.
- Language follows the buyer's words; a tie keeps the previous language.
- Used and recon cars answer first. New-car model cards answer when the buyer asks for new, when no used car
  fits, or for a named model with no used car listed. Their price is shown as a starting price. A card lists
  one gearbox, so a manual card is a "maybe" for automatic.
- Each new model shows one card, however many sellers list it. The cheapest is shown; a tie is picked at random.
- A listing with a blank body type takes the body the same model's other listings state, when they all agree.
- "Like an X" leaves out 660cc kei cars (same body label, far smaller) unless X is one or the buyer names one.
- A named brand or model nothing carries is said by name, with that brand's other cars.
- Two named models with a compare question are compared side by side. "Like an X" means X's body type, not X.
- Zero deposit, in-house loan and blacklist questions go to the seller.

## Tests
`npm run typecheck` (strict tsc over the engine and tests) and `npm run test:carassistant`.
- `tests/carAssistant/patterns.ts`: the phrasings buyers got stuck on (2026-12-26), one check per pattern.
- 740 messages: intent, entity, negation, context, search, language, knowledge, removal, priority. All 100%.
- Search correctness: every car shown passes every hard filter; the result set equals the expected set. 0 false positives.
- Conversations, including the spec's: "I need a family car" / "We have eight people" / "Budget is RM40k" /
  "Actually, make it RM50k" / "Don't want a Toyota" -> family, 8+ seats, under RM50k, Toyota excluded.
- 70 held-out messages written before tuning: **89.3% on the first run** (133/149 checks); 100% after fixes. The
  first-run number is the honest estimate for unseen buyer wording.

## Limits
- Trims and variants of a new car are not searched one by one: a model card stands for all of them.
- No memory across visits (sessionStorage only, by design).
- Ranking weights are guesses until real chats are reviewed.
