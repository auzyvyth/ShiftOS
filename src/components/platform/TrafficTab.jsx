import React, { useEffect, useState } from "react";
import { platformClient as supabase } from "../../lib/platformClient";

// TRACK-REAL (2026-12-02): console > Marketplace > Traffic. Three numbers the owner
// asked for, platform-wide and per seller:
//   Engaged organic = found us on search / AI answers AND stayed (10s+ on screen,
//                     2+ pages, or a tap). The number to grow.
//   Bounced         = real people who left before that (normal: ~half of phone visits).
//   Machines        = crawlers / previews that ran our page (server-detected).
// All maths is in ONE place, the SQL function platform_traffic_by_seller
// (migration 20261203b); this screen only adds the rows up.

const RANGES = [
  { key: "7", label: "7 days" },
  { key: "30", label: "30 days" },
  { key: "90", label: "90 days" },
];

const num = (n) => Number(n || 0).toLocaleString("en-MY");
const pct = (a, b) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "—");

const CARD = { background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 12 };
const EYEBROW = { fontSize: 10, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.1em", margin: 0 };
const BIG = { fontSize: 32, fontWeight: 700, fontFamily: "'Bebas Neue',sans-serif", letterSpacing: "0.04em", lineHeight: 1, margin: "8px 0 6px" };

function Tile({ label, value, accent, line }) {
  return (
    <div style={{ ...CARD, padding: "18px 20px", minWidth: 0 }}>
      <p style={EYEBROW}>{label}</p>
      <p style={{ ...BIG, color: accent || "#f0f0f0" }}>{value}</p>
      <p style={{ margin: 0, fontSize: 11, color: "#6b7280", lineHeight: 1.45 }}>{line}</p>
    </div>
  );
}

// The biggest engaged source for a seller, named, so a row says WHERE it came from.
function topSource(r) {
  const list = [
    ["Google", r.engaged_google], ["AI answers", r.engaged_ai], ["TikTok", r.engaged_tiktok],
    ["Facebook", r.engaged_facebook], ["Instagram", r.engaged_instagram],
    ["Shared links", r.engaged_shared],
  ].filter(([, n]) => Number(n) > 0).sort((a, b) => b[1] - a[1]);
  return list.length ? `Mostly ${list[0][0]} (${num(list[0][1])})` : "No known source";
}

export default function TrafficTab() {
  const [range, setRange] = useState("30");
  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setErr(null);
      const to = new Date();
      const from = new Date(Date.now() - Number(range) * 86400000);
      const { data, error } = await supabase.rpc("platform_traffic_by_seller", {
        p_from: from.toISOString(), p_to: to.toISOString(),
      });
      if (cancelled) return;
      if (error) setErr(error);
      else setRows(data || []);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [range]);

  const list = rows || [];
  const total = (k) => list.reduce((s, r) => s + Number(r[k] || 0), 0);
  const visits = total("visits");
  const engaged = total("engaged");
  const engOrganic = total("engaged_organic");
  const bounced = total("bounced");
  const machine = total("machine");
  const sellers = list.filter((r) => r.seller_slug);
  const market = list.find((r) => !r.seller_slug);
  // A missing function = tonight's database update has not run yet.
  const notYet = err && /platform_traffic_by_seller|function|schema cache/i.test(err.message || "");

  return (
    <div>
      <style>{`
        .tr-row { display: grid; grid-template-columns: minmax(0,1.6fr) repeat(4, minmax(64px,0.6fr)); gap: 10px; align-items: center; padding: 12px 16px; }
        .tr-row + .tr-row { border-top: 1px solid rgba(255,255,255,0.05); }
        .tr-num { text-align: right; font-size: 14px; font-weight: 700; color: #e5e7eb; font-variant-numeric: tabular-nums; }
        .tr-head { font-size: 10px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 600; }
        @media (max-width: 640px) {
          .tr-row { grid-template-columns: repeat(4, minmax(0,1fr)); row-gap: 6px; }
          .tr-row .tr-name { grid-column: 1 / -1; }
          .tr-row.tr-headrow .tr-name { display: none; }
          .tr-num { text-align: left; }
        }
      `}</style>

      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 20 }}>
        <div style={{ minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9" }}>Traffic</p>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "#6b7280" }}>Real visitors only: who found us on their own, who stayed, and which seller they came for</p>
        </div>
        <div style={{ display: "flex", gap: 4, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, padding: 3 }}>
          {RANGES.map((r) => (
            <button key={r.key} onClick={() => setRange(r.key)}
              style={{ fontSize: 12, fontWeight: 600, padding: "6px 14px", borderRadius: 6, border: "none", cursor: "pointer", fontFamily: "inherit",
                background: range === r.key ? "rgba(220,38,38,0.15)" : "transparent",
                color: range === r.key ? "#f87171" : "#9ca3af" }}>
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: 80, color: "#4b5563" }}>Loading traffic…</div>
      ) : notYet ? (
        <div style={{ ...CARD, padding: 24, color: "#9ca3af", fontSize: 13 }}>
          This report starts after tonight's database update (migration 20261203b).
        </div>
      ) : err ? (
        <div style={{ textAlign: "center", padding: 60, color: "#f87171", fontSize: 13 }}>Couldn't load: {err.message}</div>
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12, marginBottom: 12 }}>
            <Tile label="Engaged organic" value={num(engOrganic)} accent="#4ade80"
              line={`Found us on Google or AI answers and stayed. ${pct(engOrganic, engaged)} of engaged visits.`} />
            <Tile label="Bounced" value={num(bounced)}
              line={`Real people who left in under 10s with no tap: ${pct(bounced, visits)} of ${num(visits)} visits. About half is normal on phones.`} />
            <Tile label="Machines" value={num(machine)}
              line="Crawlers and link previews that opened a page. Never counted as visitors." />
          </div>
          <p style={{ margin: "0 0 24px", fontSize: 11, color: "#4b5563", lineHeight: 1.5 }}>
            Engaged = 10s+ on screen, 2+ pages, or a tap (WhatsApp, call, booking, save, search). Machines and the
            10-second signal are counted from the 3 Dec release; before that, engaged uses pages and taps only.
          </p>

          <div style={{ ...CARD, overflow: "hidden" }}>
            <div className="tr-row tr-headrow">
              <span className="tr-head tr-name">Seller</span>
              <span className="tr-head tr-num" style={{ fontSize: 10, color: "#6b7280" }}>Organic</span>
              <span className="tr-head tr-num" style={{ fontSize: 10, color: "#6b7280" }}>Engaged</span>
              <span className="tr-head tr-num" style={{ fontSize: 10, color: "#6b7280" }}>Bounced</span>
              <span className="tr-head tr-num" style={{ fontSize: 10, color: "#6b7280" }}>Machines</span>
            </div>
            {sellers.length === 0 && (
              <p style={{ margin: 0, padding: "18px 16px", fontSize: 12, color: "#4b5563" }}>No seller traffic in this period.</p>
            )}
            {[...sellers, ...(market ? [market] : [])].map((r) => (
              <div className="tr-row" key={r.seller_slug || "_market"}>
                <div className="tr-name" style={{ minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: r.seller_slug ? "#f1f5f9" : "#9ca3af", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {r.seller_slug ? (r.seller_name || r.seller_slug) : "Marketplace (no seller)"}
                  </p>
                  <p style={{ margin: "2px 0 0", fontSize: 11, color: "#6b7280", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {r.seller_slug ? `@${r.seller_slug} · ` : ""}{topSource(r)}
                  </p>
                </div>
                <span className="tr-num" style={{ color: Number(r.engaged_organic) > 0 ? "#4ade80" : "#4b5563" }}>{num(r.engaged_organic)}</span>
                <span className="tr-num">{num(r.engaged)}</span>
                <span className="tr-num" style={{ color: "#9ca3af" }}>{num(r.bounced)}</span>
                <span className="tr-num" style={{ color: "#6b7280" }}>{num(r.machine)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
