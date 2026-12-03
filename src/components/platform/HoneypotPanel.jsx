import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ShieldAlert, RefreshCw, Download, Copy, ChevronDown, ChevronRight, Search } from "lucide-react";
import {
  classifyAgent, TOOL_WORD, KIND_WORD, SEVERITY_WORD, hitCount, firstSeen, lastSeen, isSignedIn, reasonsFor, severityOf,
  touchesByIp, filterHits, summarize, fmtMyt, ago, placeOf, toCsv, reportText,
} from "../../utils/honeypotView";

/*
 * Security console - Safety > Tripwire (HONEYPOT-1).
 *
 * Shows every touch of a decoy (web path, database table, database function) with everything we
 * hold about the visitor. Read-only: it reads `honeypot_hits` / `honeypot_decoys` through the
 * isolated platform session (RLS: superadmin only) and the matching `profiles` rows for any signed-in
 * visitor. All of it is text the visitor chose, so it is only ever printed as text, never as HTML.
 * `loader` is injectable so the screen can be rendered with sample data.
 */

const INK = "#f1f5f9", SOFT = "#e5e7eb", MUTED = "#9ca3af", DIM = "#6b7280";
const LINE = "rgba(255,255,255,0.06)", FILL = "rgba(255,255,255,0.02)", WELL = "rgba(255,255,255,0.05)";
const SEV = { high: "#f87171", medium: "#fbbf24", low: "#9ca3af" };

const card = { background: FILL, border: `1px solid ${LINE}`, borderRadius: 12, padding: "16px 18px" };
const eyebrow = { margin: 0, fontSize: 11, fontWeight: 700, color: DIM, textTransform: "uppercase", letterSpacing: "0.1em" };
const btn = {
  display: "inline-flex", alignItems: "center", gap: 6, background: WELL, color: SOFT, border: "none",
  borderRadius: 8, padding: "7px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer",
};

async function defaultLoader() {
  const { platformClient } = await import("../../lib/platformClient");
  const [h, d] = await Promise.all([
    platformClient.from("honeypot_hits").select("*").order("at", { ascending: false }).limit(1500),
    platformClient.from("honeypot_decoys").select("kind,name,created_at").order("created_at"),
  ]);
  if (h.error) throw h.error;
  const hits = h.data || [];
  const uids = [...new Set(hits.map((x) => x.uid).filter(Boolean))].slice(0, 200);
  const accounts = {};
  if (uids.length) {
    const p = await platformClient.from("profiles").select("id, role, full_name, dealership, slug, email, account_status").in("id", uids);
    (p.data || []).forEach((a) => { accounts[a.id] = a; });
  }
  return { hits, decoys: d.data || [], accounts };
}

function copyText(text, done) {
  try {
    navigator.clipboard.writeText(text).then(() => done && done(), () => {});
  } catch { /* clipboard blocked: nothing to do */ }
}
function saveFile(name, mime, text) {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch { /* download blocked */ }
}

function Pill({ on, children, onClick }) {
  return (
    <button type="button" onClick={onClick} style={{
      border: "none", cursor: "pointer", borderRadius: 999, padding: "6px 12px", fontSize: 12, fontWeight: 600,
      background: on ? "#e5e7eb" : WELL, color: on ? "#111827" : MUTED,
    }}>{children}</button>
  );
}

function Tile({ label, value, hint, tone }) {
  return (
    <div style={{ ...card, padding: "14px 16px", minWidth: 0 }}>
      <p style={eyebrow}>{label}</p>
      <p style={{ margin: "6px 0 0", fontSize: 26, fontWeight: 800, color: tone || INK, fontVariantNumeric: "tabular-nums", lineHeight: 1.1 }}>{value}</p>
      {hint && <p style={{ margin: "4px 0 0", fontSize: 11, color: DIM, lineHeight: 1.5 }}>{hint}</p>}
    </div>
  );
}

