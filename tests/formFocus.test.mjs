// FORM-ERR-1: the plain-language save errors (friendlySaveError) and the draft wipe (clearFormDrafts).
// A save that fails must say WHAT is wrong in words, never only a raw database message.
// Run with: npm run test:formfocus
import { friendlySaveError, clearFormDrafts } from '../src/utils/formFocus.js';

let fail = 0;
const check = (name, cond, extra = '') => { if (!cond) { console.log('FAIL', name, extra); fail++; } else console.log('ok  ', name); };

const cases = [
  ['timeout', { message: 'canceling statement due to statement timeout', code: '57014' }, /too long/],
  ['no signal', { message: 'Failed to fetch' }, /No connection/],
  ['duplicate', { code: '23505', message: 'duplicate key value violates unique constraint "car_listings_plate"' }, /already in your stock/],
  ['check', { code: '23514', message: 'new row violates check constraint "car_listings_year_check"' }, /outside what we accept/],
  ['too big', { code: '22003', message: 'numeric field overflow' }, /too large/],
  ['bad value', { code: '22P02', message: 'invalid input syntax for type integer: "abc"' }, /cannot read/],
  ['not null', { code: '23502', message: 'null value in column "selling_price" violates not-null constraint' }, /Selling price is required/],
  ['rls', { code: '42501', message: 'new row violates row-level security policy' }, /not allowed to save/],
  ['file too large', { message: 'The object exceeded the maximum allowed size' }, /file is too large/],
  ['unknown', { message: 'something odd' }, /could not save this car/],
];
for (const [name, err, re] of cases) {
  const f = friendlySaveError(err);
  check(`${name}: has words`, typeof f.message === 'string' && f.message.length > 20 && re.test(f.message), f.message);
  check(`${name}: never a bare database message`, !/violates|syntax for type|statement timeout/.test(f.message), f.message);
}
check('not null names the field to scroll to', friendlySaveError({ code: '23502', message: 'null value in column "selling_price"' }).fieldKey === 'sellingPrice');
check('unknown keeps the raw text as detail', friendlySaveError({ message: 'something odd' }).detail === 'something odd');
check('empty error still says something', friendlySaveError(undefined).message.length > 20);
// a translator is used when given, with the English text as the fallback
const t = (key, o) => `[${key}]${o.defaultValue ? '' : '!'}`;
check('uses the translator keys', friendlySaveError({ message: 'Failed to fetch' }, t).message === '[formErrors.network]');

// clearFormDrafts removes only the two draft families
const store = new Map([['carform_draft_a', '1'], ['addcarform_draft_b', '2'], ['other', '3']]);
globalThis.localStorage = {
  get length() { return store.size; }, key: (i) => [...store.keys()][i], removeItem: (k) => store.delete(k), getItem: (k) => store.get(k) ?? null,
};
clearFormDrafts();
check('drafts wiped', !store.has('carform_draft_a') && !store.has('addcarform_draft_b'));
check('everything else kept', store.get('other') === '3');

if (fail) { console.log(`\n${fail} FAILED`); process.exit(1); }
console.log('\nALL PASSED');
