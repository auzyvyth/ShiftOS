// FINDME-OPS: the open Find me requests on console Home (/platform), where the "New Find me
// request" push lands. Reads admin_find_me_requests() (migration 20270108a, superadmin only),
// which returns the car and budget, never the buyer. Draws nothing when there is no open request
// or the function is not there yet.
// FINDME-STATS: one line above the list, how many of the last 30 days' requests were answered and
// how fast (admin_find_me_stats, migration 20270109a). No line until that migration is applied.
import React, { useEffect, useState } from "react";
import { platformClient } from "../../lib/platformClient";

const WHEN = { this_month: "buying this month", "3_months": "within 3 months", looking: "just looking" };
const rm = (n) => `RM${Number(n).toLocaleString("en-MY")}`;

function ago(iso) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return mins ? `${mins} min ago` : "just now";
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

const span = (min) => (min < 60 ? `${min} min` : min < 2880 ? `${Math.round(min / 60)} h` : `${Math.round(min / 1440)} days`);

function statsLine(s) {
  const line = `Last 30 days: ${s.requests} request${s.requests === 1 ? "" : "s"}, ${s.answered} answered`;
  return s.median_first_reply_min == null ? line : `${line}, typical first reply ${span(s.median_first_reply_min)}`;
}

function details(r) {
  return [
    r.state || "Anywhere in Malaysia",
    WHEN[r.buy_when],
    r.pay_method,
    r.max_monthly ? `up to ${rm(r.max_monthly)}/month` : r.max_budget ? `up to ${rm(r.max_budget)}` : null,
  ].filter(Boolean).join(" · ");
}

export default function FindMeRequestsCard() {
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      platformClient.rpc("admin_find_me_requests").then(({ data, error }) => {
        if (!cancelled && !error) setRows(data || []);
      });
      platformClient.rpc("admin_find_me_stats", { p_days: 30 }).then(({ data, error }) => {
        if (!cancelled && !error) setStats(data?.[0] || null);
      });
    };
    load();
    // A tapped push brings an already open console to the front: read again then.
    const onShow = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onShow);
    return () => { cancelled = true; document.removeEventListener("visibilitychange", onShow); };
  }, []);

  if (!rows.length && !stats?.requests) return null;

  return (
    <div style={{ marginBottom: 30 }}>
      <p style={{ margin: "0 0 10px", fontSize: 11, color: "#475569", textTransform: "uppercase", letterSpacing: "0.12em", fontWeight: 700 }}>
        Open Find me requests ({rows.length})
      </p>
      {stats?.requests > 0 && <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "#9ca3af" }}>{statsLine(stats)}</p>}
      <div style={{ border: rows.length ? "1px solid rgba(255,255,255,0.06)" : 0, borderRadius: 10, overflow: "hidden" }}>
        {rows.map((r, i) => (
          <a key={r.id} href={`/find-me/${r.id}`} target="_blank" rel="noopener noreferrer"
            style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", textDecoration: "none", borderTop: i ? "1px solid rgba(255,255,255,0.06)" : "none", minWidth: 0 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "#e5e7eb", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.label}</p>
              <p style={{ margin: "2px 0 0", fontSize: 11.5, color: "#6b7280", lineHeight: 1.6 }}>{details(r)} · {ago(r.created_at)}</p>
            </div>
            <span style={{ fontSize: 12, fontWeight: 600, color: r.reply_count ? "#4ade80" : "#f87171", flexShrink: 0 }}>
              {r.reply_count ? `${r.reply_count} repl${r.reply_count === 1 ? "y" : "ies"}` : "No reply yet"}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}
