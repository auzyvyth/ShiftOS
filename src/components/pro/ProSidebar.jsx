// components/pro/ProSidebar.jsx — Seller Pro's menu (PRO-DASH, owner 2026-12-23: "the same as
// in the reference"): a floating rounded column, icon buttons, the open page in an orange square,
// a dot where something is waiting, Settings and Log out at the bottom.
// pages/SalesmanPremium.jsx draws it in two places with the same tab list it uses for everyone:
//   the desktop rail (icons, name on hover)
//   the phone drawer (icons with a small name under each, since a phone cannot hover)
// Premium and Lite keep their own menu. `data-tour-id` is what the first-use tour points at.
import { useState } from "react";
import { createPortal } from "react-dom";
import { LogOut } from "lucide-react";
import { W } from "./dashboard/proTheme";

const RAIL = 60; // button column inside the rail
const QUIET_BADGE = new Set(["listings"]); // a count of cars is not something waiting

export default function ProSidebar({ items, activeTab, onSelect, onLogout, logoutLabel, drawer = false }) {
  // { text, top, left }. Drawn on document.body: the rail's holder is sticky, so anything left inside
  // it paints under the page's own sticky columns (the Leads stage rail), whatever its z-index.
  const [tip, setTip] = useState(null);
  const main = items.filter((i) => i.tab !== "settings");
  const settings = items.find((i) => i.tab === "settings");

  const showTip = (text) => (e) => {
    if (drawer || (e.pointerType && e.pointerType !== "mouse")) return;
    const r = e.currentTarget.getBoundingClientRect();
    setTip({ text, top: r.top + r.height / 2, left: r.right + 12 });
  };
  const hideTip = () => setTip(null);

  const button = ({ key, tab, label, icon, dot, active, onClick, title }) => (
    <button
      key={key}
      type="button"
      data-tour-id={tab}
      className="pro-side-btn"
      aria-label={drawer ? undefined : title || label}
      aria-current={active ? "page" : undefined}
      onClick={() => { hideTip(); onClick(); }}
      onPointerEnter={showTip(title || label)}
      onPointerLeave={hideTip}
      onFocus={showTip(title || label)}
      onBlur={hideTip}
      style={{
        position: "relative", flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center",
        justifyContent: "center", gap: 4, width: drawer ? 76 : 44, minHeight: drawer ? 56 : 44,
        padding: drawer ? "8px 4px" : 0, borderRadius: 14, border: "none", cursor: "pointer",
        fontFamily: "inherit", background: active ? W.orange : "transparent", color: active ? "#fff" : W.sec,
      }}
    >
      <span style={{ position: "relative", display: "flex" }}>
        {icon}
        {dot && !active && (
          <span aria-hidden style={{ position: "absolute", top: -3, right: -4, width: 7, height: 7, borderRadius: 7, background: W.orange }} />
        )}
      </span>
      {drawer && <span style={{ fontSize: 10, lineHeight: 1.2, textAlign: "center", wordBreak: "break-word" }}>{label}</span>}
    </button>
  );

  const item = (i) => button({
    key: i.tab, tab: i.tab, label: i.label, icon: i.icon, active: activeTab === i.tab,
    dot: Boolean(i.badge) && !QUIET_BADGE.has(i.tab),
    title: i.badge ? `${i.label} (${i.badge})` : i.label,
    onClick: () => onSelect(i.tab),
  });

  return (
    <div
      className={drawer ? "dr-items" : undefined}
      style={{
        height: "100%", width: drawer ? "100%" : RAIL, minHeight: "max-content", boxSizing: "border-box",
        display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "14px 0",
        borderRadius: W.radius, background: W.panelSolid,
      }}
    >
      <style>{`.pro-side-btn:hover:not([aria-current="page"]){background:${W.soft} !important;color:${W.text} !important}
        .pro-side-btn:focus-visible{outline:2px solid ${W.orange};outline-offset:2px}`}</style>
      <img src="/drevo-mark.svg" alt="Drevo" width="34" height="34" style={{ display: "block", flexShrink: 0 }} />
      <span aria-hidden style={{ width: 28, height: 1, background: W.line, margin: "6px 0", flexShrink: 0 }} />
      {main.map(item)}
      <span style={{ flex: 1, minHeight: 12 }} />
      {settings && item(settings)}
      {button({ key: "logout", label: logoutLabel, icon: <LogOut size={17} />, active: false, onClick: onLogout })}
      {tip && createPortal(
        <span
          role="tooltip"
          style={{
            position: "fixed", top: tip.top, left: tip.left, transform: "translateY(-50%)", zIndex: 1000,
            padding: "6px 10px", borderRadius: 10, background: W.tip, color: W.text, fontSize: 12,
            fontFamily: "system-ui, sans-serif", // the dashboard's font, which body does not carry
            whiteSpace: "nowrap", pointerEvents: "none", boxShadow: "0 8px 20px rgba(0,0,0,0.45)",
          }}
        >
          {tip.text}
        </span>,
        document.body,
      )}
    </div>
  );
}
