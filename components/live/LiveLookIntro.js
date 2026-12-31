import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '../../supabaseClient.js';
import { useTrackedRect } from '../../hooks/useTrackedRect.js';
import { useModalHistory } from '../../hooks/useModalHistory.js';
import { markNewsSeen, seenOnDevice } from '../news/newsSeen.js';
import { LOOK_INTRO } from './liveCopy.js';
// "Try the new look" intro (LIVE-LOOK-INTRO, owner 2026-12-04). Shows ONLY when Live presentation
// opens, once per account (profiles.starter_tasks.intro_live_look + a device copy), for Premium
// sellers still on Classic. Not on the page, not in the marketing demo, never on Lite.
//
// Rules that come from this screen being on camera:
// - RING ONLY, no dimmed backdrop (a dim over the stage reads on a stream).
// - It never presses anything: the seller taps the real button.
// - Seen the moment the first card shows (newsSeen), so closing fast never replays it.
// - Its layers carry data-tour-layer, so Adjust's outside-click close ignores a tap on them.
// - Back closes it (useModalHistory) instead of asking to end the live.
// - Where the ring sits is useTrackedRect's job (waits for a sliding pop-up, no ring off screen).
const SEEN_KEY = 'intro_live_look';
const NAV_H = 96; // the phone's Back / Next row + a gap
const font = 'var(--xd-font-body)';
export default function LiveLookIntro({ sellerId, lang, desk, dark, paused, adjustOpen, onFinish }) {
    const c = LOOK_INTRO[lang === 'ms' ? 'ms' : 'en'];
    const [eligible, setEligible] = useState(false);
    const [phase, setPhase] = useState(null); // null | 'ask' | 'guide' | 'done'
    const doneRef = useRef(false);
    const cardRef = useRef(null);
    const [cardH, setCardH] = useState(150);
    // Has this seller seen it? One read of their own row; a failed read means "do not show".
    useEffect(() => {
        if (!sellerId || dark || seenOnDevice(sellerId, SEEN_KEY))
            return undefined;
        let alive = true;
        supabase.from('profiles').select('starter_tasks').eq('id', sellerId).maybeSingle().then(({ data, error }) => {
            if (alive && !error && data && !data.starter_tasks?.[SEEN_KEY])
                setEligible(true);
        });
        return () => { alive = false; };
    }, [sellerId]); // eslint-disable-line react-hooks/exhaustive-deps
    // Start a moment after Live opens, and only when nothing else is open on top.
    useEffect(() => {
        if (!eligible || phase || doneRef.current || paused || adjustOpen || dark)
            return undefined;
        const id = setTimeout(() => { setPhase('ask'); markNewsSeen(sellerId, SEEN_KEY); }, 1400);
        return () => clearTimeout(id);
    }, [eligible, phase, paused, adjustOpen, dark, sellerId]);
    const end = () => { doneRef.current = true; setPhase(null); };
    useModalHistory(!!phase, end);
    // Which step: read from the screen, like the other guides.
    // Desktop: the pill. Phone: the sliders button, then the switch row inside Adjust.
    const target = phase !== 'guide' && phase !== 'ask' ? null
        : desk ? '.lp-look'
            : adjustOpen ? '.lp-looksw button:nth-child(2)' : '.lp-top [data-adjust-open]';
    const stepKey = desk ? 1 : adjustOpen ? 2 : 1;
    const doneTarget = phase === 'done' && desk ? '.ls-look' : null;
    const rect = useTrackedRect(target || doneTarget);
    // The seller switched (any way): that is the finish.
    useEffect(() => {
        if (dark && (phase === 'guide' || phase === 'ask')) {
            setPhase('done');
            if (!desk)
                onFinish?.();
        }
    }, [dark]); // eslint-disable-line react-hooks/exhaustive-deps
    useEffect(() => {
        const h = cardRef.current?.offsetHeight;
        if (h && h !== cardH)
            setCardH(h);
    });
    if (!phase || paused)
        return null;
    const width = Math.min(330, window.innerWidth - 24);
    const sideLeft = Math.max(12, (window.innerWidth - width) / 2);
    // Bubble: beside the ringed button when there is one, else bottom-centre above the nav.
    let pos = { left: sideLeft, top: Math.max(8, window.innerHeight - NAV_H - cardH) };
    if (rect) {
        const below = rect.top + rect.height + 14;
        pos = {
            // The finish bubble hangs from the Classic button's right edge, so it stays on the viewer card.
            left: Math.max(12, Math.min(phase === 'done' ? rect.right - width : rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 12)),
            top: below + cardH <= window.innerHeight - 12 ? below : Math.max(8, rect.top - cardH - 14),
        };
    }
    const btn = { flex: 1, minHeight: 44, borderRadius: 12, border: 'none', fontFamily: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer' };
    let head;
    let body;
    let actions;
    if (phase === 'ask') {
        head = c.askHead;
        body = c.askBody;
        actions = (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", onClick: end, style: { ...btn, background: 'rgba(255,255,255,.08)', color: '#f4f5f7' }, children: c.skip }), _jsx("button", { type: "button", onClick: () => setPhase('guide'), style: { ...btn, background: '#dc2626', color: '#fff' }, children: c.show })] }));
    }
    else if (phase === 'guide') {
        const s = desk ? c.deskStep : stepKey === 2 ? c.phoneStep2 : c.phoneStep1;
        head = s[0];
        body = s[1];
        actions = _jsx("button", { type: "button", onClick: end, style: { ...btn, background: 'rgba(255,255,255,.08)', color: '#f4f5f7' }, children: c.skip });
    }
    else {
        head = c.doneHead;
        body = desk ? c.doneDesk : c.donePhone;
        actions = _jsx("button", { type: "button", onClick: end, style: { ...btn, background: '#dc2626', color: '#fff' }, children: c.gotIt });
    }
    return createPortal(_jsxs("div", { style: { fontFamily: font }, children: [rect && (_jsx("div", { "aria-hidden": "true", "data-tour-layer": "", style: { position: 'fixed', zIndex: 10020, pointerEvents: 'none', top: rect.top - 5, left: rect.left - 5, width: rect.width + 10, height: rect.height + 10, boxSizing: 'border-box', borderRadius: 14, border: '2px solid #dc2626', boxShadow: '0 0 0 4px rgba(220,38,38,.25), 0 0 18px rgba(220,38,38,.55)' } })), _jsxs("div", { ref: cardRef, role: "status", "data-tour-layer": "", onClick: (e) => e.stopPropagation(), style: { position: 'fixed', zIndex: 10021, ...pos, width, boxSizing: 'border-box', background: '#181b21', color: '#f4f5f7', borderRadius: 16, padding: '14px 16px', boxShadow: '0 16px 40px rgba(0,0,0,.55)' }, children: [_jsx("p", { style: { margin: 0, fontSize: 11, letterSpacing: '.18em', textTransform: 'uppercase', color: 'rgba(244,245,247,.6)' }, children: c.eyebrow }), _jsx("p", { style: { margin: '4px 0', fontFamily: "'Bebas Neue', sans-serif", fontSize: 28, lineHeight: 1 }, children: head }), _jsx("p", { style: { margin: '0 0 12px', fontSize: 14, lineHeight: 1.45, color: 'rgba(244,245,247,.8)' }, children: body }), _jsx("div", { style: { display: 'flex', gap: 8 }, children: actions })] })] }), document.body);
}
