// React.lazy with a short retry, for every route in App.jsx (2026-12-08).
//
// Why: when one of a page's code files fails to download, Vite fires
// `vite:preloadError`; main.jsx cancels it (so it can reload instead), and the
// import then RESOLVES TO UNDEFINED rather than failing. React.lazy reads
// `.default` off that and the whole app shows the error screen with
// "Cannot read properties of undefined (reading 'default')". main.jsx reloads
// once to heal it, but a second failure within 10s (flaky connection, or the
// reload itself was the second try) went straight to the error screen
// (ops alert 2026-12-08, /showroom/proton-x50-2021-6983, desktop Chrome).
//
// Fix: try the same import up to 3 times, 0.4s then 0.8s apart, before
// giving up. If every try fails, throw an error with the same wording as
// before, so main.jsx's chunk handling (isChunkLoadError) treats it the same.
import { lazy } from 'react';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function loadWithRetry(factory, tries = 3, delayMs = 400) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const mod = await factory();
      if (mod && mod.default !== undefined) return mod;
      lastErr = new TypeError("Cannot read properties of undefined (reading 'default')");
    } catch (e) {
      lastErr = e;
    }
    if (i < tries - 1) await wait(delayMs * (i + 1));
  }
  throw lastErr;
}

export function lazyRetry(factory) {
  return lazy(() => loadWithRetry(factory));
}
