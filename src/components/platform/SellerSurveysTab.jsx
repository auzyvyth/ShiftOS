import React, { useCallback, useEffect, useMemo, useState } from "react";
import { platformClient as supabase } from "../../lib/platformClient";
import {
  PRESETS, TYPES, TYPE_LABEL, AUDIENCE_LABEL, AUDIENCES, MAX_QUESTIONS, OPTIONS_MAX, TEXT_MAX, TITLE_MAX,
  newQuestion, surveyProblem, cleanQuestions, summarise,
} from "../../utils/sellerSurvey";
import { premiumDark } from "../../theme/tokens";
import Select from '../popups/Select';
import { askConfirm } from '../popups/dialog';

// SURVEY-1 (IDEA-51): the owner fires a short survey pop-up to sole salesmen (Lite / Premium) and reads the
// answers by plan. Console > Marketplace > Surveys. Rules: src/utils/sellerSurvey.js. Database: migration
// 20261129c (queued): every call below is a superadmin-only function. A survey is a DRAFT until sent;
// only a draft can be edited (changing a question would change what old answers mean).

// Look (owner, 2026-11-29: "too much going on in such little space"): ONE column, big gaps, one thing per
// row, depth by tone (premiumDark tokens, no borders), red only on the one main button, mint only for "Live".
// Secondary actions are quiet text, not a row of boxed buttons.
const D = premiumDark;
const GAP = 24;
const card = { background: D.card, borderRadius: D.radius.card, padding: 28 };
const input = { width: "100%", boxSizing: "border-box", background: D.raised, border: "none", color: D.text, fontSize: 15, lineHeight: 1.5, padding: "14px 16px", borderRadius: D.radius.row, outline: "none", fontFamily: "inherit" };
const label = { display: "block", fontSize: 13, color: D.textSec, margin: "0 0 10px" };
const note = { margin: "10px 0 0", fontSize: 13, color: D.textMuted, lineHeight: 1.6 };
const main = { height: 44, padding: "0 22px", borderRadius: 999, border: "none", background: D.accent, color: D.onAccent, fontSize: 14.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" };
const soft = { height: 44, padding: "0 22px", borderRadius: 999, border: "none", background: D.raised, color: D.text, fontSize: 14.5, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
const link = { background: "none", border: "none", padding: "8px 0", color: D.textSec, fontSize: 13.5, cursor: "pointer", fontFamily: "inherit" };
const seg = (on) => ({ minHeight: 42, padding: "0 18px", borderRadius: 999, border: "none", fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", background: on ? D.text : D.raised, color: on ? "#0b0c0f" : D.textSec });
const notLive = (e) => e && (e.code === "PGRST202" || e.code === "42883");
const when = (d) => (d ? new Date(d).toLocaleDateString("en-MY", { day: "numeric", month: "short" }) : "");
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const statusOf = (s) => (s.status === "live" ? { text: `Live since ${when(s.sent_at)}`, color: D.up } : s.status === "closed" ? { text: `Closed ${when(s.closed_at)}`, color: D.textMuted } : { text: "Draft", color: D.textMuted });

function Shell({ children }) {
  return (
    <div style={{ maxWidth: 720, display: "grid", gap: GAP, color: D.text }}>
      <div>
        <p style={{ margin: 0, fontSize: 24, fontWeight: 700, letterSpacing: "-0.01em" }}>Seller surveys</p>
        <p style={{ margin: "8px 0 0", fontSize: 14, color: D.textSec, lineHeight: 1.6 }}>Ask sole salesmen what they want and how it is going.</p>
      </div>
      {children}
    </div>
  );
}
const Notice = ({ children, tone }) => <div style={card}><p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: tone === "bad" ? D.accentText : D.textSec }}>{children}</p></div>;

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

  if (state === "loading") return <Shell><Notice>Loading...</Notice></Shell>;
  if (state === "notlive") return <Shell><Notice>Not live yet: the database update <code>20261129c</code> has not been applied.</Notice></Shell>;
  if (state === "error") return <Shell><Notice tone="bad">Could not load the surveys. Refresh in a moment.</Notice></Shell>;

  if (view === "edit") {
    return (
      <Shell>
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
      </Shell>
    );
  }

  if (view === "results" && results) {
    return <Shell><Results data={results} onBack={() => { setView("list"); setResults(null); }} /></Shell>;
  }

  return (
    <Shell>
      <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" style={main} onClick={startNew}>New survey</button>
        {msg && <span role="status" style={{ fontSize: 14, color: D.textSec }}>{msg}</span>}
      </div>
      {surveys.length === 0 && <Notice>No surveys yet. Press New survey, add ready-made questions or write your own.</Notice>}
      {surveys.map((s) => {
        const st = statusOf(s);
        return (
          <div key={s.id} style={card}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "baseline", flexWrap: "wrap" }}>
              <div style={{ fontSize: 18, fontWeight: 700, overflowWrap: "anywhere" }}>{s.title}</div>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: st.color }}>{st.text}</div>
            </div>
            <div style={{ marginTop: 10, fontSize: 14, color: D.textSec, lineHeight: 1.6 }}>
              {AUDIENCE_LABEL[s.audience]} · {plural(s.questions.length, "question")} · {s.allow_anonymous ? "anonymous allowed" : "named only"}
            </div>
            {s.status !== "draft" && (
              <div style={{ marginTop: 6, fontSize: 14, color: D.textSec }}>{s.answered} answered · {s.eligible} could see it</div>
            )}
            <div style={{ display: "flex", gap: 20, marginTop: 24, alignItems: "center", flexWrap: "wrap" }}>
              {s.status === "draft" && <button type="button" style={main} disabled={busy} onClick={() => act(() => supabase.rpc("survey_set_status", { p_id: s.id, p_status: "live" }), "Sent.")}>Send now</button>}
              {s.status !== "draft" && <button type="button" style={soft} disabled={busy} onClick={() => openResults(s)}>See answers</button>}
              {s.status === "draft" && <button type="button" style={link} onClick={() => openDraft(s)}>Edit</button>}
              {s.status === "live" && <button type="button" style={link} disabled={busy} onClick={() => act(() => supabase.rpc("survey_set_status", { p_id: s.id, p_status: "closed" }), "Closed. Sellers no longer see it.")}>Stop asking</button>}
              <button type="button" style={link} onClick={() => copyOf(s)}>Copy</button>
              {s.status !== "live" && (
                <button type="button" style={link} disabled={busy}
                  onClick={async () => { if (await askConfirm(`Delete "${s.title}"${s.answered ? ` and its ${s.answered} answers` : ""}?`, { confirmLabel: "Delete", danger: true })) act(() => supabase.rpc("survey_delete", { p_id: s.id }), "Deleted."); }}>
                  Delete
                </button>
              )}
            </div>
          </div>
        );
      })}
    </Shell>
  );
}

