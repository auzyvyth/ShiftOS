import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MessageSquareText, X, ArrowLeft } from 'lucide-react';
import { supabase, publicClient } from '../../supabaseClient';
import { withTimeout } from '../../config/marketplaceConfig';
import { trackEvent } from '../../utils/analytics';
import { cleanSearchText } from '../../utils/searchTracking';
import { valLabel } from '../../utils/valLabel';
import { ShowroomCardSkeleton } from '../ShowroomCard';
import {
  parseAsk, runAsk, termsOf, buildVocab, indexRow, INDEX_FIELDS,
} from '../../utils/askCar';

// "Ask for a car" (IDEA-55, owner 2026-12-05): a sentence in, real listings out. No AI and no
// server work beyond two reads: a lean index of the live stock (once per visit, kept 5 min) and
// the full cards of the cars on screen. The reading + matching is `src/utils/askCar.js`
// (`npm run test:askcar`). It only SELECTS cars; it never writes words about one.
// Marketplace /showroom only, shown as `?ask=`; the normal grid and filters hide while it is on.

const LIVE = ['available', 'reserved'];
const INDEX_TTL = 5 * 60 * 1000;
const PAGE = 24;

let indexCache = null;      // { at, rows, vocab }
let indexInflight = null;
function loadIndex() {
  if (indexCache && Date.now() - indexCache.at < INDEX_TTL) return Promise.resolve(indexCache);
  if (indexInflight) return indexInflight;
  indexInflight = withTimeout(
    publicClient.from('public_car_listings').select(INDEX_FIELDS)
      .in('status', LIVE).eq('is_model_card', false)
      .order('created_at', { ascending: false }).limit(1500),
  ).then(({ data, error }) => {
    if (error) throw error;
    const rows = (data || []).map(indexRow);
    indexCache = { at: Date.now(), rows, vocab: buildVocab(rows) };
    return indexCache;
  }).finally(() => { indexInflight = null; });
  return indexInflight;
}

// Which cars mention a word in their options / features / specs (a feature such as "sunroof").
// null = the read failed: the word then stays a strict filter instead of being dropped as "nobody has it".
const termCache = new Map();
async function loadTermIds(term) {
  if (termCache.has(term)) return termCache.get(term);
  const s = term.replace(/[^a-z0-9 \-]/g, '').trim().slice(0, 24);
  if (!s) { const none = new Set(); termCache.set(term, none); return none; }
  try {
    const { data, error } = await withTimeout(
      publicClient.from('public_car_listings').select('id')
        .in('status', LIVE).eq('is_model_card', false)
        .or(`options.ilike.%${s}%,features.ilike.%${s}%,specs.ilike.%${s}%,variant.ilike.%${s}%`)
        .limit(1500),
    );
    if (error) return null;
    const ids = new Set((data || []).map((r) => r.id));
    termCache.set(term, ids);
    return ids;
  } catch { return null; }
}

const seenAsk = new Set();   // one search_run per distinct sentence per visit

function chipLabel(c, t) {
  const n = (v) => Number(v).toLocaleString('en-MY');
  switch (c.kind) {
    case 'seats': return c.exact != null ? t('lst.ask.c.seatsExact', { n: c.exact }) : t('lst.ask.c.seatsMin', { n: c.min });
    case 'hp': return c.max != null ? t('lst.ask.c.hpMax', { n: c.max }) : t('lst.ask.c.hpMin', { n: c.min });
    case 'cc': return t('lst.ask.c.cc', { v: c.label });
    case 'price':
      if (c.monthly) return t('lst.ask.c.monthly', { m: n(c.monthly), max: n(c.max) });
      if (c.min != null && c.max != null) return t('lst.ask.c.priceRange', { a: n(c.min), b: n(c.max) });
      return c.max != null ? t('lst.ask.c.priceMax', { n: n(c.max) }) : t('lst.ask.c.priceMin', { n: n(c.min) });
    case 'mileage': return t('lst.ask.c.km', { n: n(c.max) });
    case 'year':
      if (c.min != null && c.max != null) return c.min === c.max ? String(c.min) : t('lst.ask.c.yearRange', { a: c.min, b: c.max });
      return c.min != null ? t('lst.ask.c.yearMin', { y: c.min }) : t('lst.ask.c.yearMax', { y: c.max });
    case 'colour': return c.values.join(' / ');
    case 'body': return c.values.map((v) => valLabel('body', v)).join(' / ');
    case 'fuel': return c.values.length > 1 ? 'Hybrid' : c.values[0];
    case 'tx': return c.value === 'Auto' ? t('lst.ask.c.auto') : 'Manual';
    case 'state': case 'brand': return c.value;
    case 'model': return `${c.brand} ${c.model}`;
    case 'condition': return c.value === 'recon' ? t('lst.ask.c.recon') : t('lst.ask.c.used');
    case 'owners': return t('lst.ask.c.owner');
    case 'hot': return t('lst.hotDeals');
    case 'term': return `"${c.value}"`;
    default: return c.label;
  }
}

