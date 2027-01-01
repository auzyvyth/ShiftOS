// The Assistant's speech bubble (owner, 2026-12-11: "the icon on the header just sits there empty,
// users don't see it"). ONE short line beside the floating square (AssistantFab.jsx; above it when the
// square sits low) with the most urgent thing in the feed
// (rules: pickPeek in assistantRules.js), so a seller hears it without opening anything.
// - Shows 1.2 s after there is something new, stays 9 s, then folds away. Tap = open the feed.
// - The bubble itself shows at most ONCE per Malaysia day, and never within 12 h of the seller
//   closing it with the X (owner, 2026-12-21). Gate: canPeekNow / markPeekShown / markPeekClosed
//   in assistantRules.js, kept in localStorage per seller (`xd_assistant_peek_gate_<uid>`).
//   A new buyer later that day does NOT bring it back; the red count on the icon still does its job.
// - Never over a pop-up, the side menu, a tour or the feed itself: it waits (`blocked`, `isCovered`).
// Portalled (overlay rule 1); it is not a modal, so no scroll lock and no history entry.
import React, { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { copyFor } from "./assistantCopy";
import { premiumDark as PD } from "../../theme/tokens";
import { pickPeek, readPeekSeen, markPeekSeen, readPeekGate, canPeekNow, markPeekShown, markPeekClosed } from "./assistantRules";
import { isCovered, firstVisible } from "../../utils/tourCover";

// One step lighter than the dashboard's rows (PD.raised #181b21), so it lifts off the cards under it.
const BG = "#262a32";
const SHOW_AFTER = 1200;
const STAY = 9000;
const BTN = ['[data-tour-id="assistant-btn"]'];

const CSS = `
@keyframes asp-in { from { opacity: 0; transform: translateY(-6px) scale(.96); } to { opacity: 1; transform: none; } }
@keyframes asp-ring { 0% { box-shadow: 0 0 0 0 rgba(220,38,38,.55); } 100% { box-shadow: 0 0 0 9px rgba(220,38,38,0); } }
.asp { animation: asp-in .28s cubic-bezier(.2,.9,.3,1.2) both; }
.asp-dot { animation: asp-ring 1.4s ease-out 2; }
@media (prefers-reduced-motion: reduce) { .asp, .asp-dot { animation: none; } }
`;

function lineFor(peek, c) {
  if (!peek) return "";
  if (peek.kind === "booking") return c.peek.booking(peek.card);
  if (peek.kind === "silent") return c.peek.silent(peek.card);
  if (peek.kind === "leads") return c.peek.leads(peek.n);
  return c.peek[peek.kind] || "";
}

export default function AssistantPeek({ cards, uid, lang, blocked, onOpen }) {
  const c = copyFor(lang);
  const [seen, setSeen] = useState(() => readPeekSeen(uid));
  const [shown, setShown] = useState(null); // the peek on screen
  const [pos, setPos] = useState(null);
  const peek = pickPeek(cards, seen);
  const peekId = peek?.id || null;

  useEffect(() => { setSeen(readPeekSeen(uid)); }, [uid]);

  const done = (id) => { setShown(null); if (id) setSeen((s) => markPeekSeen(uid, s, id)); };

  // Show the next unseen message a moment after it appears, when nothing covers the icon, and only
  // if the daily / 12-hour gate allows it (read fresh from storage, so a second tab agrees).
  useEffect(() => {
    if (!peekId || blocked || shown || !canPeekNow(readPeekGate(uid))) return undefined;
    const t = setTimeout(() => {
      const btn = firstVisible(BTN);
      if (!btn || isCovered(btn) || document.body.style.overflow === "hidden") return;
      if (!canPeekNow(readPeekGate(uid))) return;
      markPeekShown(uid); // this is today's one showing
      setShown(peek);
    }, SHOW_AFTER);
    return () => clearTimeout(t);
    // peek is derived from peekId; keying on the id keeps a re-render from restarting the timer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peekId, blocked, shown]);

  // Fold away after a while; that counts as heard.
  useEffect(() => {
    if (!shown) return undefined;
    const t = setTimeout(() => done(shown.id), STAY);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown?.id]);

  // Something opened over it (a pop-up, the feed, a tour): hide WITHOUT counting it as heard.
  useEffect(() => { if (blocked && shown) setShown(null); }, [blocked, shown]);

  // Stay pinned to the square, and step aside if anything covers it.
  useLayoutEffect(() => {
    if (!shown) return undefined;
    const place = () => {
      const btn = firstVisible(BTN);
      if (!btn || isCovered(btn) || document.body.style.overflow === "hidden") { setShown(null); return; }
      const r = btn.getBoundingClientRect();
      // A FIXED width kept inside the screen, then the arrow points at the icon wherever it sits:
      // anchoring to the icon's right edge pushed the bubble off the left on a header with three
      // buttons (owner's phone, 2026-12-11).
      const vw = window.innerWidth;
      const width = Math.min(300, vw - 16);
      const centre = r.left + r.width / 2;
      const left = Math.min(Math.max(8, centre + 34 - width), vw - 8 - width);
      const above = r.top + r.height / 2 > window.innerHeight / 2; // the square sits low: bubble on top of it
      setPos({ above, edge: above ? window.innerHeight - r.top + 10 : r.bottom + 10, left, width, arrow: Math.min(Math.max(14, centre - left - 7), width - 28) });
    };
    place();
    const iv = setInterval(place, 700);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { clearInterval(iv); window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [shown]);

  if (!shown || !pos) return null;
  const text = lineFor(shown, c);
  if (!text) return null;

  return createPortal(
    <>
      <style>{CSS}</style>
      <div
        className="asp"
        role="status"
        style={{ position: "fixed", [pos.above ? "bottom" : "top"]: pos.edge, left: pos.left, width: pos.width, zIndex: 9000 }}
      >
        <span aria-hidden style={{ position: "absolute", [pos.above ? "bottom" : "top"]: -6, left: pos.arrow, width: 14, height: 14, background: BG, transform: "rotate(45deg)", borderRadius: 3, boxShadow: `inset ${pos.above ? "-1px -1px" : "1px 1px"} 0 rgba(255,255,255,0.10)`, zIndex: pos.above ? 1 : "auto" }} />
        <div style={{ position: "relative", display: "flex", alignItems: "flex-start", gap: 10, background: BG, color: PD.text, borderRadius: 16, padding: "11px 8px 11px 13px", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.10), 0 16px 40px rgba(0,0,0,.7), 0 2px 8px rgba(0,0,0,.5)", fontFamily: "var(--xd-font-body)" }}>
          <span className="asp-dot" aria-hidden style={{ flex: "none", width: 8, height: 8, borderRadius: 8, background: "var(--sp-accent,#dc2626)", marginTop: 6 }} />
          <button
            onClick={() => { done(shown.id); onOpen(); }}
            style={{ all: "unset", cursor: "pointer", flex: 1, minWidth: 0, font: "600 14px/1.35 var(--xd-font-body)", color: PD.text }}
          >
            {text}
            <span style={{ display: "block", marginTop: 4, font: "600 12.5px/1 var(--xd-font-body)", color: PD.accentText }}>
              {c.peek.open}{shown.extra > 0 ? ` · ${c.peek.extra(shown.extra)}` : ""}
            </span>
          </button>
          <button
            aria-label={c.peek.dismiss}
            onClick={() => { markPeekClosed(uid); done(shown.id); }}
            style={{ all: "unset", cursor: "pointer", flex: "none", width: 28, height: 28, display: "grid", placeItems: "center", borderRadius: 8, color: PD.textMuted }}
          >
            <X size={15} />
          </button>
        </div>
      </div>
    </>,
    document.body,
  );
}
