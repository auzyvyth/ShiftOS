import React, { useEffect, useState, useCallback } from "react";
import { platformClient as supabase } from "../../lib/platformClient";
import InfoHint from "../ui/InfoHint";
import { showNotice } from '../popups/dialog';

// ASK-5: where the marketplace assistant failed. Each row is what the buyer typed and what the bot
// answered, side by side, so you can see what it did not understand. Written by the browser through
// log_assistant_failure (masked: phone numbers, emails and links are replaced); read here through
// superadmin-only RPCs. A buyer's words only, no name, no account.

const KINDS = [
  { key: "", label: "All" },
  { key: "unclear", label: "Not understood", color: "#f87171", hint: "It could not read the message at all." },
  { key: "no_match", label: "No car fits", color: "#facc15", hint: "It understood, but nothing in stock matches. A stock gap, or a filter too narrow." },
  { key: "ignored_words", label: "Skipped words", color: "#c084fc", hint: "It answered, but left out words it did not know." },
  { key: "asked_human", label: "Wanted a person", color: "#60a5fa", hint: "The buyer asked for a human." },
  { key: "error", label: "Crashed", color: "#fb923c", hint: "The assistant threw an error." },
];
const KIND = Object.fromEntries(KINDS.map((k) => [k.key, k]));
const RANGES = [{ key: 1, label: "24h" }, { key: 7, label: "7 days" }, { key: 30, label: "30 days" }, { key: 90, label: "90 days" }];

