// Top banner, version B "Showroom search" (STOREFRONT-2): the first look a new dealer gets.
// A full-width photo behind the dealer's own words, a white "Find your next vehicle" card with
// Make / Model / Price / Body type picked from the dealer's OWN live cars (same helpers as the
// Browse bar, so no pick lands on an empty page), and a slim bar of real numbers under it.
// Background = the dealer's first Banner slide (Storefront > Banner slides, the one slide read,
// heroSlides.js). No slide uploaded = plain black, never a stock or car photo.
// Words: hero_title (large) + hero_subtitle (the line under it) from Settings, else the dealer's
// name. Nothing here claims a check, a rating or a year count: the bar shows only counts we hold.
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, Search } from "lucide-react";
import { PRICE_STEPS } from "@/components/PriceDrumPicker";
import { cdnImg } from "../../../utils/img";
import { stockBrands, stockModels, stockPriceSteps, stockBodyTypes, browseHref } from "../../../utils/storefrontStock";
import { loadHeroSlides, firstSlidePhoto } from "../heroSlides";
import { useDealerStock } from "./stockParts";
import { accentOf } from "./shared";
import Select from '../../popups/Select';

// "Find the car that moves you." -> ["Find the car that", "moves you."] (soft colour on the tail)
export const splitTitle = (title) => {
  const words = String(title || "").trim().split(/\s+/).filter(Boolean);
  return words.length >= 4 ? [words.slice(0, -2).join(" "), words.slice(-2).join(" ")] : [words.join(" "), ""];
};

