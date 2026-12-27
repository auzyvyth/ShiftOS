// ALERT-CONSOLE: the buyer price alerts on console > Marketplace > Buyers: who set one, what for,
// when they were last emailed, and the switch for the emails. Reads admin_price_alerts() and writes
// admin_set_price_alert_emails() (migration 20270111a, superadmin only). Draws nothing while those
// functions are not in the database yet.
import React, { useCallback, useEffect, useState } from "react";
import { platformClient } from "../../lib/platformClient";

const rm = (n) => `RM${Number(n).toLocaleString("en-MY")}`;
const day = (iso) => new Date(iso).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" });

function wanted(a) {
  const years = a.min_year && a.max_year ? `${a.min_year} to ${a.max_year}` : a.min_year ? `from ${a.min_year}` : a.max_year ? `up to ${a.max_year}` : null;
  const parts = [a.keyword && `"${a.keyword}"`, a.brand, a.model, a.variant, a.body_type, a.state, a.condition, a.max_price && `under ${rm(a.max_price)}`, years];
  return parts.filter(Boolean).join(" · ") || "Any car";
}

export default function PriceAlertsCard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const { data: d, error: e } = await platformClient.rpc("admin_price_alerts");
    // PGRST202 = the function is not in the database yet.
    if (e) { if (e.code !== "PGRST202") setError("Could not load price alerts."); return; }
    setData(d);
    setError(null);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function flip() {
    setSaving(true);
    const { error: e } = await platformClient.rpc("admin_set_price_alert_emails", { p_on: !data.sending });
    if (e) setError("Could not change the switch. Try again.");
    else await load();
    setSaving(false);
  }

  if (!data) return error ? <p style={{ fontSize: 12, color: "#f87171", marginBottom: 20 }}>{error}</p> : null;

  const { alerts, sending } = data;
  const active = alerts.filter((a) => a.is_active).length;

  return (
    <div style={{ marginBottom: 24, background: "#0d1117", border: "1px solid rgba(255,255,255,0.07)", borderRadius: 10, overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "14px 16px" }}>
        <div style={{ minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "#f1f5f9" }}>Price alerts ({active} active)</p>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "#6b7280", lineHeight: 1.6 }}>
            {sending ? "Emails are on. New cars that match are emailed every 3 hours." : "Emails are off. Nobody is being emailed."}
          </p>
        </div>
        <button type="button" role="switch" aria-checked={sending} aria-label="Price alert emails" onClick={flip} disabled={saving}
          style={{ width: 46, height: 26, borderRadius: 99, flexShrink: 0, padding: 3, border: "none", cursor: saving ? "wait" : "pointer", opacity: saving ? 0.6 : 1,
            background: sending ? "#dc2626" : "rgba(255,255,255,0.14)", display: "flex", justifyContent: sending ? "flex-end" : "flex-start" }}>
          <span style={{ width: 20, height: 20, borderRadius: 99, background: "#fff" }} />
        </button>
      </div>
      {error && <p style={{ margin: 0, padding: "0 16px 12px", fontSize: 12, color: "#f87171" }}>{error}</p>}
      {alerts.length === 0 ? (
        <p style={{ margin: 0, padding: "12px 16px", fontSize: 12, color: "#4b5563", borderTop: "1px solid rgba(255,255,255,0.06)" }}>No buyer has set an alert yet.</p>
      ) : (
        <div style={{ maxHeight: 320, overflowY: "auto" }}>
          {alerts.map((a) => (
            <div key={a.id} style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "2px 16px", padding: "10px 16px", borderTop: "1px solid rgba(255,255,255,0.06)", opacity: a.is_active ? 1 : 0.55 }}>
              <div style={{ minWidth: 0, flex: "1 1 240px" }}>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "#e5e7eb", wordBreak: "break-word" }}>{wanted(a)}</p>
                <p style={{ margin: "2px 0 0", fontSize: 11.5, color: "#6b7280", wordBreak: "break-word" }}>
                  {a.name ? `${a.name} · ` : ""}{a.email} · set {day(a.created_at)}
                </p>
              </div>
              <span style={{ fontSize: 11.5, color: "#9ca3af" }}>
                {!a.is_active ? "Unsubscribed or off" : a.last_notified_at ? `Last emailed ${day(a.last_notified_at)}` : "Never emailed"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
