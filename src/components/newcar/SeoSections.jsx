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

      {c.compare.length > 0 && <>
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
      {c.compareNote && <p className="ncm-note">{c.compareNote}</p>}
      </>}

      {c.size.length > 0 && <>
      <h2 className="ncm-h2">{c.sizeH}</h2>
      <dl className="ncm-card ncm-size">
        {c.size.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}
      </dl>
      <p className="ncm-note">{c.sizeNote}</p>
      </>}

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
    </section>
  );
}
