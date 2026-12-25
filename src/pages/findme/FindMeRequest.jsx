import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Star } from 'lucide-react';
import { supabase } from '../../supabaseClient';
import { NEW_CAR_BRANDS, slugPart } from '../../utils/newCars';
import PushPromptStrip, { PANEL_THEME } from '../../components/chat/PushPromptStrip';
import {
  postName, postYears, postBudget, postPlace, postAge, postDaysLeft, postTags, MAX_SELLERS_PER_POST,
} from '../../utils/findMe';
import { Avatar, Thumb, photoFor, useModelPhotos } from './shared';
import { FIND_ME_PHOTO_BUCKET, findMePhotoUrl, photoToDataUrl, uploadFindMePhoto } from '../../utils/findMePhoto';
import { waDisplay, waLink } from '../../utils/findMeWhatsapp';

// /find-me/:id (FINDME-4). One page, two readers:
//   - the buyer who posted it: progress line, a push prompt, then the sellers who answered
//     (get_find_me_replies, migration 20261221a) with "Balas" into /account/messages;
//   - a seller (they land here from the alert bell/push, trg_find_me_alert_sellers):
//     the buyer's answers as a spec sheet and a pinned "Saya ada kereta ini"
//     -> onHaveIt (FindMePage.jsx) -> find_me_reply -> ChatSheet.
// FINDME-ALERTS (2026-12-25): a buyer who could not turn on notifications posted with a WhatsApp
// number (post.alert_whatsapp, migration 20270107a). get_find_me_post returns it only to the buyer
// and to a seller who has answered; both see it here (WaLine).

