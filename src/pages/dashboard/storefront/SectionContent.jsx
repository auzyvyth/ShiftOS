// Storefront > Content (STOREFRONT phase D, 2026-12-05): the words behind the new home-page
// sections that have no other home. "What you get with every car" (ticks + warranty months) and
// "Questions buyers ask" (the dealer writes every answer). Saved on profiles.storefront_included /
// storefront_faq (migration 20261206a); rules + caps in ONE file, src/utils/storefrontContent.js.
// Everything else a section shows is already edited somewhere, listed at the bottom so the dealer
// can find it. Owner only (canEdit), like Design. A save checks a row came back (RLS refuses as
// "0 rows, no error"). Light dashboard look (premiumLight): white cards on a shadow, grey rows,
// one red button.
import { useEffect, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { supabase } from "../../../supabaseClient";
import { premiumLight as PL } from "../../../theme/tokens";
import {
  INCLUDED_ITEMS, WARRANTY_MONTHS, FAQ_MAX, FAQ_Q_MAX, FAQ_A_MAX, FAQ_STARTERS, cleanIncluded, cleanFaq,
} from "../../../utils/storefrontContent";
import Select from '../../../components/popups/Select';

const card = { background: PL.card, borderRadius: PL.radius.card, boxShadow: PL.shadow, padding: 20, minWidth: 0 };
const h3 = { margin: "0 0 4px", fontSize: 17, fontWeight: 700, color: PL.text };
const sub = { margin: "0 0 16px", fontSize: 13, color: PL.textMuted, lineHeight: 1.5 };
const input = {
  width: "100%", boxSizing: "border-box", border: "none", borderRadius: PL.radius.row, background: PL.raised,
  padding: "11px 12px", fontSize: 14, color: PL.text, fontFamily: "inherit", outline: "none",
};
const greyBtn = { display: "inline-flex", alignItems: "center", gap: 6, border: "none", borderRadius: PL.radius.row, background: PL.raised,
  color: PL.text, fontSize: 13, fontWeight: 600, padding: "9px 12px", cursor: "pointer", fontFamily: "inherit" };

const ELSEWHERE = [
  ["Why choose us, How it works, Testimonials, Get in touch words", "Settings > Storefront Content"],
  ["About us", "Settings > Front Page Control"],
  ["Meet the team", "Team: every active salesman with a name and a page link"],
  ["Visit us (address, opening hours, phone)", "Settings > Contact & Socials"],
  ["Shop by budget, Trade-in, Finance", "Filled for you from your cars and the forms buyers already use"],
];

export default function SectionContent({ dealerId, canEdit }) {
  const [loaded, setLoaded] = useState(false);
  const [loadErr, setLoadErr] = useState(false);
  const [items, setItems] = useState([]);
  const [months, setMonths] = useState("");
  const [faq, setFaq] = useState([]);
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState({ kind: "", text: "" });

  const snapshot = (it, m, f) => JSON.stringify([cleanIncluded({ items: it, warranty_months: Number(m) }), cleanFaq(f)]);

  useEffect(() => {
    if (!dealerId) return undefined;
    let on = true;
    supabase.from("profiles").select("storefront_included, storefront_faq").eq("id", dealerId).maybeSingle()
      .then(({ data, error }) => {
        if (!on) return;
        if (error) { setLoadErr(true); return; }
        const inc = cleanIncluded(data?.storefront_included);
        const f = cleanFaq(data?.storefront_faq);
        setItems(inc?.items || []);
        setMonths(inc?.warranty_months ? String(inc.warranty_months) : "");
        setFaq(f);
        setSaved(snapshot(inc?.items || [], inc?.warranty_months || "", f));
        setLoaded(true);
      });
    return () => { on = false; };
  }, [dealerId]);

  const dirty = loaded && snapshot(items, months, faq) !== saved;
  const toggle = (k) => setItems((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));
  const setRow = (i, key, v) => setFaq((cur) => cur.map((r, j) => (j === i ? { ...r, [key]: v } : r)));
  const unanswered = faq.filter((r) => r.q.trim() && !r.a.trim()).length;

  const save = async () => {
    setBusy(true);
    setStatus({ kind: "", text: "" });
    const included = cleanIncluded({ items, warranty_months: Number(months) });
    const cleanRows = cleanFaq(faq);
    const { data, error } = await supabase.from("profiles")
      .update({ storefront_included: included, storefront_faq: cleanRows.length ? cleanRows : null })
      .eq("id", dealerId).select("id");
    setBusy(false);
    if (error || !data?.length) {
      setStatus({ kind: "bad", text: "Could not save. Check your connection and try again." });
      return;
    }
    setFaq(cleanRows);
    setSaved(snapshot(items, months, cleanRows));
    setStatus({ kind: "good", text: "Saved. Your site shows it on the next visit." });
  };

  if (loadErr) return <div style={card}><p style={{ ...sub, margin: 0 }}>Could not load your content. Refresh to try again.</p></div>;
  if (!loaded) return <div style={card}><p style={{ ...sub, margin: 0 }}>Loading...</p></div>;

  const ro = !canEdit;
  return (
    <div style={{ display: "grid", gap: 16, maxWidth: 860 }}>
      {ro && <div className="pl-note" style={{ fontSize: 13 }}>Only the owner can change the site's content.</div>}

      <section style={card}>
        <h3 style={h3}>What you get with every car</h3>
        <p style={sub}>Tick only what you really give with every car. Nothing ticked = the section stays off your site.</p>
        <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))" }}>
          {INCLUDED_ITEMS.map((it) => {
            const on = items.includes(it.key);
            return (
              <button key={it.key} type="button" disabled={ro} onClick={() => toggle(it.key)} aria-pressed={on}
                style={{ display: "flex", gap: 10, alignItems: "flex-start", textAlign: "left", border: "none", cursor: ro ? "default" : "pointer",
                  borderRadius: PL.radius.row, padding: 12, fontFamily: "inherit", background: on ? PL.hover : PL.raised }}>
                <span aria-hidden style={{ flexShrink: 0, width: 20, height: 20, borderRadius: 6, display: "grid", placeItems: "center", marginTop: 1,
                  background: on ? PL.accent : "#fff", boxShadow: on ? "none" : "inset 0 0 0 1.5px #c9ccd3", color: "#fff" }}>
                  {on && <Check size={14} strokeWidth={3} />}
                </span>
                <span>
                  <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: PL.text }}>{it.label}</span>
                  <span style={{ display: "block", fontSize: 12, color: PL.textMuted, marginTop: 2 }}>{it.note}</span>
                </span>
              </button>
            );
          })}
        </div>
        {items.includes("warranty") && (
          <label style={{ display: "block", marginTop: 14, maxWidth: 260 }}>
            <span style={{ display: "block", fontSize: 12, fontWeight: 600, color: PL.textMuted, margin: "0 0 6px" }}>Warranty length</span>
            <Select value={months} disabled={ro} onChange={(e) => setMonths(e.target.value)} style={input}>
              <option value="">Don't show a length</option>
              {WARRANTY_MONTHS.map((m) => <option key={m} value={m}>{m} months</option>)}
            </Select>
          </label>
        )}
      </section>

      <section style={card}>
        <h3 style={h3}>Questions buyers ask</h3>
        <p style={sub}>Up to {FAQ_MAX}. You write every answer; a question with no answer is not shown. Search engines can show these under your site.</p>
        <div style={{ display: "grid", gap: 10 }}>
          {faq.map((r, i) => (
            <div key={i} style={{ background: PL.raised, borderRadius: PL.radius.row, padding: 12, display: "grid", gap: 8 }}>
              <div style={{ display: "flex", gap: 8 }}>
                <input value={r.q} disabled={ro} maxLength={FAQ_Q_MAX} placeholder="Question" aria-label={`Question ${i + 1}`}
                  onChange={(e) => setRow(i, "q", e.target.value)} style={{ ...input, background: "#fff", fontWeight: 600 }} />
                {!ro && (
                  <button type="button" aria-label="Remove question" onClick={() => setFaq((cur) => cur.filter((_, j) => j !== i))}
                    style={{ ...greyBtn, background: "#fff", padding: "0 12px" }}><Trash2 size={15} /></button>
                )}
              </div>
              <textarea value={r.a} disabled={ro} maxLength={FAQ_A_MAX} rows={3} placeholder="Your answer" aria-label={`Answer ${i + 1}`}
                onChange={(e) => setRow(i, "a", e.target.value)} style={{ ...input, background: "#fff", resize: "vertical", lineHeight: 1.5 }} />
              <span style={{ fontSize: 11, color: !r.a.trim() && r.q.trim() ? PL.accentText : PL.textMuted, textAlign: "right" }}>
                {!r.a.trim() && r.q.trim() ? "Needs an answer to show" : `${r.a.length}/${FAQ_A_MAX}`}
              </span>
            </div>
          ))}
        </div>
        {!ro && faq.length < FAQ_MAX && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
            <button type="button" style={greyBtn} onClick={() => setFaq((cur) => [...cur, { q: "", a: "" }])}><Plus size={15} /> Add a question</button>
            {FAQ_STARTERS.filter((q) => !faq.some((r) => r.q.trim() === q)).slice(0, 4).map((q) => (
              <button key={q} type="button" style={{ ...greyBtn, fontWeight: 500, color: PL.textSec }}
                onClick={() => setFaq((cur) => [...cur, { q, a: "" }])}>+ {q}</button>
            ))}
          </div>
        )}
      </section>

      {!ro && (
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <button type="button" disabled={!dirty || busy} onClick={save}
            style={{ border: "none", borderRadius: PL.radius.row, padding: "12px 22px", fontSize: 14, fontWeight: 700, fontFamily: "inherit",
              cursor: dirty && !busy ? "pointer" : "default", background: dirty ? PL.accent : PL.raised, color: dirty ? PL.onAccent : PL.textMuted }}>
            {busy ? "Saving..." : "Save"}
          </button>
          {unanswered > 0 && <span style={{ fontSize: 13, color: PL.textMuted }}>{unanswered} question{unanswered > 1 ? "s" : ""} without an answer won't be saved.</span>}
          {status.text && <span className={status.kind === "bad" ? "pl-note-bad" : "pl-note-good"} style={{ fontSize: 13 }}>{status.text}</span>}
        </div>
      )}

      <section style={card}>
        <h3 style={h3}>The other sections</h3>
        <p style={sub}>Switch any section on or off, and change its order, in Design.</p>
        <div style={{ display: "grid", gap: 6 }}>
          {ELSEWHERE.map(([what, where]) => (
            <div key={what} style={{ background: PL.raised, borderRadius: PL.radius.row, padding: "10px 12px", fontSize: 13 }}>
              <span style={{ fontWeight: 600, color: PL.text }}>{what}</span>
              <span style={{ color: PL.textMuted }}> · {where}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