function Bars({ title, rows, label, onPick, empty = "Nothing yet" }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div style={{ ...card, minWidth: 0 }}>
      <p style={eyebrow}>{title}</p>
      {!rows.length && <p style={{ margin: "10px 0 0", fontSize: 12, color: DIM }}>{empty}</p>}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
        {rows.map((r) => {
          const Row = onPick ? "button" : "div";
          return (
            <Row key={r.key} type={onPick ? "button" : undefined} onClick={onPick ? () => onPick(r) : undefined}
              style={{ all: onPick ? "unset" : undefined, display: "block", cursor: onPick ? "pointer" : "default", minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12 }}>
                <span style={{ color: SOFT, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{label ? label(r) : r.key}</span>
                <span style={{ color: MUTED, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{r.count}</span>
              </div>
              <div style={{ height: 4, borderRadius: 2, background: WELL, marginTop: 4 }}>
                <div style={{ height: 4, borderRadius: 2, background: "rgba(229,231,235,0.55)", width: `${Math.max(3, (r.count / max) * 100)}%` }} />
              </div>
            </Row>
          );
        })}
      </div>
    </div>
  );
}

function Columns({ title, data, height = 56, caption }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div style={{ ...card, minWidth: 0 }}>
      <p style={eyebrow}>{title}</p>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height, marginTop: 14 }}>
        {data.map((d) => (
          <div key={d.label} title={`${d.label}: ${d.count}`} style={{
            flex: 1, minWidth: 2, borderRadius: 2, height: Math.max(2, (d.count / max) * height),
            background: d.count ? "rgba(229,231,235,0.7)" : WELL,
          }} />
        ))}
      </div>
      {caption && <p style={{ margin: "8px 0 0", fontSize: 11, color: DIM }}>{caption}</p>}
    </div>
  );
}

function KV({ k, v, mono }) {
  if (v == null || v === "") return null;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(96px, 30%) 1fr", gap: 10, padding: "5px 0", fontSize: 12 }}>
      <span style={{ color: DIM }}>{k}</span>
      <span style={{ color: SOFT, wordBreak: "break-all", fontFamily: mono ? "ui-monospace, SFMono-Regular, Menlo, monospace" : undefined, minWidth: 0 }}>{String(v)}</span>
    </div>
  );
}
function Section({ title, children }) {
  // A box with a heading and no rows is noise: draw it only when at least one row has a value.
  const kids = React.Children.toArray(children).filter((c) => React.isValidElement(c) && (c.type !== KV || (c.props.v != null && c.props.v !== "")));
  if (!kids.length) return null;
  return (
    <div style={{ background: "rgba(255,255,255,0.025)", borderRadius: 10, padding: "12px 14px", minWidth: 0 }}>
      <p style={{ ...eyebrow, marginBottom: 6 }}>{title}</p>
      {children}
    </div>
  );
}