function Replies({ postId }) {
  const { t } = useTranslation();
  const [rows, setRows] = useState(null);
  useEffect(() => {
    let alive = true;
    supabase.rpc('get_find_me_replies', { p_post_id: postId }).then(({ data }) => { if (alive) setRows(data || []); });
    return () => { alive = false; };
  }, [postId]);
  if (rows === null) return null;
  return (
    <section className="fm-sec" style={{ paddingTop: 22 }}>
      <h2 className="fm-h fm-sec-h">{rows.length ? t('fm.repliesCount', { n: rows.length }) : t('fm.repliesTitle')}</h2>
      {rows.length === 0 ? (
        <p style={{ margin: '14px 0 0', fontSize: 14, color: '#4b5563', lineHeight: 1.55 }}>{t('fm.repliesEmptyV2')}</p>
      ) : (
        <div style={{ display: 'grid', gap: 10, marginTop: 14 }}>
          {rows.map((r) => (
            <div key={r.thread_id} className="fm-panel" style={{ display: 'flex', gap: 12, alignItems: 'center', minWidth: 0 }}>
              <Avatar src={r.seller_avatar} name={r.seller_name} size={46} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 15, fontWeight: 700, overflowWrap: 'anywhere' }}>
                  {r.seller_name}
                  {r.buyer_unread > 0 && <span style={{ marginLeft: 8, fontSize: 11, color: '#dc2626', fontWeight: 800 }}>{t('fm.unread', { n: r.buyer_unread })}</span>}
                </p>
                <p style={{ margin: '2px 0 0', fontSize: 13, color: '#6b7280', display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                  {r.review_count > 0
                    ? <><Star size={13} color="#d97706" fill="#d97706" aria-hidden /> {t('fm.rating', { avg: Number(r.review_avg).toFixed(1), count: r.review_count })}</>
                    : t('fm.noReviews')}
                  <span aria-hidden>·</span> {postAge(r.last_message_at || r.created_at)}
                </p>
                {r.seller_slug && <Link to={`/s/${r.seller_slug}`} className="fm-link" style={{ padding: '6px 0 0' }}>{t('fm.viewPage')}</Link>}
              </div>
              <Link className="fm-btn" style={{ flex: 'none', minHeight: 42, color: '#b91c1c', borderColor: '#fecaca' }} to={`/account/messages?t=${r.thread_id}`}>{t('fm.replyBtn')}</Link>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// FINDME-5: the buyer adds, changes or removes the photo of the car they want (used only).
// Upload -> set_find_me_photo (migration 20261221d) -> onReload. The old file is removed.
function OwnPhoto({ post, onReload }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async (dataUrl) => {
    setBusy(true); setErr('');
    const path = dataUrl ? await uploadFindMePhoto(dataUrl) : null;
    if (dataUrl && !path) { setBusy(false); setErr(t('fm.photoFailed')); return; }
    const { error } = await supabase.rpc('set_find_me_photo', { p_id: post.id, p_path: path });
    if (error) {
      if (path) supabase.storage.from(FIND_ME_PHOTO_BUCKET).remove([path]);
      setBusy(false); setErr(t('fm.photoFailed')); return;
    }
    if (post.car_photo) supabase.storage.from(FIND_ME_PHOTO_BUCKET).remove([post.car_photo]); // best effort
    setBusy(false);
    onReload?.();
  };
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { await save(await photoToDataUrl(file)); } catch { setBusy(false); setErr(t('fm.photoFailed')); }
  };
  return (
    <div style={{ marginTop: 14 }}>
      <label className="fm-btn" style={{ width: '100%', cursor: busy ? 'default' : 'pointer' }}>
        {busy ? t('fm.photoSaving') : post.car_photo ? t('fm.photoChange') : t('fm.photoAdd')}
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={pick} style={{ display: 'none' }} />
      </label>
      {post.car_photo && !busy && <button type="button" className="fmw-skip" onClick={() => save(null)}>{t('fm.photoRemove')}</button>}
      <p style={{ margin: '6px 0 0', fontSize: 13, color: '#5b6270' }}>{t('fm.photoHelp')}</p>
      {err && <p role="alert" className="fmw-err">{err}</p>}
    </div>
  );
}

// The WhatsApp line. Buyer: which number sellers can reach them on. Seller who answered: a button.
function WaLine({ post, mine }) {
  const { t } = useTranslation();
  if (!post.alert_whatsapp) return null;
  const href = waLink(post.alert_whatsapp, t('fm.alerts.waHello', { car: postName(post) }));
  return (
    <div style={{ marginTop: 14, padding: '12px 14px', border: '1px solid #e5e7eb', borderRadius: 12 }}>
      <p style={{ margin: 0, fontSize: 14, color: '#4b5563', lineHeight: 1.5 }}>
        {mine ? t('fm.alerts.waBuyerLine', { num: waDisplay(post.alert_whatsapp) }) : t('fm.alerts.waSellerLine')}
      </p>
      {!mine && href && (
        <a href={href} target="_blank" rel="noopener noreferrer" className="fm-btn" style={{ width: '100%', marginTop: 10, textDecoration: 'none' }}>
          {t('fm.alerts.waSellerBtn', { num: waDisplay(post.alert_whatsapp) })}
        </a>
      )}
    </div>
  );
}

// opensAt (LITE-TASTE, migration 20261226a): for a Lite salesman, when this new request opens to them (Premium answers
// first). null = they can answer now. The button still opens FindMePage's sheet, which explains and offers Premium.
export default function FindMeRequest({ post, loadErr, viewer, opensAt = null, onHaveIt, onClosePost, onReload }) {
  const { t, i18n } = useTranslation();
  const photos = useModelPhotos();
  const back = <Link to="/find-me" className="fm-link" style={{ marginBottom: 8 }}><ArrowLeft size={16} /> {t('fm.allPosts')}</Link>;

  if (post === undefined) {
    return <div className="fm-wrap" style={{ maxWidth: 680, paddingTop: 20 }}>{back}<div style={{ height: 240, borderRadius: 16, border: '1px solid #e5e7eb', background: '#fff' }} /></div>;
  }
  if (post === null) {
    return (
      <div className="fm-wrap" style={{ maxWidth: 680, paddingTop: 20 }}>
        {back}
        <div className="fm-panel" style={{ textAlign: 'center', padding: '36px 20px' }}>
          <p style={{ margin: '0 0 8px', fontSize: 17, fontWeight: 700 }}>{loadErr || t('fm.notOpen')}</p>
          <p style={{ margin: 0, fontSize: 14, color: '#6b7280' }}>{t('fm.notOpenHint')}</p>
        </div>
      </div>
    );
  }

  const mine = !!post.is_mine;
  const open = post.status === 'open' || !post.status;
  const n = Number(post.reply_count) || 0;
  const years = postYears(post);
  const full = post.is_full && !post.i_replied;
  const tags = postTags(post);

  return (
    <div className="fm-wrap" style={{ maxWidth: 680, paddingTop: 20 }}>
      {back}
      <div className="fm-panel">
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <Thumb src={photoFor(photos, post)} kind={post.body_type} />
          <div style={{ minWidth: 0 }}>
            <p className="fmw-step" style={{ margin: 0 }}>{mine ? t('fm.myRequest') : t('fm.buyerLooking')}</p>
            <h1 className="fm-h" style={{ fontSize: 'clamp(32px, 8vw, 44px)', lineHeight: 0.95 }}>{postName(post)}</h1>
          </div>
        </div>
        {post.car_photo && <img src={findMePhotoUrl(post.car_photo)} alt="" className="fmw-photo" style={{ marginTop: 12 }} />}
        {mine && open && post.condition !== 'new' && <OwnPhoto post={post} onReload={onReload} />}
        {tags.length > 0 && <div style={{ marginTop: 12 }}>{tags.map((tg, i) => <span key={tg} className={`fm-tag${i === 0 && post.buy_when === 'this_month' ? ' hot' : ''}`}>{tg}</span>)}</div>}
        <dl className="fm-spec">
          {post.condition === 'new' && <><dt>{t('fm.variant')}</dt><dd>{post.variant || t('fm.anyVariant')}</dd></>}
          {years && <><dt>{t('fm.specYears')}</dt><dd>{years}</dd></>}
          <dt>{t('fm.specBudget')}</dt><dd>{postBudget(post)}</dd>
          <dt>{t('fm.specPlace')}</dt><dd>{postPlace(post)}</dd>
          {!mine && <><dt>{t('fm.specPosted')}</dt><dd>{postAge(post.created_at)}</dd></>}
          {post.note && <><dt>{t('fm.specNote')}</dt><dd style={{ whiteSpace: 'pre-wrap', fontWeight: 500 }}>{post.note}</dd></>}
        </dl>
        {mine && open && (
          <div className="fm-tl">
            <div><i />{t('fm.tlSent', { when: postAge(post.created_at) })}</div>
            <div><i />{t('fm.tlAlerted')}</div>
            <div><i className={n ? '' : 'wait'} />{t('fm.tlAnswered', { n, max: MAX_SELLERS_PER_POST })}</div>
            <div style={{ color: '#6b7280', fontSize: 13 }}>{t('fm.daysLeft', { n: postDaysLeft(post.expires_at) })}</div>
          </div>
        )}
        {!mine && open && <p style={{ margin: '12px 0 0', fontSize: 13, color: '#6b7280', lineHeight: 1.5 }}>{t('fm.slotsTaken', { n, max: MAX_SELLERS_PER_POST })}</p>}
        {!mine && open && opensAt && (
          <p style={{ margin: '10px 0 0', padding: '10px 12px', border: '1px solid #fecaca', borderRadius: 12, fontSize: 13, color: '#4b5563', lineHeight: 1.5 }}>
            {t('liteTaste.findMe.line', { time: opensAt.toLocaleTimeString(i18n.language?.startsWith('ms') ? 'ms-MY' : 'en-MY', { hour: 'numeric', minute: '2-digit' }) })}
          </p>
        )}
        {!open && <p style={{ margin: '12px 0 0', fontSize: 14, fontWeight: 700, color: '#4b5563' }}>{t(`fm.status.${post.status}`, { defaultValue: post.status })}</p>}
      </div>

      {open && <WaLine post={post} mine={mine} />}
      {mine && open && <div style={{ marginTop: 14 }}><PushPromptStrip t={PANEL_THEME} audience="buyer" boxed /></div>}
      {mine && open && post.pay_method === 'loan' && NEW_CAR_BRANDS.includes(post.brand) && (
        <Link to={`/kalkulator-loan/${slugPart(post.brand)}`} className="fm-btn" style={{ width: '100%', marginTop: 12 }}>{t('fm.loanCalc', { brand: post.brand })}</Link>
      )}
      {mine && <Replies postId={post.id} />}

      {open && (mine ? (
        <div className="fm-sticky">
          <button type="button" className="fm-btn" onClick={() => onClosePost(post, false)}>{t('fm.closePost')}</button>
          <button type="button" className="fm-btn red" onClick={() => onClosePost(post, true)}>{t('fm.foundIt')}</button>
        </div>
      ) : !viewer.isBuyer && (
        <div className="fm-sticky">
          <button type="button" className="fm-btn red" disabled={full} onClick={() => onHaveIt(post)}>
            {post.i_replied ? t('fm.openChat') : full ? t('fm.full') : t('fm.haveItV2')}
          </button>
        </div>
      ))}
    </div>
  );
}