export default function AskCar({ ask, setAsk, T, dark, cardFields, dealerJoin, gridClass, big, renderCard }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(ask);
  const [index, setIndex] = useState(indexCache);
  const [status, setStatus] = useState('idle');          // idle | loading | error
  const [skip, setSkip] = useState([]);
  const [termIds, setTermIds] = useState(() => new Map());
  const [shown, setShown] = useState(PAGE);
  const [shownMaybe, setShownMaybe] = useState(PAGE / 2);
  const [cards, setCards] = useState(() => new Map());
  const inputRef = useRef(null);

  useEffect(() => { setDraft(ask); setSkip([]); setShown(PAGE); setShownMaybe(PAGE / 2); }, [ask]);

  // The index loads on first use (focus or a sentence in the address), never on plain page views.
  const ensureIndex = () => {
    if (index || status === 'loading') return;
    setStatus('loading');
    loadIndex().then((ix) => { setIndex(ix); setStatus('idle'); }).catch(() => setStatus('error'));
  };
  useEffect(() => { if (ask) ensureIndex(); }, [ask]); // eslint-disable-line

  const parsed = useMemo(() => (index && ask ? parseAsk(ask, index.vocab) : null), [index, ask]);

  // Words that need the database (features): fetch which cars mention each, once.
  useEffect(() => {
    if (!parsed) return undefined;
    let alive = true;
    const need = termsOf(parsed).filter((w) => !termIds.has(w));
    need.forEach((w) => {
      loadTermIds(w).then((ids) => {
        if (!alive || !ids) return;
        setTermIds((prev) => { const next = new Map(prev); next.set(w, ids); return next; });
      });
    });
    return () => { alive = false; };
  }, [parsed]); // eslint-disable-line

  const result = useMemo(() => (parsed ? runAsk(parsed, index.rows, { skip, termIds }) : null), [parsed, index, skip, termIds]);

  // One search_run per distinct sentence: what buyers ask for, and how many cars it found.
  useEffect(() => {
    if (!result || !parsed) return;
    const key = `${ask}|${skip.join(',')}`;
    if (seenAsk.has(key)) return;
    seenAsk.add(key);
    trackEvent(supabase, 'search_run', { metadata: {
      surface: 'ask', q: cleanSearchText(ask), filters: result.constraints.map((c) => c.kind).sort(),
      results: result.matches.length + result.maybes.length, sort: parsed.sort || 'newest',
    } });
  }, [result]); // eslint-disable-line

  // The full cards for the cars on screen (the index has no photos).
  const wantIds = useMemo(() => {
    if (!result) return [];
    return [...result.matches.slice(0, shown).map((r) => r.id), ...result.maybes.slice(0, shownMaybe).map((m) => m.row.id)];
  }, [result, shown, shownMaybe]);
  useEffect(() => {
    const missing = wantIds.filter((id) => !cards.has(id));
    if (!missing.length) return undefined;
    let alive = true;
    withTimeout(
      publicClient.from('public_car_listings').select(`${cardFields}, ${dealerJoin}`).in('id', missing),
    ).then(({ data }) => {
      if (!alive || !data) return;
      setCards((prev) => { const next = new Map(prev); data.forEach((c) => next.set(c.id, c)); return next; });
    }).catch(() => {});
    return () => { alive = false; };
  }, [wantIds]); // eslint-disable-line

  const submit = (e) => {
    e?.preventDefault();
    const text = draft.trim().slice(0, 200);
    if (!text) { if (ask) setAsk(''); return; }
    setAsk(text);
    inputRef.current?.blur();
  };

  const examples = [t('lst.ask.eg1'), t('lst.ask.eg2'), t('lst.ask.eg3')];
  const chipBase = { display: 'inline-flex', alignItems: 'center', gap: '2px', background: T.field, color: T.text, fontSize: '12.5px', fontWeight: 600, borderRadius: '999px', fontFamily: 'inherit' };
  const missingWords = (m) => m.missing.map((k) => t(`lst.ask.m.${k}`)).join(', ');

  const empty = result && result.matches.length === 0;
  const anyChips = parsed && (result.constraints.length > 0 || skip.length > 0);

  return (
    <section aria-label={t('lst.ask.title')} style={{ maxWidth: '1380px', margin: '0 auto', padding: '12px 16px 0' }}>
      <form onSubmit={submit} role="search" style={{ display: 'flex', alignItems: 'center', gap: '8px', background: T.ctl, boxShadow: `0 0 0 1px ${T.ctlLine}`, borderRadius: '14px', padding: '4px 4px 4px 12px' }}>
        <MessageSquareText size={17} style={{ color: T.textMuted, flexShrink: 0 }} aria-hidden />
        <input
          ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} onFocus={ensureIndex}
          maxLength={200} enterKeyHint="search" autoComplete="off" spellCheck={false}
          aria-label={t('lst.ask.title')} placeholder={t('lst.ask.ph')}
          style={{ flex: 1, minWidth: 0, height: '42px', border: 'none', outline: 'none', background: 'transparent', color: T.text, fontSize: '16px', fontFamily: 'inherit' }}
        />
        <button type="submit" disabled={status === 'loading'}
          style={{ flexShrink: 0, height: '40px', padding: '0 18px', borderRadius: '11px', border: 'none', background: T.ink, color: T.inkText, fontSize: '14px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', opacity: status === 'loading' ? 0.6 : 1 }}>
          {t('lst.ask.go')}
        </button>
      </form>

      {!ask && (
        <div className="cl-chips-scroll" style={{ display: 'flex', gap: '6px', overflowX: 'auto', padding: '8px 2px 2px', scrollbarWidth: 'none' }}>
          {examples.map((ex) => (
            <button key={ex} type="button" onClick={() => { setDraft(ex); setAsk(ex); }}
              style={{ ...chipBase, flexShrink: 0, border: 'none', cursor: 'pointer', minHeight: '32px', padding: '0 12px', whiteSpace: 'nowrap' }}>
              {ex}
            </button>
          ))}
        </div>
      )}

      {ask && (
        <div style={{ paddingTop: '12px', paddingBottom: '80px' }}>
          <button type="button" onClick={() => setAsk('')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', color: T.textMuted, fontSize: '13px', fontWeight: 700, cursor: 'pointer', padding: '6px 0', minHeight: '36px', fontFamily: 'inherit' }}>
            <ArrowLeft size={14} /> {t('lst.ask.back')}
          </button>

          {status === 'error' && (
            <div style={{ padding: '40px 0', textAlign: 'center' }}>
              <p style={{ color: T.text, fontWeight: 700, margin: '0 0 12px' }}>{t('lst.ask.error')}</p>
              <button type="button" onClick={() => { setStatus('idle'); ensureIndex(); }}
                style={{ background: T.ink, color: T.inkText, border: 'none', borderRadius: '10px', padding: '10px 20px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>{t('lst.ask.retry')}</button>
            </div>
          )}
          {status === 'loading' && !parsed && (
            <p aria-live="polite" style={{ color: T.textMuted, fontSize: '14px', margin: '16px 0' }}>{t('lst.ask.loading')}</p>
          )}

          {parsed && result && (
            <>
              {/* What it understood: each is a filter the buyer can remove. */}
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px', margin: '4px 0 10px' }}>
                {anyChips && <span style={{ fontSize: '12px', fontWeight: 700, color: T.textMuted }}>{t('lst.ask.understood')}</span>}
                {parsed.constraints.filter((c) => !skip.includes(c.id)).map((c) => (
                  <span key={c.id} style={{ ...chipBase, padding: '0 4px 0 11px', boxShadow: `0 0 0 1px ${T.ctlLine}`, background: T.ctl }}>
                    {chipLabel(c, t)}
                    <button type="button" onClick={() => setSkip((s) => [...s, c.id])} aria-label={t('lst.ask.remove', { label: chipLabel(c, t) })}
                      style={{ background: 'none', border: 'none', color: T.textMuted, cursor: 'pointer', padding: '8px 7px', display: 'inline-flex' }}><X size={12} /></button>
                  </span>
                ))}
                {skip.length > 0 && (
                  <button type="button" onClick={() => setSkip([])}
                    style={{ background: 'none', border: 'none', color: T.textMuted, fontSize: '12px', fontWeight: 700, cursor: 'pointer', minHeight: '30px', fontFamily: 'inherit' }}>{t('lst.ask.restore')}</button>
                )}
              </div>
              {(parsed.ignored.length > 0 || result.dropped.length > 0) && (
                <p style={{ margin: '0 0 10px', fontSize: '12.5px', color: T.textMuted }}>
                  {parsed.ignored.length > 0 && <span>{t('lst.ask.ignored', { words: parsed.ignored.join(', ') })} </span>}
                  {result.dropped.length > 0 && <span>{t('lst.ask.dropped', { words: result.dropped.map((w) => `"${w}"`).join(', ') })}</span>}
                </p>
              )}
              {parsed.newHint && (
                <p style={{ margin: '0 0 10px', fontSize: '13px', color: T.text }}>
                  {t('lst.ask.newHint')} <Link to="/" style={{ color: T.text, fontWeight: 700 }}>{t('lst.ask.newLink')}</Link>
                </p>
              )}

              <p style={{ margin: '0 0 10px', fontSize: '17px', fontWeight: 800, color: T.text, letterSpacing: '-0.01em' }}>
                {t('lst.ask.count', { count: result.matches.length })}
              </p>

              {empty && (
                <div style={{ padding: '28px 0 8px' }}>
                  <p style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 700, color: T.text }}>{t('lst.ask.none')}</p>
                  {result.relax.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '12.5px', color: T.textMuted, fontWeight: 600 }}>{t('lst.ask.tryWithout')}</span>
                      {result.relax.filter((x) => x.count > 0).sort((a, b) => b.count - a.count).map((x) => {
                        const c = parsed.constraints.find((k) => k.id === x.id);
                        return (
                          <button key={x.id} type="button" onClick={() => setSkip((s) => [...s, x.id])}
                            style={{ ...chipBase, border: 'none', cursor: 'pointer', minHeight: '34px', padding: '0 12px', boxShadow: `0 0 0 1px ${T.ctlLine}`, background: T.ctl }}>
                            {chipLabel(c, t)} <span style={{ color: T.textMuted, fontWeight: 700, marginLeft: '6px' }}>{x.count}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {result.matches.length > 0 && (
                <div className={gridClass}>
                  {result.matches.slice(0, shown).map((r, i) => (cards.has(r.id)
                    ? renderCard(cards.get(r.id), i)
                    : <ShowroomCardSkeleton key={r.id} dark={dark} big={big} />))}
                </div>
              )}
              {result.matches.length > shown && (
                <div style={{ textAlign: 'center', padding: '18px 0' }}>
                  <button type="button" onClick={() => setShown((n) => n + PAGE)}
                    style={{ background: T.ctl, boxShadow: `0 0 0 1px ${T.ctlLine}`, color: T.text, border: 'none', borderRadius: '10px', padding: '10px 22px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>{t('lst.ask.showMore')}</button>
                </div>
              )}

              {result.maybes.length > 0 && (
                <div style={{ marginTop: '26px' }}>
                  <p style={{ margin: '0 0 2px', fontSize: '15px', fontWeight: 800, color: T.text }}>{t('lst.ask.maybeHead', { count: result.maybes.length })}</p>
                  <p style={{ margin: '0 0 10px', fontSize: '12.5px', color: T.textMuted }}>
                    {t('lst.ask.maybeNote', { what: Array.from(new Set(result.maybes.flatMap((m) => m.missing))).map((k) => t(`lst.ask.m.${k}`)).join(', ') })}
                  </p>
                  <div className={gridClass}>
                    {result.maybes.slice(0, shownMaybe).map((m, i) => (cards.has(m.row.id)
                      ? <div key={m.row.id} style={{ minWidth: 0 }} title={t('lst.ask.notListed', { what: missingWords(m) })}>{renderCard(cards.get(m.row.id), i)}</div>
                      : <ShowroomCardSkeleton key={m.row.id} dark={dark} big={big} />))}
                  </div>
                  {result.maybes.length > shownMaybe && (
                    <div style={{ textAlign: 'center', padding: '18px 0' }}>
                      <button type="button" onClick={() => setShownMaybe((n) => n + PAGE / 2)}
                        style={{ background: T.ctl, boxShadow: `0 0 0 1px ${T.ctlLine}`, color: T.text, border: 'none', borderRadius: '10px', padding: '10px 22px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' }}>{t('lst.ask.showMore')}</button>
                    </div>
                  )}
                </div>
              )}

              <p style={{ margin: '22px 0 0', fontSize: '12px', color: T.textMuted }}>{t('lst.ask.note')}</p>
            </>
          )}
        </div>
      )}
    </section>
  );
}
