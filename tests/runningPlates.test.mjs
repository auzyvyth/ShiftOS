// Running plate numbers: paste reader + keep/remove/add. Run: npm run test:runningplates
import { readFileSync, existsSync } from 'node:fs';
import { parsePaste, diffPlates, needsRemoveConfirm, groupByRegion, isStale, lastChecked, normPlate, DB_RUNNING_PLATES, STALE_HOURS, AREAS } from '../src/utils/runningPlates.js';

let pass = 0, fail = 0;
const is = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FAIL ${name} - got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
};
const plateOf = (res, area) => res.found.find((r) => r.area === area)?.plate || null;

// A whole-page copy (Ctrl+A) of a running-number page: headings, counts, a phone number, footer, all mixed in.
const PAGE = `LATEST RUNNING NUMBER
Running Plate Malaysia
Updated: 16 December 2026 @ 12:57 pm (Wednesday)
Pick a number close to the current series for your new car.
Peninsular 14 areas
Johor
JK6107J
Kedah
KGK4072
Langkawi
KV1105F
Kelantan
DFT7035
Kuala Lumpur
VSD4749
Melaka
MEJ5066
Negeri Sembilan
NEN241
Pahang
CFJ6744
Perak
APN7359
Perlis
RBF9774
Pulau Pinang
PSJ3014
Selangor
BSV8691
Terengganu
TDJ9217
Putrajaya
No update
FH9999
Sarawak 9 areas
Kuching
QAB2748Q
Sibu
QEA4019
Miri
QM5438V
Sri Aman
QBJ2853
Sarikei
QF3256
Bintulu
QDF8301
Limbang
QLG6384
Kota Samarahan
QCX3570
Kapit
QPE2672
Sabah 8 areas
Kota Kinabalu
SJV7024
Sandakan
SMY1797
Kudat
SK8455H
Tawau
SWT4347
Beaufort
SB5498L
Keningau
SU6734R
Lahad Datu
SPB2176
Labuan
LH7513
0195008083
Source: JPJ.MY — for reference only. Number availability is subject to JPJ.
Grey plates = no update from the source.`;

{
  const r = parsePaste(PAGE);
  is('page: 30 areas found', r.found.length, 30);
  is('page: Johor', plateOf(r, 'johor'), 'JK6107J');
  is('page: Kedah not Langkawi', plateOf(r, 'kedah'), 'KGK4072');
  is('page: Langkawi', plateOf(r, 'langkawi'), 'KV1105F');
  is('page: NS short number', plateOf(r, 'negeri_sembilan'), 'NEN241');
  is('page: Kota Samarahan (two words)', plateOf(r, 'kota_samarahan'), 'QCX3570');
  is('page: Lahad Datu', plateOf(r, 'lahad_datu'), 'SPB2176');
  is('page: Labuan', plateOf(r, 'labuan'), 'LH7513');
  is('page: Putrajaya "No update" is left out', plateOf(r, 'putrajaya'), null);
  is('page: Putrajaya reported as no update', r.noUpdate, ['putrajaya']);
  is('page: regions', r.found.filter((x) => x.region === 'sarawak').length, 9);
  is('page: sabah incl. Labuan', r.found.filter((x) => x.region === 'sabah').length, 8);
  is('page: phone number never a plate', r.found.some((x) => /^0/.test(x.plate)), false);
}

// One line per row, tabs and spaces (a table copy), spaced plates, English names.
{
  const r = parsePaste('Johor\tJK 6107 J\nPenang\tPSJ 3014\nMalacca  MEJ5066\nW.P. Kuala Lumpur WA1234B\nJohor Bahru JK9999');
  is('table: spaced plate joined', plateOf(r, 'johor'), 'JK6107J');
  is('table: Penang alias', plateOf(r, 'pulau_pinang'), 'PSJ3014');
  is('table: Malacca alias', plateOf(r, 'melaka'), 'MEJ5066');
  is('table: W.P. Kuala Lumpur', plateOf(r, 'kuala_lumpur'), 'WA1234B');
  is('table: first Johor wins, second ignored', r.found.filter((x) => x.area === 'johor').length, 1);
}

