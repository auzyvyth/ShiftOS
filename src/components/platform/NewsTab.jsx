// Console > Work > News (NEWS-1, owner 2026-12-27). The owner writes a news post and sends it to Drevo's
// OWN Facebook Page, Instagram and Threads, now or at a set time. Nothing posts on its own: every post
// goes after a confirm. Cars stay in the Social tab. Server: supabase/functions/zernio-news. No table: photos
// go to the public car-images bucket under the owner's own folder, the queue is the posts in Zernio.
import React, { useCallback, useEffect, useState } from 'react';
import { ImagePlus, X, ExternalLink } from 'lucide-react';
import { platformClient } from '../../lib/platformClient';
import { uploadCarPhoto } from '../../utils/uploadCarPhoto';
import { fitNewsPhoto } from '../../utils/newsPhoto';
import { askConfirm } from '../popups/dialog';
import DateField from '../popups/DateField';
import {
  NEWS_PLATFORMS, NEWS_LABEL, NEWS_MAX, ERROR_TEXT, checkNews, timeProblem, textLength, textFor,
} from '../../../supabase/functions/_shared/newsRules.js';

// The console is dark and the cards are white, so the cards set their own dark text.
const card = { background: '#fff', color: '#111827', border: '1px solid #e5e7eb', borderRadius: 12, padding: 14, marginBottom: 12 };
const label = { display: 'block', fontSize: 13, fontWeight: 700, margin: '0 0 6px' };
const hint = { fontSize: 12, color: '#6b7280', margin: '6px 0 0' };
const area = { width: '100%', boxSizing: 'border-box', border: '1px solid #d1d5db', borderRadius: 10, padding: 10, fontSize: 16, fontFamily: 'inherit', color: '#111827', background: '#fff', resize: 'vertical' };
const primary = { minHeight: 44, padding: '0 22px', borderRadius: 999, border: 'none', background: '#dc2626', color: '#fff', fontSize: 14.5, fontWeight: 700, cursor: 'pointer' };
const ghost = { minHeight: 34, padding: '0 14px', borderRadius: 999, border: '1px solid #e5e7eb', background: '#fff', color: '#111827', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, textDecoration: 'none' };
const chip = (on, off) => ({
  minHeight: 44, padding: '6px 14px', borderRadius: 12, cursor: off ? 'not-allowed' : 'pointer', textAlign: 'left',
  border: `1.5px solid ${on ? '#dc2626' : '#e5e7eb'}`, background: on ? '#fef2f2' : '#fff', color: off ? '#9ca3af' : '#111827', fontSize: 13.5, fontWeight: 700,
});

const SERVER_ERRORS = {
  forbidden: 'This login is not allowed to post.',
  not_configured: 'The Zernio key is not set on the server yet.',
  not_connected: 'That account is not connected in Zernio.',
  already_posted: 'These same words were already posted there in the last 24 hours.',
  publish_unconfirmed: 'Zernio did not confirm the post. Check the list below before trying again.',
  bad_photo: 'That photo could not be used. Add it again.',
  already_published: 'It is already posted, so it cannot be cancelled.',
  not_published: 'That post is not live there, so there is nothing to take down.',
  post_not_found: 'That post was not found.',
  off: 'Could not reach the news server. It may not be switched on yet.',
};
const explain = (e) => (e?.error === 'text_rejected' && e.message) ? e.message
  : e?.error === 'zernio_failed' ? `Zernio said no${e.message ? `: ${e.message}` : ` (${e.status || 'error'})`}.`
    : SERVER_ERRORS[e?.error] || 'Something went wrong. Check the list below before trying again.';

async function call(body) {
  const { data, error } = await platformClient.functions.invoke('zernio-news', { body });
  if (!error) return { data, err: data?.error ? data : null };
  let j = null;
  try { j = await error.context.json(); } catch { /* not json: the function may not exist yet */ }
  return { data: null, err: j?.error ? j : { error: 'off' } };
}

