import React, { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../supabaseClient';
import { signedUrls } from '../../lib/chatPhotos';
import { PhotoViewer } from '../chat/ChatPhotos';

// Photos from this lead's in-app chats, on the lead itself (CHAT-PHOTOS, 2026-12-20).
// A buyer sending the trade-in car's photos is part of the deal, so the seller
// sees them in the CRM without opening the chat.
//
// Connected to:
//   LeadDrawer.jsx         renders this under the action buttons
//   chat_threads.lead_id   set by chat_after_message when a buyer's first
//                          message creates or matches the lead
//   chat_messages.image_paths  migration 20261222a_chat_photos
//   lib/chatPhotos         signed links; Storage only signs them for the two
//                          sides of the chat, so the privacy rule is the chat's
//
// Same people who can open the chat can see these, nobody else: both reads go
// through the chat's own RLS (chat_thread_role). Before the migration runs the
// column does not exist; the read fails quietly and nothing is shown.

const MAX = 8;

export default function LeadChatPhotos({ leadId, refreshKey = 0 }) {
  const { t: tr } = useTranslation();
  const [paths, setPaths] = useState([]);
  const [urls, setUrls] = useState([]);
  const [open, setOpen] = useState(-1);

  useEffect(() => {
    let alive = true;
    if (!leadId) { setPaths([]); return undefined; }
    (async () => {
      const { data: threads } = await supabase.from('chat_threads').select('id').eq('lead_id', leadId).limit(20);
      const ids = (threads || []).map(r => r.id);
      if (!ids.length) { if (alive) setPaths([]); return; }
      const { data: msgs, error } = await supabase.from('chat_messages')
        .select('image_paths, created_at')
        .in('thread_id', ids)
        .not('image_paths', 'is', null)
        .order('created_at', { ascending: false })
        .limit(MAX);
      if (!alive) return;
      if (error) { setPaths([]); return; } // column missing before the migration
      setPaths((msgs || []).flatMap(m => m.image_paths || []).slice(0, MAX));
    })();
    return () => { alive = false; };
  }, [leadId, refreshKey]);

  useEffect(() => {
    let alive = true;
    if (!paths.length) { setUrls([]); return undefined; }
    signedUrls(paths).then(u => { if (alive) setUrls(u); }, () => {});
    return () => { alive = false; };
  }, [paths]);

  const shown = paths.map((p, i) => ({ p, url: urls[i] })).filter(x => x.url);
  if (!shown.length) return null;

  return (
    <div style={{ marginBottom: 16 }}>
      <p style={{ margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700, color: '#6b7280' }}>
        <ImageIcon style={{ width: 12, height: 12 }} /> {tr('chatPhotos.leadTitle')}
      </p>
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto' }}>
        {shown.map((x, i) => (
          <button key={x.p} type="button" onClick={() => setOpen(i)} aria-label={tr('chatPhotos.open')}
            style={{ flexShrink: 0, width: 64, height: 64, padding: 0, borderRadius: 10, border: '1px solid #e4e4e7', background: '#fff', overflow: 'hidden', cursor: 'zoom-in' }}>
            <img src={x.url} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          </button>
        ))}
      </div>
      {open >= 0 && <PhotoViewer urls={shown.map(x => x.url)} start={open} onClose={() => setOpen(-1)} />}
    </div>
  );
}
