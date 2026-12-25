import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, Check, Copy, ExternalLink, MessageCircle } from 'lucide-react';
import { usePushNotifications, isIOS, isStandalone, isInAppBrowser, isAndroid } from '../../hooks/usePushNotifications';
import { inAppName } from '../../utils/inAppBrowser';
import { isIOSChrome } from '../../utils/installPrompt';
import { waNorm } from '../../utils/findMeWhatsapp';
import { Sheet } from '../../pages/findme/shared';

// FINDME-ALERTS (owner, 2026-12-25): "have a pop-up to ask for notifications. If notification is
// blocked, have a prompt to help how to fix it. And if they don't agree, then we cannot let them add
// the card ... if they themselves cannot be notified when someone texts them, then it would be pointless."
//
// Opened by FindMeWizard.jsx when a signed-in buyer taps "Hantar" on the review screen, BEFORE
// create_find_me_post runs. Asked at the end, not when the form opens: the buyer has just finished
// the form and wants it posted, the moment they are least likely to tap Block (a denied permission
// can never be asked again; see PushPromptStrip.jsx). The request posts only through onPass:
//   onPass({})                    notifications are on for this account on this device
//   onPass({ whatsapp: '601..' }) they could not turn them on and gave a WhatsApp number instead
// Closing the sheet posts nothing; the answers stay in the draft (FindMeWizard saveDraft).
//
// Why a WhatsApp fallback and not a hard block: iPhone only allows web push for a site added to the
// Home Screen, and most buyers arrive inside Instagram / Facebook / Threads, where push does not exist.
// A hard block would turn most phones away. The number goes on the request (find_me_posts.alert_whatsapp,
// migration 20270107a) and only sellers who answer see it; a Drevo alert number can later send to it.
//
// One device state at a time, the same states as onboarding/LeadAlertsStep.jsx (the seller version):
//   ask, denied (unblock steps), ios (add to Home Screen), inapp (open in Chrome / Safari),
//   unsupported, and 'wa' (the number). Every state but 'ask' offers WhatsApp; 'ask' offers it
//   only after a failed or dismissed try, so notifications stay the first choice.

const SLOW_MS = 15000;
const PASS_PAUSE_MS = 900;

