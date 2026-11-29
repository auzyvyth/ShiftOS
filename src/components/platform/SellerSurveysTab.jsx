import React, { useCallback, useEffect, useMemo, useState } from "react";
import { platformClient as supabase } from "../../lib/platformClient";
import {
  PRESETS, TYPES, TYPE_LABEL, AUDIENCE_LABEL, AUDIENCES, MAX_QUESTIONS, OPTIONS_MAX, TEXT_MAX, TITLE_MAX,
  newQuestion, surveyProblem, cleanQuestions, summarise,
} from "../../utils/sellerSurvey";

// SURVEY-1 (IDEA-51): the owner fires a short survey pop-up to sole salesmen (Lite / Premium) and reads the
// answers by plan. Console > Marketplace > Surveys. Rules: src/utils/sellerSurvey.js. Database: migration
// 20261129c (queued): every call below is a superadmin-only function. A survey is a DRAFT until sent;
// only a draft can be edited (changing a question would change what old answers mean).

const card = { background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 10, padding: "14px 16px" };
const input = { width: "100%", boxSizing: "border-box", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)", color: "#f1f5f9", fontSize: 13, padding: "9px 12px", borderRadius: 8, outline: "none", fontFamily: "inherit" };
const label = { display: "block", fontSize: 11.5, color: "#9ca3af", margin: "0 0 5px" };
const btn = (primary) => ({ height: 36, padding: "0 14px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", border: primary ? "none" : "1px solid rgba(255,255,255,0.12)", background: primary ? "#dc2626" : "transparent", color: primary ? "#fff" : "#e5e7eb" });
const planPill = { fontSize: 11, color: "#cbd5e1", background: "rgba(255,255,255,0.07)", borderRadius: 999, padding: "2px 8px" };
const notLive = (e) => e && (e.code === "PGRST202" || e.code === "42883");
const when = (d) => (d ? new Date(d).toLocaleDateString("en-MY", { day: "numeric", month: "short" }) : "");

