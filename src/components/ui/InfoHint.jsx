import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";

// Small "i" circle that holds a longer explanation, so screens stay short (owner, 2026-12-23:
// "hide everything in a circle that people hover on, or click"). Dark surfaces only.
// Mouse: shows on hover. Touch: tap to open, tap anywhere else to close.
// The bubble is drawn on <body> and kept inside the screen, so a card or a full-screen chat
// never cuts it off.
//
// Used by: the superadmin panels (components/platform/*), SocialInboxCard.jsx, GoogleReviewsCard.jsx,
// components/chat/ChatThread.jsx and, with `light`, the public GoogleReviews.jsx.
// Usage: <InfoHint text="Plain-language explanation." /> next to a heading or a short line.
export default function InfoHint({ text, title, size = 15, light = false }) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [at, setAt] = useState(null);
  const ref = useRef(null);
  const bubble = useRef(null);
  const open = hover || pinned;

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (ref.current?.contains(e.target) || bubble.current?.contains(e.target)) return;
      setPinned(false); setHover(false);
    };
    const esc = (e) => { if (e.key === "Escape") { setPinned(false); setHover(false); } };
    const gone = () => { setPinned(false); setHover(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", gone, true);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("scroll", gone, true);
    };
  }, [open]);

  // Under the circle, or above it when there is no room below; never past the screen's edges.
  useLayoutEffect(() => {
    if (!open || !ref.current || !bubble.current) { setAt(null); return; }
    const b = ref.current.getBoundingClientRect();
    const h = bubble.current.offsetHeight;
    const w = bubble.current.offsetWidth;
    const left = Math.max(8, Math.min(b.left + b.width / 2 - w / 2, window.innerWidth - w - 8));
    const below = b.bottom + 8;
    setAt({ left, top: below + h > window.innerHeight - 8 ? Math.max(8, b.top - h - 8) : below });
  }, [open, text]);

  return (
    <span
      ref={ref}
      style={{ display: "inline-flex", verticalAlign: "middle", marginLeft: 2 }}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setHover(true); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") setHover(false); }}
    >
      <button
        type="button"
        className="ih-btn"
        aria-label={title || "More info"}
        aria-expanded={open}
        onClick={(e) => { e.stopPropagation(); setPinned((v) => !v); }}
        style={{ width: size + 14, height: size + 14, padding: 0, border: "none", background: "transparent", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0, margin: "-7px 0" }}
      >
        <span aria-hidden style={{
          width: size, height: size, lineHeight: `${size - 2}px`, textAlign: "center", boxSizing: "border-box",
          borderRadius: "50%", border: light ? "1px solid currentColor" : "1px solid rgba(255,255,255,0.3)", color: light ? "inherit" : "#a3a9b5",
          textTransform: "none", letterSpacing: 0, opacity: light ? 0.7 : 1,
          fontSize: Math.round(size * 0.62), fontWeight: 700, fontStyle: "italic", fontFamily: "Georgia, serif",
        }}>i</span>
      </button>
      {open && createPortal(
        <span
          ref={bubble}
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          style={{
            position: "fixed", top: at?.top ?? 0, left: at?.left ?? 0, visibility: at ? "visible" : "hidden",
            width: "max-content", maxWidth: "min(260px, calc(100vw - 16px))", boxSizing: "border-box",
            background: "#111827", color: "#e5e7eb", fontSize: 12, fontWeight: 400, lineHeight: 1.5,
            padding: "10px 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.1)",
            boxShadow: "0 8px 24px rgba(0,0,0,0.4)", zIndex: 11000, whiteSpace: "normal",
            fontFamily: "var(--xd-font-body, system-ui, sans-serif)", textAlign: "left", textTransform: "none", letterSpacing: 0,
          }}
        >
          {title && <span style={{ display: "block", fontWeight: 700, color: "#f5f5f5", marginBottom: 4 }}>{title}</span>}
          {text}
        </span>,
        document.body,
      )}
    </span>
  );
}