export default function HeroShowroom({ tenant, siteName, carsBase, stock, soldCount }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const rows = useDealerStock(tenant?.id);
  const [photo, setPhoto] = useState(null);
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [body, setBody] = useState("");

  useEffect(() => {
    let live = true;
    loadHeroSlides(tenant?.id)
      .then((r) => { if (live) setPhoto(firstSlidePhoto(r)); })
      .catch(() => {});
    return () => { live = false; };
  }, [tenant?.id]);

  const place = [tenant?.city, tenant?.state].filter(Boolean)[0] || "";
  const [head, tail] = splitTitle(tenant?.hero_title?.trim() || siteName);
  const line = tenant?.hero_subtitle?.trim() || (stock > 0 ? `${stock} cars for sale now${place ? ` in ${place}` : ""}.` : "");

  const hasStock = Array.isArray(rows) && rows.length > 0;
  const brands = hasStock ? stockBrands(rows) : [];
  const models = hasStock && brand ? stockModels(rows, brand) : [];
  const prices = hasStock ? stockPriceSteps(rows, PRICE_STEPS) : [];
  const bodies = hasStock ? stockBodyTypes(rows) : [];
  const go = (e) => {
    e.preventDefault();
    navigate(browseHref(carsBase, { brand, model, maxPrice, bodyType: body }, rows, PRICE_STEPS));
  };

  // Only numbers we hold. No rating, no "years trusted".
  const facts = [
    stock > 0 && { n: String(stock), l: stock === 1 ? "Car for sale" : "Cars for sale" },
    soldCount > 0 && { n: String(soldCount), l: "Cars sold" },
    brands.length >= 2 && { n: String(brands.length), l: "Brands in stock" },
  ].filter(Boolean);

  return (
    <section className="hsr" style={{ "--sf-accent": accentOf(tenant) }}>
      <style>{`
        .hsr { background: #050506; color: #fff; }
        .hsr-top { position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end;
          min-height: max(640px, 88vh); min-height: max(640px, 88svh); padding: 120px 0 40px; }
        .hsr-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
        .hsr-fade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(5,5,6,0.82) 0%, rgba(5,5,6,0.45) 55%, rgba(5,5,6,0.25) 100%),
          linear-gradient(180deg, rgba(5,5,6,0.35) 0%, rgba(5,5,6,0) 35%, rgba(5,5,6,0.6) 100%); }
        .hsr-in { position: relative; z-index: 1; width: 100%; max-width: 1280px; margin: 0 auto; padding: 0 20px; }
        .hsr-eyebrow { display: flex; align-items: center; gap: 14px; margin: 0 0 18px; font-size: 12px; font-weight: 700;
          letter-spacing: 0.22em; text-transform: uppercase; color: rgba(255,255,255,0.88); }
        .hsr-eyebrow::before { content: ""; width: 44px; height: 2px; background: var(--sf-accent); }
        .hsr-title { font-family: var(--sf-font-head, 'Outfit', sans-serif); font-weight: var(--sf-head-weight, 800); text-transform: var(--sf-head-case, none);
          font-size: calc(clamp(2.4rem, 6.4vw, 5rem) * var(--sf-head-scale, 1)); letter-spacing: var(--sf-head-track, -0.03em); line-height: 1.02;
          margin: 0 0 20px; max-width: 760px; overflow-wrap: anywhere; }
        .hsr-tail { color: #EBD9C8; }
        .hsr-line { font-size: clamp(15px, 1.7vw, 19px); line-height: 1.55; color: rgba(255,255,255,0.86); max-width: 520px; margin: 0 0 36px; }
        .hsr-card { background: #fff; color: #111; border-radius: 16px; padding: 20px 24px 24px; box-shadow: 0 20px 60px rgba(0,0,0,0.35); }
        .hsr-card-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 0 14px; }
        .hsr-card-title { display: flex; align-items: center; gap: 10px; font-size: 18px; font-weight: 700; margin: 0; }
        .hsr-all { font-size: 13px; font-weight: 700; color: #111; text-decoration: none; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
        .hsr-all:hover { text-decoration: underline; }
        .hsr-form { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)) auto; gap: 12px; }
        .hsr-sel { appearance: none; -webkit-appearance: none; width: 100%; min-width: 0; height: 56px; padding: 0 40px 0 16px; border-radius: 10px;
          border: 1px solid #E3E5E8; background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23666' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 16px center;
          color: #111; font-size: 15px; font-weight: 600; cursor: pointer; }
        .hsr-sel:disabled { color: #8A8F98; cursor: default; }
        .hsr-sel:focus-visible, .hsr-go:focus-visible { outline: 2px solid var(--sf-accent); outline-offset: 2px; }
        .hsr-go { height: 56px; padding: 0 30px; border: 0; border-radius: 10px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
          gap: 8px; font-size: 15px; font-weight: 700; background: var(--sf-accent); color: var(--sf-on-accent, #fff); text-decoration: none; }
        .hsr-facts { background: #17181B; border-top: 1px solid rgba(255,255,255,0.06); }
        .hsr-facts-in { max-width: 1280px; margin: 0 auto; padding: 22px 20px; display: flex; justify-content: center; gap: 0; }
        .hsr-fact { flex: 1 1 0; max-width: 320px; text-align: center; padding: 0 16px; border-left: 1px solid rgba(255,255,255,0.12); }
        .hsr-fact:first-child { border-left: 0; }
        .hsr-fact b { display: block; font-size: 28px; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1.1; }
        .hsr-fact span { font-size: 13px; color: rgba(255,255,255,0.7); }
        @media (max-width: 900px) { .hsr-form { grid-template-columns: repeat(2, minmax(0, 1fr)); } .hsr-go { grid-column: 1 / -1; } }
        @media (max-width: 480px) {
          .hsr-top { padding: 96px 0 24px; min-height: 0; }
          .hsr-form { grid-template-columns: 1fr; } .hsr-card { padding: 16px; } .hsr-card-head { flex-wrap: wrap; }
          .hsr-fact { padding: 0 8px; } .hsr-fact b { font-size: 22px; }
        }
      `}</style>
      <div className="hsr-top">
        {photo && <img className="hsr-img" src={cdnImg(photo, 1920, 70)} alt="" loading="eager" fetchPriority="high" />}
        <div className="hsr-fade" aria-hidden />
        <div className="hsr-in">
          {place && <p className="hsr-eyebrow">{place}</p>}
          <h1 className="hsr-title">{head}{tail && <> <span className="hsr-tail">{tail}</span></>}</h1>
          {line && <p className="hsr-line">{line}</p>}
          {hasStock ? (
            <form className="hsr-card" onSubmit={go} role="search" aria-label={t("sf.hero.find")}>
              <div className="hsr-card-head">
                <h2 className="hsr-card-title"><Search size={20} /> {t("sf.hero.find")}</h2>
                <Link to={carsBase} className="hsr-all">{t("sf.hero.viewAll")} <ArrowRight size={13} /></Link>
              </div>
              <div className="hsr-form">
                <Select className="hsr-sel" aria-label={t("sf.hero.make")} value={brand} onChange={(e) => { setBrand(e.target.value); setModel(""); }}>
                  <option value="">{t("sf.hero.anyMake")}</option>
                  {brands.map((b) => <option key={b.name} value={b.name}>{b.name} ({b.count})</option>)}
                </Select>
                <Select className="hsr-sel" aria-label={t("sf.hero.model")} value={model} disabled={!brand} onChange={(e) => setModel(e.target.value)}>
                  <option value="">{brand ? t("sf.hero.anyModel") : t("sf.hero.pickMake")}</option>
                  {models.map((m) => <option key={m} value={m}>{m}</option>)}
                </Select>
                <Select className="hsr-sel" aria-label={t("sf.hero.maxPrice")} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)}>
                  <option value="">{t("sf.hero.anyPrice")}</option>
                  {prices.map((p) => <option key={p.value} value={p.value}>{t("sf.hero.upTo", { price: p.label })}</option>)}
                </Select>
                <Select className="hsr-sel" aria-label={t("sf.hero.body")} value={body} onChange={(e) => setBody(e.target.value)}>
                  <option value="">{t("sf.hero.anyType")}</option>
                  {bodies.map((b) => <option key={b.name} value={b.name}>{b.name} ({b.count})</option>)}
                </Select>
                <button type="submit" className="hsr-go"><Search size={18} /> {t("sf.hero.search")}</button>
              </div>
            </form>
          ) : (
            <Link to={carsBase} className="hsr-go" style={{ display: "inline-flex" }}>{t("sf.hero.browse")} <ArrowRight size={16} /></Link>
          )}
        </div>
      </div>
      {facts.length > 0 && (
        <div className="hsr-facts">
          <div className="hsr-facts-in">
            {facts.map((f) => <div key={f.l} className="hsr-fact"><b>{f.n}</b><span>{f.l}</span></div>)}
          </div>
        </div>
      )}
    </section>
  );
}
