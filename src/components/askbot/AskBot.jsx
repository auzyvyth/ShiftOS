import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Smile, Sparkles, X } from 'lucide-react';
import { useCompare } from '../../hooks/useCompare';

// The floating car assistant (ASK-2, owner 2026-12-05), on the marketplace home "/" and
// "/showroom" only (gate in App.jsx). This file is the launcher alone: the round button and the
// line that slides out of it. The chat (AskBotPanel) and the matcher download on the first tap.
//
// Nudge rhythm (owner's spec): a line slides out to the left, stays 2 s, slides back in, then
// waits 30 s, next line, on and on. It stops for the rest of the visit once the chat has been
// opened: the buyer has found it, and repeating it then only covers the page.
const Panel = lazy(() => import('./AskBotPanel'));
const preloadPanel = () => { import('./AskBotPanel'); };

const FIRST_DELAY = 4000;
const SHOW_FOR = 2000;
const GAP = 30000;
const USED_KEY = 'xd_askbot_used';

function useIsPhone() {
  const q = '(max-width: 640px)';
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setPhone(m.matches);
    m.addEventListener?.('change', on);
    return () => m.removeEventListener?.('change', on);
  }, []);
  return phone;
}

export default function AskBot() {
  const { t } = useTranslation();
  const phone = useIsPhone();
  const { compareIds } = useCompare();
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(() => { try { return sessionStorage.getItem(USED_KEY) === '1'; } catch { return false; } });
  const [nudgeOn, setNudgeOn] = useState(false);
  const [nudgeIdx, setNudgeIdx] = useState(0);
  const timers = useRef([]);

  const nudges = [t('askbot.nudge.1'), t('askbot.nudge.2'), t('askbot.nudge.3')];

  useEffect(() => {
    const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
    clear();
    setNudgeOn(false);
    if (open || used) return clear;
    let idx = 0;
    const cycle = (wait) => {
      timers.current.push(setTimeout(() => {
        if (document.hidden) { cycle(GAP); return; }   // nobody is looking: try again later
        setNudgeIdx(idx % 3);
        setNudgeOn(true);
        timers.current.push(setTimeout(() => { setNudgeOn(false); idx += 1; cycle(GAP); }, SHOW_FOR));
      }, wait));
    };
    cycle(FIRST_DELAY);
    return clear;
  }, [open, used]);

  const openChat = () => {
    setOpen(true);
    if (!used) { setUsed(true); try { sessionStorage.setItem(USED_KEY, '1'); } catch { /* private mode */ } }
  };

  // Sit above the compare tray when it is showing (CompareBar: phone bottom 80, desktop 24).
  const lift = compareIds.length > 0;
  const bottom = phone ? (lift ? 146 : 16) : (lift ? 92 : 24);
  const right = phone ? 14 : 24;

  return (
    <>
      <style>{`
        .ab-wrap { position: fixed; z-index: 299; display: flex; align-items: center; font-family: var(--xd-font-body); }
        .ab-btn { position: relative; width: 56px; height: 56px; border-radius: 999px; border: none; cursor: pointer;
          display: flex; align-items: center; justify-content: center; color: #fff;
          box-shadow: 0 10px 24px -8px rgba(192,16,47,0.55), 0 2px 6px rgba(15,23,42,0.18);
          transition: transform 160ms cubic-bezier(.22,1,.36,1); -webkit-tap-highlight-color: transparent; }
        .ab-btn:active { transform: scale(0.94); }
        @media (hover: hover) { .ab-btn:hover { transform: translateY(-2px); } }
        .ab-spark { position: absolute; top: 5px; right: 5px; width: 18px; height: 18px; border-radius: 999px; background: #fff;
          color: #c0102f; display: flex; align-items: center; justify-content: center; box-shadow: 0 1px 3px rgba(15,23,42,0.2); }
        .ab-nudge { position: absolute; right: 66px; bottom: 7px; width: max-content; max-width: min(260px, calc(100vw - 104px));
          background: #fff; color: #0f1115; font-size: 13.5px; font-weight: 600; line-height: 1.3; padding: 10px 14px;
          border-radius: 14px 14px 4px 14px; border: none; text-align: left; cursor: pointer; font-family: inherit;
          box-shadow: 0 10px 28px -10px rgba(15,23,42,0.35), 0 0 0 1px rgba(15,23,42,0.06);
          clip-path: inset(0 0 0 100% round 14px); opacity: 0; pointer-events: none;
          transition: clip-path 450ms cubic-bezier(.22,1,.36,1), opacity 200ms ease; }
        .ab-nudge.on { clip-path: inset(0 0 0 0 round 14px); opacity: 1; pointer-events: auto; }
        @media (prefers-reduced-motion: reduce) {
          .ab-nudge, .ab-nudge.on { clip-path: none; transition: opacity 200ms ease; }
          .ab-btn { transition: none; }
        }
      `}</style>

      {!(open && phone) && (
        <div className="ab-wrap" style={{ right, bottom: `calc(${bottom}px + env(safe-area-inset-bottom, 0px))` }}>
          <button type="button" className={`ab-nudge${nudgeOn && !open ? ' on' : ''}`} onClick={openChat}
            aria-hidden={!nudgeOn || open} tabIndex={nudgeOn && !open ? 0 : -1}>
            {nudges[nudgeIdx]}
          </button>
          <button type="button" data-usage={open ? undefined : "ask_open"} className="ab-btn xd-crimson-fill"
            onClick={() => (open ? setOpen(false) : openChat())}
            onPointerEnter={preloadPanel} onTouchStart={preloadPanel} onFocus={preloadPanel}
            aria-label={open ? t('askbot.close') : t('askbot.open')} aria-expanded={open}>
            {open ? <X size={24} /> : <><Smile size={28} strokeWidth={2.1} /><span className="ab-spark" aria-hidden><Sparkles size={11} strokeWidth={2.4} /></span></>}
          </button>
        </div>
      )}

      {open && (
        <Suspense fallback={null}>
          <Panel onClose={() => setOpen(false)} phone={phone} bottom={bottom + 68} right={right} />
        </Suspense>
      )}
    </>
  );
}
