// "Siar ke media sosial": a seller posts ONE of their own live cars to their OWN connected
// Facebook Page, Instagram and TikTok, by hand (SELLER-SOCIAL step 1, 2026-12-22).
//
// Opened from: the car card's ··· menu in Salesman Premium > Listings
// (src/pages/salesmanPremium/ListingsTab.jsx), only when `zernio-seller` says this login is
// allowed and at least one account is connected.
// Talks to: edge function `zernio-seller` (tiktok_options, publish, check) via sellerZernioApi.js.
// Words per network come from supabase/functions/_shared/postCaption.js (`buildPost`, Malay link
// line when the panel is in Malay), the same file the server re-checks with. The seller can edit
// every text. Nothing is sent until they press Siar and then confirm.
// TikTok: the seller picks who can see it, comments, and ticks the consent box for EVERY post
// (TikTok's rule), so TikTok is never automatic.
// Facebook and Instagram: a normal post, a Story, or both (owner, 2026-12-22). A Story shows the
// tall cover photo only (no caption, no link), so its text box is hidden when only Story is on.
//
// Video (CAR-VIDEO, 2026-12-25): when the car has its own uploaded clip (car_listings.video_url
// pointing at our video storage), the seller can post the clip instead of the photos. The clip
// goes out as it is (no Drevo design). Instagram turns a single video into a Reel.
//
// Switching apps mid-post: the phone may drop the reply while the server still posts, so a lost
// reply is looked up (postRecovery.js, phase "checking") instead of being shown as a failure.
//
// Look: premiumDark tokens, no tint, no pill, no badge (a picked choice has a red border).
// Portalled to document.body with the page scroll locked and Back wired.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X, ExternalLink } from 'lucide-react';
import { SITE_URL } from '../../config/site';
import { premiumDark as P } from '../../theme/tokens';
import { useModalHistory } from '../../hooks/useModalHistory';
import { buildPost, validateText, carLink, carTitle, money } from '../../../supabase/functions/_shared/postCaption.js';
import { callSeller, explainSeller } from './sellerZernioApi';
import { lostReply, waitForPost } from './postRecovery';
import { isDirectVideoUrl } from '../../../supabase/functions/_shared/carVideo.js';

const font = 'var(--xd-font-body, Outfit, system-ui, sans-serif)';
const NO_LINK = ['instagram', 'tiktok'];
const STORY_OK = ['facebook', 'instagram'];
// Progress bar while posting (owner, 2026-12-23: "a status bar, just like how Instagram does it,
// by percentage"). The publish call gives no progress of its own, so the bar has two parts:
//   0 to 70%   while the call runs: a timed curve (fast, then slower), never past 70 until it answers;
//   70 to 100% after it answers: each network that finishes (published or failed) fills its share.
// Square ends, no pill (owner design rule).
const SEND_SHARE = 70;
function sendingPct(ms) { return Math.min(SEND_SHARE - 1, Math.round(SEND_SHARE * (1 - Math.exp(-ms / 9000)))); }

const isDone = (s) => ['published', 'failed', 'error', 'removed', 'cancelled'].includes(String(s || '').toLowerCase());