function HitDetail({ hit, account, ipRows, onPickIp, onCopied }) {
  const d = hit.detail || {};
  const hd = d.headers || {};
  const geo = d.geo || {};
  const a = classifyAgent(hit.user_agent);
  const reasons = reasonsFor(hit, ipRows);
  const payload = d.payload;
  const signed = isSignedIn(hit);
  const guest = hit.uid && !signed;
  const coords = geo.lat && geo.lon ? `${geo.lat}, ${geo.lon} (from the address, about city level)` : null;
  const headerRows = Object.entries(hd);
  return (
    <div style={{ display: "grid", gap: 10, padding: "4px 0 6px" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {reasons.map((r) => (
          <span key={r.text} style={{ fontSize: 11, fontWeight: 600, borderRadius: 999, padding: "4px 10px", background: WELL, color: SEV[r.level] }}>{r.text}</span>
        ))}
      </div>
      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
        <Section title="What was touched">
          <KV k="Decoy" v={hit.name} mono />
          <KV k="Kind" v={KIND_WORD[hit.kind] || hit.kind} />
          <KV k="Action" v={hit.action} />
          <KV k="Method" v={hit.method} />
          <KV k="Path" v={hit.req_path || d.path} mono />
          <KV k="Query string" v={d.query} mono />
          <KV k="Touches" v={hitCount(hit)} />
          <KV k="First" v={fmtMyt(firstSeen(hit))} />
          <KV k="Last" v={fmtMyt(lastSeen(hit))} />
          <KV k="Seen in" v={d.source === 'edge' ? 'Website edge (middleware)' : 'Database API'} />
        </Section>
        <Section title="Where from">
          <KV k="Address" v={hit.ip || "unknown"} mono />
          <KV k="Place" v={placeOf(hit)} />
          <KV k="Postal code" v={geo.postal} />
          <KV k="Coordinates" v={coords} />
          <KV k="Time zone" v={geo.timezone} />
          <KV k="Network" v={[hd["x-vercel-ip-as-name"], hd["x-vercel-ip-asn"] && `AS${hd["x-vercel-ip-asn"]}`].filter(Boolean).join(" ")} />
          <KV k="Forward chain" v={hd["x-forwarded-for"]} mono />
          <KV k="Edge node" v={hd["x-vercel-id"]} mono />
          <KV k="TLS fingerprint" v={hd["x-vercel-ja4-digest"] || hd["x-vercel-ja3-digest"]} mono />
          <KV k="Cloudflare" v={hd["cf-ray"]} mono />
        </Section>
        <Section title="Client">
          <KV k="Type" v={`${TOOL_WORD[a.tool]}: ${a.label}`} />
          <KV k="Device" v={a.tool === "browser" ? (a.mobile ? "Phone or tablet" : "Computer") : null} />
          <KV k="User agent" v={hit.user_agent || "(none sent)"} mono />
          <KV k="Language" v={hd["accept-language"]} />
          <KV k="Accepts" v={hd.accept} mono />
          <KV k="Client hints" v={[hd["sec-ch-ua"], hd["sec-ch-ua-platform"], hd["sec-ch-ua-mobile"] && `mobile ${hd["sec-ch-ua-mobile"]}`].filter(Boolean).join(" | ")} mono />
          <KV k="Fetch context" v={[hd["sec-fetch-site"], hd["sec-fetch-mode"], hd["sec-fetch-dest"]].filter(Boolean).join(" / ")} />
          <KV k="Sent a cookie" v={d.flags ? (d.flags.cookie ? "yes (value not stored)" : "no") : null} />
          <KV k="Sent credentials" v={d.flags ? (d.flags.authorization ? "yes (value not stored)" : "no") : null} />
        </Section>
        <Section title="Came from">
          <KV k="Referer" v={hit.referer || hd.referer} mono />
          <KV k="Origin" v={hd.origin} mono />
          <KV k="Host asked for" v={hd.host} mono />
          <KV k="Requested with" v={hd["x-requested-with"] || hd["x-client-info"]} mono />
        </Section>
        {(hit.uid || d.jwt) && (
          <Section title="Account behind it">
            <KV k="Result" v={signed ? "Signed in with a real account" : guest ? "A guest (anonymous buyer sign-in)" : "Not signed in"} />
            <KV k="Name" v={account?.full_name || account?.dealership} />
            <KV k="Role" v={account?.role} />
            <KV k="Email" v={account?.email} />
            <KV k="Page name" v={account?.slug} />
            <KV k="Status" v={account?.account_status} />
            <KV k="User id" v={hit.uid} mono />
            <KV k="No profile" v={hit.uid && !account ? "No profile row found for this id" : null} />
            <KV k="Access level" v={d.jwt?.aal} />
            <KV k="Session id" v={d.jwt?.session_id} mono />
            <KV k="API role" v={hit.role || d.jwt?.role} />
          </Section>
        )}
      </div>
      {payload && (
        <Section title="What they tried to write">
          <pre style={{ margin: 0, maxHeight: 220, overflow: "auto", fontSize: 11, color: SOFT, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{JSON.stringify(payload, null, 2)}</pre>
        </Section>
      )}
      {headerRows.length > 0 && (
        <Section title="Every header we kept">
          {headerRows.map(([k, v]) => <KV key={k} k={k} v={v} mono />)}
        </Section>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {hit.ip && <button type="button" style={btn} onClick={() => copyText(hit.ip, () => onCopied("Address copied"))}><Copy size={13} />Copy address</button>}
        <button type="button" style={btn} onClick={() => copyText(reportText(hit, account), () => onCopied("Report copied"))}><Copy size={13} />Copy report</button>
        <button type="button" style={btn} onClick={() => copyText(JSON.stringify(hit, null, 2), () => onCopied("Raw record copied"))}><Copy size={13} />Copy raw record</button>
        {hit.ip && ipRows > 1 && <button type="button" style={btn} onClick={() => onPickIp(hit.ip)}>Show only this address ({ipRows} touches)</button>}
      </div>
    </div>
  );
}

function HitRow({ hit, open, onToggle, account, ipTouches, now, onPickIp, onCopied }) {
  const sev = severityOf(hit, ipTouches);
  const a = classifyAgent(hit.user_agent);
  const place = placeOf(hit);
  return (
    <div style={{ ...card, padding: "12px 14px" }}>
      <button type="button" onClick={onToggle} aria-expanded={open}
        style={{ all: "unset", display: "flex", gap: 10, alignItems: "flex-start", width: "100%", cursor: "pointer", boxSizing: "border-box" }}>
        {open ? <ChevronDown size={15} style={{ color: DIM, marginTop: 2, flexShrink: 0 }} /> : <ChevronRight size={15} style={{ color: DIM, marginTop: 2, flexShrink: 0 }} />}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 10px" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: SEV[sev], background: WELL, borderRadius: 999, padding: "2px 9px" }}>{SEVERITY_WORD[sev]}</span>
            <span style={{ fontSize: 13, fontWeight: 600, color: INK, wordBreak: "break-all", minWidth: 0 }}>{hit.name}</span>
            <span style={{ fontSize: 11, color: MUTED }}>{KIND_WORD[hit.kind] || hit.kind} · {hit.action || "?"}</span>
            {hitCount(hit) > 1 && <span style={{ fontSize: 11, fontWeight: 700, color: SOFT, background: WELL, borderRadius: 999, padding: "2px 8px" }}>{hitCount(hit)} touches</span>}
            {isSignedIn(hit) && <span style={{ fontSize: 11, fontWeight: 700, color: SEV.high, background: WELL, borderRadius: 999, padding: "2px 8px" }}>{account?.full_name || account?.email || "Signed-in account"}</span>}
          </div>
          <p style={{ margin: "5px 0 0", fontSize: 12, color: MUTED, lineHeight: 1.6, wordBreak: "break-word" }}>
            <span style={{ color: SOFT, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>{hit.ip || "unknown address"}</span>
            {place ? ` · ${place}` : ""} · {a.label} · {ago(lastSeen(hit), now)}
          </p>
        </div>
      </button>
      {open && (
        <div style={{ marginTop: 12, borderTop: `1px solid ${LINE}`, paddingTop: 12 }}>
          <HitDetail hit={hit} account={hit.uid ? account : null} ipRows={ipTouches} onPickIp={onPickIp} onCopied={onCopied} />
        </div>
      )}
    </div>
  );
}

export default function HoneypotPanel({ loader }) {
  const [data, setData] = useState({ hits: [], decoys: [], accounts: {} });
  const [state, setState] = useState({ loading: true, error: null, at: null });
  const [days, setDays] = useState(7);
  const [kind, setKind] = useState("all");
  const [signedInOnly, setSignedInOnly] = useState(false);
  const [q, setQ] = useState("");
  const [ip, setIp] = useState("");
  const [openId, setOpenId] = useState(null);
  const [shown, setShown] = useState(40);
  const [note, setNote] = useState("");
  const [now, setNow] = useState(Date.now());

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    try {
      const next = await (loader || defaultLoader)();
      setData(next);
      setNow(Date.now());
      setState({ loading: false, error: null, at: Date.now() });
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: (e && e.message) || "Could not load the log" }));
    }
  }, [loader]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) load(); }, 60000);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => { setShown(40); }, [days, kind, signedInOnly, q, ip]);

  const flash = useCallback((m) => { setNote(m); setTimeout(() => setNote(""), 1800); }, []);

  const inRange = useMemo(() => filterHits(data.hits, { days }, now), [data.hits, days, now]);
  const sum = useMemo(() => summarize(inRange, days, now), [inRange, days, now]);
  const list = useMemo(() => filterHits(data.hits, { days, kind, signedInOnly, q, ip }, now), [data.hits, days, kind, signedInOnly, q, ip, now]);
  const touchesOf = useMemo(() => {
    const m = {};
    touchesByIp(inRange).forEach((x) => { m[x.ip] = x.touches; });
    return m;
  }, [inRange]);

  const decoyCount = (k) => data.decoys.filter((d) => d.kind === k).length;
  const armed = data.decoys.length;
  const hourData = Array.from({ length: 24 }, (_, h) => ({ label: `${String(h).padStart(2, "0")}:00`, count: sum.byHour.find((x) => x.key === h)?.count || 0 }));
  const dayData = sum.series.map((s) => ({ label: s.day, count: s.count }));

  return (
    <div style={{ maxWidth: 1100 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 18 }}>
        <div style={{ minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: INK, display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldAlert size={18} style={{ color: MUTED }} />Tripwire
          </p>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: DIM, lineHeight: 1.6 }}>
            Anyone who touches a decoy no screen uses. Nobody has a reason to be here, so every row is worth a look.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {note && <span style={{ fontSize: 12, color: "#4ade80" }}>{note}</span>}
          <span style={{ fontSize: 11, color: DIM }}>{state.at ? `Updated ${ago(state.at, now)}` : ""}</span>
          <button type="button" style={btn} onClick={load} disabled={state.loading}>
            <RefreshCw size={13} style={{ opacity: state.loading ? 0.4 : 1 }} />Refresh
          </button>
        </div>
      </div>

      {state.error && (
        <div style={{ ...card, marginBottom: 14, color: SEV.high, fontSize: 12, lineHeight: 1.7 }}>
          Could not read the tripwire log: {state.error}. If this is the first time, the database part may not be set up yet.
        </div>
      )}

      <div style={{ ...card, marginBottom: 14 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <p style={{ ...eyebrow }}>Armed</p>
          <span style={{ fontSize: 12, color: armed ? SOFT : SEV.medium }}>
            {armed ? `${decoyCount("table")} decoy table${decoyCount("table") === 1 ? "" : "s"}, ${decoyCount("rpc")} decoy function${decoyCount("rpc") === 1 ? "" : "s"}` : "No database decoys created yet"}
          </span>
        </div>
        <p style={{ margin: "8px 0 0", fontSize: 11, color: DIM, lineHeight: 1.7 }}>
          Web decoy paths are set in Vercel (HONEYPOT_PATHS) and are not listed here. A touch also sends a push and a Telegram message;
          a signed-in account sends its own, so a scanner cannot hide it. Reads of a decoy table are not caught (a read cannot write a log row).
        </p>
        {armed > 0 && (
          <details style={{ marginTop: 8 }}>
            <summary style={{ fontSize: 12, color: MUTED, cursor: "pointer" }}>Show decoy names</summary>
            <div style={{ marginTop: 8, display: "flex", flexWrap: "wrap", gap: 6 }}>
              {data.decoys.map((d) => (
                <span key={d.kind + d.name} style={{ fontSize: 11, color: SOFT, background: WELL, borderRadius: 6, padding: "3px 8px", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }}>{d.kind}: {d.name}</span>
              ))}
            </div>
          </details>
        )}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
        {[[1, "24 hours"], [7, "7 days"], [30, "30 days"], [90, "90 days"]].map(([n, l]) => <Pill key={n} on={days === n} onClick={() => setDays(n)}>{l}</Pill>)}
      </div>

      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", marginBottom: 14 }}>
        <Tile label="Touches" value={sum.touches} hint={`${sum.rows} log row${sum.rows === 1 ? "" : "s"}`} />
        <Tile label="Different visitors" value={sum.visitors} hint="By network address" />
        <Tile label="Came back 3+ times" value={sum.repeat} tone={sum.repeat ? SEV.medium : undefined} hint="Probing, not a mis-tap" />
        <Tile label="Signed-in accounts" value={sum.signedIn} tone={sum.signedIn ? SEV.high : undefined} hint="Real logins, not guests" />
        <Tile label="Attack tools" value={sum.attackTools} tone={sum.attackTools ? SEV.high : undefined} hint="Known scanner names" />
        <Tile label="Countries" value={sum.countries.length} hint={sum.countries[0] ? `Most: ${sum.countries[0].key}` : "None yet"} />
      </div>

      {inRange.length === 0 ? (
        <div style={{ ...card, textAlign: "center", padding: "36px 20px" }}>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: SOFT }}>
            {state.loading ? "Loading..." : `Nothing has touched a decoy in the last ${days === 1 ? "24 hours" : days + " days"}`}
          </p>
          {!state.loading && <p style={{ margin: "6px 0 0", fontSize: 12, color: DIM, lineHeight: 1.7 }}>
            That is the normal, good state. The moment something does, it shows up here with everything we could learn about it.
          </p>}
        </div>
      ) : (
        <>
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", marginBottom: 14 }}>
            <Columns title={days > 30 ? "Touches per day (last 30)" : "Touches per day"} data={dayData} caption={`${dayData[0]?.label} to ${dayData[dayData.length - 1]?.label}`} />
            <Columns title="Time of day (Malaysia)" data={hourData} caption="00:00 on the left, 23:00 on the right. Odd hours are worth noticing." />
          </div>
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", marginBottom: 18 }}>
            <Bars title="Top visitors" rows={sum.topIps.map((x) => ({ key: x.ip, count: x.touches, meta: x }))}
              label={(r) => `${r.key}${r.meta.country ? " · " + r.meta.country : ""}`} onPick={(r) => setIp(r.key)} />
            <Bars title="What they went for" rows={sum.byDecoy.slice(0, 8)} label={(r) => r.key.replace(":", " / ")} />
            <Bars title="Where from" rows={sum.countries.slice(0, 8)} empty="No place data yet" />
            <Bars title="What they used" rows={sum.byTool} label={(r) => TOOL_WORD[r.key] || r.key} />
          </div>
        </>
      )}

      <div style={{ ...card, marginBottom: 12 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          {[["all", "All"], ["path", "Web paths"], ["table", "Tables"], ["rpc", "Functions"]].map(([k, l]) => <Pill key={k} on={kind === k} onClick={() => setKind(k)}>{l}</Pill>)}
          <Pill on={signedInOnly} onClick={() => setSignedInOnly((v) => !v)}>Signed-in only</Pill>
          <label style={{ display: "flex", alignItems: "center", gap: 6, background: WELL, borderRadius: 8, padding: "6px 10px", flex: "1 1 180px", minWidth: 0 }}>
            <Search size={13} style={{ color: DIM, flexShrink: 0 }} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search address, place, browser, decoy..."
              style={{ background: "transparent", border: "none", outline: "none", color: SOFT, fontSize: 16, width: "100%", minWidth: 0 }} />
          </label>
        </div>
        {(ip || q) && (
          <p style={{ margin: "10px 0 0", fontSize: 12, color: MUTED }}>
            {ip ? <>Only address <span style={{ color: SOFT, fontFamily: "ui-monospace, monospace" }}>{ip}</span>. </> : null}
            <button type="button" onClick={() => { setIp(""); setQ(""); }} style={{ all: "unset", cursor: "pointer", color: SOFT, textDecoration: "underline" }}>Clear</button>
          </p>
        )}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, margin: "0 0 10px" }}>
        <p style={{ margin: 0, fontSize: 12, color: DIM }}>{list.length} row{list.length === 1 ? "" : "s"}, newest first. Tap one for everything we kept.</p>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" style={btn} disabled={!list.length} onClick={() => saveFile(`tripwire-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv", toCsv(list))}><Download size={13} />CSV</button>
          <button type="button" style={btn} disabled={!list.length} onClick={() => saveFile(`tripwire-${new Date().toISOString().slice(0, 10)}.json`, "application/json", JSON.stringify(list, null, 2))}><Download size={13} />JSON</button>
        </div>
      </div>

      <div style={{ display: "grid", gap: 8 }}>
        {list.slice(0, shown).map((h) => (
          <HitRow key={h.id} hit={h} open={openId === h.id} now={now}
            onToggle={() => setOpenId(openId === h.id ? null : h.id)}
            account={h.uid ? data.accounts[h.uid] : null}
            ipTouches={touchesOf[h.ip || "unknown"] || hitCount(h)}
            onPickIp={(v) => { setIp(v); setOpenId(null); }} onCopied={flash} />
        ))}
        {list.length > shown && (
          <button type="button" style={{ ...btn, justifyContent: "center", padding: "10px" }} onClick={() => setShown((n) => n + 60)}>Show more ({list.length - shown} left)</button>
        )}
      </div>

      <p style={{ margin: "18px 0 0", fontSize: 11, color: "#4b5563", lineHeight: 1.7 }}>
        Kept for 90 days, at most 20,000 rows. One visitor hitting the same decoy again within 30 seconds adds to the count instead of a new row.
        Place comes from the network address, so it is a guess at city level and can be wrong behind a VPN or a phone carrier.
        Cookie and password values are never stored, only whether they were sent.
      </p>
    </div>
  );
}
