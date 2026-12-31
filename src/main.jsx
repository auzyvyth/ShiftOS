// First: renames old storage keys before anything reads them.
import './utils/renameOldStorage';
import './instrument';
import React, { Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import * as Sentry from '@sentry/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { i18nReady } from './i18n/config';
// Side-effect import, and it must stay ABOVE the render: this registers the
// `beforeinstallprompt` listener at module scope. React mounts behind the
// i18nReady promise below, so a component-level listener can miss the event.
import './utils/installPrompt';
import App from '@/App';
import { logError } from '@/utils/logError';
import ErrorScreen from '@/components/ErrorScreen';
import { purgeDeadImageCaches } from '@/utils/localCache';
import { captureInvite } from '@/utils/invite';
import { adoptServerSeed } from '@/utils/serverSeed';
import { captureRef } from '@/utils/refTracking';
import { startEngagementWatch } from '@/utils/analytics';
import '@/index.css';
import { isChunkLoadError, hardReload, claimAutoReload } from './utils/chunkReload';
import { holdWhileLive } from './utils/reloadAfterLive';

// Before any page reads the saved car list (see src/utils/serverSeed.js).
adoptServerSeed();

// TRACK-REAL: read where this visitor came from (seller ?ref=, ?src= tag, the
// in-app browser, the referrer) ONCE, before any page fires its first event.
// It used to run inside a few pages' effects only, AFTER their first page_view,
// so the marketplace home and /showroom never knew the source at all.
try { captureRef(); } catch { /* storage blocked: tracking only */ }
// TRACK-REAL 2: one 'engaged' event once the site has been on screen 10s.
try { startEngagementWatch(); } catch { /* tracking only */ }

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// After a new deployment, an old tab may reference lazy chunk hashes that no
// longer exist on the server (the request then returns index.html → a "Failed
// to load module script" / MIME error). Auto-reload once so the client picks up
// the fresh build instead of white-screening.
// Benign clipboard rejections: the Clipboard API throws NotAllowedError when a
// copy fires while the document isn't focused (tab switch, mid-gesture) or the
// permission is denied. Nothing broke, nothing to fix — it's pure ops noise, so
// it must never reach error_logs (and never wake the ops Telegram alert).
function isBenignClipboardError(msg = '') {
  return (
    msg.includes("execute 'writeText' on 'Clipboard'") ||
    msg.includes('Document is not focused') ||
    (msg.includes('clipboard') && msg.includes('not allowed'))
  );
}

// Guard: at most 2 automatic reloads in 10 minutes (claimAutoReload), so a chunk that
// genuinely cannot load can't trap the page in an infinite reload loop.
//
// Offline, a reload cannot succeed: it throws away the working app for the
// browser's "site can't be reached" page (seen 2026-10-13: Premium > Handover in
// airplane mode, a tab whose code had never been saved on that phone). So
// offline we wait, and reload the moment the connection is back.
let reloadWhenOnline = false;
// A reload THIS page already started is still healing, not a used-up guard. Vite's
// preloadError (below) reloads first, then the import resolves undefined and the
// boundary sees "reading 'default'" a moment later: without this it logged every
// stale tab after a release as a crash (2026-12-07, drevo.my/ at 17:20 KL).
let reloadStarted = false;
// When the boundary skips logging because a reload is "already healing" the page,
// check that the reload really happened. 2026-12-16 17:33 KL: /salesman-premium/listings
// showed the crash screen 21 minutes after the 17:12 release and error_logs stayed
// empty, because the skip had no follow-up. A page still here after RELOAD_STALL_MS
// means the reload never went through: log it so it shows in Console > Errors.
const RELOAD_STALL_MS = 12000;
let stallTimer = null;
function watchReload(error) {
  if (stallTimer) return;
  stallTimer = setTimeout(() => {
    logError(error, {
      code: 'chunk_reload_stalled',
      context: 'Sentry.ErrorBoundary: stale-code reload did not finish',
      metadata: { waited_ms: RELOAD_STALL_MS, online: navigator.onLine !== false },
    });
  }, RELOAD_STALL_MS);
}
function reloadOnceForChunk() {
  if (reloadStarted) return true;
  // LIVE-HOLD: a seller who is live keeps the screen; this runs again after they close it (utils/reloadAfterLive.js).
  if (holdWhileLive(reloadOnceForChunk)) return true;
  if (navigator.onLine === false) {
    if (!reloadWhenOnline) {
      reloadWhenOnline = true;
      window.addEventListener('online', () => { reloadWhenOnline = false; reloadOnceForChunk(); }, { once: true });
    }
    return true;
  }
  if (!claimAutoReload()) return false; // at most 2 in 10 minutes, see utils/chunkReload.js
  reloadStarted = true;
  hardReload();
  return true;
}

// Branded fallback with a working recovery action. The previous bare-text
// fallback was a dead end when the auto-reload guard had already fired (the
// user just saw "Something went wrong" with no way forward). The button does a
// cache-busting reload that ignores the guard.
function ErrorFallback({ resetError, error }) {
  // Offline, the usual cause is a screen whose code was never saved on this
  // device. Reload cannot fix that without a connection, so offer the way back
  // to the screen they came from (already loaded) instead.
  if (navigator.onLine === false) {
    const goBack = () => { window.history.back(); setTimeout(() => resetError?.(), 0); };
    return (
      <ErrorScreen
        variant="load"
        eyebrow="You're offline"
        title="No signal, no road"
        body="This screen hasn't been opened on this phone yet, so it needs a connection the first time. It opens by itself once you're back online."
        actions={[{ label: 'Go back', onClick: goBack }]}
      />
    );
  }
  // Old code after a release, with the reload already on its way: not a crash, so
  // don't say "that broke down" (2026-12-16, Premium > Listings).
  if (reloadStarted && isChunkLoadError(error?.message)) {
    return (
      <ErrorScreen
        variant="load"
        eyebrow="New version"
        title="Loading the update"
        body="Drevo was just updated. This page is loading the new version now. If it is still here in a few seconds, tap the button."
        actions={[{ label: 'Reload the page', onClick: hardReload }]}
      />
    );
  }
  // Outside the router: href / onClick only, never `to`.
  return (
    <ErrorScreen
      variant="crash"
      eyebrow="Page error"
      title="Well, that broke down"
      body="Something went wrong on this page. Our mechanics have been told. A quick reload usually gets it running again."
      detail={`${String(error?.message || error || 'unknown').slice(0, 160)} · ${window.location.pathname}`}
      actions={[
        { label: 'Reload the page', onClick: hardReload },
        { label: 'Take me home', href: '/' },
      ]}
    />
  );
}

// Vite's own signal when a dynamically imported module fails to preload.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  if (window.__warmingChunks) return; // background warm-up, see src/utils/warmChunks.js
  reloadOnceForChunk();
});

