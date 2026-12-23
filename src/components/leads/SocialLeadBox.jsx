// What a Facebook / Instagram lead wrote, with the buttons to answer (SOCIAL-INBOX, OMNICHAT).
//
// Shown by: the Salesman Premium lead drawer, for lead_source 'facebook' / 'instagram'.
// Reads: social_leads (the seller's own rows, RLS; migration 20261231a). One read per opened lead.
// "Balas dalam Drevo" opens components/chat/social/SocialThread.jsx; the second button opens
// Instagram / Facebook. onOpen() lets the drawer stamp the contact, as it does for WhatsApp.
// The message is a stranger's text: it is rendered as plain text only, never as HTML or a link.
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { supabase } from '../../supabaseClient';
import { premiumDark as PD } from '../../theme/tokens';
import { socialReplyTarget } from '../../utils/socialReply';
import SocialThread from '../chat/social/SocialThread';

export default function SocialLeadBox({ lead, carName, onOpen }) {
  const { t } = useTranslation();
  const [row, setRow] = useState(null);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    let dead = false;
    setRow(null);
    setChatOpen(false);
    (async () => {
      const { data } = await supabase.from('social_leads')
        .select('id, platform, kind, handle, message, link, last_at')
        .eq('lead_id', lead.id).order('last_at', { ascending: false }).limit(1);
      if (!dead) setRow(data?.[0] || null);
    })();
    return () => { dead = true; };
  }, [lead.id]);

  if (!row) return null;
  const net = t(`salesmanPremium.source.${row.platform}`);
  const target = socialReplyTarget(row);

  return (
    <div style={{ background: PD.raised, borderRadius: PD.radius.row, padding: '11px 12px' }}>
      <p style={{ margin: 0, fontSize: 11, color: PD.textMuted }}>
        {t(`salesmanPremium.socialLead.${row.kind}`, { net })}
        {row.handle ? ` · @${row.handle}` : ''}
      </p>
      <p style={{ margin: '6px 0 0', fontSize: 13, color: PD.text, lineHeight: 1.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{row.message}</p>
      <button type="button" onClick={() => setChatOpen(true)} className="lk-red"
        style={{ marginTop: 10, width: '100%', height: 42, borderRadius: 10, border: 'none', fontSize: 13, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer', color: PD.onAccent }}>
        {t('socialChat.replyHere')}
      </button>
      <a href={target.href} target="_blank" rel="noopener noreferrer" onClick={onOpen}
        style={{ marginTop: 8, height: 40, borderRadius: 10, border: `1px solid ${PD.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13, fontWeight: 600, textDecoration: 'none', color: PD.textSec }}>
        <ExternalLink size={14} /> {t(`salesmanPremium.socialLead.${target.action}`, { net })}
      </a>
      {chatOpen && (
        <SocialThread onClose={() => setChatOpen(false)} onSent={onOpen}
          chat={{ id: row.id, platform: row.platform, kind: row.kind, handle: row.handle, link: row.link, name: lead.buyer_name, car: carName }} />
      )}
    </div>
  );
}
