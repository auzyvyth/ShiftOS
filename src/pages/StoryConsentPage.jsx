// Drevo Stories (STORIES-1): the BUYER's page, drevo.my/your-story#<token>. The dealer sends this link on
// WhatsApp; the buyer sees the story exactly as it would appear and decides: publish or not, photos with
// them in it, and a sentence in their own words. Every tick starts OFF. They can change or take it back
// any time on the same link. The token rides in the #hash (never sent to a server log or analytics) and is
// passed only as an ARGUMENT to story_consent_view / story_consent_answer (SECURITY DEFINER, hashed lookup).
import { useEffect, useState } from "react";
import { Helmet } from "react-helmet";
import { publicClient } from "../supabaseClient";
import StoryView from "../components/stories/StoryView";
import { QUOTE_MAX, WORDS_MESSAGE, cleanText, wordsProblem } from "../utils/storyRules";

const C = { bg: "#F3F5F9", card: "#FFFFFF", line: "#D5DAE3", text: "#111827", muted: "#4B5563", red: "#dc2626", green: "#047857" };
const card = { background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: 18 };
const btn = { border: "none", borderRadius: 10, padding: "13px 18px", fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" };

function Tick({ checked, onChange, title, sub, disabled }) {
  return (
    <label style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 0", borderTop: `1px solid ${C.line}`, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.5 : 1 }}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} style={{ width: 20, height: 20, marginTop: 2, flexShrink: 0 }} />
      <span><span style={{ display: "block", fontWeight: 600, fontSize: 15 }}>{title}</span>
        {sub && <span style={{ display: "block", fontSize: 13, color: C.muted, marginTop: 2 }}>{sub}</span>}</span>
    </label>
  );
}

export default function StoryConsentPage() {
  // Read the token once, then take it out of the address bar (error reports carry the page URL, hash
  // included). Kept for this tab only, so a reload still works.
  const [token] = useState(() => {
    if (typeof window === "undefined") return "";
    const fromHash = window.location.hash.replace(/^#/, "").trim();
    try {
      if (fromHash) {
        sessionStorage.setItem("xd_story_token", fromHash);
        window.history.replaceState(window.history.state, "", window.location.pathname);
        return fromHash;
      }
      return sessionStorage.getItem("xd_story_token") || "";
    } catch { return fromHash; }
  });
  const [view, setView] = useState(null); // null loading, false = bad link
  const [publish, setPublish] = useState(false);
  const [face, setFace] = useState(false);
  const [quoteOn, setQuoteOn] = useState(false);
  const [quote, setQuote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const load = async () => {
    if (!/^[0-9a-f]{48}$/.test(token)) { setView(false); return; }
    const { data, error } = await publicClient.rpc("story_consent_view", { p_token: token });
    if (error || !data) { setView(false); return; }
    setView(data);
    const a = data.answers || {};
    if (a.answered_at) {
      setPublish(!!a.ok_publish && !a.withdrawn_at);
      setFace(!!a.ok_face);
      setQuoteOn(!!a.ok_quote);
      setQuote(a.quote || "");
    }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const quoteText = cleanText(quote, QUOTE_MAX);
  const quoteProblem = quoteOn && quoteText ? wordsProblem(quoteText) : "";

  const send = async (yes) => {
    if (yes && quoteOn && !quoteText) { setMsg({ bad: true, text: "Type your words, or untick that box." }); return; }
    if (yes && quoteProblem) { setMsg({ bad: true, text: WORDS_MESSAGE[quoteProblem] }); return; }
    setBusy(true); setMsg(null);
    const { error } = await publicClient.rpc("story_consent_answer", {
      p_token: token, p_publish: yes, p_face: yes && face, p_quote: yes && quoteOn, p_quote_text: yes && quoteOn ? quoteText : null,
    });
    setBusy(false);
    if (error) {
      const m = String(error.message || "");
      setMsg({ bad: true, text: /story_link/.test(m) ? "This link no longer works. Ask the dealer for a new one."
        : /story_quote_words/.test(m) ? "Your words cannot include a phone number, a price, or claims like warranty."
        : /story_quote_empty/.test(m) ? "Type your words, or untick that box." : "Something went wrong. Try again." });
      return;
    }
    if (!yes) { setPublish(false); setFace(false); setQuoteOn(false); }
    setMsg({ bad: false, text: yes ? "Thank you. The dealer can now put your story on their website. You can change this any time on this same link." : "Done. Your story will not be shown. You can change your mind on this same link." });
    load();
  };

  const a = view?.answers || {};
  const s = view?.story;
  const live = !!view?.published;
  const dealer = s?.dealer?.name || "the dealer";
  const hasFace = (s?.photos || []).some((p) => p.shows_buyer);

  return (
    <div style={{ background: C.bg, minHeight: "100vh", color: C.text, fontFamily: "var(--xd-font-body, Outfit, system-ui, sans-serif)" }}>
      <Helmet><title>Your car's story</title><meta name="robots" content="noindex, nofollow" /><meta name="referrer" content="no-referrer" /></Helmet>
      {view === null && <div style={{ padding: "120px 20px", textAlign: "center", color: C.muted }}>Loading...</div>}
      {view === false && (
        <div style={{ maxWidth: 520, margin: "0 auto", padding: "100px 20px", textAlign: "center" }}>
          <h1 style={{ fontSize: 24, margin: 0 }}>This link does not work</h1>
          <p style={{ color: C.muted }}>It may be old: the dealer can send you a new one.</p>
        </div>
      )}
      {view && s && (
        <>
          <div style={{ maxWidth: 760, margin: "0 auto", padding: "24px 16px 8px", display: "grid", gap: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".14em", textTransform: "uppercase", color: C.muted }}>Your decision</div>
            <h1 style={{ fontSize: "clamp(24px,5vw,32px)", lineHeight: 1.15, margin: 0 }}>{dealer} would like to share the story of your car on their website</h1>
            <p style={{ margin: 0, color: C.muted, fontSize: 15, lineHeight: 1.55 }}>
              Below is exactly what people would see. It is up to you. Nothing is shown unless you say yes, and you can take it down any time on this same link.
            </p>
            <div style={{ ...card, fontSize: 14, lineHeight: 1.6 }}>
              <b>Never written on the page:</b> your name, phone number, IC, address, the price you paid, your loan or bank, or your number plate. Check the photos below: if your number plate can be read, ask the dealer to cover it before you say yes.
            </div>
            <div style={card}>
              <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 2 }}>
                Status: <span style={{ color: a.withdrawn_at ? C.red : a.ok_publish ? C.green : C.muted }}>
                  {a.withdrawn_at ? "You said no" : a.ok_publish ? (live ? "You said yes, it is on the website" : "You said yes") : "Not answered yet"}
                </span>
              </div>
              <Tick checked={publish} onChange={setPublish} title={`Yes, ${dealer} may publish this story`} sub="Without my name, number, price or loan." />
              <Tick checked={face} onChange={setFace} disabled={!publish || !hasFace} title="Photos with me in them may show"
                sub={hasFace ? "Those photos have a red frame below. Untick and they stay hidden." : "None of the photos show you."} />
              <Tick checked={quoteOn} onChange={setQuoteOn} disabled={!publish} title="Add a sentence in my own words" sub="Optional. Shown as 'Buyer', with your town." />
              {quoteOn && publish && (
                <div style={{ paddingBottom: 6 }}>
                  <textarea value={quote} maxLength={QUOTE_MAX} rows={3} onChange={(e) => setQuote(e.target.value)}
                    placeholder="What was it like buying this car?" style={{ width: "100%", boxSizing: "border-box", border: `1px solid ${C.line}`, borderRadius: 10, padding: 10, fontSize: 15, fontFamily: "inherit" }} />
                  <div style={{ fontSize: 12, color: quoteProblem ? C.red : C.muted, display: "flex", justifyContent: "space-between" }}>
                    <span>{quoteProblem ? WORDS_MESSAGE[quoteProblem] : "No phone numbers or prices."}</span><span>{quoteText.length}/{QUOTE_MAX}</span>
                  </div>
                </div>
              )}
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}>
                <button type="button" disabled={busy || !publish} onClick={() => send(true)} style={{ ...btn, background: publish ? C.red : "#e5e7eb", color: publish ? "#fff" : C.muted, flex: "1 1 200px" }}>
                  {busy ? "Saving..." : a.ok_publish && !a.withdrawn_at ? "Save my choices" : "Yes, publish it"}
                </button>
                <button type="button" disabled={busy} onClick={() => send(false)} style={{ ...btn, background: "#e5e7eb", color: C.text, flex: "1 1 160px" }}>
                  {a.ok_publish && !a.withdrawn_at ? "Take it down" : "No, do not publish"}
                </button>
              </div>
              {msg && <div role="status" style={{ marginTop: 12, fontSize: 14, color: msg.bad ? C.red : C.green }}>{msg.text}</div>}
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".14em", textTransform: "uppercase", color: C.muted, marginTop: 10 }}>The page, as it would appear</div>
          </div>
          <StoryView story={{ ...s, quote: quoteOn && publish ? quoteText : null }} theme="light" showFaceTags />
        </>
      )}
    </div>
  );
}
