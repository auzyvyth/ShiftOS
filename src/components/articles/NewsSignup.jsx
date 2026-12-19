import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { publicClient } from '../../supabaseClient';

// Drevo News signup box for news articles. Writes through news_subscribe()
// (SECURITY DEFINER, migration 20261219a): the table itself has no grants.
// publicClient = anon with no session, so a stale saved login cannot hold the
// request (CLAUDE.md "Use publicClient for any public read that must not wait
// on a login"). The RPC answers true for a new AND a known address, so the box
// never reveals who is already subscribed.
//
// Crawlers never see this box: tools/generate-article-pages.mjs renders every
// imported component as nothing. Keep the article's own words outside it.

const TOPICS = [
  { key: 'all', label: 'Semua berita kereta' },
  { key: 'proton', label: 'Proton sahaja' },
  { key: 'perodua', label: 'Perodua sahaja' },
];

export default function NewsSignup({ source = 'article', compact = false }) {
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('all');
  const [state, setState] = useState('idle'); // idle | sending | done | error

  const submit = async (e) => {
    e.preventDefault();
    if (state === 'sending') return;
    setState('sending');
    const { data, error } = await publicClient.rpc('news_subscribe', {
      p_email: email, p_topics: [topic], p_source: source,
    });
    setState(!error && data === true ? 'done' : 'error');
  };

  const box = {
    background: compact ? '#fff' : '#111318', color: compact ? '#111827' : '#f4f5f7',
    border: compact ? '1px solid #e5e7eb' : 'none', borderRadius: 14, padding: compact ? 18 : 24,
  };
  const muted = compact ? '#6b7280' : 'rgba(244,245,247,.65)';

  if (state === 'done') {
    return (
      <div style={box} role="status">
        <p style={{ margin: '0 0 6px', fontWeight: 700, fontSize: 16 }}>Pendaftaran berjaya</p>
        <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: muted }}>
          Email akan dihantar bila ada berita sebenar tentang kereta-kereta ini. Setiap email ada pautan untuk berhenti langgan.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} style={box}>
      {!compact && (
        <p style={{ margin: '0 0 4px', fontFamily: "'Bebas Neue', sans-serif", fontSize: 26, letterSpacing: '0.02em', lineHeight: 1.1 }}>
          Jangan terlepas pelancaran kereta seterusnya
        </p>
      )}
      <p style={{ margin: '0 0 14px', fontSize: 14, lineHeight: 1.6, color: muted }}>
        Berita pelancaran kereta, pengumuman harga dan berita automotif Malaysia, terus ke email daripada Drevo News.
      </p>

      <div role="radiogroup" aria-label="Pilih berita" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {TOPICS.map((t) => {
          const on = topic === t.key;
          return (
            <button key={t.key} type="button" role="radio" aria-checked={on} onClick={() => setTopic(t.key)}
              style={{
                minHeight: 44, padding: '0 14px', borderRadius: 99, fontSize: 13.5, fontWeight: 600, cursor: 'pointer',
                fontFamily: 'inherit', border: on ? '1px solid #dc2626' : `1px solid ${compact ? '#e5e7eb' : 'rgba(255,255,255,.18)'}`,
                background: on ? 'rgba(220,38,38,.12)' : 'transparent', color: on ? '#dc2626' : 'inherit',
              }}>
              {t.label}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <label htmlFor={`news-email-${source}`} style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
          Alamat email
        </label>
        <input id={`news-email-${source}`} type="email" required autoComplete="email" inputMode="email" maxLength={254}
          value={email} onChange={(e) => { setEmail(e.target.value); if (state === 'error') setState('idle'); }}
          placeholder="nama@email.com"
          style={{
            flex: '1 1 200px', minHeight: 48, borderRadius: 10, padding: '0 14px', fontSize: 16, fontFamily: 'inherit',
            border: `1px solid ${compact ? '#d1d5db' : 'rgba(255,255,255,.2)'}`,
            background: compact ? '#fff' : 'rgba(255,255,255,.06)', color: 'inherit',
          }} />
        <button type="submit" disabled={state === 'sending'}
          style={{
            flex: '0 0 auto', minHeight: 48, padding: '0 20px', borderRadius: 10, border: 'none', cursor: 'pointer',
            background: '#dc2626', color: '#fff', fontWeight: 700, fontSize: 15, fontFamily: 'inherit',
            opacity: state === 'sending' ? 0.7 : 1,
          }}>
          {state === 'sending' ? 'Sedang melanggan…' : 'Langgan Drevo News'}
        </button>
      </div>

      {state === 'error' && (
        <p role="alert" style={{ margin: '10px 0 0', fontSize: 13, color: '#f87171' }}>
          Pendaftaran tidak berjaya. Semak alamat email dan cuba lagi sebentar lagi.
        </p>
      )}
      <p style={{ margin: '12px 0 0', fontSize: 12, lineHeight: 1.5, color: muted }}>
        Dengan menekan Langgan, persetujuan diberi untuk menerima email ini. Berhenti langgan bila-bila masa
        melalui pautan dalam setiap email. Lihat <Link to="/privacy" style={{ color: 'inherit', textDecoration: 'underline' }}>dasar privasi</Link> kami.
      </p>
    </form>
  );
}
