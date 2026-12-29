// BUYER-POSTS: reported buyer posts, in Console > Reports. "Remove post" deletes the post and its photo files;
// "Keep post" clears the reports. Draws nothing when there are no reports (or the tables are not there yet).
import React, { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';
import { deleteBuyerPost } from '../../utils/buyerPostsApi';
import { askConfirm } from '../popups/dialog';

const REASONS = {
  offensive: 'Offensive or not suitable', scam_suspicious: 'Looks like a scam',
  my_photo: 'Their photo, or them, without permission', other: 'Something else',
};
const BTN = { minHeight: 36, padding: '0 14px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', color: '#e2e8f0', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' };

export default function BuyerPostReports() {
  const [posts, setPosts] = useState([]);
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_list_buyer_post_reports');
    if (error) return;
    const by = new Map();
    (data || []).forEach((r) => {
      if (!by.has(r.post_id)) by.set(r.post_id, { ...r, reports: [] });
      by.get(r.post_id).reports.push(r);
    });
    setPosts([...by.values()]);
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (p, remove) => {
    if (remove && !(await askConfirm('Remove this post and its photos? This cannot be undone.', { danger: true }))) return;
    setBusy(p.post_id); setErr('');
    try {
      if (remove) await deleteBuyerPost({ id: p.post_id, urls: p.images, ownerId: p.owner_id });
      else {
        const { error } = await supabase.rpc('admin_dismiss_buyer_post_reports', { p_post_id: p.post_id });
        if (error) throw error;
      }
      await load();
    } catch { setErr('That did not work. Try again.'); }
    setBusy(null);
  };

  if (!posts.length) return null;
  return (
    <div style={{ marginBottom: 28 }}>
      <p style={{ margin: '0 0 12px', fontSize: 18, fontWeight: 700, color: '#f1f5f9' }}>Reported buyer posts ({posts.length})</p>
      {err && <p role="alert" style={{ margin: '0 0 10px', fontSize: 12, color: '#f87171' }}>{err}</p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {posts.map((p) => (
          <div key={p.post_id} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 12, padding: 16 }}>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#f1f5f9' }}>
              <a href={`/u/${p.handle}`} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit' }}>{p.display_name}</a>
            </p>
            {(p.caption || p.title) && <p style={{ margin: '4px 0 0', fontSize: 13, color: '#cbd5e1', overflowWrap: 'anywhere' }}>{p.caption || p.title}</p>}
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto', margin: '10px 0' }}>
              {p.images.map((u) => (
                <a key={u} href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt="" loading="lazy" style={{ width: 72, height: 96, objectFit: 'cover', borderRadius: 6 }} /></a>
              ))}
            </div>
            {p.reports.map((r) => (
              <p key={r.reported_at} style={{ margin: '0 0 4px', fontSize: 12, color: '#9ca3af', overflowWrap: 'anywhere' }}>
                {REASONS[r.reason] || r.reason}{r.note ? `: ${r.note}` : ''}
              </p>
            ))}
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button type="button" disabled={busy === p.post_id} onClick={() => act(p, true)} style={{ ...BTN, background: '#dc2626', borderColor: '#dc2626', color: '#fff' }}>Remove post</button>
              <button type="button" disabled={busy === p.post_id} onClick={() => act(p, false)} style={BTN}>Keep post</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
