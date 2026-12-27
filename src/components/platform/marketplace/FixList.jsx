// MKT-OVERVIEW (2026-12-21): "If I don't have you, what would break, and can I fix it in one click?"
//
// Four checks, all read from get_marketplace_overview().fixes (migration 20261225a) except the
// photo check, which runs here in the browser because only a browser can tell that a picture
// does not load.
//
//   1. Premium ends within 7 days and the seller has live offers. When it ends, get_deals() stops
//      showing them on /deals. Button: copy a Malay reminder, or open WhatsApp with it typed in.
//      The owner sends it himself; nothing is sent from here.
//   2. Find me request open for 24h+ with no reply. Button: alert every active seller again
//      (admin_find_me_realert). Reaches ~30 sellers, so it asks first. The DB refuses a second
//      alert within 12 hours.
//   3. A model on /deals whose first catalogue photo does not load. Button: put the first photo
//      that does load in front (new_car_model_media.images, superadmin RLS). Drevo's own
//      catalogue, not a seller's page; it still asks first because every buyer sees it.
//   4. A marketplace page with visitors last week and none in 48 hours: tracking probably broke
//      in a release. Warning only, with a button to the Errors tab.
//
// What needs NO button, because the database already handles it (get_deals()): offers past
// their end date, sellers whose Premium has ended, offers for a model the seller no longer has.
import React, { useEffect, useState } from "react";
import { platformClient as supabase } from "../../../lib/platformClient";
import { Btn, DOWN, INK, MUTED, Panel, RED, ROW, SUB, UP, timeAgo } from "./parts";
import { pageLabel } from "./labels";
import { showCopyText } from '../../popups/dialog';

const firstName = (n) => (n || "").trim().split(/\s+/)[0] || "";
const msDate = (iso) => new Date(iso).toLocaleDateString("ms-MY", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kuala_Lumpur" });
const enDate = (iso) => new Date(iso).toLocaleDateString("en-MY", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur" });

// Malaysian numbers: 012... -> 6012..., keep 60..., digits only.
function waNumber(raw) {
  const d = String(raw || "").replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("60")) return d;
  if (d.startsWith("0")) return `6${d}`;
  return d;
}

// Formal Malay (owner rule): no "tak", "nak", "dah", "kat", no English.
function reminderText(r) {
  const n = Number(r.offers) || 0;
  return `Salam ${firstName(r.name)}, langganan Premium Drevo anda akan tamat pada ${msDate(r.ends_at)}. `
    + `Selepas tarikh itu, ${n} tawaran anda tidak lagi dipaparkan di halaman Deals Drevo. `
    + `Sila balas mesej ini jika anda ingin menyambung langganan.`;
}

function Row({ children, last }) {
  return (
    <div className="mo-open" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", padding: "10px 0", borderBottom: last ? "none" : `1px solid ${ROW}` }}>
      {children}
    </div>
  );
}

function What({ title, line }) {
  return (
    <div style={{ minWidth: 0, flex: "1 1 260px" }}>
      <div style={{ fontSize: 13, fontWeight: 600, color: INK }}>{title}</div>
      <div style={{ fontSize: 12, color: SUB, marginTop: 2, lineHeight: 1.45 }}>{line}</div>
    </div>
  );
}

function PremiumRow({ r, last }) {
  const [copied, setCopied] = useState(false);
  const text = reminderText(r);
  const num = waNumber(r.phone);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { showCopyText("Copy the reminder", text); }
  };
  return (
    <Row last={last}>
      <What title={`${r.name || r.slug}: Premium ends ${enDate(r.ends_at)}`}
        line={`${r.offers} live offer${r.offers === 1 ? "" : "s"} leave Deals when it ends. The reminder is in Malay; you send it yourself.`} />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <Btn onClick={copy} tone={copied ? "green" : "plain"}>{copied ? "Copied" : "Copy reminder"}</Btn>
        {num && <Btn href={`https://wa.me/${num}?text=${encodeURIComponent(text)}`} tone="red">Open WhatsApp</Btn>}
      </div>
    </Row>
  );
}

function FindMeRow({ r, last, onDone }) {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const recent = r.last_alert && Date.now() - new Date(r.last_alert) < 12 * 3600 * 1000;
  const send = async () => {
    setBusy(true);
    const { data, error } = await supabase.rpc("admin_find_me_realert", { p_post_id: r.id });
    setBusy(false); setAsk(false);
    if (error) { setMsg({ bad: true, t: error.message }); return; }
    setMsg({ t: `Sent to ${data} seller${data === 1 ? "" : "s"}.` });
    onDone?.();
  };
  return (
    <Row last={last}>
      <What title={`Find me: ${r.label}${r.state ? `, ${r.state}` : ""}`}
        line={msg ? <span style={{ color: msg.bad ? DOWN : UP }}>{msg.t}</span>
          : `Sent ${timeAgo(r.created_at)}, no seller has answered. Sellers were last alerted ${timeAgo(r.last_alert)}.`} />
      {!msg && (ask ? (
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ fontSize: 12, color: INK }}>Alert every active seller again?</span>
          <Btn tone="red" onClick={send} disabled={busy}>{busy ? "Sending…" : "Send alert"}</Btn>
          <Btn onClick={() => setAsk(false)} disabled={busy}>Cancel</Btn>
        </div>
      ) : (
        <Btn tone="red" onClick={() => setAsk(true)} disabled={recent}
          title={recent ? "Sellers were alerted in the last 12 hours" : undefined}>Alert sellers again</Btn>
      ))}
    </Row>
  );
}

