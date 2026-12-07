import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, ImagePlus, X } from "lucide-react";
import { useModalHistory } from "../../hooks/useModalHistory";
import { platformClient as supabase } from "../../lib/platformClient";
import { NEW_CAR_BRANDS, PRICE_ZONES, rm, fmtDate, groupByModel, newModelPath, isHttpUrl } from "../../utils/newCars";
import { compressListingPhoto, photoExt } from "../../utils/compressImage";
import { frameCutout } from "../../utils/cutoutFrame";
import { cdnImg } from "../../utils/img";
import { cleanColourImages, colourPhotoFor, colourSlug, matchColourFile, modelColourNames } from "../../utils/colourPhotos";

// NEWCAR-1: the one place official new-car prices are typed in.
//
// new_car_models is superadmin-write (RLS), and every advisor's mini page and
// the public model pages read it, so a price fixed here is fixed everywhere.
// Rows are HIDDEN, never deleted: a delete cascades through seller_hidden_models
// and drops every advisor's choice to hide it (it would come back on their page if re-added).
//
// Photos (NEWCAR-2) are per MODEL, in new_car_model_media. A new-car advisor
// who ticks a model at signup gets a card carrying them; changing them here
// updates every card still on these photos (trigger new_car_media_sync).
//
// Only Peninsular is required. A zone left blank shows buyers there "ask the
// advisor" -- never the Peninsular number, which they cannot get.

const EMPTY = {
  id: null, brand: "Perodua", model: "", variant: "",
  price_peninsular: "", price_sabah_sarawak: "", price_labuan: "", price_langkawi: "",
  effective_from: new Date().toISOString().slice(0, 10), source_url: "", is_active: true,
};

