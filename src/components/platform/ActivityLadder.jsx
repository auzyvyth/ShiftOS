import React, { useMemo, useState } from "react";
import { BUCKETS, ladder, sinceWords } from "../../utils/activityLadder";

// ACTIVITY-1: "who is using the app" -- every real account sorted by when it was last seen, in rows that
// add up to the total. Fed by AdminPage's own `accounts` + `accountStats` (get_account_activity), so there
// is no second query and no second definition of "active". Rules: src/utils/activityLadder.js.
// Names only, never a phone, email or IC: the console already shows names, and this adds nothing private.

const HIDE_KEY = "xd_ops_hide_mine";

function readHidden() {
  try { return new Set(JSON.parse(localStorage.getItem(HIDE_KEY) || "[]")); } catch { return new Set(); }
}
function saveHidden(set) {
  try { localStorage.setItem(HIDE_KEY, JSON.stringify([...set])); } catch { /* storage blocked: stays for this visit */ }
}

const nameOf = (a) => a.dealership || a.full_name || a.slug || "Unnamed";
const kindOf = (a) => (["dealer", "owner"].includes(a.role) ? "dealer" : a.dealer_id ? "linked salesman" : "seller");

const card = { background: "var(--us-card)", border: "1px solid var(--us-line)", borderRadius: 12, padding: "18px 20px", minWidth: 0 };
const eyebrow = { fontSize: 10, color: "var(--us-muted)", textTransform: "uppercase", letterSpacing: "0.1em", margin: 0 };
const BAR = { today: "var(--us-up)", week: "var(--us-bar)", fortnight: "var(--us-bar)", month: "var(--us-bar)", older: "var(--us-muted)", never: "var(--us-muted)" };

export default function ActivityLadder({ accounts, accountStats }) {
  const [hidden, setHidden] = useState(readHidden);
  const [open, setOpen] = useState("today");

  const ready = accounts.length > 0 && accountStats && Object.keys(accountStats).length > 0;
  const r = useMemo(
    () => ladder(accounts, (a) => accountStats?.[a.id]?.last_active_at || null, { hidden }),
    [accounts, accountStats, hidden],
  );

  const hide = (id) => { const next = new Set(hidden); next.add(id); setHidden(next); saveHidden(next); };
  const unhideAll = () => { setHidden(new Set()); saveHidden(new Set()); };

  const rows = [...BUCKETS.map((b) => ({ id: b.id, label: b.label })), ...(r.groups.never.length ? [{ id: "never", label: "Never opened the app" }] : [])];
  const max = Math.max(1, ...rows.map((x) => r.groups[x.id].length));
  const list = r.groups[open] || [];

  return (
    <div style={{ ...card, marginBottom: 28 }}>
      <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "var(--us-ink)" }}>Who is using it</p>
      <p style={{ margin: "4px 0 16px", fontSize: 12, color: "var(--us-muted)" }}>
        Every real account, by when it was last seen. Malaysia days, so "Today" starts at midnight.
      </p>

      {!ready ? (
        <p style={{ margin: 0, fontSize: 13, color: "var(--us-muted)" }}>Loading accounts…</p>
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 12, marginBottom: 18 }}>
            {[["Today", r.today], ["Last 7 days", r.last7], ["Last 30 days", r.last30]].map(([label, v]) => (
              <div key={label}>
                <p style={eyebrow}>{label}</p>
                <p style={{ margin: "6px 0 0", fontSize: 28, fontWeight: 700, color: "var(--us-ink)", fontFamily: "'Bebas Neue',sans-serif", letterSpacing: "0.05em", lineHeight: 1 }}>
                  {v}<span style={{ fontSize: 12, color: "var(--us-muted)", fontFamily: "inherit", letterSpacing: 0, whiteSpace: "nowrap" }}> of {r.counted}</span>
                </p>
              </div>
            ))}
          </div>

          <div role="list">
            {rows.map((x) => {
              const n = r.groups[x.id].length;
              const on = open === x.id;
              return (
                <button key={x.id} role="listitem" type="button" onClick={() => setOpen(on ? null : x.id)} aria-expanded={on}
                  style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "9px 10px", margin: "0 0 2px", border: "none", borderRadius: 8, cursor: "pointer", fontFamily: "inherit", textAlign: "left",
                    background: "transparent", boxShadow: on ? "inset 0 0 0 1px var(--us-line)" : "none" }}>
                  <span style={{ flex: "0 0 128px", fontSize: 12, color: on ? "var(--us-ink)" : "var(--us-muted)", fontWeight: on ? 700 : 500 }}>{x.label}</span>
                  <span style={{ flex: 1, minWidth: 0, height: 8, borderRadius: 4, background: "var(--us-row)", overflow: "hidden" }}>
                    <span style={{ display: "block", height: "100%", width: `${(n / max) * 100}%`, background: BAR[x.id], borderRadius: 4 }} />
                  </span>
                  <span style={{ flex: "0 0 28px", textAlign: "right", fontSize: 14, fontWeight: 700, color: n ? "var(--us-ink)" : "var(--us-muted)", fontVariantNumeric: "tabular-nums" }}>{n}</span>
                </button>
              );
            })}
          </div>

          {open && (
            <div style={{ marginTop: 10, paddingTop: 12, borderTop: "1px solid var(--us-line)" }}>
              {list.length === 0 ? (
                <p style={{ margin: 0, fontSize: 12, color: "var(--us-muted)" }}>Nobody here.</p>
              ) : list.map(({ account: a, days }) => (
                <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 4px", minWidth: 0 }}>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: "var(--us-ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {nameOf(a)} <span style={{ color: "var(--us-muted)", fontSize: 11 }}>{kindOf(a)}</span>
                  </span>
                  <span style={{ flex: "0 0 auto", fontSize: 12, color: "var(--us-muted)" }}>{sinceWords(days)}</span>
                  <button type="button" onClick={() => hide(a.id)} title="Leave this account out of the counts (kept on this device only)"
                    style={{ flex: "0 0 auto", fontSize: 11, color: "var(--us-muted)", background: "var(--us-card)", border: "1px solid var(--us-line)", borderRadius: 6, padding: "4px 8px", cursor: "pointer", fontFamily: "inherit" }}>
                    Hide mine
                  </button>
                </div>
              ))}
            </div>
          )}

          <p style={{ margin: "14px 0 0", fontSize: 11, color: "var(--us-muted)", lineHeight: 1.5 }}>
            Last seen = the latest sign-in, app refresh (about hourly while it is open), car added, lead or Live.
            It says when someone last used the app, not for how long.
            {hidden.size > 0 && (
              <> {hidden.size} hidden on this device. <button type="button" onClick={unhideAll} style={{ background: "none", border: "none", padding: 0, color: "var(--us-muted)", textDecoration: "underline", cursor: "pointer", fontFamily: "inherit", fontSize: 11 }}>Show them again</button></>
            )}
          </p>
        </>
      )}
    </div>
  );
}