const myt = (iso) => new Date(iso).toLocaleString('en-MY', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' });
// The picker holds "YYYY-MM-DDTHH:MM", read as Malaysia time whatever the device is set to.
const toIso = (local) => (local ? new Date(`${local}:00+08:00`).toISOString() : '');
const soonest = () => new Date(Date.now() + 11 * 60000 + 8 * 3600000).toISOString().slice(0, 16);

const STATE = { published: 'Posted', scheduled: 'Scheduled', publishing: 'Posting', pending: 'Posting', failed: 'Failed', error: 'Failed', cancelled: 'Cancelled', removed: 'Taken down', unpublished: 'Taken down', draft: 'Draft' };
const stateOf = (s) => STATE[String(s || '').toLowerCase()] || s || 'Unknown';
const isFailed = (s) => ['failed', 'error'].includes(String(s || '').toLowerCase());

export default function NewsTab() {
  const [accounts, setAccounts] = useState(null); // null = loading
  const [posts, setPosts] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [text, setText] = useState('');
  const [threadsText, setThreadsText] = useState('');
  const [picked, setPicked] = useState([]);
  const [photo, setPhoto] = useState('');
  const [later, setLater] = useState(false);
  const [at, setAt] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState('');

  const loadPosts = useCallback(async () => {
    const { data, err: e } = await call({ action: 'list' });
    if (e) { setLoadErr(explain(e)); setPosts((p) => p || []); return; }
    setLoadErr('');
    setPosts(data.posts || []);
  }, []);

  useEffect(() => {
    (async () => {
      const { data, err: e } = await call({ action: 'status' });
      if (e) { setLoadErr(explain(e)); setAccounts([]); setPosts([]); return; }
      const list = data?.accounts || [];
      setAccounts(list);
      setPicked(list.map((a) => a.platform));
      loadPosts();
    })();
  }, [loadPosts]);

  const nameOf = (p) => accounts?.find((a) => a.platform === p)?.name;
  const toggle = (p) => { setDone(''); setPicked((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p])); };
  const needsShort = picked.includes('threads') && textLength(text.trim()) > NEWS_MAX.threads;
  const words = { text, threadsText: needsShort ? threadsText : '' };
  const check = checkNews({ ...words, platforms: picked, hasPhoto: !!photo });
  const timeErr = later ? timeProblem(toIso(at)) : null;
  const firstProblem = check.errors[0] || timeErr;
  const started = text.trim() !== '';

  const addPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErr(''); setDone(''); setBusy('photo');
    try {
      const { data: { user } } = await platformClient.auth.getUser();
      setPhoto(await uploadCarPhoto({ supabase: platformClient, uid: user?.id, file, compress: fitNewsPhoto }));
    } catch {
      setErr('That photo could not be uploaded. Try a JPG or PNG.');
    }
    setBusy('');
  };

  const send = async () => {
    setErr(''); setDone('');
    const names = picked.map((p) => `${NEWS_LABEL[p]} (${nameOf(p)})`).join(', ');
    const preview = textFor(picked[0], words);
    const ok = await askConfirm(
      `${later ? `Schedule for ${myt(toIso(at))} on` : 'Post now to'} ${names}?\n\n${preview.length > 160 ? `${preview.slice(0, 160)}…` : preview}`,
      { confirmLabel: later ? 'Schedule' : 'Post now' },
    );
    if (!ok) return;
    setBusy('send');
    const { data, err: e } = await call({
      action: 'publish', platforms: picked, text, threads_text: words.threadsText, image_url: photo || undefined, at: later ? toIso(at) : undefined,
    });
    setBusy('');
    if (e) { setErr(explain(e)); loadPosts(); return; }
    const failed = (data.platforms || []).filter((x) => isFailed(x.status));
    if (failed.length) {
      setErr(failed.map((x) => `${NEWS_LABEL[x.platform] || x.platform} failed${x.error ? `: ${x.error}` : ''}.`).join(' '));
    } else setDone(later ? `Scheduled for ${myt(toIso(at))}.` : 'Sent. The list below shows each network.');
    if (!failed.length || failed.length < (data.platforms || []).length) { setText(''); setThreadsText(''); setPhoto(''); setAt(''); setLater(false); }
    loadPosts();
  };

  const act = async (key, question, confirmLabel, body) => {
    if (!await askConfirm(question, { confirmLabel })) return;
    setErr(''); setDone(''); setBusy(key);
    const { err: e } = await call(body);
    setBusy('');
    if (e) setErr(explain(e));
    loadPosts();
  };

  const missing = accounts ? NEWS_PLATFORMS.filter((p) => !nameOf(p)) : [];

  return (
    <div style={{ maxWidth: 760 }}>
      <p style={{ margin: '0 0 12px', fontSize: 13.5, color: '#9ca3af' }}>
        News for Drevo&apos;s own pages. Nothing goes out until you press Post and confirm. Cars are in Social.
      </p>
      {loadErr && <div role="alert" style={{ ...card, color: '#b91c1c', borderColor: '#fecaca', background: '#fef2f2', fontSize: 13.5 }}>{loadErr}</div>}

      <div style={card}>
        <span style={label}>Post to</span>
        {accounts === null ? <p style={{ ...hint, margin: 0 }}>Checking your accounts…</p> : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {NEWS_PLATFORMS.map((p) => (
              <button key={p} type="button" aria-pressed={picked.includes(p)} disabled={!nameOf(p)} onClick={() => toggle(p)} style={chip(picked.includes(p), !nameOf(p))}>
                {NEWS_LABEL[p]}
                <span style={{ display: 'block', fontSize: 11.5, fontWeight: 500, color: '#6b7280' }}>{nameOf(p) || 'Not connected'}</span>
              </button>
            ))}
          </div>
        )}
        {!loadErr && missing.length > 0 && <p style={hint}>Connect {missing.map((p) => NEWS_LABEL[p]).join(' and ')} to Drevo&apos;s own profile in Zernio to use {missing.length > 1 ? 'them' : 'it'}.</p>}

        <label htmlFor="news-text" style={{ ...label, marginTop: 14 }}>Post</label>
        <textarea id="news-text" rows={6} value={text} onChange={(e) => { setText(e.target.value); setDone(''); }} placeholder="What is the news?" style={area} />
        <p style={hint}>{textLength(text.trim())} characters{picked.includes('instagram') ? '. Links do not click on Instagram.' : ''}</p>

        {needsShort && (
          <>
            <label htmlFor="news-threads" style={{ ...label, marginTop: 12 }}>Shorter version for Threads</label>
            <textarea id="news-threads" rows={4} value={threadsText} onChange={(e) => setThreadsText(e.target.value)} style={area} />
            <p style={{ ...hint, color: textLength(threadsText.trim()) > NEWS_MAX.threads ? '#b91c1c' : '#6b7280' }}>{textLength(threadsText.trim())} of {NEWS_MAX.threads}</p>
          </>
        )}

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
          {photo && <img src={photo} alt="Photo for this post" style={{ width: 96, height: 96, objectFit: 'contain', borderRadius: 10, background: '#f3f4f6' }} />}
          <label style={{ ...ghost, opacity: busy === 'photo' ? 0.6 : 1 }}>
            <ImagePlus size={16} />{busy === 'photo' ? 'Uploading…' : photo ? 'Change photo' : 'Add photo'}
            <input type="file" accept="image/*" onChange={addPhoto} disabled={busy === 'photo'} style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />
          </label>
          {photo && <button type="button" style={ghost} onClick={() => setPhoto('')}><X size={15} />Remove</button>}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
          <button type="button" aria-pressed={!later} onClick={() => setLater(false)} style={{ ...ghost, ...(!later ? { background: '#111827', color: '#fff', borderColor: '#111827' } : {}) }}>Now</button>
          <button type="button" aria-pressed={later} onClick={() => setLater(true)} style={{ ...ghost, ...(later ? { background: '#111827', color: '#fff', borderColor: '#111827' } : {}) }}>Later</button>
          {later && <DateField type="datetime-local" value={at} min={soonest()} onChange={(e) => setAt(e.target.value)} aria-label="Date and time, Malaysia time" style={{ ...area, width: 'auto', minHeight: 40, fontSize: 14 }} />}
        </div>

        {err && <p role="alert" style={{ fontSize: 13.5, color: '#b91c1c', margin: '12px 0 0' }}>{err}</p>}
        {done && <p role="status" style={{ fontSize: 13.5, color: '#15803d', margin: '12px 0 0' }}>{done}</p>}
        {started && picked.length > 0 && firstProblem && <p style={{ ...hint, color: '#b45309' }}>{ERROR_TEXT[firstProblem]}</p>}

        <div style={{ marginTop: 14 }}>
          <button type="button" style={{ ...primary, opacity: firstProblem || busy ? 0.45 : 1 }} disabled={!!firstProblem || !!busy} onClick={send}>
            {busy === 'send' ? 'Sending…' : later ? 'Schedule post' : 'Post now'}
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '18px 0 8px' }}>
        <span style={{ fontSize: 14, fontWeight: 700, color: '#e5e7eb' }}>Last 30 days</span>
        <button type="button" style={ghost} onClick={loadPosts}>Refresh</button>
      </div>
      {posts === null && <p style={{ color: '#9ca3af', fontSize: 14 }}>Loading…</p>}
      {posts?.length === 0 && !loadErr && <p style={{ color: '#9ca3af', fontSize: 14 }}>No news posts yet.</p>}
      {posts?.map((post) => (
        <div key={post.post_id} style={card}>
          <div style={{ fontSize: 12, color: '#6b7280' }}>{post.when ? myt(post.when) : ''}</div>
          <p style={{ fontSize: 14, margin: '4px 0 10px', whiteSpace: 'pre-line', overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{post.text}</p>
          {(post.platforms || []).map((x) => {
            const live = String(x.status).toLowerCase() === 'published';
            return (
              <div key={x.platform} style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                <span style={{ fontSize: 13, minWidth: 190, color: isFailed(x.status) ? '#b91c1c' : '#111827' }}>
                  <b>{NEWS_LABEL[x.platform] || x.platform}</b>: {stateOf(x.status)}
                </span>
                {x.url && <a href={x.url} target="_blank" rel="noopener noreferrer" style={ghost}><ExternalLink size={14} />Open</a>}
                {live && x.platform !== 'instagram' && (
                  <button type="button" style={ghost} disabled={!!busy} onClick={() => act(`${post.post_id}:${x.platform}`, `Take this post down from ${NEWS_LABEL[x.platform]}?`, 'Take down', { action: 'takedown', post_id: post.post_id, platform: x.platform })}>Take down</button>
                )}
                {isFailed(x.status) && x.error && <span style={{ fontSize: 12, color: '#b91c1c' }}>{x.error}</span>}
              </div>
            );
          })}
          {['scheduled', 'draft', 'failed'].includes(String(post.status).toLowerCase()) && (
            <button type="button" style={{ ...ghost, marginTop: 10 }} disabled={!!busy} onClick={() => act(post.post_id, 'Cancel this post? It will not go out.', 'Cancel post', { action: 'cancel', post_id: post.post_id })}>Cancel post</button>
          )}
        </div>
      ))}
    </div>
  );
}
