import React, { useCallback, useEffect, useMemo, useState } from "react";
import { platformClient as supabase } from "../../lib/platformClient";
import {
  DB_RUNNING_PLATES, STALE_HOURS, JPJ_LOOKUP_URL, areaName, parsePaste, diffPlates, needsRemoveConfirm,
  groupByRegion, lastChecked, isStale, toSaveRows,
} from "../../utils/runningPlates";

// RUNNING-PLATES (owner 2026-12-16): the one place the running plate list is updated.
// Copy the whole page that lists the numbers (Ctrl+A, Ctrl+C), paste it here, press Check.
// The paste becomes the list: a plate still in it stays, one no longer there drops off, a new one
// is added. Nothing is saved until the owner has seen what changes. Rules: src/utils/runningPlates.js.

const REGION_LABEL = { peninsular: "Peninsular", sarawak: "Sarawak", sabah: "Sabah" };
const card = { background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: 16 };
const lbl = { display: "block", margin: "0 0 6px", fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#6b7280" };
const btn = (primary, off) => ({
  padding: "10px 16px", borderRadius: 9, fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: off ? "default" : "pointer",
  border: primary ? "none" : "1px solid rgba(255,255,255,0.14)", background: primary ? (off ? "#3f1a1a" : "#dc2626") : "transparent",
  color: primary ? (off ? "#9ca3af" : "#fff") : "#e5e7eb",
});
const plateChip = (tone) => ({
  display: "inline-block", padding: "3px 8px", borderRadius: 6, fontWeight: 800, fontSize: 13, letterSpacing: "0.04em",
  fontVariantNumeric: "tabular-nums", background: "#0b0d12", color: "#fff",
  border: `1px solid ${tone === "add" ? "#34d399" : tone === "del" ? "#f87171" : "rgba(255,255,255,0.18)"}`,
  textDecoration: tone === "del" ? "line-through" : "none", opacity: tone === "del" ? 0.7 : 1,
});

function fmtWhen(d) {
  if (!d) return "never";
  return d.toLocaleString("en-MY", { timeZone: "Asia/Kuala_Lumpur", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

function Row({ area, children }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "7px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
      <span style={{ fontSize: 13, color: "#e5e7eb" }}>{areaName(area)}</span>
      <span style={{ display: "flex", alignItems: "center", gap: 6 }}>{children}</span>
    </div>
  );
}

function Group({ title, tone, rows, render }) {
  if (!rows.length) return null;
  const color = { add: "#34d399", del: "#f87171", chg: "#fbbf24", keep: "#9ca3af" }[tone];
  return (
    <div style={{ marginBottom: 14 }}>
      <p style={{ ...lbl, color }}>{title} ({rows.length})</p>
      {rows.map((r) => <Row key={r.area} area={r.area}>{render(r)}</Row>)}
    </div>
  );
}

export default function RunningPlatesTab() {
  const [rows, setRows] = useState(null);       // the list on the pages now
  const [loadErr, setLoadErr] = useState("");
  const [paste, setPaste] = useState("");
  const [checked, setChecked] = useState(null); // parsePaste result
  const [confirmDel, setConfirmDel] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    if (!DB_RUNNING_PLATES) { setRows([]); return; }
    setLoadErr("");
    const { data, error } = await supabase.from("running_plates").select("area, region, plate, first_seen_at, checked_at");
    if (error) { setLoadErr(error.message); setRows([]); return; }
    setRows(data || []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const diff = useMemo(() => (checked && rows ? diffPlates(rows, checked.found) : null), [checked, rows]);
  const mustConfirm = diff ? needsRemoveConfirm(diff, rows.length) : false;
  const nothingChanges = diff && !diff.changed.length && !diff.added.length && !diff.removed.length;
  const canSave = DB_RUNNING_PLATES && diff && checked.found.length > 0 && (!mustConfirm || confirmDel) && !saving;

  function check() {
    setMsg("");
    setConfirmDel(false);
    setChecked(parsePaste(paste));
  }

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setMsg("");
    const { error } = await supabase.rpc("save_running_plates", { p_rows: toSaveRows(checked.found) });
    setSaving(false);
    if (error) { setMsg(`Not saved: ${error.message}`); return; }
    setMsg(`Saved. ${checked.found.length} areas are on the pages now.`);
    setPaste("");
    setChecked(null);
    load();
  }

  const when = lastChecked(rows);
  const stale = rows && rows.length > 0 && isStale(rows);

  return (
    <div style={{ display: "grid", gap: 16, maxWidth: 1100 }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 18, color: "#f1f5f9" }}>Running plate numbers</h2>
        <p style={{ margin: "6px 0 0", fontSize: 13, color: "#9ca3af", lineHeight: 1.55, maxWidth: 760 }}>
          Shown on Premium new-car pages. Copy the whole page that lists the numbers (Ctrl+A, then Ctrl+C), paste it below and press Check.
          A plate no longer in the paste drops off, one still there stays, a new one is added. Pages hide the list if it is not checked
          for {STALE_HOURS / 24} days. Buyers also get a button to <a href={JPJ_LOOKUP_URL} target="_blank" rel="noopener noreferrer" style={{ color: "#f87171" }}>JPJ's own lookup</a>.
        </p>
      </div>

      {!DB_RUNNING_PLATES && (
        <div style={{ ...card, borderColor: "rgba(251,191,36,0.35)", color: "#fbbf24", fontSize: 13 }}>
          Waiting for tonight's database update (migration 20261217a). You can try a paste and see the check, but saving opens after it runs.
        </div>
      )}

      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", alignItems: "start" }}>
        <div style={card}>
          <label style={lbl} htmlFor="rp-paste">Paste the page here</label>
          <textarea
            id="rp-paste" value={paste} onChange={(e) => { setPaste(e.target.value); setChecked(null); setMsg(""); }}
            placeholder={"Johor\nJK6107J\nKedah\nKGK4072\n..."} rows={12}
            style={{ width: "100%", boxSizing: "border-box", padding: 11, borderRadius: 9, fontSize: 13, fontFamily: "ui-monospace, monospace", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", color: "#f1f5f9", resize: "vertical" }}
          />
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button type="button" onClick={check} disabled={!paste.trim()} style={btn(false, !paste.trim())}>Check</button>
            {checked && <button type="button" onClick={save} disabled={!canSave} style={btn(true, !canSave)}>{saving ? "Saving..." : nothingChanges ? "Save (mark as checked)" : "Save to pages"}</button>}
          </div>
          {msg && <p style={{ margin: "10px 0 0", fontSize: 13, color: msg.startsWith("Saved") ? "#34d399" : "#f87171" }}>{msg}</p>}

          {checked && (
            <div style={{ marginTop: 16 }}>
              {checked.found.length === 0 ? (
                <p style={{ fontSize: 13, color: "#f87171" }}>No area with a plate number was found in this paste. Nothing will change.</p>
              ) : (
                <>
                  <p style={{ margin: "0 0 12px", fontSize: 13, color: "#e5e7eb" }}>
                    Found {checked.found.length} areas. {nothingChanges ? "Same as the pages now: saving only marks the list as checked today." : "This is what saving changes:"}
                  </p>
                  <Group title="New number" tone="chg" rows={diff.changed} render={(r) => <><span style={plateChip("del")}>{r.from}</span><span style={{ color: "#6b7280" }}>→</span><span style={plateChip("add")}>{r.plate}</span></>} />
                  <Group title="Added" tone="add" rows={diff.added} render={(r) => <span style={plateChip("add")}>{r.plate}</span>} />
                  <Group title="Removed (not in this paste)" tone="del" rows={diff.removed} render={(r) => <span style={plateChip("del")}>{r.plate}</span>} />
                  <Group title="Stays the same" tone="keep" rows={diff.kept} render={(r) => <span style={plateChip()}>{r.plate}</span>} />
                  {checked.noUpdate.length > 0 && (
                    <p style={{ fontSize: 12, color: "#9ca3af", margin: "4px 0 0" }}>
                      Marked "no update" in the paste, so left out: {checked.noUpdate.map(areaName).join(", ")}.
                    </p>
                  )}
                  {mustConfirm && (
                    <label style={{ display: "flex", gap: 8, alignItems: "flex-start", marginTop: 12, fontSize: 13, color: "#fca5a5", cursor: "pointer" }}>
                      <input type="checkbox" checked={confirmDel} onChange={(e) => setConfirmDel(e.target.checked)} style={{ marginTop: 2 }} />
                      <span>{diff.removed.length} areas would come off the pages. Tick if that is right (a half-copied page also looks like this).</span>
                    </label>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div style={card}>
          <p style={lbl}>On the pages now</p>
          {rows === null ? (
            <p style={{ fontSize: 13, color: "#6b7280" }}>Loading...</p>
          ) : loadErr ? (
            <p style={{ fontSize: 13, color: "#f87171" }}>Could not load: {loadErr}</p>
          ) : rows.length === 0 ? (
            <p style={{ fontSize: 13, color: "#6b7280" }}>Nothing yet. The first save puts the list on the pages.</p>
          ) : (
            <>
              <p style={{ margin: "0 0 10px", fontSize: 12, color: stale ? "#f87171" : "#9ca3af" }}>
                Last checked {fmtWhen(when)}{stale ? `. Older than ${STALE_HOURS / 24} days, so hidden from the pages until you save a new paste.` : "."}
              </p>
              {groupByRegion(rows).map((g) => (
                <div key={g.region} style={{ marginBottom: 12 }}>
                  <p style={{ ...lbl, color: "#9ca3af" }}>{REGION_LABEL[g.region]} ({g.rows.length})</p>
                  {g.rows.map((r) => <Row key={r.area} area={r.area}><span style={plateChip()}>{r.plate}</span></Row>)}
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