const num = (n) => Number(n || 0).toLocaleString("en-MY");
function timeAgo(str) {
  if (!str) return "—";
  const s = Math.floor((Date.now() - new Date(str)) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
const box = { background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12 };
const eyebrow = { fontSize: 10, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.1em", margin: 0 };

export default function AssistantTab() {
  const [days, setDays] = useState(7);
  const [kind, setKind] = useState("");
  const [handled, setHandled] = useState(false);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setErr(null);
    const [l, s] = await Promise.all([
      supabase.rpc("get_assistant_failures", { p_kind: kind || null, p_days: days, p_resolved: handled, p_limit: 300 }),
      supabase.rpc("get_assistant_failure_summary", { p_days: days }),
    ]);
    if (l.error) { setErr(l.error.message); setLoading(false); return; }
    setRows(l.data || []); setSummary(s.data || null); setLoading(false);
  }, [kind, days, handled]);
  useEffect(() => { load(); }, [load]);

  async function mark(ids, resolved) {
    setBusyId(ids[0]);
    const { error } = await supabase.rpc("set_assistant_failures_resolved", { p_ids: ids, p_resolved: resolved });
    setBusyId(null);
    if (error) { showNotice("Could not save: " + error.message); return; }
    setRows((r) => r.filter((x) => !ids.includes(x.id)));
    load();
  }

  const by = summary?.by_kind || {};
  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <div>
          <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9" }}>Assistant failures
            <InfoHint title="What is this?" text="Every time the marketplace assistant could not help a buyer: what they typed, and what the bot answered. Phone numbers, emails and links are replaced before they are saved, and nothing says who the buyer is. Mark a row handled once you have fixed the reading, and it leaves the list. Rows are deleted after 90 days." />
          </p>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "#6b7280" }}>The buyer's words next to the bot's reply, so you can see what it did not understand</p>
        </div>
        <div style={{ display: "flex", gap: 4, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, padding: 3 }}>
          {RANGES.map((r) => (
            <button key={r.key} onClick={() => setDays(r.key)}
              style={{ fontSize: 12, fontWeight: 600, padding: "6px 14px", borderRadius: 6, border: "none", cursor: "pointer", fontFamily: "inherit",
                background: days === r.key ? "rgba(220,38,38,0.15)" : "transparent", color: days === r.key ? "#f87171" : "#9ca3af" }}>{r.label}</button>
          ))}
        </div>
      </div>

      {err ? (
        <div style={{ textAlign: "center", padding: 60, color: "#f87171", fontSize: 13 }}>
          {/does not exist|schema cache|not allowed/i.test(err) ? "The assistant log is not switched on yet (its database migration has not run)." : `Error: ${err}`}
        </div>
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 12, marginBottom: 16 }}>
            {KINDS.filter((k) => k.key).map((k) => (
              <button key={k.key} onClick={() => setKind(kind === k.key ? "" : k.key)} title={k.hint}
                style={{ ...box, padding: "14px 16px", textAlign: "left", cursor: "pointer", fontFamily: "inherit", outline: kind === k.key ? `1px solid ${k.color}` : "none" }}>
                <p style={eyebrow}>{k.label}</p>
                <p style={{ margin: "8px 0 0", fontSize: 26, fontWeight: 700, color: by[k.key] ? k.color : "#4b5563", fontVariantNumeric: "tabular-nums" }}>{num(by[k.key])}</p>
              </button>
            ))}
          </div>

          {(summary?.repeated?.length > 0 || summary?.words?.length > 0) && !handled && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 16, marginBottom: 16 }}>
              {summary.repeated?.length > 0 && (
                <div style={{ ...box, padding: "14px 16px" }}>
                  <p style={{ ...eyebrow, marginBottom: 10 }}>Fails again and again</p>
                  {summary.repeated.map((r, i) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "5px 0", borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
                      <span style={{ fontSize: 12, color: "#cbd5e1", minWidth: 0, overflowWrap: "anywhere" }}>"{r.text}"</span>
                      <span style={{ fontSize: 12, color: "#9ca3af", flexShrink: 0 }}>{num(r.n)}×</span>
                    </div>
                  ))}
                </div>
              )}
              {summary.words?.length > 0 && (
                <div style={{ ...box, padding: "14px 16px" }}>
                  <p style={{ ...eyebrow, marginBottom: 10 }}>Words it keeps skipping</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {summary.words.map((w) => (
                      <span key={w.word} style={{ fontSize: 12, color: "#cbd5e1", background: "rgba(255,255,255,0.05)", borderRadius: 6, padding: "3px 8px" }}>{w.word} <span style={{ color: "#6b7280" }}>{num(w.n)}</span></span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
            {[false, true].map((h) => (
              <button key={String(h)} onClick={() => setHandled(h)}
                style={{ fontSize: 12, fontWeight: 600, padding: "6px 14px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.08)", cursor: "pointer", fontFamily: "inherit",
                  background: handled === h ? "rgba(220,38,38,0.15)" : "transparent", color: handled === h ? "#f87171" : "#9ca3af" }}>{h ? "Handled" : "To look at"}</button>
            ))}
            {kind && <span style={{ fontSize: 12, color: "#6b7280" }}>Showing: {KIND[kind].label} · <button onClick={() => setKind("")} style={{ background: "none", border: "none", color: "#9ca3af", cursor: "pointer", textDecoration: "underline", fontFamily: "inherit", fontSize: 12, padding: 0 }}>clear</button></span>}
          </div>

          {loading ? (
            <div style={{ textAlign: "center", padding: 60, color: "#4b5563" }}>Loading…</div>
          ) : rows.length === 0 ? (
            <div style={{ ...box, textAlign: "center", padding: 48, color: "#6b7280", fontSize: 13 }}>
              {handled ? "Nothing marked handled in this period." : "No failures in this period. Either the assistant is doing well, or nobody has used it yet."}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {rows.map((r) => {
                const k = KIND[r.kind] || { label: r.kind, color: "#9ca3af" };
                const ignored = Array.isArray(r.detail?.ignored) ? r.detail.ignored : [];
                return (
                  <div key={r.id} style={{ ...box, padding: "12px 14px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: k.color }}>{k.label}
                        <span style={{ fontWeight: 500, color: "#6b7280" }}> · {timeAgo(r.created_at)}{r.page ? ` · ${r.page}` : ""}</span>
                      </span>
                      <button disabled={busyId === r.id} onClick={() => mark([r.id], !handled)}
                        style={{ fontSize: 12, fontWeight: 600, padding: "5px 12px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "#cbd5e1", cursor: "pointer", fontFamily: "inherit" }}>
                        {handled ? "Put back" : "Mark handled"}
                      </button>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 10 }}>
                      <div style={{ minWidth: 0 }}>
                        <p style={eyebrow}>Buyer said</p>
                        <p style={{ margin: "4px 0 0", fontSize: 14, color: "#f1f5f9", overflowWrap: "anywhere" }}>{r.user_text}</p>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <p style={eyebrow}>Bot replied</p>
                        <p style={{ margin: "4px 0 0", fontSize: 13, color: "#9ca3af", overflowWrap: "anywhere" }}>{r.bot_text || "—"}</p>
                      </div>
                    </div>
                    {(ignored.length > 0 || r.detail?.filters?.length > 0) && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10, alignItems: "center" }}>
                        {ignored.length > 0 && <span style={{ fontSize: 11, color: "#6b7280" }}>Skipped:</span>}
                        {ignored.map((w) => <span key={w} style={{ fontSize: 11, color: "#e9d5ff", background: "rgba(192,132,252,0.12)", borderRadius: 6, padding: "2px 7px" }}>{w}</span>)}
                        {r.detail?.filters?.length > 0 && <span style={{ fontSize: 11, color: "#6b7280", marginLeft: ignored.length ? 8 : 0 }}>It understood: {r.detail.filters.join(", ")}</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