export default function SellerSurveysTab() {
  const [view, setView] = useState("list"); // list | edit | results
  const [surveys, setSurveys] = useState(null);
  const [state, setState] = useState("loading"); // loading | ok | notlive | error
  const [draft, setDraft] = useState(null);
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("survey_list");
    if (error) { setState(notLive(error) ? "notlive" : "error"); return; }
    setSurveys(data || []); setState("ok");
  }, []);
  useEffect(() => { load(); }, [load]);

  const startNew = () => { setMsg(""); setDraft({ id: null, title: "", audience: "all", allow_anonymous: true, questions: [] }); setView("edit"); };
  const copyOf = (s) => { setMsg(""); setDraft({ id: null, title: `${s.title} (copy)`.slice(0, TITLE_MAX), audience: s.audience, allow_anonymous: s.allow_anonymous, questions: s.questions }); setView("edit"); };
  const openDraft = (s) => { setMsg(""); setDraft({ id: s.id, title: s.title, audience: s.audience, allow_anonymous: s.allow_anonymous, questions: s.questions }); setView("edit"); };
  const openResults = async (s) => {
    setBusy(true); setMsg("");
    const { data, error } = await supabase.rpc("survey_results", { p_id: s.id });
    setBusy(false);
    if (error) { setMsg("Could not load the answers. Try again."); return; }
    setResults(data); setView("results");
  };
  const act = async (fn, okMsg) => {
    setBusy(true); setMsg("");
    const { error } = await fn();
    setBusy(false);
    if (error) { setMsg(`That did not work (${error.message || error.code}).`); return false; }
    if (okMsg) setMsg(okMsg);
    await load();
    return true;
  };

  const head = (
    <div style={{ marginBottom: 14 }}>
      <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9" }}>Seller surveys</p>
      <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "#6b7280" }}>
        Ask sole salesmen what they want and how it is going. It pops up on their own dashboard, never during a Live. Answers show by plan.
      </p>
    </div>
  );
  if (state === "loading") return <div>{head}<p style={{ color: "#4b5563", fontSize: 13 }}>Loading...</p></div>;
  if (state === "notlive") return <div>{head}<div style={card}><p style={{ margin: 0, fontSize: 13, color: "#9ca3af" }}>Not live yet: the database update <code>20261129c</code> has not been applied.</p></div></div>;
  if (state === "error") return <div>{head}<div style={card}><p style={{ margin: 0, fontSize: 13, color: "#f87171" }}>Could not load the surveys. Refresh in a moment.</p></div></div>;

  if (view === "edit") {
    return (
      <div>
        {head}
        <Editor draft={draft} setDraft={setDraft} busy={busy} msg={msg}
          onBack={() => { setView("list"); setMsg(""); }}
          onSave={async (send) => {
            const problem = surveyProblem(draft);
            if (problem) { setMsg(problem); return; }
            setBusy(true); setMsg("");
            const { data: id, error } = await supabase.rpc("survey_save", {
              p_id: draft.id, p_title: draft.title.trim(), p_audience: draft.audience,
              p_allow_anonymous: draft.allow_anonymous, p_questions: cleanQuestions(draft.questions),
            });
            if (error) { setBusy(false); setMsg(`Could not save (${error.message || error.code}).`); return; }
            if (send) {
              const { error: e2 } = await supabase.rpc("survey_set_status", { p_id: id, p_status: "live" });
              if (e2) { setBusy(false); setMsg(`Saved as a draft, but sending failed (${e2.message || e2.code}).`); await load(); return; }
            }
            setBusy(false); await load(); setView("list");
            setMsg(send ? "Sent. Sellers see it the next time they open their dashboard." : "Saved as a draft.");
          }} />
      </div>
    );
  }

  if (view === "results" && results) {
    return <div>{head}<Results data={results} onBack={() => { setView("list"); setResults(null); }} /></div>;
  }

  return (
    <div>
      {head}
      <div style={{ marginBottom: 14, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" style={btn(true)} onClick={startNew}>New survey</button>
        {msg && <span role="status" style={{ fontSize: 12.5, color: "#9ca3af" }}>{msg}</span>}
      </div>
      {surveys.length === 0 && <div style={card}><p style={{ margin: 0, fontSize: 13, color: "#9ca3af" }}>No surveys yet. Press New survey, add ready-made questions or write your own.</p></div>}
      <div style={{ display: "grid", gap: 10 }}>
        {surveys.map((s) => (
          <div key={s.id} style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: "#f1f5f9", overflowWrap: "anywhere" }}>{s.title}</div>
                <div style={{ fontSize: 12, color: "#6b7280", marginTop: 3 }}>
                  {AUDIENCE_LABEL[s.audience]} · {s.questions.length} {s.questions.length === 1 ? "question" : "questions"} · {s.allow_anonymous ? "anonymous allowed" : "named only"}
                </div>
              </div>
              <span style={{ ...planPill, alignSelf: "flex-start", color: s.status === "live" ? "#86efac" : "#cbd5e1" }}>
                {s.status === "draft" ? "Draft" : s.status === "live" ? `Live since ${when(s.sent_at)}` : `Closed ${when(s.closed_at)}`}
              </span>
            </div>
            {s.status !== "draft" && (
              <div style={{ fontSize: 12.5, color: "#9ca3af", marginTop: 8 }}>
                {s.answered} answered · {s.skipped} said do not ask · {s.eligible} could see it
              </div>
            )}
            <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              {s.status === "draft" && <button type="button" style={btn(false)} onClick={() => openDraft(s)}>Edit</button>}
              {s.status === "draft" && <button type="button" style={btn(true)} disabled={busy} onClick={() => act(() => supabase.rpc("survey_set_status", { p_id: s.id, p_status: "live" }), "Sent.")}>Send now</button>}
              {s.status !== "draft" && <button type="button" style={btn(false)} disabled={busy} onClick={() => openResults(s)}>Answers ({s.answered})</button>}
              {s.status === "live" && <button type="button" style={btn(false)} disabled={busy} onClick={() => act(() => supabase.rpc("survey_set_status", { p_id: s.id, p_status: "closed" }), "Closed. Sellers no longer see it.")}>Stop asking</button>}
              <button type="button" style={btn(false)} onClick={() => copyOf(s)}>Copy</button>
              {s.status !== "live" && (
                <button type="button" style={btn(false)} disabled={busy}
                  onClick={() => { if (window.confirm(`Delete "${s.title}"${s.answered ? ` and its ${s.answered} answers` : ""}?`)) act(() => supabase.rpc("survey_delete", { p_id: s.id }), "Deleted."); }}>
                  Delete
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Editor({ draft, setDraft, busy, msg, onBack, onSave }) {
  const qs = draft.questions;
  const setQ = (i, patch) => setDraft((d) => ({ ...d, questions: d.questions.map((q, j) => (j === i ? { ...q, ...patch } : q)) }));
  const add = (from) => setDraft((d) => {
    const q = newQuestion(d.questions, from);
    return q ? { ...d, questions: [...d.questions, q] } : d;
  });
  const move = (i, dir) => setDraft((d) => {
    const a = [...d.questions]; const j = i + dir;
    if (j < 0 || j >= a.length) return d;
    [a[i], a[j]] = [a[j], a[i]];
    return { ...d, questions: a };
  });
  const taken = useMemo(() => new Set(qs.map((q) => q.text)), [qs]);
  const full = qs.length >= MAX_QUESTIONS;

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={card}>
        <label style={label} htmlFor="sv-title">Title (sellers see it at the top)</label>
        <input id="sv-title" style={input} value={draft.title} maxLength={TITLE_MAX} placeholder="Quick check-in"
          onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 12, alignItems: "flex-end" }}>
          <div style={{ minWidth: 190 }}>
            <label style={label} htmlFor="sv-aud">Who gets it</label>
            <select id="sv-aud" style={input} value={draft.audience} onChange={(e) => setDraft({ ...draft, audience: e.target.value })}>
              {AUDIENCES.map((a) => <option key={a} value={a}>{AUDIENCE_LABEL[a]}</option>)}
            </select>
          </div>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, color: "#e5e7eb", minHeight: 36 }}>
            <input type="checkbox" checked={draft.allow_anonymous} onChange={(e) => setDraft({ ...draft, allow_anonymous: e.target.checked })} />
            Let them answer anonymously
          </label>
        </div>
        <p style={{ margin: "8px 0 0", fontSize: 11.5, color: "#6b7280", lineHeight: 1.5 }}>
          Named answers show the seller's name and page. Anonymous ones show only their plan, and not even you can tell whose they are.
        </p>
      </div>

      {qs.map((q, i) => (
        <div key={q.id} style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: "#e5e7eb" }}>Question {i + 1}</span>
            <span style={{ display: "flex", gap: 6 }}>
              <button type="button" style={btn(false)} aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>Up</button>
              <button type="button" style={btn(false)} aria-label="Move down" disabled={i === qs.length - 1} onClick={() => move(i, 1)}>Down</button>
              <button type="button" style={btn(false)} onClick={() => setDraft({ ...draft, questions: qs.filter((_, j) => j !== i) })}>Remove</button>
            </span>
          </div>
          <label style={label} htmlFor={`sv-t-${q.id}`}>Type</label>
          <select id={`sv-t-${q.id}`} style={{ ...input, maxWidth: 220 }} value={q.type}
            onChange={(e) => setQ(i, { type: e.target.value, options: e.target.value === "choice" ? (q.options?.length ? q.options : ["", ""]) : undefined })}>
            {TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
          </select>
          <label style={{ ...label, marginTop: 10 }} htmlFor={`sv-q-${q.id}`}>The question (English)</label>
          <input id={`sv-q-${q.id}`} style={input} value={q.text} maxLength={TEXT_MAX} placeholder="Type your question"
            onChange={(e) => setQ(i, { text: e.target.value })} />
          <label style={{ ...label, marginTop: 10 }} htmlFor={`sv-m-${q.id}`}>In Bahasa Malaysia (optional, shown to sellers using BM)</label>
          <input id={`sv-m-${q.id}`} style={input} value={q.text_ms || ""} maxLength={TEXT_MAX} onChange={(e) => setQ(i, { text_ms: e.target.value })} />
          {q.type === "choice" && (
            <div style={{ marginTop: 10 }}>
              <span style={label}>Choices (the seller picks one)</span>
              {(q.options || []).map((o, k) => (
                <div key={k} style={{ display: "flex", gap: 6, marginBottom: 6 }}>
                  <input style={input} aria-label={`Choice ${k + 1}`} value={o} maxLength={60}
                    onChange={(e) => setQ(i, { options: q.options.map((x, n) => (n === k ? e.target.value : x)) })} />
                  <button type="button" style={btn(false)} disabled={q.options.length <= 2} aria-label={`Remove choice ${k + 1}`}
                    onClick={() => setQ(i, { options: q.options.filter((_, n) => n !== k) })}>x</button>
                </div>
              ))}
              {(q.options || []).length < OPTIONS_MAX && (
                <button type="button" style={btn(false)} onClick={() => setQ(i, { options: [...q.options, ""] })}>Add a choice</button>
              )}
            </div>
          )}
        </div>
      ))}

      <div style={{ ...card, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
        <div style={{ minWidth: 240, flex: "1 1 240px" }}>
          <label style={label} htmlFor="sv-preset">Add a ready-made question</label>
          <select id="sv-preset" style={input} value="" disabled={full} onChange={(e) => { const p = PRESETS.find((x) => x.key === e.target.value); if (p) add(p); }}>
            <option value="">Choose one...</option>
            {PRESETS.map((p) => <option key={p.key} value={p.key} disabled={taken.has(p.text)}>{p.text}</option>)}
          </select>
        </div>
        <button type="button" style={btn(false)} disabled={full} onClick={() => add({ type: "text" })}>Add your own question</button>
        <span style={{ fontSize: 11.5, color: "#6b7280" }}>{qs.length} of {MAX_QUESTIONS}</span>
      </div>

      {msg && <p role="alert" style={{ margin: 0, fontSize: 13, color: "#fbbf24" }}>{msg}</p>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" style={btn(false)} disabled={busy} onClick={onBack}>Back</button>
        <button type="button" style={btn(false)} disabled={busy} onClick={() => onSave(false)}>Save draft</button>
        <button type="button" style={btn(true)} disabled={busy}
          onClick={() => { if (window.confirm(`Send "${draft.title.trim() || "this survey"}" to ${AUDIENCE_LABEL[draft.audience].toLowerCase()} now? You cannot edit it after.`)) onSave(true); }}>
          Save and send
        </button>
      </div>
    </div>
  );
}

function Results({ data, onBack }) {
  const { survey, answers = [], skipped = 0 } = data;
  const [plan, setPlan] = useState("all"); // all | lite | premium
  const rows = plan === "all" ? answers : answers.filter((a) => a.plan === plan);
  const counts = { lite: answers.filter((a) => a.plan === "lite").length, premium: answers.filter((a) => a.plan === "premium").length };
  const summary = summarise(survey.questions, rows);
  const tab = (id, text) => (
    <button type="button" key={id} onClick={() => setPlan(id)} aria-pressed={plan === id}
      style={{ ...btn(false), background: plan === id ? "rgba(255,255,255,0.1)" : "transparent" }}>{text}</button>
  );
  const nameOf = (a) => (a.anonymous ? "Anonymous" : [a.name, a.slug && `/s/${a.slug}`].filter(Boolean).join(" · ") || "Named seller");

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" style={btn(false)} onClick={onBack}>Back</button>
        <span style={{ fontSize: 14, fontWeight: 700, color: "#f1f5f9" }}>{survey.title}</span>
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {tab("all", `All (${answers.length})`)}{tab("lite", `Lite (${counts.lite})`)}{tab("premium", `Premium (${counts.premium})`)}
        <span style={{ fontSize: 12, color: "#6b7280", alignSelf: "center" }}>{skipped} said do not ask</span>
      </div>
      {rows.length < 5 && (
        <p role="note" style={{ margin: 0, fontSize: 12.5, color: "#fbbf24", lineHeight: 1.5 }}>
          Only {rows.length} {rows.length === 1 ? "answer" : "answers"} here. Averages are hidden under 5; read the words instead.
        </p>
      )}
      {summary.map((s, i) => (
        <div key={s.q.id} style={card}>
          <div style={{ fontSize: 13.5, fontWeight: 700, color: "#f1f5f9", marginBottom: 8 }}>{i + 1}. {s.q.text} <span style={{ fontWeight: 400, color: "#6b7280" }}>({s.n} answered)</span></div>
          {s.q.type === "stars" && (
            <div style={{ fontSize: 13, color: "#e5e7eb" }}>
              {s.avg != null ? <b>{s.avg.toFixed(1)} / 5</b> : <span style={{ color: "#6b7280" }}>average hidden</span>}
              <span style={{ color: "#9ca3af" }}> · 1: {s.spread[0]} · 2: {s.spread[1]} · 3: {s.spread[2]} · 4: {s.spread[3]} · 5: {s.spread[4]}</span>
            </div>
          )}
          {s.q.type === "yesno" && <div style={{ fontSize: 13, color: "#e5e7eb" }}>Yes {s.yes} · No {s.no}</div>}
          {s.q.type === "choice" && s.counts.map((c) => (
            <div key={c.option} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13, padding: "3px 0", color: c.n ? "#e5e7eb" : "#6b7280" }}>
              <span style={{ overflowWrap: "anywhere" }}>{c.option}</span><span style={{ fontVariantNumeric: "tabular-nums" }}>{c.n}</span>
            </div>
          ))}
          {s.q.type === "text" && (s.texts.length === 0
            ? <div style={{ fontSize: 13, color: "#6b7280" }}>Nothing written yet.</div>
            : <div style={{ display: "grid", gap: 8 }}>
                {rows.filter((a) => a.answers?.[s.q.id]).map((a) => (
                  <div key={a.id} style={{ background: "rgba(255,255,255,0.03)", borderRadius: 8, padding: "9px 12px" }}>
                    <div style={{ fontSize: 13, color: "#e5e7eb", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{a.answers[s.q.id]}</div>
                    <div style={{ marginTop: 6, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 11.5, color: "#6b7280" }}>
                      <span style={planPill}>{a.plan === "premium" ? "Premium" : "Lite"}</span><span>{nameOf(a)}</span><span>{when(a.created_at)}</span>
                    </div>
                  </div>
                ))}
              </div>)}
        </div>
      ))}
      {rows.length > 0 && (
        <div style={card}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: "#e5e7eb", marginBottom: 8 }}>Who answered</div>
          {rows.map((a) => (
            <div key={a.id} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 12.5, color: "#9ca3af", padding: "3px 0" }}>
              <span style={planPill}>{a.plan === "premium" ? "Premium" : "Lite"}</span><span>{nameOf(a)}</span><span style={{ color: "#6b7280" }}>{when(a.created_at)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
