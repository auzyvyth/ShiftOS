// MKT-OVERVIEW (2026-12-21): make a link for ONE post, then see what that post did.
//
// A link is  https://drevo.my<path>?src=<where you post it>&c=<tag>
//   ?src= names the platform (same as every seller share button; src/utils/refTracking.js)
//   ?c=   names the post. captureRef() keeps it for 24h and trackEvent() stamps it on every
//         event as metadata.c, so get_marketplace_overview() can count visitors, cars opened,
//         seller pages opened, contacts and Find me requests per tag.
// Links made here are remembered on this device only (localStorage), so they can be copied again.
// The tag table below reads the database, so it shows every tag that brought a visitor, from any device.
import React, { useMemo, useState } from "react";
import { SITE_URL } from "../../../config/site";
import { cleanShareTag } from "../../../utils/refTracking";
import { Btn, FIELD, INK, LABEL, LINE, MUTED, Panel, Table, fmt, timeAgo } from "./parts";
import { SHARE_PAGES, SHARE_TARGETS } from "./labels";
import Select from '../../popups/Select';
import SuggestInput from '../../popups/SuggestInput';
import { showCopyText } from '../../popups/dialog';

const SAVED_KEY = "mo_share_links_v1";
const readSaved = () => { try { return JSON.parse(localStorage.getItem(SAVED_KEY) || "[]"); } catch { return []; } };

function cleanPath(raw) {
  let p = String(raw || "").trim();
  try { if (/^https?:\/\//i.test(p)) { const u = new URL(p); p = u.pathname; } } catch { /* typed path */ }
  p = p.split("?")[0].split("#")[0];
  if (!p.startsWith("/")) p = `/${p}`;
  return p.replace(/\/+$/, "") || "/";
}

function suggestTag(path, src) {
  const last = path.split("/").filter(Boolean).slice(-1)[0] || "home";
  const d = new Date();
  return cleanShareTag(`${last}-${src}-${d.getDate()}${d.toLocaleString("en", { month: "short" }).toLowerCase()}`);
}

const input = { width: "100%", boxSizing: "border-box", fontSize: 13, color: INK, background: FIELD, border: `1px solid ${LINE}`, borderRadius: 7, padding: "7px 9px", fontFamily: "inherit", outline: "none" };

export default function ShareLinks({ tags = [], paths = [], notLive, i = 0 }) {
  const [path, setPath] = useState("/deals");
  const [src, setSrc] = useState("threads");
  const [tag, setTag] = useState("");
  const [saved, setSaved] = useState(readSaved);
  const [copied, setCopied] = useState(null);

  const p = cleanPath(path);
  const t = cleanShareTag(tag) || suggestTag(p, src);
  const link = `${SITE_URL}${p}?src=${encodeURIComponent(src)}&c=${encodeURIComponent(t)}`;
  const pathOptions = useMemo(() => [...new Set(paths.map((x) => x.path).filter((x) => x && x !== "/"))].slice(0, 30), [paths]);

  const copy = async (text, k) => {
    try { await navigator.clipboard.writeText(text); } catch { showCopyText("Copy the link", text); return; }
    setCopied(k); setTimeout(() => setCopied(null), 2000);
  };
  const copyNew = () => {
    copy(link, "new");
    const next = [{ link, tag: t, path: p, src, at: new Date().toISOString() }, ...saved.filter((x) => x.link !== link)].slice(0, 20);
    setSaved(next);
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
  };

  const byTag = new Map(tags.map((x) => [x.tag, x]));
  const rows = [
    ...tags,
    // Links made on this device that nobody has opened yet still show, with zeros.
    ...saved.filter((x) => !byTag.has(x.tag)).map((x) => ({ tag: x.tag, path: x.path, channel: x.src, visitors: 0, engaged: 0, opened_car: 0, opened_seller: 0, contacted: 0, findme: 0, last_at: null })),
  ].map((r) => ({ ...r, _key: r.tag }));

  return (
    <Panel i={i} title="Share links" note="Make one link per post, so each post is counted on its own. The tag only goes on links made here.">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 10 }}>
        <label style={{ minWidth: 0 }}>
          <div style={{ ...LABEL, marginBottom: 4 }}>Page on drevo.my</div>
          <SuggestInput style={input} value={path} onChange={(e) => setPath(e.target.value)} options={pathOptions} placeholder="/deals/hyundai/staria" />
          <div className="mo-seg" style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 6 }}>
            {SHARE_PAGES.map((x) => (
              <button key={x.path} type="button" onClick={() => setPath(x.path)}
                style={{ fontSize: 11, padding: "3px 7px", borderRadius: 6, background: "transparent", cursor: "pointer", fontFamily: "inherit", border: `1px solid ${p === x.path ? INK : LINE}`, color: p === x.path ? INK : MUTED }}>
                {x.label}
              </button>
            ))}
          </div>
        </label>
        <label style={{ minWidth: 0 }}>
          <div style={{ ...LABEL, marginBottom: 4 }}>Where you post it</div>
          <Select style={input} value={src} onChange={(e) => setSrc(e.target.value)}>
            {SHARE_TARGETS.map((x) => <option key={x.src} value={x.src}>{x.label}</option>)}
          </Select>
        </label>
        <label style={{ minWidth: 0 }}>
          <div style={{ ...LABEL, marginBottom: 4 }}>Name for this post</div>
          <input style={input} value={tag} onChange={(e) => setTag(e.target.value)} placeholder={suggestTag(p, src)} maxLength={60} />
          <div style={{ fontSize: 11, color: MUTED, marginTop: 4 }}>Letters, numbers and dashes. Leave it empty to use the grey name.</div>
        </label>
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", border: `1px solid ${LINE}`, borderRadius: 8, padding: "8px 10px", marginBottom: 12 }}>
        <code style={{ flex: "1 1 260px", minWidth: 0, fontSize: 12, color: INK, wordBreak: "break-all" }}>{link}</code>
        <Btn tone={copied === "new" ? "green" : "red"} onClick={copyNew}>{copied === "new" ? "Copied" : "Copy link"}</Btn>
      </div>
      {notLive && <div style={{ fontSize: 12, color: MUTED, marginBottom: 8 }}>Links work now. Their numbers show after tonight's database update.</div>}
      <Table
        initialSort="visitors"
        cols={[
          { key: "tag", label: "Post", render: (r) => <span style={{ fontWeight: 600 }}>{r.tag}</span> },
          { key: "path", label: "Page", muted: true, max: 200 },
          { key: "channel", label: "Posted on", muted: true },
          { key: "visitors", label: "Visitors", num: true },
          { key: "opened_car", label: "Opened a car", num: true },
          { key: "opened_seller", label: "Seller page", num: true },
          { key: "contacted", label: "Contacted", num: true },
          { key: "findme", label: "Find me", num: true },
          { key: "last_at", label: "Last visit", muted: true, render: (r) => (r.last_at ? timeAgo(r.last_at) : "no visit yet") },
          { key: "copy", label: "", sort: false, render: (r) => {
            const s = saved.find((x) => x.tag === r.tag);
            return s ? <Btn onClick={() => copy(s.link, r.tag)} tone={copied === r.tag ? "green" : "plain"}>{copied === r.tag ? "Copied" : "Copy"}</Btn> : null;
          } },
        ]}
        rows={rows}
        empty="No tagged posts yet. Make a link above and post it."
      />
      {rows.length > 0 && <div style={{ fontSize: 11, color: MUTED, marginTop: 6 }}>{fmt(rows.reduce((a, r) => a + (Number(r.visitors) || 0), 0))} visitors came through tagged posts in this period.</div>}
    </Panel>
  );
}
