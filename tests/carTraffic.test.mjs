import assert from 'node:assert/strict';
import { countCarEvents, postsByCar, slugCarStats30 } from '../src/utils/carTraffic.js';

// One per visit per car, views and taps apart, other events ignored.
assert.deepEqual(countCarEvents([
  { id: '1', car_id: 'a', session_id: 's1', event_type: 'car_view' },
  { id: '2', car_id: 'a', session_id: 's1', event_type: 'car_view' },
  { id: '3', car_id: 'a', session_id: 's1', event_type: 'whatsapp_click' },
  { id: '4', car_id: 'a', session_id: 's1', event_type: 'call_click' },
  { id: '5', car_id: 'a', session_id: 's2', event_type: 'link_visit' },
  { id: '6', car_id: 'b', session_id: null, event_type: 'whatsapp_click' },
  { id: '7', car_id: 'b', session_id: 's1', event_type: 'card_click' },
  { id: '8', car_id: null, session_id: 's1', event_type: 'car_view' },
]), { a: { views: 2, enquiries: 1 }, b: { views: 0, enquiries: 1 } });

// Posts of one car add up; a number nobody reported stays null, never 0.
assert.deepEqual(postsByCar([
  { slug: 'x', views: 10, likes: 2, nets: { facebook: { comments: 1 }, instagram: { comments: 2 } } },
  { slug: 'x', views: 5, likes: null, nets: { tiktok: {} } },
  { slug: 'y', views: null, likes: null, nets: { facebook: {} } },
  { slug: null, views: 99, likes: 9, nets: {} },
]), {
  x: { posts: 2, views: 15, likes: 2, comments: 3 },
  y: { posts: 1, views: null, likes: null, comments: null },
});

// The read asks only for this seller's page name, pages through, and says null when it fails.
const calls = [];
const client = (pages, error = null) => ({
  from() {
    const q = {
      select: () => q, in: () => q, not: () => q, gte: () => q, order: () => q,
      eq: (col, v) => { calls.push([col, v]); return q; },
      range: async (from) => ({ data: error ? null : pages[from / 1000] || [], error }),
    };
    return q;
  },
});
const full = Array.from({ length: 1000 }, (_, i) => ({ id: `${i}`, car_id: 'a', session_id: `s${i}`, event_type: 'car_view' }));
assert.deepEqual(await slugCarStats30(client([full, [{ id: 'z', car_id: 'a', session_id: 'zz', event_type: 'car_view' }]]), 'me'), { a: { views: 1001, enquiries: 0 } });
assert.deepEqual(calls[0], ['salesman_slug', 'me']);
const log = console.error; console.error = () => {};
assert.equal(await slugCarStats30(client([], { message: 'no' }), 'me'), null);
console.error = log;

console.log('carTraffic: ok');
