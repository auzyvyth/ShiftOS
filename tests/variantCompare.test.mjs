// npm run test:variantcompare
import assert from 'node:assert/strict';
import { compareVariants } from '../src/utils/variantCompare.js';

const v = (id, price, specs = {}, over = {}) => ({ model_id: id, variant: id, price, specs, ...over });
const run = (list, a = list[0].model_id, b = list[list.length - 1].model_id) => compareVariants(list, a, b);

// Cheaper side first whatever order they are picked in; numbers only when both state them.
{
  const list = [
    v('G', 46500, { power_ps: 94, airbags: 4, wheels: '14-inch alloy', torque_nm: 121, safety: ['Rear parking sensors', '4 airbags'], features: ['LED headlamps', 'Manual air-con'] }),
    v('AV', 59900, { power_ps: 102, airbags: 6, wheels: '15-inch alloy', safety: ['Autonomous emergency braking', 'Parking sensors (2 front, 2 rear)', '6 airbags'], features: ['LED headlamps', 'Manual air-con', 'Front dash cam'] }),
  ];
  const c = run(list, 'AV', 'G');
  assert.equal(c.low.model_id, 'G');
  assert.equal(c.high.model_id, 'AV');
  assert.deepEqual(c.rows.map((r) => r.key), ['power', 'airbags', 'wheels']); // torque: AV states none
  assert.deepEqual(c.adds, ['Autonomous emergency braking', 'Front dash cam']);
  assert.deepEqual(c.differs, [{ key: 'psensor', low: 'Rear parking sensors', high: 'Parking sensors (2 front, 2 rear)' }]);
}

// What the cheaper one has and the dearer one does not list is never mentioned.
{
  const c = run([
    v('Executive', 89800, { features: ['Electronic parking brake', 'LED headlamps'] }),
    v('Flagship', 113300, { features: ['LED headlamps', 'Panoramic sunroof'] }),
  ]);
  assert.deepEqual(c.adds, ['Panoramic sunroof']);
  assert.deepEqual(c.differs, []);
}

// A missing list on one side hides the whole equipment list, never "adds everything".
{
  const c = run([v('E', 90000, { power_ps: 121 }), v('RS', 111000, { power_ps: 126, features: ['Sunroof'], safety: ['Lane keep assist'] })]);
  assert.equal(c.hasEquipment, false);
  assert.deepEqual(c.adds, []);
  assert.deepEqual(c.rows.map((r) => r.key), ['power']);
  const d = run([v('a', 1, { features: ['LED headlamps'] }), v('b', 2, { features: ['LED headlamps'], safety: ['Reverse camera'] })]);
  assert.equal(d.hasEquipment, false);
}

// "Everything on the X, plus" is filled in from X of the same model.
{
  const list = [
    v('Dynamic Standard Range', 100000, { features: ['360-degree camera', 'Adaptive cruise control', '12.8-inch rotating touchscreen'] }),
    v('Premium Extended Range', 124900, { features: ['Everything on the Dynamic, plus', 'Panoramic glass roof', 'Higher charging speed'] }),
  ];
  const c = run(list);
  assert.deepEqual(c.adds, ['Panoramic glass roof']);
  // Parent unknown: the dearer side still only adds; as the cheaper side it claims nothing.
  const lost = run([v('Base', 1, { features: ['Everything on the Nothing, plus', 'Sunroof'] }), v('Top', 2, { features: ['Sunroof', 'Wireless charger'] })]);
  assert.equal(lost.hasEquipment, false);
}

// One thing worded two ways is not new.
{
  const c = run([
    v('a', 1, { features: ['LED projector headlamps with auto high beam', 'Keyless entry and push start', 'Automatic climate control'] }),
    v('b', 2, { features: ['LED projector headlamps', 'Auto high beam', 'Keyless push start', 'Automatic climate control'] }),
  ]);
  assert.deepEqual(c.adds, []);
  assert.deepEqual(c.differs, []);
}

// The same variant twice, or one that is not there, is no comparison.
{
  const list = [v('a', 1), v('b', 2)];
  assert.equal(compareVariants(list, 'a', 'a'), null);
  assert.equal(compareVariants(list, 'a', 'zz'), null);
}

console.log('variantCompare: ok');
