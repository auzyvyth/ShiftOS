// The floating square that opens the concierge (CONCIERGE-1, owner 2027-01-01). It replaces the
// header button beside the bell. Drag it anywhere; on release it snaps to the nearer side, and its
// place is remembered on this device. Home is bottom right, slightly up, where the screen's Close is.
//
// It steps out of the way so it never covers a Send button: SalesmanPremium.jsx passes `hidden` for
// chats, forms and pop-ups, and it also hides itself while a text box has focus.
// It keeps data-tour-id="assistant-btn": the intro ring, the speech bubble (AssistantPeek.jsx) and
// the screen's grow-from-here animation (Concierge.jsx) all look for it.
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MessageSquareText } from "lucide-react";

const SIZE = 58;
const EDGE = 18;
const HOME_BOTTOM = 44;
const TOP_LIMIT = 72;
const DRAG_PX = 8;
const KEY = (uid) => `xd_assistant_fab_${uid}`;

const readPlace = (uid) => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY(uid)) || "null");
    return { side: v?.side === "left" ? "left" : "right", bottom: Number(v?.bottom) > 0 ? Number(v.bottom) : HOME_BOTTOM };
  } catch { return { side: "right", bottom: HOME_BOTTOM }; }
};
const isTyping = (el) => !!el && (el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable
  || (el.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "range", "file"].includes(el.type)));

export default function AssistantFab({ uid, count = 0, dot = false, hidden = false, ring = false, lift = 0, label, onOpen }) {
  const [place, setPlace] = useState(() => readPlace(uid));
  const [drag, setDrag] = useState(null); // { x, y } while dragging
  const [typing, setTyping] = useState(false);
  const start = useRef(null);
  const moved = useRef(false);

  useEffect(() => { setPlace(readPlace(uid)); }, [uid]);

  useEffect(() => {
    const check = () => setTyping(isTyping(document.activeElement));
    const later = () => setTimeout(check, 0);
    document.addEventListener("focusin", check);
    document.addEventListener("focusout", later);
    return () => { document.removeEventListener("focusin", check); document.removeEventListener("focusout", later); };
  }, []);

  const clampBottom = (b) => Math.min(Math.max(8, b), Math.max(8, window.innerHeight - SIZE - TOP_LIMIT));

  const down = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    start.current = { px: e.clientX, py: e.clientY, x: r.left, y: r.top };
    moved.current = false;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not supported */ }
  };
  const move = (e) => {
    const s = start.current;
    if (!s) return;
    const dx = e.clientX - s.px;
    const dy = e.clientY - s.py;
    if (!moved.current && Math.hypot(dx, dy) < DRAG_PX) return;
    moved.current = true;
    setDrag({
      x: Math.min(window.innerWidth - SIZE - 4, Math.max(4, s.x + dx)),
      y: Math.min(window.innerHeight - SIZE - 8, Math.max(TOP_LIMIT, s.y + dy)),
    });
  };
  const up = () => {
    start.current = null;
    if (!moved.current || !drag) { setDrag(null); return; }
    const next = { side: drag.x + SIZE / 2 < window.innerWidth / 2 ? "left" : "right", bottom: clampBottom(window.innerHeight - drag.y - SIZE) };
    setPlace(next); setDrag(null);
    try { localStorage.setItem(KEY(uid), JSON.stringify(next)); } catch { /* private mode: it goes home next time */ }
  };
  const tap = () => {
    if (moved.current) { moved.current = false; return; } // that press was a drag
    onOpen();
  };

  if (hidden || typing) return null;

  const pos = drag
    ? { left: drag.x, top: drag.y }
    : { [place.side]: EDGE, bottom: `calc(${clampBottom(place.bottom) + lift}px + env(safe-area-inset-bottom, 0px))` }; // lift: clear of the intro's button bar

  return createPortal(
    <button
      type="button"
      data-tour-id="assistant-btn"
      aria-label={count > 0 ? `${label}, ${count}` : label}
      onClick={tap}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      style={{
        position: "fixed", ...pos, width: SIZE, height: SIZE, zIndex: 40, border: 0, borderRadius: 18, padding: 0,
        background: "#dc2626", color: "#fff", cursor: "grab", touchAction: "none", userSelect: "none",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 1,
        boxShadow: "0 10px 24px rgba(0,0,0,0.35)", fontFamily: "var(--xd-font-body)",
        ...(ring ? { outline: "2px solid #fff", outlineOffset: 3 } : null),
      }}
    >
      <MessageSquareText size={22} aria-hidden />
      {count > 0 && <span style={{ fontSize: 13, fontWeight: 700, lineHeight: 1 }}>{count > 9 ? "9+" : count}</span>}
      {!count && dot && <span aria-hidden style={{ width: 6, height: 6, borderRadius: 6, background: "#fff" }} />}
    </button>,
    document.body,
  );
}
