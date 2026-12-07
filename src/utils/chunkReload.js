// Stale-code detection + recovery, shared by the app-wide handlers (main.jsx) and the dealer
// dashboard's per-tab error screen (dashboard/widgets.jsx TabErrorBoundary). ONE matcher, so a
// tab never shows "This tab ran into an error" for a failure the app knows how to heal (2026-12-06:
// Storefront showed "reading 'default'" after a staging deploy; the tab's own list missed it).
//
// After a new deployment, an old tab may reference lazy chunk hashes that no
// longer exist on the server (the request then returns index.html → a "Failed
// to load module script" / MIME error). Auto-reload once so the client picks up
// the fresh build instead of white-screening.
export function isChunkLoadError(msg = '') {
  if (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('Failed to load module script') ||
    msg.includes('dynamically imported module') ||
    // Safari/WebKit's wording for the exact same stale-chunk failure (this is
    // what iOS Mail's in-app browser throws — it does NOT match any of the
    // Chrome/Firefox strings above, so it fell through to the OOPS screen
    // instead of self-healing). This is React.lazy() choking on an import()
    // that didn't resolve to a real module.
    msg.includes("Cannot read properties of undefined (reading 'default')")
  ) return true;
  // Backup layer: catch wording variants we haven't seen yet without needing a
  // new patch every time a browser phrases this differently. Still scoped to
  // the same failure family (a dynamic import/module chunk that didn't load
  // cleanly) — not a blanket catch-all for unrelated crashes.
  return /\b(chunk|module script|dynamically imported)\b/i.test(msg) ||
    /Unexpected token ['"<]/.test(msg) ||
    /Cannot read propert(y|ies) of undefined \(reading '(default|then)'\)/.test(msg);
}

// Cache-busting reload. A plain location.reload() is not enough in aggressively
// caching in-app webviews (Facebook/Instagram): they re-serve the stale
// index.html from cache, which still references the missing chunk hash, so the
// page crashes again. Appending a changing query param forces the webview to
// bypass its HTTP cache for the document request.
export function hardReload() {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('_r', Date.now().toString());
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }
}