function Editor({ draft, setDraft, busy, msg, onBack, onSave }) {
  const qs = draft.questions;
  const [bm, setBm] = useState({}); // question ids whose BM line is open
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
    <>
      <div style={card}>
        <label style={label} htmlFor="sv-title">Title</label>
        <input id="sv-title" style={input} value={draft.title} maxLength={TITLE_MAX} placeholder="Quick check-in"
          onChange={(e) => setDraft({ ...draft, title: e.target.value })} />

        <span style={{ ...label, marginTop: 28 }}>Who gets it</span>
        <div role="radiogroup" aria-label="Who gets it" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {AUDIENCES.map((a) => (
            <button key={a} type="button" role="radio" aria-checked={draft.audience === a} style={seg(draft.audience === a)}
              onClick={() => setDraft({ ...draft, audience: a })}>{AUDIENCE_LABEL[a]}</button>
          ))}
        </div>

        <span style={{ ...label, marginTop: 28 }}>Answers</span>
        <div role="radiogroup" aria-label="Answers" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" role="radio" aria-checked={draft.allow_anonymous} style={seg(draft.allow_anonymous)}
            onClick={() => setDraft({ ...draft, allow_anonymous: true })}>Named or anonymous</button>
          <button type="button" role="radio" aria-checked={!draft.allow_anonymous} style={seg(!draft.allow_anonymous)}
            onClick={() => setDraft({ ...draft, allow_anonymous: false })}>Named only</button>
        </div>
        <p style={note}>A named answer shows the seller's name and page. An anonymous one shows only their plan, and not even you can tell whose it is.</p>
      </div>

      {qs.map((q, i) => (
        <div key={q.id} style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, marginBottom: 20, flexWrap: "wrap" }}>
            <span style={{ fontSize: 13, color: D.textSec }}>Question {i + 1}</span>
            <span style={{ display: "flex", gap: 20 }}>
              <button type="button" style={link} disabled={i === 0} onClick={() => move(i, -1)}>Move up</button>
              <button type="button" style={link} disabled={i === qs.length - 1} onClick={() => move(i, 1)}>Move down</button>
              <button type="button" style={link} onClick={() => setDraft({ ...draft, questions: qs.filter((_, j) => j !== i) })}>Remove</button>
            </span>
          </div>
          <div role="radiogroup" aria-label="Answer type" style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 20 }}>
            {TYPES.map((t) => (
              <button key={t} type="button" role="radio" aria-checked={q.type === t} style={seg(q.type === t)}
                onClick={() => setQ(i, { type: t, options: t === "choice" ? (q.options?.length ? q.options : ["", ""]) : undefined })}>{TYPE_LABEL[t]}</button>
            ))}
          </div>
          <label style={label} htmlFor={`sv-q-${q.id}`}>The question</label>
          <input id={`sv-q-${q.id}`} style={input} value={q.text} maxLength={TEXT_MAX} placeholder="Type your question"
            onChange={(e) => setQ(i, { text: e.target.value })} />
          {(bm[q.id] || q.text_ms) ? (
            <div style={{ marginTop: 20 }}>
              <label style={label} htmlFor={`sv-m-${q.id}`}>In Bahasa Malaysia, shown to sellers using BM</label>
              <input id={`sv-m-${q.id}`} style={input} value={q.text_ms || ""} maxLength={TEXT_MAX} onChange={(e) => setQ(i, { text_ms: e.target.value })} />
            </div>
          ) : (
            <button type="button" style={{ ...link, marginTop: 8 }} onClick={() => setBm((o) => ({ ...o, [q.id]: true }))}>Add Bahasa Malaysia wording</button>
          )}
          {q.type === "choice" && (
            <div style={{ marginTop: 24 }}>
              <span style={label}>Choices, the seller picks one</span>
              <div style={{ display: "grid", gap: 10 }}>
                {(q.options || []).map((o, k) => (
                  <div key={k} style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <input style={input} aria-label={`Choice ${k + 1}`} value={o} maxLength={60}
                      onChange={(e) => setQ(i, { options: q.options.map((x, n) => (n === k ? e.target.value : x)) })} />
                    <button type="button" style={link} disabled={q.options.length <= 2} aria-label={`Remove choice ${k + 1}`}
                      onClick={() => setQ(i, { options: q.options.filter((_, n) => n !== k) })}>Remove</button>
                  </div>
                ))}
              </div>
              {(q.options || []).length < OPTIONS_MAX && (
                <button type="button" style={{ ...link, marginTop: 10 }} onClick={() => setQ(i, { options: [...q.options, ""] })}>Add a choice</button>
              )}
            </div>
          )}
        </div>
      ))}

      <div style={card}>
        <label style={label} htmlFor="sv-preset">Add a ready-made question</label>
        <Select id="sv-preset" style={input} value="" disabled={full} onChange={(e) => { const p = PRESETS.find((x) => x.key === e.target.value); if (p) add(p); }}>
          <option value="">Choose one</option>
          {PRESETS.map((p) => <option key={p.key} value={p.key} disabled={taken.has(p.text)}>{p.text}</option>)}
        </Select>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, marginTop: 20, flexWrap: "wrap" }}>
          <button type="button" style={soft} disabled={full} onClick={() => add({ type: "text" })}>Write your own</button>
          <span style={{ fontSize: 13, color: D.textMuted }}>{qs.length} of {MAX_QUESTIONS} questions</span>
        </div>
      </div>

      {msg && <p role="alert" style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: D.accentText }}>{msg}</p>}
      <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap", paddingBottom: 24 }}>
        <button type="button" style={main} disabled={busy}
          onClick={async () => { if (await askConfirm(`Send "${draft.title.trim() || "this survey"}" to ${AUDIENCE_LABEL[draft.audience].toLowerCase()} now? You cannot edit it after.`, { confirmLabel: "Send now" })) onSave(true); }}>
          Save and send
        </button>
        <button type="button" style={soft} disabled={busy} onClick={() => onSave(false)}>Save draft</button>
        <button type="button" style={link} disabled={busy} onClick={onBack}>Back</button>
      </div>
    </>
  );
}

