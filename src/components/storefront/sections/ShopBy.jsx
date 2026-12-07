// Shop by budget and type (STOREFRONT phase D): the two ways buyers start, as tiles. Every
// budget and body type comes from the dealer's OWN live cars (storefrontStock.js, the same
// options /cars accepts), so no tile lands on an empty page, and each tile says how many cars it
// opens. Hidden while loading and under 2 cars (one car needs no sorting).
// Look (owner, 2026-12-06, "automotive"): a budget tile carries a thin gauge = its share of the
// dealer's cars (a real count); a body-type tile shows one of the dealer's OWN cars of that type
// from the cars already on the page (never a stock photo; none on the page = no photo).
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { PRICE_STEPS } from "@/components/PriceDrumPicker";
import { stockPriceSteps, stockBodyTypes, browseHref } from "../../../utils/storefrontStock";
import { useDealerStock } from "./stockParts";
import { cdnImg } from "../../../utils/img";
import { FadeIn } from "./ui";
import { wrap, accentOf } from "./shared";

const under = (rows, max) => rows.filter((r) => Number(r.selling_price) > 0 && Number(r.selling_price) <= max).length;

export default function ShopBy({ tenant, carsBase, featured, hotDeals }) {
  const rows = useDealerStock(tenant?.id);
  if (!rows || rows.length < 2) return null;
  // Budgets: up to four steps, the last one opening every car.
  const steps = stockPriceSteps(rows, PRICE_STEPS);
  const budgets = (steps.length > 4 ? [...steps.slice(0, 3), steps.at(-1)] : steps)
    .map((s) => ({ ...s, count: under(rows, Number(s.value)) }))
    .filter((s, i, a) => s.count > 0 && (i === 0 || s.count > a[i - 1].count));
  const bodies = stockBodyTypes(rows).slice(0, 6);
  if (budgets.length < 2 && bodies.length < 2) return null;
  const onPage = [...(featured || []), ...(hotDeals || [])];
  const photoOf = (type) => onPage.find((c) => c.body_type === type && c.images?.[0])?.images[0] || null;

  return (
    <section className="sec-pad sfd-plain" style={{ "--sf-accent": accentOf(tenant) }}>
      <style>{`
        /* Tiles share each row evenly, however many there are (no empty slot on a wide screen). */
        .sb-row { display: flex; flex-wrap: wrap; gap: 12px; }
        .sb-row > * { flex: 1 1 200px; }
        .sb-row.bt { margin-top: 12px; }
        .sb-row.bt > * { flex-basis: 150px; }
        @media (max-width: 480px) { .sb-row > * { flex-basis: calc(50% - 6px); } }
        .sb-t { display: flex; flex-direction: column; justify-content: space-between; gap: 14px; min-height: 104px; padding: 18px;
          text-decoration: none; transition: border-color .2s, background .2s; }
        .sb-t:hover { border-color: var(--sf-accent, #DC2626); background: var(--sf-bg2, #141416); }
        .sb-k { font-size: 12px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
        .sb-v { font-size: 22px; font-weight: 800; letter-spacing: -.02em; color: var(--sf-text, #F0F0F0); line-height: 1.1; }
        .sb-n { display: flex; align-items: center; justify-content: space-between; font-size: 13px; color: var(--sf-muted, rgba(255,255,255,0.62)); }
        .sb-g { height: 3px; border-radius: 2px; background: var(--sf-tint, rgba(255,255,255,0.08)); overflow: hidden; margin-top: -4px; }
        .sb-g i { display: block; height: 100%; background: var(--sf-accent, #DC2626); }
        .sb-row.bt .sb-t { min-height: 84px; }
        .sb-row.bt .sb-v { font-size: 17px; }
        .sb-ph { padding: 0; gap: 0; justify-content: flex-start; }
        .sb-ph .sb-img { height: clamp(120px, 14vw, 170px); background: var(--sf-bg2, #141416) center / cover no-repeat; transition: transform .5s cubic-bezier(.2,.7,.2,1); }
        .sb-ph:hover .sb-img { transform: scale(1.04); }
        .sb-ph .sb-cap { display: flex; flex-direction: column; gap: 8px; padding: 14px 16px 16px; position: relative; background: var(--sf-card, #111113); }
        @media (prefers-reduced-motion: reduce) { .sb-ph .sb-img { transition: none; } }
      `}</style>
      <div style={wrap}>
        <FadeIn>
          <div className="sfd-head">
            <p className="sfv-eyebrow">Start here</p>
            <h2 className="sec-title">Shop by budget or type</h2>
          </div>
        </FadeIn>
        {budgets.length >= 2 && (
          <div className="sb-row">
            {budgets.map((b) => (
              <Link key={b.value} className="sfd-card sb-t" to={browseHref(carsBase, { maxPrice: b.value }, rows, PRICE_STEPS)}>
                <span className="sb-k sfd-word">Under</span>
                <span className="sb-v">{b.label}</span>
                <span className="sb-g" aria-hidden><i style={{ width: `${Math.round((b.count / rows.length) * 100)}%` }} /></span>
                <span className="sb-n">{b.count} {b.count === 1 ? "car" : "cars"} <ArrowRight size={15} /></span>
              </Link>
            ))}
          </div>
        )}
        {bodies.length >= 2 && (
          <div className="sb-row bt">
            {bodies.map((b) => {
              const ph = photoOf(b.name);
              const body = (
                <>
                  <span className="sb-v">{b.name}</span>
                  <span className="sb-n">{b.count} {b.count === 1 ? "car" : "cars"} <ArrowRight size={15} /></span>
                </>
              );
              return (
                <Link key={b.name} className={`sfd-card sb-t${ph ? " sb-ph" : ""}`} to={browseHref(carsBase, { bodyType: b.name }, rows, PRICE_STEPS)}>
                  {ph ? (<><span className="sb-img" style={{ backgroundImage: `url("${cdnImg(ph, 600, 70)}")` }} aria-hidden /><span className="sb-cap">{body}</span></>) : body}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
