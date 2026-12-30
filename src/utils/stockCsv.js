// Reads a dealer's stock list (CSV) for "Import a CSV". Pure, so tests/stockCsv.test.mjs can run it.
// A wrong money figure is worse than no import: anything unreadable stops the whole file and
// names the row.

/** RFC 4180 style: quoted cells may hold commas, quotes ("") and line breaks. */
export function parseCsv(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  // Excel writes ; in some regional settings, and a pasted export can be tab separated.
  const head = src.split(/\r?\n/).slice(0, 10).join('\n');
  const count = (c) => head.split(c).length - 1;
  const sep = [';', '\t'].reduce((best, c) => (count(c) > count(best) ? c : best), ',');
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell.trim() === '') { cell = ''; quoted = true; }
    else if (c === sep) { row.push(cell.trim()); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell.trim()); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell.trim()); rows.push(row); }
  return rows;
}

const norm = (h) => String(h || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// One header per field, most exact name first, and a header is used once. So "purchase price"
// can never also be read as the asking price.
const FIELDS = [
  ['recon', [/\brecon/], /date|status|note|item|type|^is /],
  ['date', [/\b(purchase|buy|buying|bought) date\b/, /\bdate (of )?(purchase|bought|buying)\b/, /\bdate purchased\b/, /\bstock in date\b/, /\bdate in\b/]],
  ['buy', [/\bpurchase price\b/, /\bbuy(ing)? price\b/, /\bcost price\b/, /^(purchase|buying|buy|cost)( rm)?$/, /\bpurchase\b/, /\bcost\b/, /\bbuy(ing)?\b/],
    /date|from|source|recon|repair|type|\bby\b|note|transport|total/],
  ['asking', [/\basking\b/, /\bsell(ing)? price\b/, /^sell(ing)?( rm)?$/, /\b(sale|list|retail) price\b/, /^price( rm)?$/, /\bprice\b/],
    /purchase|buy|cost|floor|sold|\bmin|recon|deposit|date|market|loan/],
  ['year', [/^(year|yr)$/, /\b(model|mfg|make|manufactur\w*) year\b/, /\byear\b/], /date/],
  ['brand', [/^(brand|make)$/, /\b(brand|make)\b/]],
  ['model', [/^model$/, /\bmodel\b/]],
  ['plate', [/plate/, /\breg(istration)? (no|number)\b/, /^(reg|registration)$/], /date|year|card/],
];

function mapColumns(header) {
  const names = header.map(norm);
  const taken = new Set();
  const cols = {};
  for (const [key, tries, not] of FIELDS) {
    cols[key] = -1;
    for (const re of tries) {
      const i = names.findIndex((n, idx) => !taken.has(idx) && re.test(n) && !(not && not.test(n)));
      if (i >= 0) { cols[key] = i; taken.add(i); break; }
    }
  }
  return cols;
}

/** "45,000", "RM45000", "45000.50" -> number. Blank -> null. Anything else -> NaN. */
export function readMoney(v) {
  const t = String(v ?? '').replace(/\s+/g, '').replace(/^rm/i, '').replace(/rm$/i, '');
  if (t === '' || t === '-') return null;
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/.test(t)) return NaN;
  return Number(t.replace(/,/g, ''));
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Day first, as written in Malaysia, or 2026-12-05. Blank -> null. Unreadable or future -> NaN. */
export function readDate(v, now = new Date()) {
  const t = String(v ?? '').trim();
  if (t === '' || t === '-') return null;
  let y, m, d, x;
  if ((x = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) [, y, m, d] = x;
  else if ((x = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/))) [, d, m, y] = x;
  else if ((x = t.match(/^(\d{1,2})[- ]([a-z]{3})[a-z]*[- ,]+(\d{2}|\d{4})$/i))) {
    [, d, m, y] = x;
    m = MONTHS.indexOf(m.toLowerCase()) + 1;
  } else return NaN;
  y = Number(y); m = Number(m); d = Number(d);
  if (y < 100) y += 2000;
  const at = new Date(Date.UTC(y, m - 1, d));
  if (at.getUTCFullYear() !== y || at.getUTCMonth() !== m - 1 || at.getUTCDate() !== d) return NaN;
  // One day of slack: the dealer's "today" can be ahead of UTC.
  if (y < 1990 || at.getTime() > now.getTime() + 86400000) return NaN;
  return at.toISOString().slice(0, 10);
}

const list = (rows) => `${rows.slice(0, 12).join(', ')}${rows.length > 12 ? '…' : ''}`;

/** -> { rows, error }. Either every row is good, or nothing is returned and error says why. */
export const parseStockCsv = (text, now = new Date()) => parseStockTable(parseCsv(text), now);

/** Same, for a sheet already split into rows of text (an Excel file). */
export function parseStockTable(table, now = new Date()) {
  const fail = (error) => ({ rows: [], error });
  // Spreadsheets often carry a title above the column names, so look for the header row.
  let at = -1, cols = null;
  for (let i = 0; i < Math.min(table.length, 10); i++) {
    const c = mapColumns(table[i]);
    if ((c.brand >= 0 || c.model >= 0) && Object.values(c).filter((n) => n >= 0).length >= 2) { at = i; cols = c; break; }
  }
  if (at < 0) return fail('No column names found. The file needs a row naming the columns, with brand (or make) and model.');

  const cell = (r, i) => (i >= 0 ? r[i] || '' : '');
  const rows = [], noCost = [], bad = [];
  table.slice(at + 1).forEach((r, k) => {
    const row = at + k + 2;
    const brand = cell(r, cols.brand), model = cell(r, cols.model);
    if (!brand && !model) return;
    const money = (i, what) => {
      const n = readMoney(cell(r, i));
      if (Number.isNaN(n)) { bad.push(`${what} on row ${row} ("${cell(r, i)}")`); return 0; }
      return n || 0;
    };
    const purchase_price = money(cols.buy, 'the buy price');
    const recon_cost = money(cols.recon, 'the recon cost');
    const asking_price = money(cols.asking, 'the asking price');
    const date = readDate(cell(r, cols.date), now);
    if (Number.isNaN(date)) bad.push(`the buy date on row ${row} ("${cell(r, cols.date)}")`);
    if (!(purchase_price > 0) && !Number.isNaN(readMoney(cell(r, cols.buy)))) noCost.push(row);
    rows.push({
      _row: row, brand, model, year: cell(r, cols.year), plate_number: cell(r, cols.plate),
      purchase_price, recon_cost, asking_price, purchase_date: Number.isNaN(date) ? null : date,
    });
  });

  if (!rows.length) return fail('No cars found. Each row needs a brand or a model.');
  // Every car needs its buy price. Nothing imports until the file is fixed: a half-imported
  // list is worse than none.
  if (cols.buy < 0) return fail('Add a buy price column (named "purchase price" or "cost") and upload again.');
  if (noCost.length) return fail(`No buy price on row${noCost.length === 1 ? '' : 's'} ${list(noCost)}. Fill ${noCost.length === 1 ? 'it' : 'them'} in and upload again.`);
  if (bad.length) return fail(`Can't read ${bad.slice(0, 3).join(', ')}${bad.length > 3 ? ` and ${bad.length - 3} more` : ''}. Write prices as numbers like 45000 and dates as day/month/year.`);
  return { rows, error: '' };
}

/** One Excel cell as the text the reader expects. Dates become 2026-12-05, never month first. */
export function excelCell(v) {
  if (v instanceof Date) {
    // Excel stores a day with no time zone; round off any drift before taking the day.
    return Number.isNaN(v.getTime()) ? '' : new Date(v.getTime() + 12 * 3600000).toISOString().slice(0, 10);
  }
  if (typeof v === 'number') return String(Math.round(v * 100) / 100);
  return String(v ?? '').trim();
}
