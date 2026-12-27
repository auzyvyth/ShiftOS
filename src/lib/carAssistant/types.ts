// Shared types of the Drevo car assistant engine (ASK-4). Pure data shapes, no logic.
// Layering (each file only depends on the ones above it):
//   types -> lexicon -> normalize -> understand -> state -> search -> dialogue -> respond -> engine
import type { Constraint, Row, Sort, Vocab } from '../../utils/askCar.js';

export type { Constraint, Row, Sort, Vocab };

export type Lang = 'en' | 'ms';

export type Intent =
  | 'SEARCH_VEHICLE' | 'FAMILY_SEARCH' | 'BUDGET_SEARCH' | 'COMPARE_VEHICLES' | 'VEHICLE_DETAILS'
  | 'AFFORDABILITY' | 'MAINTENANCE_QUERY' | 'MODIFY_SEARCH' | 'REMOVE_PREFERENCE' | 'DEALER_CONTACT'
  | 'GENERAL_GREETING' | 'GENERAL_AUTOMOTIVE_QUESTION'
  // conversation mechanics
  | 'THANKS' | 'MORE_RESULTS' | 'RESET' | 'CONFIRM_YES' | 'CONFIRM_NO' | 'SHOW_NOW' | 'UNKNOWN';

/** What matters to the buyer beyond hard filters. Ranked, never filtered on. */
export type Priority =
  | 'space' | 'family_use' | 'fuel_economy' | 'low_maintenance' | 'sporty' | 'performance'
  | 'newer' | 'low_mileage' | 'cheap' | 'compact' | 'offroad' | 'comfort' | 'reliability';

export type Source = 'explicit' | 'inferred' | 'temporary';

export interface PriorityPref {
  key: Priority;
  /** 1 = wants it, -1 = does not ("tak nak kereta besar") */
  polarity: 1 | -1;
  source: Source;
}

/** Questions the assistant may ask before it searches. */
export type Slot = 'seats' | 'budget' | 'transmission';

export type CompareKey = 'cheaper' | 'pricier' | 'newer' | 'lessKm' | 'bigger' | 'morePower';

export interface Removal {
  /** which filter family to drop; 'priority' drops a priority */
  kind: Constraint['kind'] | 'priority' | 'all';
  value?: string;
  priority?: Priority;
  /** "I don't need a manual": if nothing like it is in the search, apply these exclusions instead */
  orExclude?: Constraint[];
}

export type Reference =
  | { type: 'ordinal'; index: number }      // "the second one" (0-based)
  | { type: 'last' }                         // "the last one"
  | { type: 'pronoun' }                      // "is it automatic", "that one"
  | { type: 'pair'; indices: number[] };     // "compare 1 and 3"

export interface Note {
  key: 'fixed' | 'people' | 'counted' | 'newSearch' | 'restarted' | 'budgetChanged' | 'removed'
    | 'notFound' | 'excluded' | 'corrected';
  n?: number;
  fixes?: { from: string; to: string; distance: number }[];
  from?: number | null;
  to?: number | null;
  labels?: string[];
  words?: string[];
}

/** Everything one message says, before it is applied to the conversation. */
export interface Understanding {
  raw: string;
  text: string;                 // normalised + typo-fixed, what the filter reader saw
  lang: Lang;
  /** every intent found, most confident first (one message can carry several) */
  intents: { intent: Intent; confidence: number }[];
  constraints: Constraint[];    // hard filters the buyer stated (incl. exclusions with not:true)
  priorities: PriorityPref[];
  sort: Sort | null;
  removals: Removal[];
  reference: Reference | null;
  compare: CompareKey[];        // "cheaper", "newer"... than what was shown
  topic: string | null;         // a general question (knowledge.ts key)
  correction: boolean;          // "actually", "I mean", "sebenarnya"
  isNewRequest: boolean;
  budgetShift: 'up' | 'down' | null;
  budgetDelta: number | null;   // "increase it by 10k"
  yesNo: 'yes' | 'no' | null;
  answerAny: boolean;           // "any", "doesn't matter", "tak kisah"
  showNow: boolean;             // "just show me"
  bareNumber: number | null;    // "8", "40k" with nothing around it
  salary: number | null;        // "my salary is 4k"
  people: number | null;
  family: boolean;
  greeted: boolean;
  thanked: boolean;
  human: boolean;               // asks for a person
  reset: boolean;               // "start over"
  /** said "new" / "baru" about the car they want: new-car model cards go first */
  newCar: boolean;
  more: boolean;                // "show more"
  notes: Note[];
  ignored: string[];
  /** 0..1, how sure the reading is overall */
  confidence: number;
  /** typo fixes too uncertain to act on without asking */
  unsureFixes: { from: string; to: string }[];
}

export type Pending =
  | { type: 'slot'; slot: Slot }
  | { type: 'confirm'; what: 'typo' | 'seats' | 'budget' | 'budgetFromSalary'; constraints: Constraint[]; label: string }
  | { type: 'budgetAmount'; direction: 'up' | 'down' }
  | { type: 'salary' };

export interface Seen {
  midPrice: number | null; midYear: number | null; midKm: number | null; midHp: number | null;
  maxSeats: number | null;
}

export interface ConversationState {
  v: 2;
  intent: Intent | null;
  constraints: Constraint[];
  priorities: PriorityPref[];
  sort: Sort | null;
  pending: Pending | null;
  asked: Slot[];
  /** slots the buyer said "any" to */
  open: Slot[];
  /** ids of the current result list, best first; `shown` of them were sent */
  results: string[];
  maybes: string[];
  shown: number;
  /** cars were already shown for this search: no more questions until a new search */
  presented: boolean;
  selectedId: string | null;
  seen: Seen | null;
  lang: Lang;
  /** take-home pay the buyer gave, for "can I afford the second one" */
  pay: number | null;
  turn: number;
  /** last variant used per reply category, so a phrase is not repeated back to back */
  lastVariant: Record<string, number>;
  /** the last thing searched for, in words (for the WhatsApp hand-off) */
  summary: string;
  /** the buyer asked for a new car */
  wantsNew?: boolean;
}

export interface Context {
  rows: Row[];
  vocab: Vocab | null;
  termIds?: Map<string, Set<string>>;
  uiLang?: Lang;
}

// ── What the screen renders ─────────────────────────────────────────
export type Action =
  | { kind: 'say'; label: string; text: string }
  | { kind: 'human'; label: string }
  | { kind: 'reset'; label: string }
  | { kind: 'more'; label: string }
  | { kind: 'maybes'; label: string }
  | { kind: 'without'; label: string; id: string }
  | { kind: 'yes'; label: string }
  | { kind: 'no'; label: string };

export interface DetailRow { label: string; value: string }

export interface Reply {
  text: string;
  lines: string[];
  /** listing ids to show as cards, in order */
  cars: string[];
  /** facts of one car, only what the listing has */
  details?: { id: string; rows: DetailRow[]; missing: string[] };
  /** side-by-side facts of 2-3 cars */
  compare?: { ids: string[]; rows: { label: string; values: string[] }[] };
  actions: Action[];
  /** text for the WhatsApp hand-off to a person */
  handoff: string;
}

export interface TurnResult {
  state: ConversationState;
  reply: Reply;
  understanding: Understanding | null;
  /** what the engine decided, for tests and analytics */
  decision: Decision;
}

export type Decision =
  | 'greet' | 'thanks' | 'human' | 'reset' | 'ask' | 'confirm' | 'results' | 'maybes' | 'none'
  | 'more' | 'details' | 'compare' | 'knowledge' | 'affordability' | 'unclear' | 'removed';