const inp = {
  width: "100%", boxSizing: "border-box", padding: "9px 11px", borderRadius: 8, fontSize: 13,
  background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", color: "#f1f5f9",
  fontFamily: "inherit", outline: "none",
};
const lbl = { display: "block", margin: "0 0 4px", fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#6b7280" };

const MAX_MODEL_PHOTOS = 12;

// FRAME-1: a cut-out is redrawn onto the one shared frame before upload (cutoutFrame.js), so
// every model shows at the same size on every surface. "-fit" in the name = already framed.
async function uploadModelPhoto(file, userId) {
  const framed = await frameCutout(file);
  const small = framed ? framed : await compressListingPhoto(file);
  // Storage lets a user write only under their own id folder.
  const path = `${userId}/new-car-models/${Date.now()}-${Math.random().toString(36).slice(2)}${framed ? "-fit" : ""}.${photoExt(small)}`;
  const { error: e } = await supabase.storage.from("car-images").upload(path, small, { contentType: small.type || "image/jpeg", cacheControl: "31536000" });
  if (e) throw e;
  return supabase.storage.from("car-images").getPublicUrl(path).data.publicUrl;
}

// The photos uploaded before FRAME-1: fetch each see-through one, frame it, upload the copy and
// swap it in (an UPDATE of the media row, so new_car_media_sync moves every card on it).
// A photo with a background, or one the browser cannot fetch, is left as it is.
async function frameExistingPhotos(media, onProgress) {
  const { data: { user } } = await supabase.auth.getUser();
  let done = 0, skipped = 0, failed = 0;
  const next = {};
  const keys = Object.keys(media);
  for (let k = 0; k < keys.length; k++) {
    const [brand, model] = keys[k].split("|");
    const imgs = media[keys[k]] || [];
    let changed = false;
    const out = [];
    for (const u of imgs) {
      const plain = u.split(/[?#]/)[0];
      if (!/\.(png|webp)$/i.test(plain) || /-fit\.(png|webp)$/i.test(plain)) { out.push(u); continue; }
      try {
        const res = await fetch(u, { mode: "cors", cache: "no-store" });
        if (!res.ok) throw new Error("fetch");
        const blob = await res.blob();
        const framed = await frameCutout(blob);
        if (!framed) { skipped++; out.push(u); continue; }
        out.push(await uploadModelPhoto(new File([framed], "photo", { type: framed.type }), user.id));
        changed = true;
        done++;
      } catch {
        failed++;
        out.push(u);
      }
    }
    if (changed) {
      const { error } = await supabase.from("new_car_model_media").upsert({ brand, model, images: out }, { onConflict: "brand,model" });
      if (error) failed++;
      else next[keys[k]] = out;
    }
    onProgress?.(k + 1, keys.length);
  }
  return { done, skipped, failed, next };
}

// One model's photos. The first is the cover the cards and the signup picker show;
// tapping another makes it the cover.
function ModelPhotos({ brand, model, images, onChange }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const save = async (next) => {
    setBusy(true);
    setErr("");
    const q = next.length
      ? supabase.from("new_car_model_media").upsert({ brand, model, images: next }, { onConflict: "brand,model" })
      : supabase.from("new_car_model_media").delete().eq("brand", brand).eq("model", model);
    const { error: e } = await q;
    setBusy(false);
    if (e) { setErr("Couldn't save the photos. Try again."); return; }
    onChange(next);
  };

  const uploadOne = (file, userId) => uploadModelPhoto(file, userId);

  const addFiles = async (files) => {
    const list = Array.from(files || []).slice(0, MAX_MODEL_PHOTOS - images.length);
    if (!list.length) return;
    setBusy(true);
    setErr("");
    const { data: { user } } = await supabase.auth.getUser();
    const urls = [];
    for (const file of list) {
      try {
        urls.push(await uploadOne(file, user.id));
      } catch {
        setErr("A photo failed to upload. Add it again.");
      }
    }
    if (urls.length) await save([...images, ...urls]);
    else setBusy(false);
  };

  // Replace = the new photo takes the old one's slot (a cover stays the cover).
  // It is an UPDATE of the media row, so the sync trigger moves every card on it.
  const [viewAt, setViewAt] = useState(null);
  const replaceRef = useRef(null);
  const replaceAt = async (file) => {
    if (!file || viewAt == null) return;
    const at = viewAt;
    setBusy(true);
    setErr("");
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const url = await uploadOne(file, user.id);
      await save(images.map((x, i) => (i === at ? url : x)));
    } catch {
      setBusy(false);
      setErr("The new photo failed to upload. Try again.");
    }
  };

  const thumb = { position: "relative", width: 76, aspectRatio: "4 / 3", borderRadius: 7, overflow: "hidden", flexShrink: 0 };
  return (
    <div style={{ padding: "10px 14px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ display: "flex", gap: 6, overflowX: "auto", alignItems: "stretch" }}>
        {images.map((u, i) => (
          <div key={u} style={{ ...thumb, outline: i === 0 ? "2px solid #dc2626" : "none", outlineOffset: -2 }}>
            <button type="button" disabled={busy} onClick={() => setViewAt(i)}
              title="Open photo"
              style={{ display: "block", width: "100%", height: "100%", padding: 0, border: "none", cursor: "zoom-in", background: "#111827" }}>
              <img src={cdnImg(u, 160, 60)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            </button>
            {/* Never remove the LAST photo: deleting the media row does not touch the
                cards (only insert/update syncs them), so every card kept showing the
                photo the console said was gone. Replace = add the new one, then remove. */}
            {images.length > 1 && (
              <button type="button" aria-label="Remove photo" disabled={busy} onClick={() => save(images.filter((x) => x !== u))}
                style={{ position: "absolute", top: 3, right: 3, width: 18, height: 18, borderRadius: 999, border: "none", padding: 0, cursor: "pointer", background: "rgba(0,0,0,0.6)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <X size={11} />
              </button>
            )}
          </div>
        ))}
        {images.length < MAX_MODEL_PHOTOS && (
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}
            style={{ ...thumb, border: "1.5px dashed rgba(255,255,255,0.18)", background: "transparent", color: "#9ca3af", cursor: "pointer", fontFamily: "inherit", fontSize: 11, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3 }}>
            <ImagePlus size={15} />
            {busy ? "Saving..." : images.length ? "Add" : "Add photos"}
          </button>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
      <input ref={replaceRef} type="file" accept="image/*" hidden onChange={(e) => { replaceAt(e.target.files?.[0]); e.target.value = ""; }} />
      {viewAt != null && images[viewAt] && (
        <PhotoViewer
          title={`${brand} ${model}`} images={images} at={viewAt} busy={busy} err={err}
          onStep={setViewAt} onClose={() => setViewAt(null)}
          onReplace={() => replaceRef.current?.click()}
          onCover={() => save([images[viewAt], ...images.filter((_, i) => i !== viewAt)]).then(() => setViewAt(0))}
          onRemove={images.length > 1 ? () => save(images.filter((_, i) => i !== viewAt)).then(() => setViewAt(null)) : null}
        />
      )}
      <p style={{ margin: "6px 0 0", fontSize: 11, color: err ? "#f87171" : "#6b7280" }}>
        {err || (images.length
          ? "Red outline = cover. Tap a photo to see it full size or replace it. Advisors' cards follow."
          : "No photos yet, so advisors can't tick this model at signup. Use photos you took or have the brand's written permission to use.")}
      </p>
    </div>
  );
}

// IDEA-55: one photo per COLOUR of a model, same angle for every colour (front three-quarter, facing left).
// A viewer who picks a colour on the Live presenter or an advisor's page sees that photo. Colours are the
// brand's own list (new_car_models.specs.colours), so a name can never be mistyped. Files can be added one
// tile at a time, or several at once: a file whose name has the colour in it ("x70 jet grey.png") goes to
// that colour. Needs the model's normal photos first (the media row) and migration 20261208a.
function ColourPhotos({ brand, model, colours, map, hasRow, onChange }) {
  const oneRef = useRef(null);
  const manyRef = useRef(null);
  const [pickFor, setPickFor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState(false);
  if (!colours.length) return null;

  const save = async (next) => {
    const { data, error: e } = await supabase.from("new_car_model_media")
      .update({ colour_images: next }).eq("brand", brand).eq("model", model).select("model");
    if (e) throw new Error(/colour_images/.test(e.message || "") ? "The database is not ready for colour photos yet (migration 20261208a)." : "Couldn't save. Try again.");
    if (!data || !data.length) throw new Error("Add this model's normal photos first, above.");
    onChange(next);
  };
  const run = async (fn, okText) => {
    setBusy(true); setMsg(""); setBad(false);
    try { await fn(); if (okText) setMsg(okText); }
    catch (e) { setBad(true); setMsg(e.message || "Something went wrong."); }
    setBusy(false);
  };
  const put = async (assign) => {          // assign = [[colour, file], ...]
    const { data: { user } } = await supabase.auth.getUser();
    const next = { ...map };
    for (const [colour, file] of assign) {
      const url = await uploadModelPhoto(file, user.id);
      for (const k of Object.keys(next)) if (colourSlug(k) === colourSlug(colour)) delete next[k];
      next[colour] = url;
    }
    await save(next);
  };
  const onOne = (file) => { if (file && pickFor) run(() => put([[pickFor, file]]), `${pickFor} saved.`); };
  const onMany = (files) => {
    const list = Array.from(files || []);
    const assign = []; const skipped = [];
    for (const f of list) {
      const c = matchColourFile(f.name, colours);
      if (c && !assign.some(([x]) => x === c)) assign.push([c, f]); else skipped.push(f.name);
    }
    if (!assign.length) { setBad(true); setMsg("No file name had a colour in it. Name them like \"x70 jet grey.png\", or use the tile of each colour."); return; }
    run(() => put(assign), `${assign.length} colour${assign.length === 1 ? "" : "s"} saved` + (skipped.length ? `. Not matched: ${skipped.join(", ")}` : "."));
  };
  const remove = (colour) => run(() => {
    const next = { ...map };
    for (const k of Object.keys(next)) if (colourSlug(k) === colourSlug(colour)) delete next[k];
    return save(next);
  });

  const have = colours.filter((c) => colourPhotoFor(map, c)).length;
  const tile = { position: "relative", width: 96, flexShrink: 0 };
  const box = { position: "relative", width: "100%", aspectRatio: "4 / 3", borderRadius: 7, overflow: "hidden", background: "#111827" };
  return (
    <div style={{ padding: "10px 14px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 8 }}>
        <p style={{ margin: 0, fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#6b7280" }}>
          Colour photos {have}/{colours.length}
        </p>
        <button type="button" disabled={busy || !hasRow} onClick={() => manyRef.current?.click()}
          style={{ padding: "5px 10px", borderRadius: 7, fontSize: 11, fontWeight: 600, cursor: busy || !hasRow ? "default" : "pointer", fontFamily: "inherit", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#cbd5e1", opacity: hasRow ? 1 : 0.5 }}>
          {busy ? "Saving..." : "Add several at once"}
        </button>
      </div>
      <div style={{ display: "flex", gap: 8, overflowX: "auto" }}>
        {colours.map((c) => {
          const u = colourPhotoFor(map, c);
          return (
            <div key={c} style={tile}>
              <div style={box}>
                {u ? (
                  <>
                    <img src={cdnImg(u, 200, 60)} alt={c} style={{ width: "100%", height: "100%", objectFit: "contain", background: "#e5e7eb", display: "block" }} />
                    <button type="button" aria-label={`Remove ${c} photo`} disabled={busy} onClick={() => remove(c)}
                      style={{ position: "absolute", top: 3, right: 3, width: 18, height: 18, borderRadius: 999, border: "none", padding: 0, cursor: "pointer", background: "rgba(0,0,0,0.6)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <X size={11} />
                    </button>
                  </>
                ) : (
                  <button type="button" disabled={busy || !hasRow} onClick={() => { setPickFor(c); oneRef.current?.click(); }}
                    style={{ width: "100%", height: "100%", border: "1.5px dashed rgba(255,255,255,0.18)", borderRadius: 7, background: "transparent", color: "#9ca3af", cursor: hasRow ? "pointer" : "default", fontFamily: "inherit", fontSize: 11, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3 }}>
                    <ImagePlus size={15} />
                    Add
                  </button>
                )}
              </div>
              <p style={{ margin: "4px 0 0", fontSize: 11, color: u ? "#e2e8f0" : "#6b7280", lineHeight: 1.25, wordBreak: "break-word" }}>{c}</p>
              {u && (
                <button type="button" disabled={busy} onClick={() => { setPickFor(c); oneRef.current?.click(); }}
                  style={{ marginTop: 2, padding: 0, border: "none", background: "none", color: "#f87171", fontSize: 11, cursor: "pointer", fontFamily: "inherit" }}>Replace</button>
              )}
            </div>
          );
        })}
      </div>
      <input ref={oneRef} type="file" accept="image/*" hidden onChange={(e) => { onOne(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={manyRef} type="file" accept="image/*" multiple hidden onChange={(e) => { onMany(e.target.files); e.target.value = ""; }} />
      <p style={{ margin: "6px 0 0", fontSize: 11, color: msg ? (bad ? "#f87171" : "#34d399") : "#6b7280" }}>
        {msg || (hasRow
          ? "Same angle for every colour: front three-quarter, facing left. Each photo is put on the shared frame. A colour with no photo keeps the model's normal photo."
          : "Add the model's normal photos first (above), then the colours.")}
      </p>
    </div>
  );
}

// Full-screen look at one model photo, with Replace / Make cover / Remove.
// Portalled + scroll lock + Back closes it (overlay rules 1, 2, 5).
function PhotoViewer({ title, images, at, busy, err, onStep, onClose, onReplace, onCover, onRemove }) {
  useModalHistory(true, onClose);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "ArrowRight" && at < images.length - 1) onStep(at + 1);
      if (e.key === "ArrowLeft" && at > 0) onStep(at - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [at, images.length, onStep]);

  const navBtn = { position: "absolute", top: "50%", transform: "translateY(-50%)", width: 40, height: 40, borderRadius: 999, border: "none", background: "rgba(0,0,0,0.55)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" };
  const btn = { padding: "11px 16px", borderRadius: 10, border: "none", fontFamily: "inherit", fontSize: 14, fontWeight: 600, cursor: busy ? "default" : "pointer", opacity: busy ? 0.6 : 1 };
  const isCover = at === 0;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${title} photo`}
      style={{ position: "fixed", inset: 0, zIndex: 10000, background: "#03060c", display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", color: "#f1f5f9" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</div>
          <div style={{ fontSize: 12, color: "#9ca3af" }}>{isCover ? "Cover photo" : "Photo"} {at + 1} of {images.length}</div>
        </div>
        <button type="button" aria-label="Close" onClick={onClose}
          style={{ width: 40, height: 40, borderRadius: 999, border: "none", background: "rgba(255,255,255,0.1)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
          <X size={20} />
        </button>
      </div>
      <div style={{ position: "relative", flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 8px" }}>
        <img key={images[at]} src={cdnImg(images[at], 1600, 80)} alt={title}
          style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", display: "block", borderRadius: 6 }} />
        {at > 0 && (
          <button type="button" aria-label="Previous photo" onClick={() => onStep(at - 1)} style={{ ...navBtn, left: 10 }}><ChevronLeft size={22} /></button>
        )}
        {at < images.length - 1 && (
          <button type="button" aria-label="Next photo" onClick={() => onStep(at + 1)} style={{ ...navBtn, right: 10 }}><ChevronRight size={22} /></button>
        )}
      </div>
      <div style={{ padding: "12px 14px calc(14px + env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", gap: 8, alignItems: "center" }}>
        {err && <p style={{ margin: 0, fontSize: 12, color: "#f87171" }}>{err}</p>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center", width: "100%", maxWidth: 520 }}>
          <button type="button" disabled={busy} onClick={onReplace} style={{ ...btn, flex: "1 1 160px", background: "#dc2626", color: "#fff" }}>
            {busy ? "Saving..." : "Replace photo"}
          </button>
          {!isCover && (
            <button type="button" disabled={busy} onClick={onCover} style={{ ...btn, flex: "1 1 120px", background: "rgba(255,255,255,0.1)", color: "#f1f5f9" }}>Make cover</button>
          )}
          {onRemove && (
            <button type="button" disabled={busy} onClick={onRemove} style={{ ...btn, flex: "1 1 100px", background: "rgba(255,255,255,0.1)", color: "#f1f5f9" }}>Remove</button>
          )}
        </div>
        <p style={{ margin: 0, fontSize: 11, color: "#6b7280", textAlign: "center" }}>
          Replacing updates every advisor card still on this photo. Use photos you took or have the brand's written permission to use.
        </p>
      </div>
    </div>,
    document.body,
  );
}

function toNum(v) {
  const s = String(v ?? "").replace(/[^\d.]/g, "");
  return s ? Number(s) : null;
}

export default function NewCarPricesTab() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [brand, setBrand] = useState("Perodua");
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [media, setMedia] = useState({}); // "brand|model" -> images
  const [colourMap, setColourMap] = useState({}); // "brand|model" -> { colour: url }
  const [fitting, setFitting] = useState(null); // null | "a/b" progress | result line
  const fitAll = async () => {
    if (fitting && fitting.startsWith("Fitting")) return;
    setFitting("Fitting 0/" + Object.keys(media).length);
    const r = await frameExistingPhotos(media, (a, b) => setFitting(`Fitting ${a}/${b}`));
    setMedia((m) => ({ ...m, ...r.next }));
    setFitting(`${r.done} photo${r.done === 1 ? "" : "s"} put on the shared frame` + (r.failed ? `, ${r.failed} could not be read (upload them again)` : "") + ".");
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: e } = await supabase
      .from("new_car_models")
      .select("*")
      .order("model").order("sort_order").order("price_peninsular");
    if (e) setError(e.message);
    else setRows(data || []);
    const { data: m } = await supabase.from("new_car_model_media").select("brand, model, images");
    setMedia(Object.fromEntries((m || []).map((r) => [`${r.brand}|${r.model}`, r.images || []])));
    // Separate read: before migration 20261208a the column is missing and this errors; the photos above must not.
    const { data: cm } = await supabase.from("new_car_model_media").select("brand, model, colour_images");
    setColourMap(Object.fromEntries((cm || []).map((r) => [`${r.brand}|${r.model}`, cleanColourImages(r.colour_images)])));
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const groups = useMemo(() => groupByModel(rows.filter((r) => r.brand === brand)), [rows, brand]);
  const counts = useMemo(() => {
    const c = {};
    for (const r of rows) c[r.brand] = (c[r.brand] || 0) + 1;
    return c;
  }, [rows]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const save = async () => {
    const payload = {
      brand: form.brand,
      model: form.model.trim(),
      variant: form.variant.trim(),
      price_peninsular: toNum(form.price_peninsular),
      price_sabah_sarawak: toNum(form.price_sabah_sarawak),
      price_labuan: toNum(form.price_labuan),
      price_langkawi: toNum(form.price_langkawi),
      effective_from: form.effective_from,
      source_url: form.source_url.trim() || null,
      is_active: !!form.is_active,
    };
    if (!payload.model || !payload.variant) { setError("Model and variant are required."); return; }
    if (!payload.price_peninsular) { setError("The Peninsular price is required."); return; }
    if (!payload.effective_from) { setError("Pick the date the price took effect."); return; }
    if (payload.source_url && !isHttpUrl(payload.source_url)) { setError("The source link must start with http:// or https://."); return; }
    setSaving(true);
    setError("");
    const q = form.id
      ? supabase.from("new_car_models").update(payload).eq("id", form.id)
      : supabase.from("new_car_models").insert(payload);
    const { error: e } = await q;
    setSaving(false);
    if (e) {
      setError(e.code === "23505" ? `${payload.brand} ${payload.model} ${payload.variant} is already in the list. Edit that row instead.` : e.message);
      return;
    }
    setBrand(payload.brand);
    setForm(null);
    load();
  };

  const toggleActive = async (r) => {
    const { error: e } = await supabase.from("new_car_models").update({ is_active: !r.is_active }).eq("id", r.id);
    if (e) setError(e.message);
    else load();
  };

  const edit = (r) => setForm({
    ...EMPTY, ...r,
    price_peninsular: r.price_peninsular ?? "", price_sabah_sarawak: r.price_sabah_sarawak ?? "",
    price_labuan: r.price_labuan ?? "", price_langkawi: r.price_langkawi ?? "",
    source_url: r.source_url || "",
  });

  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
        <div style={{ minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9" }}>New car prices</p>
          <p style={{ margin: "4px 0 0", fontSize: 12, color: "#6b7280", maxWidth: 620, lineHeight: 1.5 }}>
            The brand's official on-the-road price (without insurance) per variant. Every new-car advisor's page reads this list,
            so a change here updates all of them. Copy prices from the brand's own price list and paste its link as the source.
          </p>
        </div>
        {!form && (
          <button type="button" onClick={fitAll} disabled={!!fitting && fitting.startsWith("Fitting")}
            title="Redraw every see-through model photo at the same size, standing on the same line"
            style={{ padding: "9px 14px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", background: "rgba(255,255,255,0.06)", border: "none", color: "#e5e7eb", marginLeft: "auto" }}>
            {fitting && fitting.startsWith("Fitting") ? fitting : "Same size for all cut-outs"}
          </button>
        )}
        {!form && (
          <button type="button" onClick={() => setForm({ ...EMPTY, brand })}
            style={{ padding: "9px 14px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", background: "#dc2626", border: "none", color: "#fff" }}>
            Add variant
          </button>
        )}
      </div>

      {fitting && !fitting.startsWith("Fitting") && (
        <p style={{ margin: "0 0 12px", fontSize: 12, color: "#9ca3af" }}>{fitting}</p>
      )}
      {error && (
        <div style={{ marginBottom: 14, padding: "10px 13px", borderRadius: 9, background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.25)", color: "#f87171", fontSize: 12 }}>
          {error}
        </div>
      )}

      {form && (
        <div style={{ marginBottom: 20, padding: 16, borderRadius: 12, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.08)" }}>
          <p style={{ margin: "0 0 12px", fontSize: 14, fontWeight: 700, color: "#f1f5f9" }}>{form.id ? "Edit variant" : "Add variant"}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
            <div>
              <span style={lbl}>Brand</span>
              <select value={form.brand} onChange={set("brand")} style={inp} disabled={!!form.id}>
                {NEW_CAR_BRANDS.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <div>
              <span style={lbl}>Model</span>
              <input value={form.model} onChange={set("model")} placeholder="e.g. Bezza" style={inp} />
            </div>
            <div>
              <span style={lbl}>Variant</span>
              <input value={form.variant} onChange={set("variant")} placeholder="e.g. 1.3 X" style={inp} />
            </div>
            {PRICE_ZONES.map((z) => (
              <div key={z.key}>
                <span style={lbl}>{z.label} (RM){z.key === "peninsular" ? " *" : ""}</span>
                <input value={form[z.col]} onChange={set(z.col)} inputMode="numeric" placeholder={z.key === "peninsular" ? "e.g. 43980" : "Leave blank if unknown"} style={inp} />
              </div>
            ))}
            <div>
              <span style={lbl}>Price from *</span>
              <input type="date" value={form.effective_from} onChange={set("effective_from")} style={inp} />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <span style={lbl}>Source link</span>
              <input value={form.source_url} onChange={set("source_url")} placeholder="Brand's official price list URL" style={inp} />
            </div>
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12, fontSize: 12, color: "#cbd5e1" }}>
            <input type="checkbox" checked={!!form.is_active} onChange={set("is_active")} />
            Show to advisors and buyers
          </label>
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <button type="button" onClick={save} disabled={saving}
              style={{ padding: "9px 16px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", background: "#dc2626", border: "none", color: "#fff", opacity: saving ? 0.6 : 1 }}>
              {saving ? "Saving..." : "Save"}
            </button>
            <button type="button" onClick={() => { setForm(null); setError(""); }}
              style={{ padding: "9px 16px", borderRadius: 8, fontSize: 13, cursor: "pointer", fontFamily: "inherit", background: "none", border: "1px solid rgba(255,255,255,0.12)", color: "#9ca3af" }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 16 }}>
        {NEW_CAR_BRANDS.map((b) => {
          const on = b === brand;
          return (
            <button key={b} type="button" onClick={() => setBrand(b)}
              style={{ padding: "6px 12px", borderRadius: 8, fontSize: 12, fontWeight: on ? 700 : 500, cursor: "pointer", fontFamily: "inherit", background: on ? "rgba(220,38,38,0.12)" : "rgba(255,255,255,0.03)", border: `1px solid ${on ? "rgba(220,38,38,0.35)" : "rgba(255,255,255,0.07)"}`, color: on ? "#f87171" : "#9ca3af" }}>
              {b} ({counts[b] || 0})
            </button>
          );
        })}
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: 60, color: "#4b5563", fontSize: 13 }}>Loading...</div>
      ) : groups.length === 0 ? (
        <div style={{ textAlign: "center", padding: 48, color: "#6b7280", fontSize: 13, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12 }}>
          No {brand} prices yet. Advisors who sell {brand} see an empty list until you add some.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {groups.map((g) => (
            <div key={g.model} style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12, overflow: "hidden" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "10px 14px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "#f1f5f9", minWidth: 0 }}>{brand} {g.model}</p>
                {g.variants.some((v) => v.is_active) && (
                  <a href={newModelPath(brand, g.model)} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: "#f87171", textDecoration: "none", flexShrink: 0 }}>Public page</a>
                )}
              </div>
              <ModelPhotos brand={brand} model={g.model} images={media[`${brand}|${g.model}`] || []}
                onChange={(next) => setMedia((m) => ({ ...m, [`${brand}|${g.model}`]: next }))} />
              <ColourPhotos brand={brand} model={g.model} colours={modelColourNames(g.variants)}
                map={colourMap[`${brand}|${g.model}`] || {}} hasRow={(media[`${brand}|${g.model}`] || []).length > 0}
                onChange={(next) => setColourMap((m) => ({ ...m, [`${brand}|${g.model}`]: next }))} />
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, fontVariantNumeric: "tabular-nums" }}>
                  <thead>
                    <tr style={{ color: "#6b7280", textAlign: "left" }}>
                      <th style={{ padding: "8px 14px", fontWeight: 600 }}>Variant</th>
                      {PRICE_ZONES.map((z) => <th key={z.key} style={{ padding: "8px 10px", fontWeight: 600, textAlign: "right", whiteSpace: "nowrap" }}>{z.label}</th>)}
                      <th style={{ padding: "8px 10px", fontWeight: 600, whiteSpace: "nowrap" }}>From</th>
                      <th style={{ padding: "8px 14px" }} />
                    </tr>
                  </thead>
                  <tbody>
                    {g.variants.map((r) => (
                      <tr key={r.id} style={{ borderTop: "1px solid rgba(255,255,255,0.05)", color: r.is_active ? "#e2e8f0" : "#6b7280" }}>
                        <td style={{ padding: "9px 14px", whiteSpace: "nowrap" }}>
                          {r.variant}
                          {!r.is_active && <span style={{ marginLeft: 8, fontSize: 10, fontWeight: 700, color: "#9ca3af" }}>HIDDEN</span>}
                        </td>
                        {PRICE_ZONES.map((z) => (
                          <td key={z.key} style={{ padding: "9px 10px", textAlign: "right", whiteSpace: "nowrap", color: r[z.col] == null ? "#4b5563" : undefined }}>
                            {rm(r[z.col]) || "not set"}
                          </td>
                        ))}
                        <td style={{ padding: "9px 10px", whiteSpace: "nowrap" }}>
                          {isHttpUrl(r.source_url) ? <a href={r.source_url} target="_blank" rel="noreferrer" style={{ color: "#f87171", textDecoration: "none" }}>{fmtDate(r.effective_from)}</a> : fmtDate(r.effective_from)}
                        </td>
                        <td style={{ padding: "9px 14px", whiteSpace: "nowrap", textAlign: "right" }}>
                          <button type="button" onClick={() => edit(r)} style={{ background: "none", border: "none", color: "#cbd5e1", cursor: "pointer", fontSize: 12, fontFamily: "inherit" }}>Edit</button>
                          <button type="button" onClick={() => toggleActive(r)} style={{ background: "none", border: "none", color: "#6b7280", cursor: "pointer", fontSize: 12, fontFamily: "inherit" }}>
                            {r.is_active ? "Hide" : "Show"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
