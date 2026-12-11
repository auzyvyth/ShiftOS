// RECON-PAGE P0 rules. Run: npm run test:reconpage
import { reconTopSlides, RECON_TOP_CARS, isReconCar, isUsedCar, isStockCar, stockHeadingKeys, splitRecon, reconLedger, showReconLedger, reconSubline } from '../src/utils/reconPage.js';
import { reconCopy, RECON_COPY } from '../src/config/reconPageCopy.js';

let pass = 0, fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass++; else { fail++; console.error(`FAIL ${name}\n  got  ${JSON.stringify(got)}\n  want ${JSON.stringify(want)}`); }
};

eq('is_recon true', isReconCar({ is_recon: true }), true);
eq('condition recon', isReconCar({ condition: 'Recon' }), true);
eq('used is not recon', isReconCar({ condition: 'used', is_recon: false }), false);
eq('null car', isReconCar(null), false);

const s = splitRecon([{ id: 1, is_recon: true }, { id: 2, condition: 'new' }, { id: 3, condition: 'recon' }, { id: 4, condition: 'used' }, { id: 5, is_model_card: true }, { id: 6, new_car_model_id: 'x' }]);
eq('split stock = recon + used', s.recon.map((c) => c.id), [1, 3, 4]);
eq('split other = new + model cards', s.other.map((c) => c.id), [2, 5, 6]);
// USED-RECON: recon and used are one stock group.
eq('used is used', isUsedCar({ condition: 'used' }), true);
eq('blank condition counts as used', isUsedCar({}), true);
eq('recon is not used', isUsedCar({ condition: 'recon' }), false);
eq('new is not used', isUsedCar({ condition: 'new' }), false);
eq('model card is not used', isUsedCar({ is_model_card: true }), false);
eq('stock: used', isStockCar({ condition: 'used' }), true);
eq('stock: new', isStockCar({ condition: 'new' }), false);
eq('heading: only recon keeps auction title', stockHeadingKeys([{ condition: 'recon' }]), { eyebrow: 'stockEyebrow', title: 'stockTitle' });
eq('heading: only used', stockHeadingKeys([{ condition: 'used' }]), { eyebrow: 'stockEyebrowUsed', title: 'stockTitleUsed' });
eq('heading: mixed', stockHeadingKeys([{ condition: 'used' }, { is_recon: true }]), { eyebrow: 'stockEyebrowMixed', title: 'stockTitleUsed' });
for (const k of ['stockEyebrowUsed', 'stockEyebrowMixed', 'stockTitleUsed', 'notApplicable']) for (const l of ['en', 'ms']) eq(`copy ${l} ${k}`, typeof RECON_COPY[l][k], 'string');
eq('split empty', splitRecon(undefined), { recon: [], other: [] });

eq('ledger full', reconLedger({ auction_grade: ' 4.5 ', interior_grade: 'B', mileage: '38200.4', import_country: 'Japan' }),
  { grade: '4.5', interior: 'B', mileage: 38200, origin: 'Japan' });
eq('ledger missing is null, never a guess', reconLedger({}), { grade: null, interior: null, mileage: null, origin: null });
eq('zero mileage is not stated', reconLedger({ mileage: 0 }).mileage, null);
eq('grade is cut at 8', reconLedger({ auction_grade: '123456789012' }).grade, '12345678');

eq('premium + recon', showReconLedger({ is_recon: true }, false), true);
eq('lite page keeps basic cards', showReconLedger({ is_recon: true }, true), false);
eq('premium + used', showReconLedger({ condition: 'used' }, false), false);

// The claim line is fixed, in both languages, and names the seller.
eq('claim en', reconCopy('en').claim('Aiman'), 'As stated by Aiman. Drevo has not checked it.');
eq('claim ms', reconCopy('ms').claim('Aiman'), 'Seperti dinyatakan oleh Aiman. Drevo tidak menyemaknya.');
eq('unknown lang falls back to en', reconCopy('fr'), RECON_COPY.en);
// Both languages carry the same keys, so a line can never be missing in one of them.
eq('en and ms have the same keys', Object.keys(RECON_COPY.en).sort(), Object.keys(RECON_COPY.ms).sort());
// No default word may borrow Drevo's authority (plan: verified / certified / authorised / official).
const words = JSON.stringify(Object.values(RECON_COPY).map((c) => Object.entries(c).filter(([k]) => k !== 'claim')));
eq('no authority words in defaults', /verified|certified|authori[sz]ed|official|disahkan|diperakui|rasmi/i.test(words), false);

eq('subline', reconSubline({ colour: 'White', engine_cc: 2487, state: 'Selangor' }), 'White \u00b7 2.5L \u00b7 Selangor');
eq('subline skips missing', reconSubline({ state: 'Johor' }), 'Johor');

// RECON-TOP
{
  const car = (id, img = true) => ({ id, images: img ? ['x.jpg'] : [] });
  const cars = [car('a'), car('b'), car('c', false), car('d')];
  eq('top: cars with a photo, page order', reconTopSlides(cars).map((x) => x.id), ['a', 'b', 'd']);
  eq('top: unticked car leaves', reconTopSlides(cars, { hide: ['b'] }).map((x) => x.id), ['a', 'd']);
  eq('top: cover first when on', reconTopSlides(cars, { cover: true, coverUrl: 'c.jpg' }).map((x) => x.id), ['cover', 'a', 'b', 'd']);
  eq('top: cover switch without a cover photo does nothing', reconTopSlides(cars, { cover: true }).map((x) => x.id), ['a', 'b', 'd']);
  eq('top: all unticked + no cover = all cars, never empty', reconTopSlides(cars, { hide: ['a', 'b', 'd'] }).map((x) => x.id), ['a', 'b', 'd']);
  eq('top: all unticked + cover = cover only', reconTopSlides(cars, { hide: ['a', 'b', 'd'], cover: true, coverUrl: 'c.jpg' }).map((x) => x.id), ['cover']);
  eq('top: capped', reconTopSlides(Array.from({ length: 9 }, (_, k) => car(`c${k}`))).length, RECON_TOP_CARS);
  eq('top: no cars', reconTopSlides([]), []);
}
console.log(`reconPage: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
