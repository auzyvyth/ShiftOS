// What a Facebook / Instagram lead wrote, with the button to answer (SOCIAL-INBOX, 2026-12-23).
//
// Shown by: the Salesman Premium lead drawer, for lead_source 'facebook' / 'instagram'.
// Reads: social_leads (the seller's own rows, RLS; migration 20261231a). One read per opened lead.
// The seller answers inside Instagram / Facebook, so the button only opens the app. onOpen() lets
// the drawer stamp the contact, as it does for WhatsApp.
// The message is a stranger's text: it is rendered as plain text only, never as HTML or a link.
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from 'lucide-react';
import { supabase } from '../../supabaseClient';
import { premiumDark as PD } from '../../theme/tokens';
import { socialReplyTarget } from '../../utils/socialReply';

export default function SocialLeadBox({ lead, onOpen }) {
  const { t } = useTranslation();
  const [row, setRow] = useState(null);

  useEffect(() => {
    let dead = false;
    setRow(null);
    (async () => {
      const { data } = await supabase.from('social_leads')
        .select('platform, kind, handle, message, link, last_at')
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
      <a href={target.href} target="_blank" rel="noopener noreferrer" onClick={onOpen} className="lk-red"
        style={{ marginTop: 10, height: 42, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13, fontWeight: 600, textDecoration: 'none', color: PD.onAccent }}>
        <ExternalLink size={14} /> {t(`salesmanPremium.socialLead.${target.action}`, { net })}
      </a>
    </div>
  );
}
