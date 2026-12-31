import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// The shell every field popup opens in: a bottom sheet on phones, a panel under the field on bigger
// screens. Used by Select, DateField and ColorField. Back, Escape and a tap outside close it.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useModalHistory } from '../../hooks/useModalHistory.js';
import { popupLayer, isPhone, toneOf } from './popupLayer.js';
const openPanels = [];
const stop = (e) => e.stopPropagation();
const contain = {
    onClick: stop, onDoubleClick: stop, onMouseDown: stop, onMouseUp: stop, onPointerDown: stop, onPointerUp: stop,
    onTouchStart: stop, onTouchMove: stop, onTouchEnd: stop, onKeyDown: stop, onChange: stop, onInput: stop,
    onBlur: stop, onFocus: stop, onSubmit: stop,
};
export default function PopupPanel({ open, ...props }) {
    return open ? _jsx(Panel, { ...props }) : null;
}
function Panel({ anchorRef, onDismiss, title, children, width, minWidth = 200, onKeyDown }) {
    const { t } = useTranslation();
    const panel = useRef(null);
    const [sheet] = useState(isPhone);
    const [tone] = useState(() => toneOf(anchorRef.current));
    const [pos, setPos] = useState(null);
    const dismiss = useRef(onDismiss);
    dismiss.current = onDismiss;
    useModalHistory(sheet, () => dismiss.current());
    useEffect(() => {
        if (!sheet)
            return undefined;
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = prev; };
    }, [sheet]);
    // Escape closes only the top popup, never the sheet or page underneath.
    useEffect(() => {
        const me = panel;
        openPanels.push(me);
        const onKey = (e) => {
            if (e.key !== 'Escape' || openPanels[openPanels.length - 1] !== me)
                return;
            e.preventDefault();
            e.stopPropagation();
            dismiss.current();
        };
        window.addEventListener('keydown', onKey, true);
        return () => {
            window.removeEventListener('keydown', onKey, true);
            openPanels.splice(openPanels.indexOf(me), 1);
        };
    }, []);
    // Give the field its focus back on the way out.
    useEffect(() => {
        const anchor = anchorRef.current;
        return () => { if (anchor?.isConnected)
            anchor.focus({ preventScroll: true }); };
    }, [anchorRef]);
    useLayoutEffect(() => {
        if (sheet)
            return undefined;
        const place = () => {
            const a = anchorRef.current?.getBoundingClientRect();
            const el = panel.current;
            if (!a || !el)
                return;
            // Like a native list, grow past a narrow field so options stay on one line.
            let natural = 0;
            if (!width) {
                const was = el.style.width;
                el.style.width = 'max-content';
                natural = Math.min(el.offsetWidth + 12, 420); // 12: room for a scrollbar
                el.style.width = was;
            }
            const w = Math.min(width || Math.max(a.width, minWidth, natural), window.innerWidth - 16);
            const below = window.innerHeight - a.bottom - 12;
            const above = a.top - 12;
            const up = below < Math.min(el.scrollHeight, 320) && above > below;
            const maxHeight = Math.max(160, Math.min(440, up ? above : below));
            const left = Math.max(8, Math.min(a.left, window.innerWidth - w - 8));
            setPos(up ? { left, width: w, maxHeight, bottom: window.innerHeight - a.top + 4 } : { left, width: w, maxHeight, top: a.bottom + 4 });
        };
        place();
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true);
        return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
    }, [sheet, anchorRef, width, minWidth]);
    return createPortal(_jsxs("div", { className: "pp-root", "data-tone": tone, ...contain, children: [_jsx("div", { className: `pp-back${sheet ? ' pp-back--dim' : ''}`, onClick: (e) => { e.preventDefault(); e.stopPropagation(); dismiss.current(); } }), _jsxs("div", { ref: panel, role: "dialog", "aria-label": title || undefined, className: `pp-panel ${sheet ? 'pp-sheet' : 'pp-pop'}`, style: sheet ? undefined : pos || { visibility: 'hidden', top: 0, left: 0, width: width || minWidth }, onKeyDown: (e) => { e.stopPropagation(); onKeyDown?.(e); }, children: [sheet && (_jsxs("div", { className: "pp-head", children: [_jsx("b", { children: title }), _jsx("button", { type: "button", className: "pp-x", "aria-label": t('common.close'), onClick: () => dismiss.current(), children: _jsx(X, { size: 20 }) })] })), _jsx("div", { className: "pp-body", children: children })] })] }), popupLayer());
}