export default function BuyerAlertsGate({ userId, onPass, onClose, waReady = true }) {
  const { t } = useTranslation();
  const push = usePushNotifications(userId);
  const [waitedOut, setWaitedOut] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [slow, setSlow] = useState(false);
  const [note, setNote] = useState(null); // null | 'dismissed' | 'failed' | 'iosStill'
  const [tried, setTried] = useState(false);
  const [turnedOn, setTurnedOn] = useState(false);
  const [wa, setWa] = useState(false);
  const [num, setNum] = useState('');
  const [numErr, setNumErr] = useState('');
  const [copied, setCopied] = useState(false);
  const passed = useRef(false);
  const autoTried = useRef(false);

  const pass = (extra = {}) => {
    if (passed.current) return;
    passed.current = true;
    onPass(extra);
  };

  useEffect(() => {
    const timer = setTimeout(() => setWaitedOut(true), 5000);
    return () => clearTimeout(timer);
  }, []);

  // Already on for this account on this device: post straight away, nothing to ask.
  useEffect(() => {
    if ((push.subscribed && push.checked) || turnedOn) {
      const timer = setTimeout(() => pass(), turnedOn ? PASS_PAUSE_MS : 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [push.subscribed, push.checked, turnedOn]); // eslint-disable-line react-hooks/exhaustive-deps

  // No push key on this deploy: nothing the buyer can do, so never block on our own setup.
  useEffect(() => { if (!push.configured) pass(); }, [push.configured]); // eslint-disable-line react-hooks/exhaustive-deps

  // Permission already granted (e.g. given as a guest before signing in) but this account has no
  // device row yet: saving it needs no tap and shows no browser pop-up, so do it at once.
  useEffect(() => {
    if (!push.checked || push.subscribed || autoTried.current) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    if (isIOS() && !isStandalone()) return;
    autoTried.current = true;
    push.enable().then((r) => { if (r?.ok) setTurnedOn(true); }).catch(() => {});
  }, [push.checked, push.subscribed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Unblocked in site settings while this was open, or Chrome's quiet bell answered late.
  const { recheck } = push;
  useEffect(() => {
    if (typeof navigator === 'undefined') return undefined;
    let status = null;
    let alive = true;
    navigator.permissions?.query?.({ name: 'notifications' }).then((st) => {
      if (!alive) return;
      status = st;
      st.onchange = () => { recheck(); };
    }).catch(() => {});
    return () => { alive = false; if (status) status.onchange = null; };
  }, [recheck]);

  const mode = (() => {
    if ((push.subscribed && push.checked) || turnedOn) return 'on';
    if (wa) return 'wa';
    if (isInAppBrowser()) return 'inapp';
    if (isIOS() && !isStandalone()) return 'ios';
    if (!push.supported) return 'unsupported';
    if (push.permission === 'denied') return 'denied';
    return 'ask';
  })();

  // The tap must start the request inside the tap, or the browser will not ask.
  const turnOn = async () => {
    setNote(null);
    setWaiting(true);
    setSlow(false);
    const slowTimer = setTimeout(() => setSlow(true), SLOW_MS);
    let r;
    try { r = await push.enable(); } catch { r = { ok: false, reason: 'error' }; }
    clearTimeout(slowTimer);
    setWaiting(false);
    setSlow(false);
    setTried(true);
    if (r?.ok) { setTurnedOn(true); return; }
    if (r?.reason === 'denied' || r?.reason === 'ios_needs_install' || r?.reason === 'unsupported') return; // the state moves on its own
    setNote(r?.reason === 'dismissed' ? 'dismissed' : 'failed');
  };

  // After an unblock Chrome needs a reload. The draft is saved at the review step, and
  // ?post=1 reopens the review screen (FindMePage.jsx).
  const reload = () => { window.location.href = `${window.location.origin}/find-me?post=1`; };

  const postWithWa = () => {
    const v = waNorm(num);
    if (!v) { setNumErr(t('fm.alerts.waBad')); return; }
    setNumErr('');
    pass({ whatsapp: v });
  };

  const link = `${window.location.origin}/find-me`;
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setCopied(false); }
  };
  const chromeIntent = `intent://${window.location.host}/find-me#Intent;scheme=https;package=com.android.chrome;end`;

  const P = { margin: '0 0 14px', fontSize: 15, color: '#4b5563', lineHeight: 1.6 };
  const OL = { margin: '0 0 16px', paddingLeft: 20, fontSize: 14, color: '#374151', lineHeight: 1.7 };
  const NOTE = { margin: '12px 0 0', fontSize: 13.5, color: '#4b5563', lineHeight: 1.5 };
  const WARN = { ...NOTE, color: '#b91c1c' };
  const LINK = { display: 'block', margin: '16px auto 0', background: 'none', border: 'none', color: '#4b5563', fontSize: 14, textDecoration: 'underline', cursor: 'pointer', fontFamily: 'inherit' };

  const waOffer = waReady && (
    <button type="button" style={LINK} onClick={() => { setWa(true); setNote(null); }}>
      {t('fm.alerts.useWa')}
    </button>
  );

  // Still checking whether this device is already on: say so instead of flashing the ask.
  if (mode === 'ask' && !push.checked && !waitedOut) {
    return <Sheet title={t('fm.alerts.title')} onClose={onClose}><p style={P}>{t('fm.alerts.checking')}</p></Sheet>;
  }

  if (mode === 'on') {
    return (
      <Sheet title={t('fm.alerts.onTitle')} onClose={onClose}>
        <p style={{ ...P, display: 'flex', gap: 8, alignItems: 'center' }}><Check size={18} color="#16a34a" /> {t('fm.alerts.on')}</p>
      </Sheet>
    );
  }

  if (mode === 'wa') {
    return (
      <Sheet title={t('fm.alerts.waTitle')} onClose={onClose}>
        <p style={P}>{t('fm.alerts.waIntro')}</p>
        <label htmlFor="fm-alert-wa" style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#374151', margin: '0 0 6px' }}>{t('fm.alerts.waLabel')}</label>
        <input id="fm-alert-wa" className="fmw-field" type="tel" inputMode="tel" autoComplete="tel" placeholder={t('fm.alerts.waPlaceholder')}
          value={num} onChange={(e) => { setNum(e.target.value); setNumErr(''); }} />
        {numErr && <p role="alert" className="fmw-err">{numErr}</p>}
        <p style={{ ...NOTE, margin: '10px 0 16px' }}>{t('fm.alerts.waConsent')}</p>
        <button type="button" className="fm-btn red" style={{ width: '100%' }} onClick={postWithWa}>
          <MessageCircle size={16} /> {t('fm.alerts.waPost')}
        </button>
        <button type="button" style={LINK} onClick={() => setWa(false)}>{t('fm.alerts.backToNotif')}</button>
      </Sheet>
    );
  }

  if (mode === 'inapp') {
    return (
      <Sheet title={t('fm.alerts.inappTitle')} onClose={onClose}>
        <p style={P}>{t('fm.alerts.inappIntro', { app: inAppName() || t('fm.alerts.anApp'), browser: isIOS() ? 'Safari' : 'Chrome' })}</p>
        {isAndroid() ? (
          <a href={chromeIntent} className="fm-btn red" style={{ width: '100%', textDecoration: 'none' }}><ExternalLink size={16} /> {t('fm.alerts.openChrome')}</a>
        ) : (
          <>
            <p style={P}>{t('fm.alerts.inappIos')}</p>
            <button type="button" className="fm-btn red" style={{ width: '100%' }} onClick={copyLink}><Copy size={16} /> {copied ? t('fm.alerts.copied') : t('fm.alerts.copyLink')}</button>
          </>
        )}
        <p style={NOTE}>{t('fm.alerts.inappNote')}</p>
        {waOffer}
      </Sheet>
    );
  }

  if (mode === 'ios') {
    return (
      <Sheet title={t('fm.alerts.iosTitle')} onClose={onClose}>
        <p style={P}>{t('fm.alerts.iosIntro')}</p>
        <ol style={OL}>
          <li>{isIOSChrome() ? t('fm.alerts.iosStep1Chrome') : t('fm.alerts.iosStep1')}</li>
          <li>{t('fm.alerts.iosStep2')}</li>
          <li>{t('fm.alerts.iosStep3')}</li>
        </ol>
        {waOffer}
      </Sheet>
    );
  }

  if (mode === 'unsupported') {
    return (
      <Sheet title={t('fm.alerts.title')} onClose={onClose}>
        <p style={P}>{t('fm.alerts.unsupported')}</p>
        {waReady
          ? <button type="button" className="fm-btn red" style={{ width: '100%' }} onClick={() => setWa(true)}><MessageCircle size={16} /> {t('fm.alerts.waTitle')}</button>
          : <p style={WARN}>{t('fm.alerts.waNotReady')}</p>}
      </Sheet>
    );
  }

  if (mode === 'denied') {
    return (
      <Sheet title={t('fm.alerts.deniedTitle')} onClose={onClose}>
        <p style={P}>{t('fm.alerts.deniedIntro')}</p>
        <ol style={OL}>
          <li>{t('fm.alerts.deniedStep1')}</li>
          <li>{t('fm.alerts.deniedStep2')}</li>
          <li>{t('fm.alerts.deniedStep3')}</li>
        </ol>
        <button type="button" className="fm-btn red" style={{ width: '100%' }} onClick={reload}>{t('fm.alerts.recheck')}</button>
        {waOffer}
      </Sheet>
    );
  }

  // ask
  return (
    <Sheet title={t('fm.alerts.title')} onClose={onClose}>
      <p style={P}>{t('fm.alerts.intro')}</p>
      <p style={{ ...P, fontSize: 14 }}>{t('fm.alerts.why')}</p>
      <button type="button" className="fm-btn red" style={{ width: '100%' }} disabled={waiting && !slow} onClick={turnOn}>
        <Bell size={16} /> {waiting ? t('fm.alerts.turningOn') : t('fm.alerts.turnOn')}
      </button>
      {waiting && !slow && <p style={NOTE}>{t('fm.alerts.waiting')}</p>}
      {slow && <p style={NOTE}>{t('fm.alerts.slow')}</p>}
      {!waiting && note === 'dismissed' && <p style={WARN}>{t('fm.alerts.dismissed')}</p>}
      {!waiting && note === 'failed' && <p style={WARN}>{t('fm.alerts.failed')}</p>}
      {tried && !waiting && waOffer}
    </Sheet>
  );
}
