// FESTIVE: console > Marketplace > Settings, "Festive look". One tick box per look; a look shows on the public
// pages only while ticked. Saves on tap into marketplace_settings.home_hero.festive (lib/saveHomeHero).
// Rule and dates: config/seasons.js.
import React, { useCallback, useEffect, useState } from "react";
import { SEASONS } from "../../config/seasons";
import { readHomeHero, saveHomeHero } from "../../lib/saveHomeHero";
import { endedDay } from "../../utils/offerNote";
import { todayMY } from "../../utils/heroSlides";

const muted = { fontSize: 12, color: "#6b7280", margin: 0 };

export default function FestiveTicksCard() {
  const [ticks, setTicks] = useState(null);
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setFailed("");
    const res = await readHomeHero();
    if (res.error) setFailed(res.error);
    else setTicks(res.home_hero.festive || {});
  }, []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (key, on) => {
    const before = ticks;
    const next = { ...ticks, [key]: on };
    setTicks(next);
    setBusy(true);
    setMessage("");
    const res = await saveHomeHero({ festive: next });
    setBusy(false);
    if (res.error) { setTicks(before); setMessage(res.error); return; }
    setMessage("Saved. Reload the site to see it.");
  };

  const today = todayMY();

  return (
    <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12, padding: "20px 24px", marginBottom: 28 }}>
      <p style={{ fontSize: 18, fontWeight: 700, color: "#f1f5f9", margin: "0 0 12px" }}>Festive look</p>
      {failed ? (
        <div style={{ fontSize: 13, color: "#f87171" }}>
          {failed} <button type="button" className="adm-btn" onClick={load}>Try again</button>
        </div>
      ) : !ticks ? (
        <p style={{ ...muted, fontSize: 13 }}>Loading…</p>
      ) : (
        <>
          {SEASONS.map((s) => (
            <label key={s.key} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 40, cursor: busy ? "wait" : "pointer" }}>
              <input
                type="checkbox"
                checked={ticks[s.key] === true}
                disabled={busy}
                onChange={(e) => toggle(s.key, e.target.checked)}
                style={{ width: 18, height: 18, accentColor: "#dc2626" }}
              />
              <span style={{ fontSize: 14, color: "#f1f5f9", fontWeight: 600 }}>{s.name}</span>
              <span style={muted}>{today > s.until ? `ended ${endedDay(s.until)}` : `until ${endedDay(s.until)}`}</span>
            </label>
          ))}
          <p style={{ ...muted, marginTop: 8 }}>With both ticked, Chinese New Year shows first. The home page banner also needs a live offer.</p>
          {message && <p style={{ ...muted, marginTop: 6, color: message.startsWith("Saved") ? "#4ade80" : "#f87171" }}>{message}</p>}
        </>
      )}
    </div>
  );
}
