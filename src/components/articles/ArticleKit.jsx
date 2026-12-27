// ONE page shell + small interactive blocks for the buying-guide articles
// (owner, 2026-12-04: the title area was a thin strip with empty sides). Mockup:
// https://claude.ai/artifact/9UGM58MeY9WTQAKSpbXgpt
//
// Every article keeps its words in its OWN file (consts + JSX) and uses these for the
// frame and the blocks. tools/generate-article-pages.mjs renders an article for crawlers
// with every import turned into nothing, so each name exported here has a plain-HTML
// stand-in THERE (`STANDINS`). A new block = a new stand-in, or crawlers lose its text.
//
// Nothing here invents a fact: the numbers come from the article's own consts or from
// useLiveCars (rows in public_car_listings). A block with no data hides itself.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Helmet } from 'react-helmet';
import { Link } from 'react-router-dom';
import MarketplaceHeader from '../MarketplaceHeader';
import MarketplaceFooter from '../MarketplaceFooter';
import { SITE_URL } from '../../config/site';
import useLiveCars from './useLiveCars';

const KitCtx = createContext(null);
export const useKit = () => useContext(KitCtx) || { calc: null, setCalc() {}, markCalc() {} };

const CSS = `
.ak-page{font-family:'Outfit',sans-serif;background:#F7F6F2;color:#111827;min-height:100vh}
.ak-prog{position:fixed;top:0;left:0;height:3px;background:#0f1115;z-index:101;width:100%;transform-origin:0 50%}
.ak-band{background:linear-gradient(180deg,#fff 0%,#FAF9F6 60%,#F7F6F2 100%) no-repeat;background-size:100% 640px}
.ak-wrap{max-width:1220px;margin:0 auto;padding:32px clamp(16px,3vw,40px) 80px;display:flex;flex-wrap:wrap;gap:56px;align-items:flex-start}
.ak-main{flex:999 1 560px;min-width:0;max-width:780px}
.ak-aside{flex:1 1 300px;min-width:280px;max-width:340px;position:sticky;top:94px;padding-top:48px;display:flex;flex-direction:column;gap:16px}
.ak-crumb{display:flex;flex-wrap:wrap;gap:8px;font-size:13px;color:#6b7280;margin-bottom:26px}
.ak-crumb a{color:#6b7280;text-decoration:none}
.ak-eyebrow{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#6b7280}
.ak-h1{font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:clamp(46px,9vw,92px);line-height:.93;letter-spacing:.02em;text-transform:uppercase;color:#0f1115;margin:0 0 24px}
.ak-h1 span{color:#dc2626}
.ak-card{background:#fff;border:1px solid rgba(0,0,0,.06);border-radius:16px;box-shadow:0 1px 2px rgba(15,17,21,.04)}
.ak-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:16px}
.ak-stat{padding:16px 18px}
.ak-stat b{display:block;font-family:'Bebas Neue',sans-serif;font-weight:400;font-size:clamp(38px,6vw,52px);line-height:1;color:#0f1115}
.ak-stat b.hot{color:#dc2626}
.ak-stat span{display:block;font-size:13px;line-height:1.35;color:#374151;margin-top:4px}
.ak-sum{padding:22px 26px}
.ak-sum div{font-size:16px;line-height:1.55;color:#374151}
.ak-sum div+div{margin-top:10px}
.ak-sum strong,.ak-p strong{color:#111827}
.ak-meta{display:flex;flex-wrap:wrap;gap:8px 22px;font-size:13px;color:#4b5563;margin-top:18px}
.ak-btn{min-height:44px;padding:0 18px;border-radius:12px;border:1px solid rgba(0,0,0,.12);background:#fff;font:600 14px 'Outfit',sans-serif;color:#111827;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}
.ak-key{border:0;color:#fff;font:700 14px 'Outfit',sans-serif;background:linear-gradient(180deg,#ef4444,#dc2626);box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 3px 0 #a31515,0 8px 14px rgba(220,38,38,.22);transition:transform .08s,box-shadow .08s;min-height:48px;border-radius:12px;display:flex;align-items:center;justify-content:center;text-align:center;text-decoration:none;padding:0 16px;cursor:pointer}
.ak-key:active{transform:translateY(2px);box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 1px 0 #a31515}
.ak-lift{transition:transform .15s,box-shadow .15s}
.ak-lift:hover{transform:translateY(-3px);box-shadow:0 10px 24px rgba(15,17,21,.10)}
.ak-body{margin-top:56px;display:flex;flex-direction:column;gap:56px}
.ak-sec{scroll-margin-top:96px}
.ak-sech{display:flex;align-items:baseline;gap:14px;margin-bottom:14px}
.ak-num{font-family:'Bebas Neue',sans-serif;font-size:44px;line-height:1;color:#dc2626}
.ak-h2{font-size:28px;font-weight:700;margin:0;color:#111827;line-height:1.2}
.ak-p{font-size:17px;line-height:1.75;color:#374151;margin:0 0 16px}
.ak-chip{min-height:44px;padding:0 16px;border-radius:10px;font:600 14px 'Outfit',sans-serif;border:1px solid rgba(0,0,0,.12);background:#fff;color:#111827;cursor:pointer}
.ak-chip[aria-pressed=true]{background:#0f1115;border-color:#0f1115;color:#fff}
.ak-term{border-radius:99px;border-style:dashed}
.ak-def{margin-top:12px;padding:16px 20px;font-size:15px;line-height:1.6;color:#374151}
.ak-tablebox{overflow-x:auto}
.ak-table{width:100%;border-collapse:collapse;font-size:15px}
.ak-table th,.ak-table td{padding:15px 18px;text-align:left;border-top:1px solid rgba(0,0,0,.05);vertical-align:top}
.ak-table thead th{border-top:0;background:#F0EEE8;color:#111827;font-weight:600}
.ak-table tbody th{font-weight:400;color:#4b5563}
.ak-table .dim{color:#9ca3af}
.ak-table .on{background:#F7F6F2;font-weight:600;color:#111827}
.ak-check{display:flex;gap:14px;align-items:center;min-height:52px;width:100%;padding:8px 14px;border-radius:12px;border:1px solid rgba(0,0,0,.06);background:#fff;color:#111827;font:400 15px/1.4 'Outfit',sans-serif;text-align:left;cursor:pointer}
.ak-check[aria-pressed=true]{background:#F7F6F2;color:#6b7280}
.ak-box{flex:none;width:24px;height:24px;border-radius:7px;border:2px solid #9ca3af;background:#fff;color:#fff;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:800}
.ak-check[aria-pressed=true] .ak-box{background:#0f1115;border-color:#0f1115}
.ak-faq{overflow:hidden}
.ak-faq summary{min-height:56px;padding:0 22px;display:flex;justify-content:space-between;align-items:center;gap:16px;font-size:16px;font-weight:600;cursor:pointer;list-style:none}
.ak-faq summary::-webkit-details-marker{display:none}
.ak-faq summary::after{content:'+';font-size:22px;color:#4b5563}
.ak-faq[open] summary::after{content:'\\2212'}
.ak-faq .a{padding:0 22px 20px;font-size:15px;line-height:1.7;color:#374151}
.ak-toc a{display:block;padding:10px 12px;border-radius:8px;font-size:14px;font-weight:500;color:#374151;text-decoration:none}
.ak-toc a[aria-current=true]{background:#0f1115;color:#fff}
.ak-mtoc{margin-top:18px;overflow:hidden}
.ak-mtoc summary{min-height:48px;padding:0 16px;display:flex;align-items:center;justify-content:space-between;font-size:14px;font-weight:600;cursor:pointer;list-style:none}
.ak-mtoc summary::-webkit-details-marker{display:none}
.ak-mtoc nav{padding:0 8px 8px}
@media (max-width:959px){.ak-aside{display:none}.ak-wrap{padding-top:20px}.ak-sec{scroll-margin-top:84px}}
@media (min-width:960px){.ak-mtoc{display:none}}
@media (prefers-reduced-motion:reduce){.ak-lift,.ak-key{transition:none}}
`;

