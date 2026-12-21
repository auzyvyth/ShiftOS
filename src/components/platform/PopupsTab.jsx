import React, { useEffect, useMemo, useState } from "react";
import { platformClient as supabase } from "../../lib/platformClient";
import { NEWS_FUNNELS, NEWS_ORDER, funnelCounts, sellerStatus, countedRows, furthestStage, alertsNote } from "../../utils/newsFunnel";

// NEWS-FUNNEL (owner, 2026-12-13: "see where our pop-up falls off"). How far each
// standalone seller got through a feature pop-up, from the steps their own app
// stamped (starter_tasks.news_log), read by get_news_funnel (superadmin only,
// migration 20261213b). Rules + words: src/utils/newsFunnel.js. With a handful of
// sellers a percentage jumps around, so the screen leads with counts and names.

const TONE = { good: "#4ade80", bad: "#f87171", muted: "#9ca3af" };
const fmtDay = (v) => (v ? new Date(v).toLocaleDateString("en-MY", { day: "numeric", month: "short" }) : "");

export default function PopupsTab({ preload = null }) {
    // One pop-up at a time, picked at the top (loan check, brand deals: owner 2026-12-16).
  const [news, setNews] = useState("loan_check_link");
  const F = NEWS_FUNNELS[news];
  const [rows, setRows] = useState(preload);
  const [state, setState] = useState(preload ? "ok" : "loading"); // loading | ok | notlive | error
  const [includeTest, setIncludeTest] = useState(false);

    useEffect(() => {
    if (preload) return undefined;
    let live = true;
    setState("loading");
    supabase.rpc("get_news_funnel", { p_news: news }).then(({ data, error }) => {
      if (!live) return;
      if (error) { setState(error.code === "PGRST202" || error.code === "42883" ? "notlive" : "error"); return; }
      setRows(data || []); setState("ok");
    });
    return () => { live = false; };
  }, [news, preload]);

  const counted = useMemo(() => countedRows(rows || [], { includeTest }), [rows, includeTest]);
  const counts = useMemo(() => funnelCounts(F, counted), [F, counted]);
  const sorted = useMemo(() => [...counted].sort((a, b) => furthestStage(F, b.log) - furthestStage(F, a.log)), [F, counted]);
  const entitled = counted.filter((r) => r.entitled).length;
    const realAfter = counted.filter((r) => r.real_links_after > 0).length;
  // The right-hand note on each seller's row: real links for loan check, offer saves for brand deals.
  const rowNote = (r) => (news === "loan_check_link"
    ? (r.real_links_after > 0 ? `${r.real_links_after} real ${r.real_links_after === 1 ? "link" : "links"} since` : r.real_links > 0 ? `${r.real_links} real before` : "no real link")
    : news === "lead_alerts"
      // Device and last answer, e.g. "Android Chrome, blocked" (utils/leadAlertsLog.js).
      ? alertsNote(r.log)
    : news === "profile_fields"
      ? (Number(r.log?.saved) > 0 ? `${r.log.saved} ${Number(r.log.saved) === 1 ? "field" : "fields"} filled` : "")
      : (Number(r.log?.saves) > 0 ? `${r.log.saves} ${Number(r.log.saves) === 1 ? "save" : "saves"}` : ""));

  const card = { background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 10, padding: "14px 16px" };
  const head = (
    <div style={{ marginBottom: 14 }}>
      <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9" }}>Pop-ups</p>
      <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "#6b7280" }}>
                How far each standalone seller got through a feature pop-up, and where they stopped (missing profile fields and lead alerts also count Lite).
      </p>
      {!preload && (
        <div role="tablist" style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
          {NEWS_ORDER.map((k) => (
            <button key={k} type="button" role="tab" aria-selected={news === k} onClick={() => setNews(k)}
              style={{ fontSize: 12.5, fontWeight: 600, padding: "6px 12px", borderRadius: 99, border: "none", cursor: "pointer", fontFamily: "inherit",
                background: news === k ? "#e5e7eb" : "rgba(255,255,255,0.06)", color: news === k ? "#0b0c0f" : "#9ca3af" }}>
              {NEWS_FUNNELS[k].title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
  if (state === "loading") return <div>{head}<p style={{ color: "#4b5563", fontSize: 13 }}>Loading...</p></div>;
  if (state === "notlive") return <div>{head}<div style={card}><p style={{ margin: 0, fontSize: 13, color: "#9ca3af" }}>Not live yet: the database update <code>20261213b</code> has not been applied.</p></div></div>;
  if (state === "error") return <div>{head}<div style={card}><p style={{ margin: 0, fontSize: 13, color: "#f87171" }}>Could not load the pop-up numbers. Try Refresh in a moment.</p></div></div>;

  const max = Math.max(1, counts[0]?.n || 0);
  return (
    <div>
      {head}
      <style>{`
        .pu-grid { display: grid; gap: 14px; }
        @media (min-width: 1000px) { .pu-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); align-items: start; } }
        .pu-stage { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 12px; padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,0.04); }
        .pu-stage:last-child { border-bottom: 0; }
        .pu-bar { grid-column: 1 / -1; height: 6px; border-radius: 3px; background: rgba(255,255,255,0.05); overflow: hidden; }
        .pu-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,0.04); }
        .pu-row:last-child { border-bottom: 0; }
      `}</style>

      <div style={{ ...card, marginBottom: 14, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 22px", fontSize: 13 }}>
        <span style={{ color: "#e5e7eb", fontWeight: 700 }}>{F.title}</span>
        <span style={{ color: "#9ca3af" }}>{entitled} on Premium</span>
        <span style={{ color: "#9ca3af" }}>{counts[0].n} saw it</span>
        <span style={{ color: "#9ca3af" }}>{counts[counts.length - 1].n} finished</span>
                {F.outcome && <span style={{ color: "#e5e7eb" }}>{realAfter} {F.outcome.toLowerCase()} since</span>}
        <label style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6, color: "#9ca3af", fontSize: 12, cursor: "pointer" }}>
          <input type="checkbox" checked={includeTest} onChange={(e) => setIncludeTest(e.target.checked)} /> Include my test accounts
        </label>
      </div>

      <div className="pu-grid">
        <div style={{ ...card, padding: "4px 16px" }}>
          <p style={{ margin: "12px 0 4px", fontSize: 10, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.1em" }}>Where they get to</p>
          {counts.map((c) => (
            <div key={c.id} className="pu-stage">
              <span style={{ minWidth: 0, fontSize: 13, color: c.n ? "#e5e7eb" : "#6b7280" }}>{c.label}</span>
              <span style={{ textAlign: "right", fontSize: 12.5, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                <span style={{ color: "#e5e7eb", fontWeight: 700 }}>{c.n}</span>
                {c.lost > 0 && <span style={{ color: c.worst ? "#f87171" : "#6b7280", marginLeft: 8 }}>{c.worst ? `${c.lost} lost here, the most` : `${c.lost} lost`}</span>}
              </span>
              <span className="pu-bar" aria-hidden="true"><span style={{ display: "block", height: "100%", width: `${Math.round((c.n / max) * 100)}%`, background: c.worst ? "#f87171" : "#9ca3af" }} /></span>
            </div>
          ))}
          <p style={{ margin: "8px 0 12px", fontSize: 11.5, color: "#4b5563", lineHeight: 1.5 }}>
                        {news === "loan_check_link"
              ? 'Counted from 13 Dec 2026. A seller who picked "real buyer" skips the practice steps and counts as passing them.'
              : "Counted from 16 Dec 2026. Only advisors with new-car model cards and a model without an offer see it."}
          </p>
        </div>

        <div style={{ ...card, padding: "4px 16px" }}>
          <p style={{ margin: "12px 0 4px", fontSize: 10, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.1em" }}>Each seller</p>
          {sorted.length === 0 && <p style={{ margin: "8px 0 14px", fontSize: 13, color: "#6b7280" }}>No sellers yet.</p>}
          {sorted.map((r) => {
            const s = sellerStatus(F, r);
            return (
              <div key={r.id} className="pu-row">
                <span style={{ minWidth: 0, fontSize: 13, color: "#e5e7eb", overflowWrap: "anywhere" }}>{r.name} <span style={{ color: "#6b7280" }}>@{r.slug}</span></span>
                <span style={{ fontSize: 12, color: "#9ca3af", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                                    {rowNote(r)}
                </span>
                <span style={{ fontSize: 12, color: TONE[s.tone] }}>{s.text}</span>
                <span style={{ fontSize: 11.5, color: "#6b7280", textAlign: "right" }}>{r.log?.shown ? `saw ${fmtDay(r.log.shown)}` : ""}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
