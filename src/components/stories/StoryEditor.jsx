// The story editor (Drevo Stories, STORIES-1): a full-screen pop-up over the dealer dashboard.
// Top: the four checks, live. Then photos, the dealer's own words, what the records say (read-only,
// repairs can be hidden), the buyer's permission (a one-time link the dealer sends on WhatsApp, a person
// presses send), and Publish. The database re-runs every check on publish (dealer_story_publish), so the
// screen can never put a story live that the rules refuse. Rules: src/utils/storyRules.js.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, ExternalLink, Eye, ImagePlus, MessageCircle, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../../supabaseClient";
import { premiumLight as PL } from "../../theme/tokens";
import { useModalHistory } from "../../hooks/useModalHistory";
import { compressImageFile, photoExt } from "../../utils/compressImage";
import { getStorefrontUrl } from "../../hooks/useTenant";
import {
  STORY_MAX_PHOTOS, STORY_MAX_TEXT, STORY_MIN_TEXT, STORY_SIGN_MAX, WORDS_MESSAGE, carTitle, cleanText, costLabelOk,
  monthLabel, storyFolder, storyGates, wordsProblem,
} from "../../utils/storyRules";
import StoryView, { storyPhotoUrl } from "./StoryView";
import { askConfirm } from '../popups/dialog';

// Database error -> words for the dealer.
export function storyErrorText(e) {
  const m = String(e?.message || e || "");
  if (e?.code === "PGRST202" || /could not find the function|does not exist/i.test(m)) return "Stories are not switched on yet. Try again after tonight's update.";
  if (/not_allowed/.test(m)) return "Only the owner, or staff with the Storefront switch on, can make stories.";
  if (/story_not_won/.test(m)) return "This deal is not marked Won on a car marked Sold.";
  const w = /story_words:(\w+)/.exec(m);
  if (w) return WORDS_MESSAGE[w[1]] || "Some words are not allowed.";
  if (/story_gate/.test(m)) return "Not every check passes yet. See the list at the top.";
  if (/story_photo_cap/.test(m)) return `${STORY_MAX_PHOTOS} photos at most. Delete one first.`;
  if (/story_path/.test(m)) return "That photo could not be saved. Try again.";
  return "Something went wrong. Try again.";
}

const GATE_TITLE = {
  records: "A real won deal",
  photos_words: "Your photos and your own words",
  work: "Work you logged",
  consent: "The buyer said yes",
};
const label = { display: "block", fontSize: 12, fontWeight: 600, color: PL.textMuted, margin: "0 0 6px" };
const input = {
  width: "100%", boxSizing: "border-box", border: "none", borderRadius: PL.radius.row, background: PL.raised,
  padding: "11px 12px", fontSize: 14, color: PL.text, fontFamily: "inherit", outline: "none",
};
const card = { background: PL.card, borderRadius: PL.radius.card, boxShadow: PL.shadow, padding: 18, minWidth: 0 };
const greyBtn = {
  display: "inline-flex", alignItems: "center", gap: 6, background: PL.raised, color: PL.text, border: "none",
  borderRadius: PL.radius.row, padding: "10px 14px", fontSize: 13.5, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
};
const redBtn = { ...greyBtn, background: PL.accent, color: PL.onAccent };
const H = ({ children, sub }) => (
  <div style={{ marginBottom: 12 }}>
    <div style={{ fontSize: 15, fontWeight: 700, color: PL.text }}>{children}</div>
    {sub && <div style={{ fontSize: 12.5, color: PL.textMuted, marginTop: 2, lineHeight: 1.5 }}>{sub}</div>}
  </div>
);

const waDigits = (p) => {
  const d = String(p || "").replace(/\D/g, "");
  if (!d) return "";
  return d.startsWith("60") ? d : d.startsWith("0") ? `6${d}` : d;
};