export default function SellerPostSheet({ car, seller, access, onClose }) {
  const { t, i18n } = useTranslation();
  useModalHistory(true, onClose);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const lang = String(i18n.language || '').startsWith('ms') ? 'ms' : 'en';
  const networks = useMemo(() => (access?.accounts || []).filter((a) => a.state === 'connected'), [access]);
  const built = useMemo(() => Object.fromEntries(networks.map((n) => {
    const url = carLink(SITE_URL, car, seller?.slug, n.platform);
    return [n.platform, buildPost(n.platform, car, url, { lang })];
  })), [networks, car, seller?.slug, lang]);

  const [picked, setPicked] = useState(() => Object.fromEntries(networks.map((n) => [n.platform, true])));
  const [fmt, setFmt] = useState(() => Object.fromEntries(networks.map((n) => [n.platform, { feed: true, story: false }])));
  const feedOn = (pf) => !STORY_OK.includes(pf) || !!fmt[pf]?.feed;
  const storyOn = (pf) => STORY_OK.includes(pf) && !!fmt[pf]?.story;
  const [texts, setTexts] = useState(() => Object.fromEntries(networks.map((n) => [n.platform, built[n.platform].text])));
  const [ttTitle, setTtTitle] = useState(() => built.tiktok?.title || '');
  const [tt, setTt] = useState({ privacy: '', comment: null, consent: false });
  const hasTikTok = networks.some((n) => n.platform === 'tiktok');
  const [ttOpts, setTtOpts] = useState(hasTikTok ? undefined : null); // undefined = loading, false = failed
  useEffect(() => {
    if (!hasTikTok) return undefined;
    let dead = false;
    callSeller({ action: 'tiktok_options' }).then(({ data, err }) => { if (!dead) setTtOpts(err || !data ? false : data); });
    return () => { dead = true; };
  }, [hasTikTok]);

  const [phase, setPhase] = useState('edit'); // edit | confirm | sending | checking | result
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [sendPct, setSendPct] = useState(0);
  const tries = useRef(0);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const chosen = networks.filter((n) => picked[n.platform]);
  const photoCount = Math.min(8, Array.isArray(car.images) ? car.images.length : 0);
  const hasVideo = isDirectVideoUrl(car.video_url);
  const [media, setMedia] = useState('photo'); // photo | video
  const asVideo = hasVideo && media === 'video';
  const ttOn = chosen.some((n) => n.platform === 'tiktok');
  const igOn = chosen.some((n) => n.platform === 'instagram');
  const storyAny = chosen.some((n) => storyOn(n.platform));
  const missing = !chosen.length || chosen.some((n) => !feedOn(n.platform) && !storyOn(n.platform)) ? t('sellerSocial.sheet.pickOne')
    : !asVideo && (ttOn || igOn || storyAny) && photoCount === 0 ? t('sellerSocial.sheet.needsPhoto')
      : chosen.some((n) => feedOn(n.platform) && !validateText(n.platform, texts[n.platform], n.platform === 'tiktok' ? { title: ttTitle } : {}).ok) ? t('sellerSocial.err.text_rejected')
        : chosen.some((n) => feedOn(n.platform) && !NO_LINK.includes(n.platform) && !texts[n.platform].includes(`/showroom/${encodeURIComponent(car.slug)}`)) ? t('sellerSocial.err.link_missing')
          : !ttOn ? ''
            : ttOpts === undefined ? t('sellerSocial.sheet.ttLoading')
              : !ttOpts ? t('sellerSocial.err.tiktok_options_failed')
                : !ttOpts.can_post_more ? t('sellerSocial.err.tiktok_cannot_post')
                  : !tt.privacy ? t('sellerSocial.err.tiktok_privacy')
                    : tt.comment === null && ttOpts.comment?.enabled !== false ? t('sellerSocial.sheet.ttComment')
                      : !tt.consent ? t('sellerSocial.err.tiktok_consent') : '';

  const send = async () => {
    setError(''); setPhase('sending'); setSendPct(0);
    const items = chosen.map((n) => (n.platform === 'tiktok'
      ? { platform: 'tiktok', text: texts.tiktok, title: ttTitle, privacy: tt.privacy, allow_comment: tt.comment === true, consent: tt.consent }
      : { platform: n.platform, text: feedOn(n.platform) ? texts[n.platform] : '', formats: [feedOn(n.platform) && 'feed', storyOn(n.platform) && 'story'].filter(Boolean) }));
    const since = Date.now();
    const { data, err } = await callSeller({ action: 'publish', listing_id: car.id, items, lang, media: asVideo ? 'video' : 'photo' });
    if (lostReply(err)) {
      setPhase('checking');
      const { post, checked } = await waitForPost({ recent: () => callSeller({ action: 'recent' }),
        slug: car.slug, platforms: items.map((x) => x.platform), since, stopped: () => !alive.current });
      if (!alive.current) return;
      if (post) { showResult(post); return; }
      setError(t(checked ? 'sellerSocial.sheet.notPosted' : 'sellerSocial.sheet.unsure'));
      setPhase('edit');
      return;
    }
    if (err) { setError(explainSeller(t, err)); setPhase('edit'); return; }
    showResult(data);
  };
  const showResult = (post) => {
    tries.current = 0;
    setResult({ post_id: post.post_id, platforms: post.platforms || [] });
    setPhase('result');
  };

  const refresh = useCallback(async () => {
    if (!result?.post_id) return;
    const { data, err } = await callSeller({ action: 'check', post_id: result.post_id });
    if (!err && data) setResult((r) => ({ ...r, platforms: data.platforms || r.platforms }));
  }, [result?.post_id]);
  // Check every 3 seconds (about a minute at most) while a network is still publishing.
  useEffect(() => {
    if (phase !== 'result') return undefined;
    if ((result.platforms || []).every((p) => isDone(p.status)) || tries.current >= 20) return undefined;
    const id = setTimeout(async () => { tries.current += 1; await refresh(); }, 3000);
    return () => clearTimeout(id);
  }, [phase, result, refresh]);

  // The timed part of the bar (see sendingPct).
  useEffect(() => {
    if (phase !== 'sending') return undefined;
    const start = Date.now();
    const id = setInterval(() => setSendPct(sendingPct(Date.now() - start)), 250);
    return () => clearInterval(id);
  }, [phase]);
  const plats = result?.platforms || [];
  const finished = plats.filter((p) => isDone(p.status)).length;
  const allDone = phase === 'result' && (!plats.length || finished === plats.length || tries.current >= 20);
  const pct = phase === 'sending' ? sendPct : phase === 'checking' ? SEND_SHARE
    : phase === 'result' ? (allDone ? 100 : SEND_SHARE + Math.round(((100 - SEND_SHARE) * finished) / plats.length)) : 0;
  const pctLabel = phase === 'sending' ? t(sendPct < 30 ? 'sellerSocial.sheet.progress.prep' : 'sellerSocial.sheet.progress.send')
    : phase === 'checking' ? t('sellerSocial.sheet.progress.check')
    : allDone ? t('sellerSocial.sheet.progress.done') : t('sellerSocial.sheet.progress.wait', { done: finished, total: plats.length });
  const progressBar = (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={pctLabel} style={{ flexBasis: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
        <span style={{ color: P.textSec }}>{pctLabel}</span>
        <span style={{ color: P.text, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{pct}%</span>
      </div>
      <div style={{ height: 6, background: P.raised, border: `1px solid ${P.line}` }}>
        <div style={{ height: '100%', width: `${pct}%`, background: P.accent, transition: 'width 0.25s linear' }} />
      </div>
    </div>
  );

  const wide = typeof window !== 'undefined' && window.innerWidth >= 700;
  const choice = (on) => ({ height: 34, padding: '0 12px', borderRadius: 10, cursor: 'pointer', fontFamily: font, fontSize: 12.5, fontWeight: 600,
    background: 'transparent', color: on ? P.text : P.textSec, border: `1px solid ${on ? P.accent : P.line}` });
  const ghost = { height: 44, padding: '0 18px', borderRadius: 10, border: `1px solid ${P.line}`, cursor: 'pointer', fontFamily: font, fontSize: 14, fontWeight: 600, background: 'transparent', color: P.text };
  const red = { ...ghost, border: 'none', background: P.accent, color: P.onAccent };
  const box = { width: '100%', boxSizing: 'border-box', background: P.raised, border: `1px solid ${P.line}`, borderRadius: 10, color: P.text, fontSize: 13, lineHeight: 1.5, padding: '10px 12px', fontFamily: font, resize: 'vertical' };
  const label = { fontSize: 11.5, color: P.textMuted, margin: '0 0 6px' };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t('sellerSocial.sheet.title')}
      onClick={(e) => { if (e.target === e.currentTarget && phase !== 'sending') onClose(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.62)', display: 'flex', alignItems: wide ? 'center' : 'flex-end', justifyContent: 'center', fontFamily: font }}>
      <div style={{ width: '100%', maxWidth: 600, maxHeight: wide ? '88dvh' : '94dvh', display: 'flex', flexDirection: 'column', background: P.card, color: P.text,
        borderRadius: wide ? P.radius.card : `${P.radius.card}px ${P.radius.card}px 0 0` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 18px 10px' }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <p style={{ margin: 0, fontSize: 12, color: P.textMuted, fontWeight: 600 }}>{t('sellerSocial.sheet.title')}</p>
            <p style={{ margin: '2px 0 0', fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{carTitle(car)}</p>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: P.textSec }}>{money(car.selling_price ?? car.price)} · {t('sellerSocial.sheet.photos', { count: photoCount })}</p>
          </div>
          <button type="button" onClick={onClose} disabled={phase === 'sending'} aria-label={t('sellerSocial.close')}
            style={{ width: 36, height: 36, borderRadius: 10, border: `1px solid ${P.line}`, background: 'transparent', color: P.textSec, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <X size={16} />
          </button>
        </div>

        <div style={{ overflowY: 'auto', padding: '4px 18px 12px' }}>
          {car.isDealerStock && (
            <p style={{ margin: '0 0 12px', padding: '10px 12px', borderRadius: P.radius.row, background: P.raised, fontSize: 12.5, lineHeight: 1.5, color: P.textSec }}>
              {t('salesmanPremium.dealerCars.postSold', { dealer: car.dealerName })}
            </p>
          )}
          {hasVideo && phase !== 'result' && (
            <div style={{ padding: '4px 0 12px' }}>
              <p style={label}>{t('sellerSocialVideo.asWhat')}</p>
              <div style={{ display: 'flex', gap: 6 }}>
                {['photo', 'video'].map((m) => (
                  <button key={m} type="button" disabled={phase !== 'edit'} aria-pressed={media === m} onClick={() => setMedia(m)} style={choice(media === m)}>
                    {t(m === 'video' ? 'sellerSocialVideo.video' : 'sellerSocialVideo.photos')}
                  </button>
                ))}
              </div>
              {asVideo && <p style={{ ...label, margin: '8px 0 0' }}>{t('sellerSocialVideo.videoNote')}</p>}
            </div>
          )}
          {phase === 'result' ? (
            <div>
              <div style={{ margin: '6px 0 12px' }}>{progressBar}</div>
              <p style={{ margin: '0 0 12px', fontSize: 13.5, color: P.text }}>{t('sellerSocial.sheet.sent')}</p>
              {(result.platforms || []).map((p, i) => {
                const s = String(p.status || '').toLowerCase();
                return (
                  <div key={`${p.platform}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderTop: `1px solid ${P.line}` }}>
                    <span style={{ flex: 1, fontSize: 13.5, fontWeight: 600 }}>{t(`sellerSocial.net.${p.platform}`, { defaultValue: p.platform })}</span>
                    <span style={{ fontSize: 12.5, color: s === 'published' ? P.up : ['failed', 'error'].includes(s) ? P.accentText : P.textSec }}>
                      {t(`sellerSocial.postState.${s}`, { defaultValue: s })}
                    </span>
                    {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" style={{ color: P.text, display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12.5 }}>{t('sellerSocial.open')} <ExternalLink size={12} /></a>}
                  </div>
                );
              })}
              {(result.platforms || []).some((p) => p.error) && (
                <p style={{ margin: '10px 0 0', fontSize: 12, color: P.accentText }}>{t('sellerSocial.sheet.someFailed')}</p>
              )}
            </div>
          ) : networks.map((n) => {
            const pf = n.platform;
            const on = !!picked[pf];
            const v = validateText(pf, texts[pf], pf === 'tiktok' ? { title: ttTitle } : {});
            return (
              <div key={pf} style={{ padding: '12px 0', borderTop: `1px solid ${P.line}` }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                  <input type="checkbox" checked={on} disabled={phase !== 'edit'} onChange={(e) => setPicked((x) => ({ ...x, [pf]: e.target.checked }))} style={{ width: 18, height: 18, accentColor: 'var(--sp-accent,#dc2626)' }} />
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{t(`sellerSocial.net.${pf}`)}</span>
                  <span style={{ fontSize: 12, color: P.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{n.name}</span>
                </label>
                {on && STORY_OK.includes(pf) && (
                  <div style={{ display: 'flex', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
                    {['feed', 'story'].map((f) => (
                      <button key={f} type="button" disabled={phase !== 'edit'} aria-pressed={!!fmt[pf]?.[f]}
                        onClick={() => setFmt((x) => ({ ...x, [pf]: { ...x[pf], [f]: !x[pf]?.[f] } }))} style={choice(!!fmt[pf]?.[f])}>
                        {t(`sellerSocial.format.${f}`)}
                      </button>
                    ))}
                  </div>
                )}
                {on && storyOn(pf) && (
                  <p style={{ ...label, margin: '8px 0 0' }}>{t('sellerSocial.format.storyNote')}</p>
                )}
                {on && feedOn(pf) && (
                  <div style={{ marginTop: 10 }}>
                    <p style={label}>{t(`sellerSocial.sheet.note.${pf}`)}</p>
                    {pf === 'tiktok' && (
                      <input value={ttTitle} disabled={phase !== 'edit'} onChange={(e) => setTtTitle(e.target.value)} maxLength={90}
                        aria-label={t('sellerSocial.sheet.ttTitle')} style={{ ...box, marginBottom: 8, resize: 'none' }} />
                    )}
                    <textarea value={texts[pf]} disabled={phase !== 'edit'} rows={pf === 'facebook' ? 7 : 6}
                      onChange={(e) => setTexts((x) => ({ ...x, [pf]: e.target.value }))} style={box} />
                    <p style={{ ...label, margin: '4px 0 0', color: v.ok ? P.textMuted : P.accentText }}>
                      {Array.from(texts[pf] || '').length} / {built[pf].limit}
                    </p>
                    {pf === 'tiktok' && ttOpts && (
                      <div style={{ marginTop: 10 }}>
                        <p style={label}>{t('sellerSocial.sheet.ttWho')}</p>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                          {ttOpts.privacy.map((l) => (
                            <button key={l.value} type="button" disabled={phase !== 'edit'} aria-pressed={tt.privacy === l.value} onClick={() => setTt((x) => ({ ...x, privacy: l.value }))} style={choice(tt.privacy === l.value)}>
                              {t(`sellerSocial.ttPrivacy.${l.value}`, { defaultValue: l.label })}
                            </button>
                          ))}
                        </div>
                        {ttOpts.comment?.enabled !== false && (
                          <>
                            <p style={label}>{t('sellerSocial.sheet.ttComments')}</p>
                            <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                              <button type="button" disabled={phase !== 'edit'} aria-pressed={tt.comment === true} onClick={() => setTt((x) => ({ ...x, comment: true }))} style={choice(tt.comment === true)}>{t('sellerSocial.sheet.allow')}</button>
                              <button type="button" disabled={phase !== 'edit'} aria-pressed={tt.comment === false} onClick={() => setTt((x) => ({ ...x, comment: false }))} style={choice(tt.comment === false)}>{t('sellerSocial.sheet.off')}</button>
                            </div>
                          </>
                        )}
                        <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 12.5, lineHeight: 1.5, color: P.text, cursor: 'pointer' }}>
                          <input type="checkbox" checked={tt.consent} disabled={phase !== 'edit'} onChange={(e) => setTt((x) => ({ ...x, consent: e.target.checked }))} style={{ width: 18, height: 18, marginTop: 1, flexShrink: 0, accentColor: 'var(--sp-accent,#dc2626)' }} />
                          <span>{t('sellerSocial.sheet.ttConsent', { name: ttOpts.nickname ? `@${String(ttOpts.nickname).replace(/^@/, '')}` : 'TikTok' })}</span>
                        </label>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {error && <p role="alert" style={{ margin: '10px 0 0', fontSize: 12.5, color: P.accentText }}>{error}</p>}
        </div>

        <div style={{ padding: '12px 18px 18px', borderTop: `1px solid ${P.line}`, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {phase === 'result' ? (
            <button type="button" onClick={onClose} style={ghost}>{t('sellerSocial.close')}</button>
          ) : ['confirm', 'sending', 'checking'].includes(phase) ? (
            <>
              <p style={{ margin: 0, flexBasis: '100%', fontSize: 12.5, color: P.textSec }}>
                {phase !== 'confirm' ? t('sellerSocial.sheet.canSwitch') : t('sellerSocial.sheet.confirm', { list: chosen.map((n) => {
                  const name = t(`sellerSocial.net.${n.platform}`);
                  if (!STORY_OK.includes(n.platform)) return name;
                  return [feedOn(n.platform) && name, storyOn(n.platform) && `${name} ${t('sellerSocial.format.story')}`].filter(Boolean).join(', ');
                }).join(', ') })}
              </p>
              {phase !== 'confirm' ? progressBar : (
                <>
                  <button type="button" className="lk-red" onClick={send} style={red}>{t('sellerSocial.sheet.postNow')}</button>
                  <button type="button" onClick={() => setPhase('edit')} style={ghost}>{t('sellerSocial.sheet.back')}</button>
                </>
              )}
            </>
          ) : (
            <>
              <button type="button" className="lk-red" onClick={() => setPhase('confirm')} disabled={!!missing} style={{ ...red, opacity: missing ? 0.5 : 1, cursor: missing ? 'default' : 'pointer' }}>
                {t('sellerSocial.sheet.post')}
              </button>
              {missing && <span style={{ fontSize: 12, color: P.textMuted }}>{missing}</span>}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