function useReadProgress(ref) {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight * 0.6;
      setPct(total > 0 ? Math.min(1, Math.max(0, (window.innerHeight * 0.3 - r.top) / total)) : 0);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); if (raf) cancelAnimationFrame(raf); };
  }, [ref]);
  return pct;
}

// The contents entry for whichever section is under the header. Falls back to the first.
function useActiveSection(ids) {
  const [active, setActive] = useState(ids[0] || null);
  const key = ids.join('|');
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const seen = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => seen.set(e.target.id, e.isIntersecting));
      const first = ids.find((id) => seen.get(id));
      if (first) setActive(first);
    }, { rootMargin: '-96px 0px -60% 0px' });
    ids.forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return active;
}

const fmtDate = (d) => new Date(d).toLocaleDateString('ms-MY', { day: 'numeric', month: 'long', year: 'numeric' });

export function ArticlePage({ article, jsonLd, summary = [], stats = [], liveStat = null, toc = [], condition = 'recon', children }) {
  const live = useLiveCars(condition);
  const [calc, setCalc] = useState(null);
  const [hasCalc, setHasCalc] = useState(false);
  const markCalc = useCallback((v) => { setHasCalc(v); if (!v) setCalc(null); }, []);
  const ref = useRef(null);
  const pct = useReadProgress(ref);
  const items = toc.filter((t) => !t.needsCalc || hasCalc);
  const active = useActiveSection(items.map((t) => t.id));
  const url = `${SITE_URL}/articles/${article.slug}`;
  const ctx = useMemo(() => ({ calc, setCalc, markCalc }), [calc, markCalc]);
  const tiles = [
    ...(liveStat && live.count > 0 ? [{ value: String(live.count), label: liveStat.label, hot: true }] : []),
    ...stats,
  ];
  const share = () => {
    if (navigator.share) navigator.share({ title: article.title, url }).catch(() => {});
    else window.open(`https://wa.me/?text=${encodeURIComponent(`${article.title} ${url}`)}`, '_blank', 'noopener,noreferrer');
  };
  const tocLinks = items.map((t) => (
    <a key={t.id} href={`#${t.id}`} aria-current={active === t.id ? 'true' : undefined}>{t.label}</a>
  ));

  return (
    <KitCtx.Provider value={ctx}>
      <Helmet>
        <title>{article.title} · Drevo</title>
        <meta name="description" content={article.description} />
        <meta property="og:title" content={article.title} />
        <meta property="og:description" content={article.description} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={url} />
        <meta property="article:published_time" content={article.datePublished} />
        <meta property="article:modified_time" content={article.dateModified} />
        <link rel="canonical" href={url} />
        {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
      </Helmet>
      <style>{CSS}</style>
      <div className="ak-page">
        <div className="ak-prog" style={{ transform: `scaleX(${pct})` }} aria-hidden="true" />
        <MarketplaceHeader />
        <div className="ak-band" ref={ref}>
          <div className="ak-wrap">
            <main className="ak-main">
              <nav className="ak-crumb" aria-label="Breadcrumb">
                <Link to="/">Laman utama</Link><span>/</span><Link to="/articles">Panduan</Link><span>/</span>
                <span style={{ color: '#111827', fontWeight: 500 }}>{article.crumb}</span>
              </nav>
              <header>
                <div style={{ display: 'flex', gap: 14, marginBottom: 16, flexWrap: 'wrap' }}>
                  <span className="ak-eyebrow" style={{ color: '#dc2626' }}>{article.eyebrow}</span>
                  <span className="ak-eyebrow">{article.readMins} minit bacaan</span>
                </div>
                <h1 className="ak-h1">{article.h1[0]}<br /><span>{article.h1[1]}</span></h1>
                {tiles.length > 0 && (
                  <div className="ak-stats">
                    {tiles.map((s) => (
                      <div key={s.label} className="ak-card ak-stat"><b className={s.hot ? 'hot' : undefined}>{s.value}</b><span>{s.label}</span></div>
                    ))}
                  </div>
                )}
                <div className="ak-card ak-sum">
                  <div className="ak-eyebrow" style={{ marginBottom: 12 }}>Ringkasnya</div>
                  {summary.map((s) => (<div key={s.lead}><strong>{s.lead}</strong> {s.text}</div>))}
                </div>
                <div className="ak-meta">
                  <span>Diterbit {fmtDate(article.datePublished)}</span>
                  <span>Dikemas kini {fmtDate(article.dateModified)}</span>
                  <span>Drevo Malaysia</span>
                  <span>Ditulis oleh AI</span>
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
                  <button type="button" className="ak-btn" onClick={share}>Kongsi</button>
                </div>
                {items.length > 1 && (
                  <details className="ak-card ak-mtoc"><summary>Dalam artikel ini</summary><nav className="ak-toc" aria-label="Dalam artikel ini">{tocLinks}</nav></details>
                )}
              </header>
              <div className="ak-body">{children}</div>
            </main>
            <aside className="ak-aside" aria-label="Alat bantu">
              {items.length > 1 && (
                <div className="ak-card" style={{ padding: 22 }}>
                  <div className="ak-eyebrow" style={{ marginBottom: 12 }}>Dalam artikel ini</div>
                  <nav className="ak-toc" aria-label="Dalam artikel ini" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>{tocLinks}</nav>
                </div>
              )}
              <div className="ak-card" style={{ padding: 22 }}>
                {calc ? (
                  <>
                    <div className="ak-eyebrow">Pilihan anda sekarang</div>
                    <div style={{ fontSize: 15, fontWeight: 700, margin: '6px 0 2px' }}>{calc.name}</div>
                    <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 44, lineHeight: 1.05, color: '#dc2626' }}>RM {calc.monthlyFmt}<span style={{ fontFamily: 'Outfit,sans-serif', fontSize: 16, color: '#4b5563' }}>/bulan</span></div>
                    <div style={{ fontSize: 12, color: '#6b7280', margin: '4px 0 16px' }}>{calc.note}</div>
                  </>
                ) : (
                  <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 14 }}>Mahu lihat kereta sebenar?</div>
                )}
                <Link className="ak-key" to={`/showroom?condition=${condition}`}>
                  {live.count > 0 && liveStat ? `Lihat ${live.count} ${liveStat.noun} di showroom` : 'Lihat di showroom'}
                </Link>
                <Link to="/find-me" style={{ display: 'block', paddingTop: 14, fontSize: 14, fontWeight: 600, color: '#111827' }}>Atau namakan kereta anda</Link>
              </div>
            </aside>
          </div>
        </div>
        <MarketplaceFooter />
      </div>
    </KitCtx.Provider>
  );
}

