// npm run test:lazyretry — the route loader retries a failed / empty import.
import assert from 'node:assert/strict';
import { loadWithRetry } from '../src/utils/lazyRetry.js';

const Page = () => null;

// 1. Works first time.
assert.equal((await loadWithRetry(async () => ({ default: Page }), 3, 1)).default, Page);

// 2. Vite's cancelled preload: resolves undefined once, then the module.
let n = 0;
const flaky = async () => (++n === 1 ? undefined : { default: Page });
assert.equal((await loadWithRetry(flaky, 3, 1)).default, Page);
assert.equal(n, 2);

// 3. A rejected import, then success.
n = 0;
const rejectsOnce = async () => { if (++n === 1) throw new Error('Failed to fetch dynamically imported module'); return { default: Page }; };
assert.equal((await loadWithRetry(rejectsOnce, 3, 1)).default, Page);

// 4. Always empty: gives up after 3 tries with the old wording (main.jsx still recognises it).
n = 0;
await assert.rejects(
  loadWithRetry(async () => { n++; return undefined; }, 3, 1),
  /reading 'default'/,
);
assert.equal(n, 3);

console.log('lazyRetry: 4 cases pass');
