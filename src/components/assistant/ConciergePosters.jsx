// The posters at the bottom of the concierge: the seller's own cars drawn with the app's real poster
// templates (renderPoster), one shown at a time and changing every second. Tap the picture to pause.
//
// Where it connects: Concierge.jsx owns which poster is on screen (onShow) and its "Use this poster"
// button opens the normal poster sheet (LoanPosterSheet) on that car and style. Nothing is saved or
// downloaded here, so the poster allowance is not touched.
//
// Kept light on a phone: at most POSTER_MAX cars, one photo each, drawn one at a time, small, and only
// after the block has scrolled into view.
import React, { useEffect, useRef, useState } from "react";
import { SITE_URL } from "../../config/site";
import { defaultEir } from "../../utils/financing";
import { loanPosterNumbers, defaultDeposit } from "../../utils/loanPoster";
import { savedRebates } from "../../utils/liveMaths";
import { renderPoster } from "../poster/renderCarPoster";
import { carName } from "./assistantCopy";

const POSTER_MAX = 6;
// One-photo styles only: 'story' needs three photos per car.
const STYLES = ["showroom", "kiraan", "card"];
const CYCLE_MS = 1000;

export const posterCars = (cars) => (cars || [])
  .filter((c) => c && (c.status === "available" || c.status === "reserved") && Array.isArray(c.images) && c.images.some(Boolean) && Number(c.selling_price) > 0)
  .slice(0, POSTER_MAX);

// The seller's own saved rebate for this car, else the listing's (same rule as the poster sheet).
const rebateFor = (car) => {
  const saved = savedRebates()[car?.id];
  return String(saved !== undefined ? saved : (Number(car?.rebate_amount) > 0 ? car.rebate_amount : ""));
};

async function draw(car, style, seller, lang) {
  const price = car.selling_price;
  const numbers = loanPosterNumbers({ price, deposit: defaultDeposit(price), rate: defaultEir(car), basis: "eir", rebate: rebateFor(car) });
  if (!numbers.ok) return null;
  const canvas = document.createElement("canvas");
  await renderPoster(canvas, {
    style, palette: "carbon", ribbon: "none", seller, numbers, lang,
    car: { ...car, images: car.images.filter(Boolean).slice(0, 1) },
    pageUrl: seller?.slug ? `${SITE_URL}/s/${seller.slug}` : null,
    preview: false, dpr: 0.35,
  });
  return canvas.toDataURL("image/jpeg", 0.82);
}

export default function ConciergePosters({ cars, seller, lang, copy: c, onShow }) {
  const box = useRef(null);
  const [seenBox, setSeenBox] = useState(false);
  const [posters, setPosters] = useState([]); // { src, car, style }
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const list = posterCars(cars);
  const key = list.map((x) => x.id).join(",");

  useEffect(() => {
    const el = box.current;
    if (!el || seenBox) return undefined;
    if (typeof IntersectionObserver === "undefined") { setSeenBox(true); return undefined; }
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setSeenBox(true); }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [seenBox, key]); // key: the block only exists once there is a car to draw

  useEffect(() => {
    if (!seenBox) return undefined;
    let alive = true;
    (async () => {
      const out = [];
      for (let n = 0; n < list.length && alive; n += 1) {
        const car = list[n];
        const style = STYLES[n % STYLES.length];
        try {
          const src = await draw(car, style, seller, lang);
          if (src && alive) { out.push({ src, car, style }); setPosters([...out]); }
        } catch (e) { console.warn("[concierge poster]", e?.message || e); }
      }
    })();
    return () => { alive = false; };
    // Redraw only when the set of cars or the language changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seenBox, key, lang]);

  useEffect(() => {
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (paused || still || posters.length < 2) return undefined;
    const t = setInterval(() => setI((x) => x + 1), CYCLE_MS);
    return () => clearInterval(t);
  }, [paused, posters.length]);

  const at = posters.length ? i % posters.length : 0;
  const cur = posters[at] || null;
  useEffect(() => { onShow(cur); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [cur?.src]);

  if (!list.length) return null;

  return (
    <div className="cg-poster" ref={box}>
      <button type="button" className="cg-frame" onClick={() => setPaused((p) => !p)} aria-label={paused ? c.poster.play : c.poster.pause}>
        {posters.map((p, n) => <img key={p.car.id} src={p.src} alt={n === at ? carName(p.car) : ""} style={{ opacity: n === at ? 1 : 0 }} />)}
      </button>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 7 }}>
        <div className="cg-label" style={{ marginTop: 0 }}>{c.poster.title}</div>
        {cur && <span className="cg-big" style={{ fontSize: 26 }}>{[cur.car.brand, cur.car.model].filter(Boolean).join(" ")}</span>}
        <div className="cg-bars" aria-hidden="true">{posters.map((p, n) => <i key={p.car.id} className={n === at ? "on" : ""} />)}</div>
      </div>
    </div>
  );
}