export function Section({ id, n, title, children }) {
  return (
    <section id={id} className="ak-sec">
      <div className="ak-sech">{n ? <span className="ak-num">{n}</span> : null}<h2 className="ak-h2">{title}</h2></div>
      {children}
    </section>
  );
}

// Tap a word, see what it means. `items` = [{ label, text }].
export function Terms({ items }) {
  const [open, setOpen] = useState(-1);
  return (
    <div>
      <div className="ak-eyebrow" style={{ marginBottom: 10 }}>Ketik istilah untuk maksudnya</div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {items.map((t, i) => (
          <button key={t.label} type="button" className="ak-chip ak-term" aria-pressed={open === i} onClick={() => setOpen(open === i ? -1 : i)}>{t.label}</button>
        ))}
      </div>
      {open >= 0 && <div className="ak-card ak-def"><strong style={{ color: '#111827' }}>{items[open].label}:</strong> {items[open].text}</div>}
    </div>
  );
}

// heads = [aspect, A, B]; rows = [[aspect, a, b]]. The switch only highlights a column.
export function CompareTable({ heads, rows, labels }) {
  const [view, setView] = useState('both');
  const opts = [['both', labels[0]], ['a', labels[1]], ['b', labels[2]]];
  const cls = (side) => (view === 'both' ? '' : view === side ? 'on' : 'dim');
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        {opts.map(([k, l]) => (<button key={k} type="button" className="ak-chip" aria-pressed={view === k} onClick={() => setView(k)}>{l}</button>))}
      </div>
      <div className="ak-card ak-tablebox">
        <table className="ak-table">
          <thead><tr><th scope="col">{heads[0]}</th><th scope="col">{heads[1]}</th><th scope="col">{heads[2]}</th></tr></thead>
          <tbody>{rows.map((r) => (<tr key={r[0]}><th scope="row">{r[0]}</th><td className={cls('a')}>{r[1]}</td><td className={cls('b')}>{r[2]}</td></tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}

// A list the reader ticks off. Kept in this tab only: nothing is stored or sent.
export function Checklist({ eyebrow, title, items }) {
  const [done, setDone] = useState(() => items.map(() => false));
  const n = done.filter(Boolean).length;
  return (
    <div className="ak-card" style={{ padding: '26px 28px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
        <div className="ak-eyebrow">{eyebrow}</div><div style={{ fontSize: 14, fontWeight: 700 }}>{n} / {items.length}</div>
      </div>
      <h3 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 14px' }}>{title}</h3>
      <div style={{ height: 6, borderRadius: 99, background: '#EDEAE3', marginBottom: 16 }}><div style={{ height: 6, borderRadius: 99, background: '#dc2626', width: `${(n / items.length) * 100}%`, transition: 'width .2s' }} /></div>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {items.map((t, i) => (
          <li key={t}>
            <button type="button" className="ak-check" aria-pressed={done[i]} onClick={() => setDone((d) => d.map((v, j) => (j === i ? !v : v)))}>
              <span className="ak-box" aria-hidden="true">{done[i] ? '✓' : ''}</span><span>{t}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Native <details>: works with no script and is read by assistive tech as is.
export function Faq({ items }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {items.map((f) => (
        <details key={f.q} className="ak-card ak-faq"><summary>{f.q}</summary><div className="a">{f.a}</div></details>
      ))}
    </div>
  );
}
