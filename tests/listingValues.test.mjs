// Run: npm run test:listingvalues. The JS cleaners must give the same word as the SQL
// `listing_norm_*` functions (migration 20261214a). Every spelling found live on 2026-12-14 is here.
import { normTransmission, normCondition, normConditionGrade, normFuel, normBodyType } from '../src/utils/carFormOptions.js';

const cases = [
  ...[['Auto','Auto'],['Automatic','Auto'],['CVT','Auto'],['D-CVT','Auto'],['e-CVT','Auto'],['7-speed DCT','Auto'],
      ['4-speed auto','Auto'],['6-speed auto','Auto'],['8-speed auto','Auto'],['a','Auto'],['AMT','Auto'],
      ['Manual','Manual'],['5-speed manual','Manual'],['6-speed manual','Manual'],['m','Manual'],['6MT','Manual'],
      ['', null],[null, null],['banana', null]].map(([v, w]) => [`transmission ${v}`, normTransmission(v), w]),
  ...[[['recon'],'recon'],[['Recon'],'recon'],[['Recond'],'recon'],[['reconditioned'],'recon'],[['new'],'new'],[['used'],'used'],
      [['Good', false],'used'],[['Good', true],'recon'],[['Excellent', true],'recon'],[[null, false], null],[[null, true],'recon']]
      .map(([a, w]) => [`condition ${a.join('/')}`, normCondition(...a), w]),
  ['grade good', normConditionGrade('good'), 'Good'], ['grade needs work', normConditionGrade('Needs work'), 'Needs work'], ['grade recon', normConditionGrade('recon'), null],
  ...[['Petrol','Petrol'],['gas','Petrol'],['Diesel','Diesel'],['Hybrid','Hybrid'],['Mild Hybrid','Hybrid'],['Plug-in hybrid','Plug-in hybrid'],
      ['PHEV','Plug-in hybrid'],['Electric','Electric'],['electricity','Electric'],['EV','Electric'],['', null],['steam', null]]
      .map(([v, w]) => [`fuel ${v}`, normFuel(v), w]),
  ...[['SUV','SUV'],['suv','SUV'],['Sedan','Sedan'],['Convertible','Coupe'],['Wagon', 'Wagon'],['station wagon', 'Wagon'],['minivan','MPV'],['pickup truck','Pickup'],['', null]]
      .map(([v, w]) => [`body ${v}`, normBodyType(v), w]),
];
let pass = 0; const fails = [];
for (const [label, got, want] of cases) (got === want ? pass++ : fails.push(`${label}: got ${got}, want ${want}`));
console.log(`listingValues: ${pass} passed, ${fails.length} failed`);
if (fails.length) { fails.forEach((f) => console.log('  ' + f)); process.exit(1); }
