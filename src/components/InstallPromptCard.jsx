import React from 'react';
import { createPortal } from 'react-dom';
import { Download, Share, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

// Presentation only. Lazy-loaded by InstallPrompt so none of this markup rides
// in the entry bundle. That mattered more when the card was operator-only; the
// marketplace can render it now, but most of its traffic still never sees it —
// already installed, an in-app webview, snoozed, or gone before the six-second
// delay elapses — so the chunk stays deferred. (Same reasoning as
// ConsentBanner's lazy LegalModal.) All the gating logic lives in the eager
// gate; by the time this mounts the decision to show has already been made.
// The name is DrevoOS on both surfaces because there is ONE manifest and it
// installs one app: short_name 'DrevoOS' (vite.config.js) is what the home
// screen will read, so promising a buyer "Drevo" here would hand them an icon
// called something else. Only the reason changes — an operator installs to work
// out of it, a buyer installs to be reachable.
//
// Words are in en.json / ms.json under "installCard" (PUSH-INSTALL-GAPS,
// 2026-12-21: the card was English only on a Malay-first app). The iPhone line
// now has a Chrome version too, see utils/installPrompt.js iosInstallBrowser().
const COPY_KEYS = {
  app: { native: 'installCard.appNative', ios: 'installCard.appIos' },
  // The buyer iPhone line is worth the extra clause: on an iPhone this is not a
  // convenience, it is the only way a seller's reply can ever reach them.
  buyer: { native: 'installCard.buyerNative', ios: 'installCard.buyerIos' },
};

// iosBrowser: 'safari' | 'chrome' (only read when mode is 'ios').
export default function InstallPromptCard({ mode, iosBrowser = 'safari', audience = 'app', onInstall, onDismiss }) {
  const { t } = useTranslation();
  const keys = COPY_KEYS[audience] || COPY_KEYS.app;
  return createPortal(
    <>
      <style>{`@keyframes xdriveInstallIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}`}</style>
      <div
        style={{
          position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 99999,
          // The container spans the viewport so the card can centre itself, but
          // must not swallow clicks on the panel either side of it.
          pointerEvents: 'none',
          padding: '12px max(12px, env(safe-area-inset-left, 12px)) max(12px, env(safe-area-inset-bottom, 12px))',
        }}
      >
        <div
          role="region"
          aria-label={t('installCard.titleNative')}
          style={{
            pointerEvents: 'auto',
            maxWidth: 420, margin: '0 auto',
            display: 'flex', alignItems: 'flex-start', gap: 12,
            // Dark card on purpose: the dealer dashboard is light and the
            // salesman panels are dark, and a dark snackbar is the conventional
            // treatment over both. Tokens match the app's sonner <Toaster/>.
            background: '#111118',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: 14,
            boxShadow: '0 12px 40px rgba(0,0,0,0.45)',
            padding: '13px 14px',
            fontFamily: 'system-ui, sans-serif',
            animation: 'xdriveInstallIn 220ms ease-out',
          }}
        >
          <span
            aria-hidden="true"
            style={{
              flexShrink: 0, width: 34, height: 34, borderRadius: 9,
              // No tint fill (owner's design rule): the colour sits on the border.
              background: 'transparent',
              border: '1px solid rgba(248,113,113,0.6)',
              boxSizing: 'border-box',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            {mode === 'ios'
              ? <Share size={17} color="#f87171" />
              : <Download size={17} color="#f87171" />}
          </span>

          <div style={{ minWidth: 0, flex: 1 }}>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#fff' }}>
              {mode === 'ios' ? t('installCard.titleIos') : t('installCard.titleNative')}
            </p>

            {mode === 'ios' ? (
              <p style={{ margin: '5px 0 0', fontSize: 12.5, lineHeight: 1.55, color: 'rgba(255,255,255,0.62)' }}>
                {iosBrowser === 'chrome' ? t('installCard.stepsChrome') : t('installCard.stepsSafari')}{' '}
                <span style={{ color: 'rgba(255,255,255,0.9)', fontWeight: 600 }}>{t('installCard.addToHomeScreen')}</span>.
                {' '}{t(keys.ios)}
              </p>
            ) : (
              <>
                <p style={{ margin: '5px 0 0', fontSize: 12.5, lineHeight: 1.55, color: 'rgba(255,255,255,0.62)' }}>
                  {t(keys.native)}
                </p>
                <button
                  type="button"
                  onClick={onInstall}
                  style={{
                    marginTop: 11, padding: '8px 15px', borderRadius: 9, border: 'none',
                    background: '#dc2626', color: '#fff',
                    fontSize: 13, fontWeight: 700, fontFamily: 'inherit', cursor: 'pointer',
                  }}
                >
                  {t('installCard.install')}
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label={t('installCard.dismiss')}
            style={{
              flexShrink: 0, background: 'none', border: 'none', padding: 4, margin: -4,
              color: 'rgba(255,255,255,0.45)', cursor: 'pointer', display: 'flex',
            }}
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </>,
    document.body,
  );
}