// A plate whose letters do not fit the area is never paired with it.
{
  const r = parsePaste('Johor KGK4072 JK6107J');
  is('prefix: skips the Kedah code under Johor', plateOf(r, 'johor'), 'JK6107J');
  is('prefix: Kedah never takes a KV plate', plateOf(parsePaste('Kedah KV1105F'), 'kedah'), null);
  is('prefix: lower-case words are not plates', plateOf(parsePaste('Johor pm 12'), 'johor'), null);
  is('prefix: number starting 0 is not a plate', plateOf(parsePaste('Johor JK0123'), 'johor'), null);
  is('prefix: a plate far after the name is not paired', plateOf(parsePaste(`Johor ${'x '.repeat(120)} JK6107J`), 'johor'), null);
  is('prefix: next area stops the search', plateOf(parsePaste('Johor Kedah KGK4072'), 'johor'), null);
  is('words: Sibuti is not Sibu', parsePaste('Sibuti QSA1234').found.length, 0);
  is('empty paste', parsePaste('').found, []);
  is('junk paste', parsePaste('hello world 12345').found, []);
}

// Keep / change / add / remove.
{
  const now = [
    { area: 'johor', plate: 'JK6107J' }, { area: 'kedah', plate: 'KGK4072' },
    { area: 'perak', plate: 'APN7359' }, { area: 'putrajaya', plate: 'FH9999' },
  ];
  const next = [
    { area: 'johor', plate: 'JK6107J' }, { area: 'kedah', plate: 'KGK4100' },
    { area: 'perak', plate: 'APN7359' }, { area: 'selangor', plate: 'BSV8691' },
  ];
  const d = diffPlates(now, next);
  is('diff: kept', d.kept.map((x) => x.area), ['johor', 'perak']);
  is('diff: changed carries the old plate', d.changed, [{ area: 'kedah', plate: 'KGK4100', from: 'KGK4072' }]);
  is('diff: added', d.added.map((x) => x.area), ['selangor']);
  is('diff: removed', d.removed.map((x) => x.area), ['putrajaya']);
  is('diff: one removal needs no second tick', needsRemoveConfirm(d, now.length), false);
  const wipe = diffPlates(now, [{ area: 'johor', plate: 'JK6107J' }]);
  is('diff: a half paste needs the second tick', needsRemoveConfirm(wipe, now.length), true);
  is('diff: first save from empty', diffPlates([], next).added.length, 4);
}

{
  const g = groupByRegion([{ area: 'labuan', plate: 'LH7513' }, { area: 'kuching', plate: 'QAB2748Q' }, { area: 'johor', plate: 'JK6107J' }, { area: 'nowhere', plate: 'X1' }]);
  is('group: fixed region order', g.map((x) => x.region), ['peninsular', 'sarawak', 'sabah']);
  is('group: unknown area dropped', g.flatMap((x) => x.rows).length, 3);
  const t0 = Date.parse('2026-12-16T05:00:00Z');
  const rows = [{ checked_at: '2026-12-16T04:57:00Z' }, { checked_at: '2026-12-15T04:57:00Z' }];
  is('stale: newest check time', lastChecked(rows).toISOString(), '2026-12-16T04:57:00.000Z');
  is('stale: fresh', isStale(rows, t0), false);
  is('stale: after the limit', isStale(rows, t0 + (STALE_HOURS + 1) * 3600e3), true);
  is('stale: empty list', isStale([], t0), true);
  is('norm: spaced', normPlate(' wa 1234 b '), 'WA1234B');
  is('norm: refuses junk', normPlate('ABCD1234'), null);
  is('areas: unique ids', new Set(AREAS.map((a) => a.id)).size, AREAS.length);
}

// The gate opens only with its migration, and the SQL takes the same plate shape and area ids.
{
  const f = 'supabase/migrations/20261217a_running_plates.sql';
  is('gate: migration file exists', existsSync(f), true);
  const sql = existsSync(f) ? readFileSync(f, 'utf8') : '';
  is('gate: plate rule matches the SQL', sql.includes("'^[A-Z]{1,3}[1-9][0-9]{0,3}[A-Z]?$'"), true);
  is('gate: every area id fits the SQL area rule', AREAS.every((a) => /^[a-z_]{3,30}$/.test(a.id)), true);
  is('gate: still closed until the migration is applied', DB_RUNNING_PLATES, false);
}

console.log(`runningPlates: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
