// Types for askCar.js (the rule-based filter reader + matcher), so the TypeScript car assistant
// (src/lib/carAssistant) can use it with checked types. Keep in step with askCar.js.

export type Verdict = 'pass' | 'fail' | 'unknown';
export const PASS: 'pass';
export const FAIL: 'fail';
export const UNKNOWN: 'unknown';

export type ConstraintKind =
  | 'seats' | 'hp' | 'cc' | 'price' | 'mileage' | 'year' | 'colour' | 'body' | 'fuel' | 'tx'
  | 'state' | 'brand' | 'model' | 'condition' | 'owners' | 'hot' | 'term' | 'need';

export interface Constraint {
  id: string;
  kind: ConstraintKind;
  label: string;
  not?: boolean;
  /** "like a X": the exclusion came from asking for cars similar to X */
  like?: boolean;
  min?: number;
  max?: number;
  exact?: number;
  monthly?: number;
  value?: string;
  values?: string[];
  brand?: string;
  model?: string;
  /** Several named models are an "or": "vios or city". */
  models?: { brand: string; model: string }[];
  group?: string;
  /** set by the car assistant, ignored by the matcher */
  source?: 'explicit' | 'inferred' | 'temporary';
  confidence?: number;
}

export type Sort = 'price_asc' | 'price_desc' | 'mileage_asc' | 'newest';

export interface Parsed {
  text: string;
  constraints: Constraint[];
  sort: Sort | null;
  family: boolean;
  newHint: boolean;
  ignored: string[];
}

export interface Row {
  id: string;
  /** a new-car model card (public_car_listings.is_model_card): its price is a starting price */
  is_model_card?: boolean | null;
  brand?: string | null;
  model?: string | null;
  variant?: string | null;
  year?: number | null;
  selling_price?: number | null;
  mileage?: number | null;
  transmission?: string | null;
  fuel_type?: string | null;
  body_type?: string | null;
  state?: string | null;
  colour?: string | null;
  engine_cc?: number | null;
  seats?: number | null;
  horsepower?: number | null;
  condition?: string | null;
  previous_owners?: number | null;
  is_hot_deal?: boolean | null;
  created_at?: string | null;
  canon?: { brand: string; model: string; matched: boolean } | null;
  _hay?: string;
}

export interface Vocab {
  models: Map<string, { brand: string; model: string }>;
  tokens: Set<string>;
}

export interface RunResult {
  matches: Row[];
  maybes: { row: Row; missing: string[] }[];
  relax: { id: string; label: string; count: number }[];
  constraints: Constraint[];
  dropped: string[];
}

export const CATALOGUE_WORDS: Set<string>;
export const INDEX_FIELDS: string;
export const BRAND_GROUPS: Record<string, { words: string[]; brands: string[] }>;
export const MISSING_KEY: Record<string, string>;
export function parseAsk(raw: string, vocab?: Vocab | null): Parsed;
export function indexRow(r: Partial<Row> & { id: string }): Row;
export function buildVocab(rows: Row[]): Vocab;
export function knownWords(vocab: Vocab | null): string[];
export function testRow(c: Constraint, row: Row, termIds?: Map<string, Set<string>>): Verdict;
export function runAsk(
  parsed: { constraints: Constraint[]; sort?: Sort | null; family?: boolean },
  rows: Row[],
  opts?: { skip?: string[]; termIds?: Map<string, Set<string>> },
): RunResult;
export function termsOf(parsed: Parsed, skip?: string[]): string[];
export function priceForMonthly(monthly: number): number | null;
