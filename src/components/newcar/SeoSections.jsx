import React from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { rm, newModelPath } from "../../utils/newCars";

// NEWCAR-SEO: the price list, spec comparison and questions under the advisors on a search-ready
// model page. Words and figures come from utils/newCarSeo.seoContent, the same as the crawler page.
export default function SeoSections({ content: c, brand, related }) {
  return (
    <section className="ncm-seo">
      <p className="ncm-seo-intro">{c.intro}</p>

      <h2 className="ncm-h2">{c.priceH}</h2>
      <div className="ncm-card ncm-scroll">
        <table>
          <thead>
            <tr><th>{c.cols.variant}</th><th>{c.cols.pen}</th><th>{c.cols.east}</th><th>{c.cols.mo(7)}</th><th>{c.cols.mo(9)}</th></tr>
          </thead>
          <tbody>
            {c.priceRows.map((p) => (
              <tr key={p.variant}>
                <th>{p.variant}</th>
                <td><b>{p.pen ? rm(p.pen) : c.ask}</b></td>
                <td>{p.east ? rm(p.east) : c.ask}</td>
                {p.monthly.map((m, i) => <td key={i}>{m ? rm(m) : "-"}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="ncm-note">{c.priceNote}</p>

      {c.promos.length > 0 && (
        <>
          <h2 className="ncm-h2">{c.promoH}</h2>
          <div className="ncm-card ncm-pad">{c.promos.map((p) => <p key={p}>{p}</p>)}</div>
        </>
      )}

      <h2 className="ncm-h2">{c.compareH}</h2>
      <div className="ncm-card ncm-scroll">
        <table>
          <thead><tr><th />{c.variantNames.map((v) => <th key={v}>{v}</th>)}</tr></thead>
          <tbody>
            {c.compare.map((r) => (
              <tr key={r.label}><th>{r.label}</th>{r.values.map((v, i) => <td key={i}>{v}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="ncm-h2">{c.sizeH}</h2>
      <dl className="ncm-card ncm-size">
        {c.size.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
      </dl>
      <p className="ncm-note">{c.sizeNote}</p>

      <h2 className="ncm-h2">{c.faqH}</h2>
      <div className="ncm-card ncm-faq">
        {c.faqs.map((f, i) => (
          <details key={f.q} open={i === 0}>
            <summary><h3>{f.q}</h3><ChevronDown size={18} aria-hidden="true" /></summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>

      {related.length > 0 && (
        <p className="ncm-rel">
          {c.relatedH}: {related.map((m) => <Link key={m} to={newModelPath(brand, m)}>{brand} {m}</Link>)}
        </p>
      )}
      <p className="ncm-note">
        {c.sourcesH}: {c.sources.map((s, i) => <React.Fragment key={s.url}>{i > 0 && ", "}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a></React.Fragment>)}
      </p>
      <p className="ncm-note"><Link to={c.otherLang.href}>{c.otherLang.label}</Link></p>
      <style>{CSS}</style>
    </section>
  );
}

const CSS = `
  .ncm-seo { grid-area: seo; min-width: 0; }
  .ncm-seo .ncm-h2 { margin-top: 24px; }
  .ncm-seo-intro { margin: 0; font-size: 14.5px; line-height: 1.65; color: #374151; }
  .ncm-scroll { overflow-x: auto; }
  .ncm-scroll table { width: 100%; border-collapse: collapse; font-size: 13.5px; font-variant-numeric: tabular-nums; }
  .ncm-scroll th, .ncm-scroll td { padding: 11px 12px; text-align: left; white-space: nowrap; }
  .ncm-scroll thead th { font-size: 12px; font-weight: 700; color: #6b7280; }
  .ncm-scroll tbody th { font-weight: 700; position: sticky; left: 0; background: #fff; }
  .ncm-scroll tbody tr + tr > * { border-top: 1px solid rgba(15,23,42,.07); }
  .ncm-pad { padding: 4px 16px; font-size: 14px; line-height: 1.55; }
  .ncm-size { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; padding: 6px 16px; column-gap: 24px; }
  .ncm-size div { display: flex; justify-content: space-between; gap: 8px; padding: 9px 0; font-size: 13.5px; }
  .ncm-size dt { color: #6b7280; } .ncm-size dd { margin: 0; font-weight: 700; }
  .ncm-faq { padding: 2px 16px; }
  .ncm-faq details + details { border-top: 1px solid rgba(15,23,42,.07); }
  .ncm-faq summary { list-style: none; cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 13px 0; }
  .ncm-faq summary::-webkit-details-marker { display: none; }
  .ncm-faq h3 { margin: 0; font-size: 14px; font-weight: 700; line-height: 1.4; }
  .ncm-faq svg { flex-shrink: 0; transition: transform .2s; }
  .ncm-faq details[open] svg { transform: rotate(180deg); }
  .ncm-faq p { margin: 0 0 13px; font-size: 13.5px; line-height: 1.65; color: #374151; }
  .ncm-rel { margin-top: 18px; font-size: 13.5px; color: #6b7280; display: flex; flex-wrap: wrap; gap: 6px 14px; }
  .ncm-seo a { color: #111827; font-weight: 700; text-underline-offset: 3px; }
`;
