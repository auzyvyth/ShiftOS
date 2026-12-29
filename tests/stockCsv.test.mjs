// Run: npm run test:stockcsv. Guards src/utils/stockCsv.js, the reader behind "Import a CSV".
import { parseStockCsv, parseStockTable, parseCsv, excelCell, readMoney, readDate } from '../src/utils/stockCsv.js';

let pass = 0;
const fails = [];
const eq = (a, e, label) => { if (JSON.stringify(a) === JSON.stringify(e)) pass++; else fails.push(`${label}: got ${JSON.stringify(a)}, want ${JSON.stringify(e)}`); };
const NOW = new Date(Date.UTC(2026, 11, 30));
const read = (csv) => parseStockCsv(csv, NOW);
const money = (r) => r && [r.purchase_price, r.recon_cost, r.asking_price];

const H = 'Brand,Model,Year,Plate,Purchase Price,Recon,Asking Price';
// The two faults found on 2026-12-30.
eq(money(read(`${H}\nToyota,Vios,2019,ABC1234,45000,1000,55000`).rows[0]), [45000, 1000, 55000], 'asking is not the purchase price');
eq(money(read(`${H}\nToyota,Vios,2019,ABC1234,"45,000","1,000","55,000"`).rows[0]), [45000, 1000, 55000], 'thousands commas');
eq(money(read(`${H}\nToyota,Vios,2019,ABC1234,"RM 45,000.00",,RM55000`).rows[0]), [45000, 0, 55000], 'RM and a blank');

// Column order and names.
const swapped = read('No Plate,Asking Price,Recon Cost,Cost,Make,Model,Model Year\nABC1,55000,900,45000,Honda,City,2020').rows[0];
eq(money(swapped), [45000, 900, 55000], 'recon cost is not the buy price');
eq([swapped.brand, swapped.model, swapped.year, swapped.plate_number], ['Honda', 'City', '2020', 'ABC1'], 'other columns');
eq(money(read('brand,model,year,plate_number,purchase_price,recon_cost,asking_price\nA,B,2019,C,1,2,3').rows[0]), [1, 2, 3], 'the names the old screen listed');
eq(money(read('make,model,buying,selling\nA,B,10,20').rows[0]), [10, 0, 20], 'short names');
eq(read('Brand,Model,Registration Date,Reg No,Cost\nA,B,1/2/2020,XY9,10').rows[0].plate_number, 'XY9', 'registration date is not the plate');

// Excel habits.
eq(read(`STOCK LIST DEC,,,,,,\n\n${H}\nA,B,2019,C,10,,20`).rows[0]._row, 4, 'title above the header, row number kept');
eq(money(read('\uFEFFBrand;Model;Cost;Price\nA;B;45,000;55,000').rows[0]), [45000, 0, 55000], 'BOM and semicolons');
eq(parseCsv('a,"b ""c"", d",e\r\n1,"two\nlines",3'), [['a', 'b "c", d', 'e'], ['1', 'two\nlines', '3']], 'quotes and line breaks');

// Buy date: day first.
const dated = (d) => read(`Brand,Model,Cost,Purchase Date\nA,B,10,${d}`);
eq(dated('5/12/2026').rows[0].purchase_date, '2026-12-05', 'day first');
eq(dated('2026-12-05').rows[0].purchase_date, '2026-12-05', 'ISO');
eq(dated('5-Dec-26').rows[0].purchase_date, '2026-12-05', 'month name');
eq(dated('').rows[0].purchase_date, null, 'blank date is fine');
eq(dated('31/2/2026').rows, [], 'impossible date stops the file');
eq(dated('12/30/2026').rows, [], 'month first is refused, not guessed');
eq(dated('5/1/2027').rows, [], 'future date is refused');
eq(money(read('Brand,Model,Purchase Date,Purchase Price\nA,B,5/12/2026,10').rows[0]), [10, 0, 0], 'purchase date is not the price');

// Nothing imports when a figure is unreadable or missing.
const bad = read(`${H}\nA,B,2019,C,45000,,55000\nA,B,2019,C,45k,,55000`);
eq(bad.rows, [], '45k stops the file');
eq(bad.error.includes('row 3'), true, 'and names the row');
eq(read(`${H}\nA,B,2019,C,,,55000`).error.startsWith('No buy price on row 2'), true, 'missing buy price');
eq(read('Brand,Model,Price\nA,B,10').error.startsWith('Add a buy price column'), true, 'only one price column');
eq(read('foo,bar\n1,2').rows, [], 'no header');
eq([readMoney('45,00'), readMoney('45.000'), readMoney('abc')].map(Number.isNaN), [true, true, true], 'odd numbers are refused');
eq([readMoney('45,000'), readMoney('1,234,567.50'), readMoney(''), readMoney('-')], [45000, 1234567.5, null, null], 'good numbers');
eq(readDate('30/12/2026', NOW), '2026-12-30', 'today');

// Excel: numbers and dates arrive as values, not text.
const xl = [['Make', 'Model', 'Year', 'Cost', 'Selling Price', 'Date Bought'], ['Perodua', 'Myvi', 2021, 38000.000000001, 43500.5, new Date(Date.UTC(2026, 11, 5))]];
const x = parseStockTable(xl.map((r) => r.map(excelCell)), NOW).rows[0];
eq([x.year, ...money(x), x.purchase_date], ['2021', 38000, 0, 43500.5, '2026-12-05'], 'Excel row');
eq(excelCell(new Date(Date.UTC(2026, 11, 4, 16))), '2026-12-05', 'midnight in Malaysia is still that day');

if (fails.length) { console.error(`stockCsv: ${fails.length} failed, ${pass} passed\n${fails.join('\n')}`); process.exit(1); }
console.log(`stockCsv: ${pass} passed`);