export default function StoryEditor({ storyId, onClose, onChanged }) {
  const [data, setData] = useState(null);
  const [loadErr, setLoadErr] = useState("");
  const [text, setText] = useState("");
  const [signedBy, setSignedBy] = useState("");
  const [hidden, setHidden] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [link, setLink] = useState("");
  const [preview, setPreview] = useState(false);
  const [newFace, setNewFace] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async ({ keepEdits = false } = {}) => {
    const { data: d, error } = await supabase.rpc("dealer_story_get", { p_story: storyId });
    if (error || !d) { setLoadErr(storyErrorText(error)); return null; }
    setLoadErr("");
    setData(d);
    if (!keepEdits) {
      setText(d.story?.text || "");
      setSignedBy(d.story?.signed_by || "");
      setHidden((d.costs || []).filter((c) => c.hidden).map((c) => c.id));
      setDirty(false);
    }
    return d;
  }, [storyId]);
  useEffect(() => { load(); }, [load]);

  // Overlay rules: portal, scroll lock, Back closes (asks first when there are unsaved words).
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);
  useModalHistory(true, onClose, { isDirty: () => dirty });
  useModalHistory(preview, () => setPreview(false));

  const story = data?.story || {};
  const photos = data?.photos || [];
  const costs = data?.costs || [];
  const consent = data?.consent || null;
  const pv = data?.preview || {};
  const carName = carTitle(pv.car) || "this car";

  const gates = useMemo(() => {
    const visibleCosts = costs.filter((c) => c.ok && !hidden.includes(c.id));
    return storyGates({
      won: !!data?.gate?.won, carSold: !!data?.gate?.car_sold, photos, text, signedBy,
      otherTexts: data?.other_texts || [],
      sections: { inspection: (pv.inspection || []).length > 0, preparation: visibleCosts.length > 0, handover: (pv.handover || []).length > 0 },
      consent: consent || {},
    });
  }, [data, photos, text, signedBy, costs, hidden, pv, consent]);

  const words = wordsProblem(text) || wordsProblem(signedBy);
  const textLen = cleanText(text, STORY_MAX_TEXT).length;
  const live = story.status === "published";
  const staleLive = live && !!story.edited_at;

  const run = async (key, fn) => {
    setBusy(key);
    try { return await fn(); } finally { setBusy(""); }
  };

  const save = () => run("save", async () => {
    if (words) { toast.error(WORDS_MESSAGE[words]); return false; }
    const { error } = await supabase.rpc("dealer_story_save", {
      p_story: storyId, p_text: cleanText(text, STORY_MAX_TEXT), p_signed_by: cleanText(signedBy, STORY_SIGN_MAX), p_hidden_costs: hidden,
    });
    if (error) { toast.error(storyErrorText(error)); return false; }
    setDirty(false);
    await load();
    onChanged?.();
    toast.success("Saved");
    return true;
  });

  const addPhotos = (e) => {
    const files = Array.from(e.target.files || []).filter((f) => f.type.startsWith("image/"));
    e.target.value = "";
    if (!files.length) return;
    const room = STORY_MAX_PHOTOS - photos.length;
    if (room <= 0) { toast.error(storyErrorText("story_photo_cap")); return; }
    run("photo", async () => {
      let done = 0;
      for (const f of files.slice(0, room)) {
        let path = null;
        try {
          const blob = await compressImageFile(f, { maxDim: 1600, quality: 0.82 });
          const type = blob.type || "image/jpeg";
          path = `${storyFolder(story.dealer_id, storyId)}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${photoExt({ type })}`;
          const up = await supabase.storage.from("car-images").upload(path, blob, { contentType: type, upsert: false });
          if (up.error) throw up.error;
          const { error } = await supabase.rpc("dealer_story_add_photo", { p_story: storyId, p_path: path, p_shows_buyer: newFace });
          if (error) throw error;
          done += 1;
        } catch (err) {
          // The row did not save: take the file back out so nothing sits in storage unused.
          if (path) supabase.storage.from("car-images").remove([path]).catch(() => {});
          toast.error(storyErrorText(err));
          break;
        }
      }
      if (files.length > room) toast.message(`Only ${room} more photo${room === 1 ? "" : "s"} fit.`);
      if (done) { await load({ keepEdits: true }); onChanged?.(); }
    });
  };

  const setFace = (p, v) => run(`face-${p.id}`, async () => {
    const { error } = await supabase.rpc("dealer_story_photo_update", { p_photo: p.id, p_shows_buyer: v, p_sort: null });
    if (error) toast.error(storyErrorText(error));
    await load({ keepEdits: true });
  });

  const removePhoto = (p) => run(`del-${p.id}`, async () => {
    if (live && !await askConfirm("Deleting a photo takes the story off your site until you publish it again. Delete it?", { confirmLabel: "Delete photo", danger: true })) return;
    const { data: path, error } = await supabase.rpc("dealer_story_remove_photo", { p_photo: p.id });
    if (error) { toast.error(storyErrorText(error)); return; }
    if (path) supabase.storage.from("car-images").remove([path]).catch(() => {});
    await load({ keepEdits: true });
    onChanged?.();
  });

  const makeLink = () => run("link", async () => {
    if (consent && !await askConfirm("A new link stops the old one working. Make a new link?", { confirmLabel: "New link" })) return;
    const { data: token, error } = await supabase.rpc("dealer_story_link", { p_story: storyId });
    if (error || !token) { toast.error(storyErrorText(error)); return; }
    // The token rides in the #hash, so it never reaches a server log or our analytics.
    setLink(`${window.location.origin}/your-story#${token}`);
    await load({ keepEdits: true });
    onChanged?.();
  });

  const buyerFirst = String(data?.buyer?.name || "").trim().split(/\s+/)[0] || "";
  const dealerName = pv.dealer?.name || "us";
  const waText = link && [
    `Hi${buyerFirst ? ` ${buyerFirst}` : ""}, thank you for buying your ${carName} from ${dealerName}.`,
    `We would like to share the story of your car on our website, without your name, phone number or the price. You decide what shows, and you can take it down any time: ${link}`,
    "",
    `Terima kasih kerana membeli ${carName} dari ${dealerName}. Kami ingin kongsi kisah kereta anda di laman web kami, tanpa nama, nombor telefon atau harga. Anda pilih apa yang dipaparkan dan boleh tarik balik bila-bila masa: ${link}`,
  ].join("\n");
  const waHref = link && waDigits(data?.buyer?.phone) ? `https://wa.me/${waDigits(data?.buyer?.phone)}?text=${encodeURIComponent(waText)}` : "";

  const publish = () => run("publish", async () => {
    if (dirty && !(await save())) return;
    const { error } = await supabase.rpc("dealer_story_publish", { p_story: storyId });
    if (error) { toast.error(storyErrorText(error)); await load({ keepEdits: true }); return; }
    toast.success("Your story is live");
    await load();
    onChanged?.();
  });

  const unpublish = () => run("unpublish", async () => {
    if (!await askConfirm("Take this story off your website?", { confirmLabel: "Take off" })) return;
    const { error } = await supabase.rpc("dealer_story_unpublish", { p_story: storyId });
    if (error) { toast.error(storyErrorText(error)); return; }
    await load();
    onChanged?.();
  });

  const remove = () => run("delete", async () => {
    if (!await askConfirm("Delete this story and its photos? This cannot be undone.", { confirmLabel: "Delete story", danger: true })) return;
    const { data: paths, error } = await supabase.rpc("dealer_story_delete", { p_story: storyId });
    if (error) { toast.error(storyErrorText(error)); return; }
    if (paths?.length) supabase.storage.from("car-images").remove(paths).catch(() => {});
    onChanged?.();
    onClose();
  });

  const publicUrl = live && story.slug && data?.subdomain ? getStorefrontUrl(data.subdomain, `/stories/${story.slug}`) : "";
  const consentWord = !consent ? "Not asked yet"
    : consent.withdrawn_at ? "Said no"
    : consent.ok_publish ? "Said yes"
    : "Link sent, no answer yet";

  const body = (
    <div role="dialog" aria-modal="true" aria-label={`Story: ${carName}`}
      style={{ position: "fixed", inset: 0, zIndex: 9990, background: PL.canvas, overflowY: "auto", WebkitOverflowScrolling: "touch" }}>
      <div style={{ position: "sticky", top: 0, zIndex: 2, background: PL.card, boxShadow: "0 1px 0 rgba(17,24,39,0.06)" }}>
        <div style={{ maxWidth: 920, margin: "0 auto", padding: "12px 16px", display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, color: PL.textMuted, fontWeight: 600 }}>Story</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: PL.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{carName}</div>
          </div>
          <span style={{ fontSize: 12.5, fontWeight: 700, borderRadius: 999, padding: "4px 10px", background: PL.raised, whiteSpace: "nowrap",
            color: live ? PL.up : PL.textSec }}>{live ? (staleLive ? "Live, edits not on page" : "Live") : story.status === "unpublished" ? "Not live" : "Draft"}</span>
          <button type="button" onClick={onClose} aria-label="Close" style={{ ...greyBtn, padding: 9 }}><X size={18} /></button>
        </div>
      </div>

      <div style={{ maxWidth: 920, margin: "0 auto", padding: "16px 16px 120px", display: "grid", gap: 14 }}>
        {loadErr && <div className="pl-note-bad" style={{ padding: "12px 14px", borderRadius: 12, fontSize: 13.5 }}>{loadErr}</div>}
        {!data && !loadErr && <div style={{ ...card, textAlign: "center", color: PL.textMuted, fontSize: 13 }}>Loading...</div>}

        {data && (
          <>
            <div style={card}>
              <H sub="All four must pass before the story can go on your website. The database checks them again when you press Publish.">Before it can go live</H>
              <div style={{ display: "grid", gap: 8 }}>
                {gates.gates.map((g) => (
                  <div key={g.key} style={{ display: "flex", gap: 10, alignItems: "flex-start", background: PL.raised, borderRadius: PL.radius.row, padding: "10px 12px" }}>
                    <span aria-hidden style={{ width: 22, height: 22, borderRadius: 999, flexShrink: 0, display: "grid", placeItems: "center",
                      background: g.ok ? PL.text : PL.card, color: g.ok ? "#fff" : PL.textMuted, marginTop: 1 }}>
                      {g.ok ? <Check size={14} strokeWidth={3} /> : <span style={{ width: 8, height: 8, borderRadius: 99, background: PL.accent }} />}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 600, color: PL.text }}>{GATE_TITLE[g.key]}</div>
                      {!g.ok && <div style={{ fontSize: 13, color: PL.textSec, marginTop: 1 }}>{g.why}</div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div style={card}>
              <H sub={`At least 3, at most ${STORY_MAX_PHOTOS}. The car, the workshop, the detailing, the handover. Cover or crop the number plate first. Tick "shows the buyer" on any photo with the buyer in it: those show only if the buyer allows it.`}>
                Photos <span style={{ color: PL.textMuted, fontWeight: 500 }}>{photos.length}/{STORY_MAX_PHOTOS}</span>
              </H>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 10 }}>
                {photos.map((p) => (
                  <div key={p.id} style={{ background: PL.raised, borderRadius: PL.radius.row, overflow: "hidden", minWidth: 0 }}>
                    <img src={storyPhotoUrl(p.path, 400)} alt="" style={{ width: "100%", aspectRatio: "4/3", objectFit: "cover", display: "block", background: PL.hover }} />
                    <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 8px" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: PL.textSec, flex: 1, minWidth: 0, cursor: "pointer" }}>
                        <input type="checkbox" checked={!!p.shows_buyer} disabled={!!busy} onChange={(e) => setFace(p, e.target.checked)} />
                        Shows the buyer
                      </label>
                      <button type="button" aria-label="Delete photo" disabled={!!busy} onClick={() => removePhoto(p)}
                        style={{ border: "none", background: "transparent", color: PL.textMuted, cursor: "pointer", padding: 4 }}><Trash2 size={15} /></button>
                    </div>
                  </div>
                ))}
                {photos.length < STORY_MAX_PHOTOS && (
                  <button type="button" onClick={() => fileRef.current?.click()} disabled={!!busy}
                    style={{ ...greyBtn, flexDirection: "column", justifyContent: "center", minHeight: 140, borderRadius: PL.radius.row, color: PL.textSec }}>
                    <ImagePlus size={22} />
                    {busy === "photo" ? "Uploading..." : "Add photos"}
                  </button>
                )}
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: PL.textSec, marginTop: 10, cursor: "pointer" }}>
                <input type="checkbox" checked={newFace} onChange={(e) => setNewFace(e.target.checked)} />
                The photos I add next show the buyer
              </label>
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={addPhotos} />
            </div>

            <div style={card}>
              <H sub="What the buyer wanted, why this car, anything you fixed and showed them. Real details make the page worth reading. No prices, phone numbers, or claims you cannot prove.">Why this car, in your words</H>
              <textarea value={text} rows={8} maxLength={STORY_MAX_TEXT}
                onChange={(e) => { setText(e.target.value); setDirty(true); }}
                placeholder="The buyer messaged us in September looking for..."
                style={{ ...input, resize: "vertical", lineHeight: 1.55 }} />
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12, marginTop: 6, color: words ? PL.accentText : PL.textMuted }}>
                <span>{words ? WORDS_MESSAGE[words] : textLen < STORY_MIN_TEXT ? `${STORY_MIN_TEXT - textLen} more characters needed` : "Long enough"}</span>
                <span style={{ color: PL.textMuted }}>{textLen}/{STORY_MAX_TEXT}</span>
              </div>
              <label style={{ ...label, marginTop: 14 }} htmlFor="story-sign">Signed by (optional)</label>
              <input id="story-sign" value={signedBy} maxLength={STORY_SIGN_MAX} placeholder="Siti, Sales Manager"
                onChange={(e) => { setSignedBy(e.target.value); setDirty(true); }} style={input} />
            </div>

            <div style={card}>
              <H sub="Filled in from your records, never typed here. A section with nothing logged is left off the page.">From your records</H>
              <div style={{ display: "grid", gap: 14 }}>
                <div>
                  <div style={label}>Inspection grades</div>
                  {(pv.inspection || []).length
                    ? <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{pv.inspection.map((a) => (
                        <span key={a.key} style={{ background: PL.raised, borderRadius: 999, padding: "5px 10px", fontSize: 12.5, color: PL.text }}>{a.label}: <b>{a.grade}</b></span>))}</div>
                    : <div style={{ fontSize: 13, color: PL.textMuted }}>None logged. Grade the car in Inventory, on the car's stock record.</div>}
                </div>
                <div>
                  <div style={label}>Repairs and preparation (amounts never show)</div>
                  {costs.length === 0 && <div style={{ fontSize: 13, color: PL.textMuted }}>None logged. Add repair costs on the car's stock record.</div>}
                  <div style={{ display: "grid", gap: 6 }}>
                    {costs.map((c) => {
                      const ok = c.ok && costLabelOk(c.label);
                      const shown = ok && !hidden.includes(c.id);
                      return (
                        <label key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, background: PL.raised, borderRadius: PL.radius.row, padding: "9px 12px", fontSize: 13.5, color: ok ? PL.text : PL.textMuted, cursor: ok ? "pointer" : "default" }}>
                          <input type="checkbox" disabled={!ok} checked={shown}
                            onChange={(e) => { setHidden((h) => e.target.checked ? h.filter((x) => x !== c.id) : [...h, c.id]); setDirty(true); }} />
                          <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{c.label}</span>
                          <span style={{ fontSize: 12, color: PL.textMuted, whiteSpace: "nowrap" }}>{ok ? monthLabel(c.month) : "Not shown: has a price or number"}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <div style={label}>Handover steps done</div>
                  {(pv.handover || []).length
                    ? <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{pv.handover.map((s) => (
                        <span key={s.key} style={{ background: PL.raised, borderRadius: 999, padding: "5px 10px", fontSize: 12.5, color: PL.text }}>{s.label}</span>))}</div>
                    : <div style={{ fontSize: 13, color: PL.textMuted }}>None ticked. Tick the steps in Sold, Handover. Loan steps never show.</div>}
                </div>
              </div>
            </div>

            <div style={card}>
              <H sub="Nothing goes live without the buyer's yes. They open their own link, see the page, and choose: publish or not, photos with them in it, and a sentence in their own words. They can take it down any time.">
                The buyer's permission <span style={{ fontWeight: 600, color: consent?.ok_publish && !consent?.withdrawn_at ? PL.up : consent?.withdrawn_at ? PL.accentText : PL.textMuted }}>· {consentWord}</span>
              </H>
              {consent?.ok_publish && !consent?.withdrawn_at && (
                <div style={{ fontSize: 13, color: PL.textSec, marginBottom: 12, lineHeight: 1.6 }}>
                  Photos with them in it: <b>{consent.ok_face ? "allowed" : "not allowed"}</b>. Their words: <b>{consent.ok_quote ? "yes" : "none"}</b>
                  {consent.ok_quote && consent.quote ? <span style={{ display: "block", marginTop: 4, color: PL.text }}>"{consent.quote}"</span> : null}
                </div>
              )}
              {link ? (
                <div style={{ display: "grid", gap: 8 }}>
                  <div style={{ ...input, fontSize: 12.5, color: PL.textSec, overflowWrap: "anywhere" }}>{link}</div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {waHref && <a href={waHref} target="_blank" rel="noopener noreferrer" style={{ ...redBtn, textDecoration: "none" }}><MessageCircle size={15} /> Send on WhatsApp</a>}
                    <button type="button" style={greyBtn} onClick={() => navigator.clipboard?.writeText(waText || link).then(() => toast.success("Copied"))}><Copy size={15} /> Copy message</button>
                  </div>
                  <div style={{ fontSize: 12, color: PL.textMuted }}>This link shows once. If you lose it, make a new one (the old one stops working).</div>
                </div>
              ) : (
                <button type="button" style={consent ? greyBtn : redBtn} disabled={!!busy} onClick={makeLink}>
                  {busy === "link" ? "Making the link..." : consent ? "Make a new link" : "Make the buyer's link"}
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {data && (
        <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 3, background: PL.card, boxShadow: "0 -6px 20px rgba(17,24,39,0.10)" }}>
          <div style={{ maxWidth: 920, margin: "0 auto", padding: "12px 16px calc(12px + env(safe-area-inset-bottom))", display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <button type="button" style={greyBtn} onClick={() => setPreview(true)}><Eye size={15} /> Preview</button>
            {dirty && <button type="button" style={greyBtn} disabled={!!busy} onClick={save}>{busy === "save" ? "Saving..." : "Save"}</button>}
            {publicUrl && <a href={publicUrl} target="_blank" rel="noopener noreferrer" style={{ ...greyBtn, textDecoration: "none" }}><ExternalLink size={15} /> View on site</a>}
            <span style={{ flex: 1 }} />
            <button type="button" style={{ ...greyBtn, background: "transparent", color: PL.textMuted }} disabled={!!busy} onClick={remove}>Delete</button>
            {live && <button type="button" style={greyBtn} disabled={!!busy} onClick={unpublish}>Take off site</button>}
            {(!live || staleLive || dirty) && (
              <button type="button" style={{ ...redBtn, opacity: gates.ok ? 1 : 0.45, cursor: gates.ok ? "pointer" : "not-allowed" }}
                disabled={!gates.ok || !!busy} onClick={publish}
                title={gates.ok ? "" : "Every check at the top must pass first"}>
                {busy === "publish" ? "Publishing..." : live ? "Update the live page" : "Publish"}
              </button>
            )}
          </div>
        </div>
      )}

      {preview && data && (
        <div style={{ position: "fixed", inset: 0, zIndex: 10, background: "#F3F5F9", overflowY: "auto" }}>
          <div style={{ position: "sticky", top: 0, zIndex: 2, background: "#111827", color: "#fff", display: "flex", alignItems: "center", gap: 10, padding: "10px 16px" }}>
            <span style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>Preview of your saved story{dirty ? " (save to see your latest words)" : ""}</span>
            <button type="button" aria-label="Close preview" onClick={() => setPreview(false)} style={{ ...greyBtn, padding: 8 }}><X size={16} /></button>
          </div>
          <StoryView story={pv} theme="light" />
        </div>
      )}
    </div>
  );

  return createPortal(body, document.body);
}