// Loads one picture; resolves true/false, false after 8 s.
function loads(url) {
  return new Promise((res) => {
    if (!url) return res(false);
    const img = new Image();
    const t = setTimeout(() => res(false), 8000);
    img.onload = () => { clearTimeout(t); res(img.naturalWidth > 0); };
    img.onerror = () => { clearTimeout(t); res(false); };
    img.src = url;
  });
}

function useBrokenPhotos(models) {
  const [broken, setBroken] = useState(null);
  const key = JSON.stringify(models || []);
  useEffect(() => {
    let alive = true;
    (async () => {
      const out = [];
      for (const m of models || []) {
        const imgs = Array.isArray(m.images) ? m.images.filter(Boolean) : [];
        if (imgs.length && await loads(imgs[0])) continue;
        let good = -1;
        for (let i = 1; i < imgs.length && good < 0; i++) if (await loads(imgs[i])) good = i;
        out.push({ ...m, images: imgs, good });
      }
      if (alive) setBroken(out);
    })();
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return [broken, setBroken];
}

function PhotoRow({ r, last, onOpenTab, onFixed }) {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const fix = async () => {
    setBusy(true); setErr(null);
    const next = [r.images[r.good], ...r.images.filter((_, i) => i !== r.good)];
    const { data, error } = await supabase.from("new_car_model_media")
      .update({ images: next, updated_at: new Date().toISOString() })
      .eq("brand", r.brand).eq("model", r.model).select("images");
    setBusy(false); setAsk(false);
    // Read back: the change only counts when the row now starts with the good photo.
    if (error || !data?.[0] || data[0].images?.[0] !== next[0]) { setErr(error?.message || "The change did not save."); return; }
    onFixed(r);
  };
  return (
    <Row last={last}>
      <What title={`${r.brand} ${r.model}: photo on Deals does not load`}
        line={err ? <span style={{ color: DOWN }}>{err}</span>
          : r.good > 0 ? `Photo ${r.good + 1} of ${r.images.length} loads. Putting it first changes Drevo's catalogue photo, which every buyer sees.`
          : "No catalogue photo for this model loads. Add one in New car prices."} />
      {r.good > 0 ? (ask ? (
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <span style={{ fontSize: 12, color: INK }}>Use photo {r.good + 1} first?</span>
          <Btn tone="red" onClick={fix} disabled={busy}>{busy ? "Saving…" : "Use it"}</Btn>
          <Btn onClick={() => setAsk(false)} disabled={busy}>Cancel</Btn>
        </div>
      ) : <Btn tone="red" onClick={() => setAsk(true)}>Use next photo</Btn>)
        : <Btn onClick={() => onOpenTab("newcars")}>Open New car prices</Btn>}
    </Row>
  );
}

export default function FixList({ fixes, onOpenTab, onReload, i = 0 }) {
  const [photos, setPhotos] = useBrokenPhotos(fixes?.deal_photos);
  const premium = fixes?.premium_ending || [];
  const findme = fixes?.findme_waiting || [];
  const quiet = fixes?.quiet_pages || [];
  const rows = [
    ...premium.map((r) => ({ k: `p-${r.slug}`, el: (last) => <PremiumRow r={r} last={last} /> })),
    ...findme.map((r) => ({ k: `f-${r.id}`, el: (last) => <FindMeRow r={r} last={last} onDone={onReload} /> })),
    ...(photos || []).map((r) => ({ k: `ph-${r.brand}-${r.model}`, el: (last) => (
      <PhotoRow r={r} last={last} onOpenTab={onOpenTab} onFixed={(x) => setPhotos((p) => p.filter((y) => y !== x))} />
    ) })),
    ...quiet.map((r) => ({ k: `q-${r.page}`, el: (last) => (
      <Row last={last}>
        <What title={`${pageLabel(r.page)}: no visitors in 48 hours`}
          line={`${r.before} visitors in the week before. The tracking on this page probably broke in a release.`} />
        <Btn onClick={() => onOpenTab("errors")}>Open Errors</Btn>
      </Row>
    ) })),
  ];
  const checking = photos === null;
  const n = rows.length;
  return (
    <Panel i={i} tone={n ? RED : "#166534"}
      title={n ? `Needs you · ${n} to look at` : "Needs you"}
      note={checking ? "Checking the Deals photos…" : n ? "Things that break quietly when nobody is watching. Each one has its fix beside it." : null}>
      {n === 0 ? (
        <div style={{ fontSize: 13, color: INK }}>
          {checking ? "Nothing so far." : "Nothing needs you right now."}
          <span style={{ color: MUTED }}> Offers past their end date and sellers whose Premium ended already drop off Deals by themselves.</span>
        </div>
      ) : rows.map((r, idx) => <React.Fragment key={r.k}>{r.el(idx === rows.length - 1)}</React.Fragment>)}
    </Panel>
  );
}
