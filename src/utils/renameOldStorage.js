// Device storage used to be prefixed with the old brand name. Move each value to
// the drevo_ name once, so saved cars, cookie choice and visit id survive.
// Must be imported before anything reads storage (first import in main.jsx).
// Safe to delete once returning visitors have had a few months to pass through.
const OLD = 'xdrive_';

for (const name of ['localStorage', 'sessionStorage']) {
  try {
    const store = window[name];
    for (const key of Object.keys(store)) {
      if (!key.startsWith(OLD)) continue;
      const next = `drevo_${key.slice(OLD.length)}`;
      if (store.getItem(next) === null) store.setItem(next, store.getItem(key));
      store.removeItem(key);
    }
  } catch { /* storage blocked: nothing to move */ }
}
