
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

// Only the FALLBACK language ships in the entry bundle. ms.json is fetched as
// its own chunk and only when it is actually the active language.
//
// Both locale files used to be static imports here, so every visitor on the
// public marketplace downloaded ~32 KB gzipped of translations to use ~16 KB of
// them. en stays static on purpose: it is `fallbackLng`, so having it present
// synchronously guarantees a key never renders raw no matter what happens to
// the ms fetch.
import enTranslations from './locales/en.json';
import { getChosenLang, setChosenLang, normalizeLang, DEFAULT_LANG } from './langPrefs';

// Mirrors the `detection.order` below so we know before init whether the ms
// chunk is needed: ?lng= (view only), then the visitor's explicit BM/EN pick
// (langPrefs), then Malay. The browser's own language is NOT consulted: the
// site is Malay first, and English is something a visitor chooses.
function detectInitialLang() {
  try {
    const qs = normalizeLang(new URLSearchParams(window.location.search).get('lng'));
    if (qs) return qs;
  } catch {
    // no window (tests) — fall through
  }
  return getChosenLang() || DEFAULT_LANG;
}

const detector = new LanguageDetector();
detector.addDetector({ name: 'chosen', lookup: () => getChosenLang() });
detector.addDetector({ name: 'malayDefault', lookup: () => DEFAULT_LANG });

i18n
  .use(detector)
  .use(initReactI18next)
  .init({
    resources: {
      en: {
        translation: enTranslations
      }
    },
    fallbackLng: 'en',
    debug: false,
    detection: {
      order: ['querystring', 'chosen', 'malayDefault'],
      // The detector's own cache is off: only an explicit BM/EN press is saved
      // (see the changeLanguage wrapper below), never an automatic guess.
      caches: [],
    },
    interpolation: {
      escapeValue: false,
    },
    react: {
      // Non-default, and REQUIRED for the lazy locale above: react-i18next only
      // re-renders on `languageChanged` out of the box, so a bundle added after
      // init (loadLocale below, or the language toggle) would sit in the store
      // unused until some other state change happened to flush it.
      bindI18nStore: 'added',
    }
  });

const loaded = { en: true };

// Fetches a locale chunk and registers it. Safe to call repeatedly.
export function loadLocale(lng) {
  const code = (lng || '').split('-')[0];
  if (code !== 'ms' || loaded.ms) return Promise.resolve();
  return import('./locales/ms.json')
    .then((mod) => {
      i18n.addResourceBundle('ms', 'translation', mod.default, true, true);
      loaded.ms = true;
    })
    .catch(() => {
      // Chunk failed (offline, stale deploy). fallbackLng keeps the UI in
      // English rather than showing raw keys, so this is non-fatal.
    });
}

// Awaited once in main.jsx before the first render so a Malay visitor does not
// see a frame of English. Resolves immediately for English visitors.
export const i18nReady = loadLocale(detectInitialLang());

// Make every language switch fetch its bundle BEFORE the language actually
// flips, so the toggle never renders a frame of English on the way to Malay.
// Patched here rather than at the call sites because there are five of them
// (Header, ShiftOSPage, WaitlistPage, SalesmanLite x2) and a sixth added later
// would silently skip the load. Applied after init() so the detector's own
// startup call is unaffected.
const changeLanguage = i18n.changeLanguage.bind(i18n);
// A call after init that changes the language is a person pressing a language
// button, so this is also where the choice is remembered (setChosenLang) for
// later visits and accounts.
i18n.changeLanguage = (lng, ...rest) => {
  // Re-selecting the language already showing (a page syncing its own state) is not a choice.
  if (normalizeLang(lng) !== normalizeLang(i18n.language)) setChosenLang(lng);
  return loadLocale(lng).then(() => changeLanguage(lng, ...rest));
};

// <html lang> follows the language, for screen readers and browser translate.
const syncHtmlLang = (lng) => {
  try { document.documentElement.lang = normalizeLang(lng) || DEFAULT_LANG; } catch { /* no document */ }
};
syncHtmlLang(i18n.language);
i18n.on('languageChanged', syncHtmlLang);

// Safety net for any path that reaches the store without going through the
// wrapper above. loadLocale is idempotent, so this cannot double-fetch.
i18n.on('languageChanged', (lng) => { loadLocale(lng); });

export default i18n;