function Results({ data, onBack }) {
  const { survey, answers = [], skipped = 0 } = data;
  const [plan, setPlan] = useState("all"); // all | lite | premium
  const rows = plan === "all" ? answers : answers.filter((a) => a.plan === plan);
  const counts = { lite: answers.filter((a) => a.plan === "lite").length, premium: answers.filter((a) => a.plan === "premium").length };
  const summary = summarise(survey.questions, rows);
  const nameOf = (a) => (a.anonymous ? "Anonymous" : [a.name, a.slug && `/s/${a.slug}`].filter(Boolean).join(" · ") || "Named seller");
  const planWord = (a) => (a.plan === "premium" ? "Premium" : "Lite");

  return (
    <>
      <div>
        <button type="button" style={{ ...link, padding: 0 }} onClick={onBack}>Back to surveys</button>
        <div style={{ marginTop: 12, fontSize: 20, fontWeight: 700, overflowWrap: "anywhere" }}>{survey.title}</div>
        <div style={{ marginTop: 6, fontSize: 14, color: D.textSec }}>{plural(answers.length, "answer")} · {skipped} asked not to be asked again</div>
      </div>
      <div role="radiogroup" aria-label="Plan" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        {[["all", `All ${answers.length}`], ["lite", `Lite ${counts.lite}`], ["premium", `Premium ${counts.premium}`]].map(([id, text]) => (
          <button key={id} type="button" role="radio" aria-checked={plan === id} style={seg(plan === id)} onClick={() => setPlan(id)}>{text}</button>
        ))}
      </div>
      {rows.length < 5 && (
        <p role="note" style={{ margin: 0, fontSize: 14, color: D.textSec, lineHeight: 1.6 }}>
          Only {plural(rows.length, "answer")} here, so averages are hidden. Read the words instead.
        </p>
      )}
      {summary.map((s, i) => (
        <div key={s.q.id} style={card}>
          <div style={{ fontSize: 13, color: D.textSec }}>Question {i + 1} · {s.n} answered</div>
          <div style={{ marginTop: 8, fontSize: 17, fontWeight: 600, lineHeight: 1.45 }}>{s.q.text}</div>
          <div style={{ marginTop: 24 }}>
            {s.q.type === "stars" && (
              <>
                {s.avg != null && <div style={{ fontSize: 36, fontWeight: 700, fontVariantNumeric: "tabular-nums", marginBottom: 18 }}>{s.avg.toFixed(1)}<span style={{ fontSize: 16, fontWeight: 500, color: D.textMuted }}> / 5</span></div>}
                {[5, 4, 3, 2, 1].map((n) => (
                  <Bar key={n} name={n === 1 ? "1 star" : `${n} stars`} n={s.spread[n - 1]} max={Math.max(1, ...s.spread)} />
                ))}
              </>
            )}
            {s.q.type === "yesno" && (
              <>
                <Bar name="Yes" n={s.yes} max={Math.max(1, s.yes, s.no)} />
                <Bar name="No" n={s.no} max={Math.max(1, s.yes, s.no)} />
              </>
            )}
            {s.q.type === "choice" && s.counts.map((c) => <Bar key={c.option} name={c.option} n={c.n} max={Math.max(1, ...s.counts.map((x) => x.n))} />)}
            {s.q.type === "text" && (s.texts.length === 0
              ? <div style={{ fontSize: 14, color: D.textMuted }}>Nothing written yet.</div>
              : <div style={{ display: "grid", gap: 14 }}>
                  {rows.filter((a) => a.answers?.[s.q.id]).map((a) => (
                    <div key={a.id} style={{ background: D.raised, borderRadius: D.radius.row, padding: "18px 20px" }}>
                      <div style={{ fontSize: 15, lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{a.answers[s.q.id]}</div>
                      <div style={{ marginTop: 12, fontSize: 13, color: D.textMuted }}>{planWord(a)} · {nameOf(a)} · {when(a.created_at)}</div>
                    </div>
                  ))}
                </div>)}
          </div>
        </div>
      ))}
    </>
  );
}

// One answer option: its name, a slim bar by lightness, and the count.
function Bar({ name, n, max }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: "8px 16px", alignItems: "center", padding: "10px 0" }}>
      <span style={{ fontSize: 14.5, color: n ? D.text : D.textMuted, overflowWrap: "anywhere" }}>{name}</span>
      <span style={{ fontSize: 14.5, fontVariantNumeric: "tabular-nums", color: n ? D.text : D.textMuted }}>{n}</span>
      <span aria-hidden="true" style={{ gridColumn: "1 / -1", height: 4, borderRadius: 2, background: D.raised, overflow: "hidden" }}>
        <span style={{ display: "block", height: "100%", width: `${Math.round((n / max) * 100)}%`, background: D.textSec, borderRadius: 2 }} />
      </span>
    </div>
  );
}
