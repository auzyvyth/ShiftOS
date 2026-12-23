// The "Instagram" / "Facebook" button in a lead's action row, beside WhatsApp, Call and Chat
// (OMNICHAT). Shown by: the Salesman Premium lead drawer (SalesmanPremium.jsx), for leads whose
// source is facebook / instagram. Opens SocialThread.jsx over the drawer.
// Reads: social_leads for this lead (the seller's own rows, RLS; migration 20261231a).
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Facebook, Instagram } from 'lucide-react';
import { supabase } from '../../../supabaseClient';
import SocialThread from './SocialThread';

export default function SocialChatButton({ lead, carName, style, onContact }) {
  const { t } = useTranslation();
  const [row, setRow] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let dead = false;
    setRow(null);
    setOpen(false);
    (async () => {
      const { data } = await supabase.from('social_leads')
        .select('id, platform, kind, handle, message, link, last_at')
        .eq('lead_id', lead.id).order('last_at', { ascending: false }).limit(1);
      if (!dead) setRow(data?.[0] || null);
    })();
    return () => { dead = true; };
  }, [lead.id]);

  if (!row) return null;
  const Icon = row.platform === 'instagram' ? Instagram : Facebook;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} style={style}>
        <Icon size={13} /> {t(`salesmanPremium.source.${row.platform}`)}
      </button>
      {open && (
        <SocialThread onClose={() => setOpen(false)} onSent={onContact} onOpenOutside={onContact}
          chat={{ id: row.id, platform: row.platform, kind: row.kind, handle: row.handle, link: row.link, message: row.message, stage: lead.stage, name: lead.buyer_name, car: carName }} />
      )}
    </>
  );
}
