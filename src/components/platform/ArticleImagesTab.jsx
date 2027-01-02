// Console > Marketplace > Article pictures. The owner adds or replaces the picture each article shows on
// /articles. The file goes to car-images/<owner id>/articles/ and its link to
// marketplace_settings.home_hero.article_images = { slug: url } (lib/saveHomeHero; superadmin only by RLS).
// No picture saved = the default in config/articleCovers.js.
import React, { useCallback, useEffect, useState } from "react";
import { platformClient as supabase } from "../../lib/platformClient";
import { readHomeHero, saveHomeHero } from "../../lib/saveHomeHero";
import { ARTICLES } from "../../config/articleList";
import { coverFor } from "../../config/articleCovers";
import { compressImageFile, photoExt } from "../../utils/compressImage";

const BY_DATE = [...ARTICLES].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
const muted = { fontSize: 12, color: "#6b7280", margin: 0 };
const btn = { fontSize: 12, padding: "8px 14px", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#f1f5f9" };
const red = { ...btn, background: "rgba(220,38,38,0.15)", border: "1px solid rgba(220,38,38,0.35)", color: "#f87171" };

// The storage path of a picture this page uploaded, so the old file can be removed. Anything else is left alone.
const ownPath = (url, uid) => {
  const path = (url || "").split("/object/public/car-images/")[1] || "";
  return path.startsWith(`${uid}/articles/`) ? path : null;
};

export default function ArticleImagesTab() {
  const [uploads, setUploads] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState({ slug: "", text: "", ok: false });
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    setFailed(false);
    const res = await readHomeHero();
    if (res.error) { setFailed(true); return; }
    setUploads(res.home_hero.article_images || {});
  }, []);
  useEffect(() => { load(); }, [load]);

  // Writes one article's link onto what is saved NOW (null = back to the default).
  const saveOne = async (slug, url) => {
    const now = await readHomeHero();
    if (now.error) throw new Error(now.error);
    const next = { ...(now.home_hero.article_images || {}) };
    const before = next[slug];
    if (url) next[slug] = url; else delete next[slug];
    const res = await saveHomeHero({ article_images: next });
    if (res.error) throw new Error(res.error);
    setUploads(next);
    return before;
  };

  const run = async (slug, work, done) => {
    setBusy(slug);
    setMessage({ slug, text: "", ok: false });
    try {
      await work();
      setMessage({ slug, text: done, ok: true });
    } catch (e) {
      setMessage({ slug, text: e?.message || "That did not work. Try again.", ok: false });
    }
    setBusy("");
  };

  const removeOld = async (url) => {
    const { data: { user } } = await supabase.auth.getUser();
    const path = user && ownPath(url, user.id);
    if (path) await supabase.storage.from("car-images").remove([path]);
  };

  const upload = (slug, file) => run(slug, async () => {
    if (!file.type.startsWith("image/")) throw new Error("Choose a picture file.");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Sign in again, then retry.");
    const small = await compressImageFile(file, { maxDim: 1600 });
    const type = small.type || file.type;
    const path = `${user.id}/articles/${slug}-${Date.now()}.${photoExt({ type })}`;
    const { error } = await supabase.storage.from("car-images").upload(path, small, { contentType: type, cacheControl: "31536000" });
    if (error) throw error;
    const url = supabase.storage.from("car-images").getPublicUrl(path).data.publicUrl;
    const before = await saveOne(slug, url);
    await removeOld(before);
  }, "Saved. /articles shows it from the next visit.");

  const reset = (slug) => run(slug, async () => {
    const before = await saveOne(slug, null);
    await removeOld(before);
  }, "Back to the default picture.");

  if (failed) {
    return <div style={{ fontSize: 13, color: "#f87171" }}>Could not load the pictures. <button type="button" className="adm-btn" style={btn} onClick={load}>Try again</button></div>;
  }
  if (!uploads) return <p style={muted}>Loading…</p>;

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = BY_DATE.filter((a) => words.every((w) => `${a.title} ${a.category} ${a.keywords || ""}`.toLowerCase().includes(w)));
  const added = ARTICLES.filter((a) => uploads[a.slug]).length;

  return (
    <div style={{ maxWidth: 760 }}>
      <p style={{ fontSize: 18, fontWeight: 700, color: "#f1f5f9", margin: "0 0 4px" }}>Article pictures</p>
      <p style={{ ...muted, marginBottom: 14 }}>
        The picture each article shows on /articles. {added} of {ARTICLES.length} use your own; the rest use a default.
        Only add photos you took or have permission to use. Landscape photos fit best.
      </p>
      <input className="adm-input" style={{ width: "100%", boxSizing: "border-box", padding: "10px 12px", fontSize: 13, marginBottom: 14 }}
        value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an article…" aria-label="Find an article" />

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {list.map((a) => {
          const { src, fit, own } = coverFor(a.slug, uploads);
          const note = message.slug === a.slug && message.text;
          return (
            <div key={a.slug} style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: 12 }}>
              <img src={src} alt="" loading="lazy" style={{ width: 112, height: 70, objectFit: fit, borderRadius: 8, background: "#e5e7eb" }} />
              <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                <a href={`/articles/${a.slug}`} target="_blank" rel="noreferrer" style={{ fontSize: 13, fontWeight: 600, color: "#f1f5f9", textDecoration: "none" }}>{a.title}</a>
                <p style={muted}>{a.category} · {a.date} · {own ? "your picture" : "default picture"}</p>
                {note && <p style={{ ...muted, color: message.ok ? "#4ade80" : "#f87171" }}>{message.text}</p>}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <label className="adm-btn" style={{ ...red, opacity: busy ? 0.5 : 1, cursor: busy ? "not-allowed" : "pointer" }}>
                  {busy === a.slug ? "Saving…" : own ? "Replace" : "Add picture"}
                  <input type="file" accept="image/*" disabled={Boolean(busy)} style={{ display: "none" }}
                    onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) upload(a.slug, file); }} />
                </label>
                {own && <button type="button" className="adm-btn" style={btn} disabled={Boolean(busy)} onClick={() => reset(a.slug)}>Use default</button>}
              </div>
            </div>
          );
        })}
        {!list.length && <p style={muted}>No article matches that.</p>}
      </div>
    </div>
  );
}