window.addEventListener('unhandledrejection', (event) => {
  if (isChunkLoadError(event.reason?.message)) {
    event.preventDefault();
    reloadOnceForChunk();
    return;
  }
  if (isBenignClipboardError(event.reason?.message)) {
    event.preventDefault();
    return; // copy-while-unfocused — harmless, don't log
  }
  // Chunk reloads self-heal and are noise; everything else is a real ops signal.
  logError(event.reason, { code: 'unhandledrejection', context: 'window.unhandledrejection' });
});

// skipWaiting + clientsClaim activate a new service worker the instant a
// deploy lands, but an already-open tab keeps running its old JS until
// something reloads it — that's the "blank after deploy, needs several
// manual refreshes" report. Two things were wrong with the previous
// approach: (1) registerType 'autoUpdate' made the plugin ALSO fire its own
// internal plain window.location.reload() on activation, racing our
// cache-busting hardReload() — whichever won, a plain reload in an
// aggressively caching mobile webview can be served the same stale document
// back from HTTP cache, silently no-opping; (2) the browser only re-checks
// the SW script for changes on a fresh top-level navigation or ~24h — an
// already-open tab (or a PWA re-opened from the home screen) can sit on a
// stale worker indefinitely with no update check at all.
//
// Fix: registerType is now 'prompt' (vite.config.js) so the plugin never
// reloads on its own; we drive the ONE reload ourselves via the raw
// controllerchange event (fires the instant the new worker actually takes
// over fetches — the earliest point a reload is guaranteed fresh) and always
// cache-bust with hardReload(). We also actively poll for updates so a
// backgrounded/reopened tab checks within seconds instead of waiting on the
// browser's own lazy check.
if ('serviceWorker' in navigator) {
  // Snapshot BEFORE registration: a controller already present means this is
  // a returning tab picking up a real update. No controller yet means this is
  // this tab's first-ever load, and the SW claiming it for the first time is
  // not an "update" worth reloading for.
  const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadControllerAtBoot) reloadOnceForChunk();
  });

  // A failed preload RESOLVES to undefined here instead of rejecting: the
  // vite:preloadError handler above calls preventDefault(), and Vite then
  // returns nothing rather than throwing. Destructuring that crashed with
  // "Cannot destructure property 'registerSW' of undefined" (3 ops alerts,
  // 2026-10-08..12). reloadOnceForChunk() already handles that case.
  import('virtual:pwa-register').then((mod) => {
    if (!mod?.registerSW) return;
    mod.registerSW({
      immediate: true,
      onRegisteredSW(_url, registration) {
        if (!registration) return;
        const poll = () => registration.update().catch(() => {});
        setInterval(poll, 60_000);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') poll();
        });
        window.addEventListener('focus', poll);
      },
    });
  });
}

// P1-4: the cache-busting hardReload() leaves ?_r=<timestamp> in the address
// bar, which pollutes analytics referrers and canonical URLs. Once the fresh
// document has loaded, strip it back out without a navigation.
(function stripCacheBustParam() {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('_r')) {
      url.searchParams.delete('_r');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }
  } catch { /* ignore */ }
})();

// i18nReady resolves in a microtask for English visitors (en is bundled) and
// awaits one small chunk for Malay ones, so the first paint is already in the
// right language instead of flashing English. It never rejects — a failed
// locale fetch falls back to en — so the app always mounts.
// Reclaim the Cache Storage buckets the old hand-rolled image precache left on
// existing installs — they hold real megabytes and nothing reads them.
purgeDeadImageCaches();
// Before the router runs: /signup and /register redirect and drop ?invite=.
captureInvite();

i18nReady.then(() => {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <Sentry.ErrorBoundary
      fallback={({ resetError, error }) => <ErrorFallback resetError={resetError} error={error} />}
      onError={(error) => {
        // Lazy-route failures are caught here (not as unhandledrejection), so the
        // reload must be triggered from the boundary too.
        // A chunk error the reload guard has already used up is NOT healing: log it too,
        // or the fallback shows with nothing in error_logs (2026-12-07, /dashboard on staging).
        if (isChunkLoadError(error?.message) && reloadOnceForChunk()) {
          if (reloadStarted) watchReload(error); // offline waits for the connection instead
          return;
        }
        logError(error, { code: 'react_error_boundary', context: 'Sentry.ErrorBoundary' });
      }}
    >
      <QueryClientProvider client={queryClient}>
        <Suspense fallback={null}>
          <App />
        </Suspense>
      </QueryClientProvider>
    </Sentry.ErrorBoundary>
  );
});
