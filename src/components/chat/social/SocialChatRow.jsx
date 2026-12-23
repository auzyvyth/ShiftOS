// OMNICHAT: one Facebook / Instagram buyer in the Chat tab's list (SellerInbox.jsx, Premium only).
// The network is said in words and "not answered" is red text: no pill, badge or tint.
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Facebook, Instagram } from 'lucide-react';
import { premiumDark as P } from '../../../theme/tokens';

export default function SocialChatRow({ chat, ago, onOpen }) {
  const { t } = useTranslation();
  const Icon = chat.platform === 'instagram' ? Instagram : Facebook;
  const net = t(`salesmanPremium.source.${chat.platform}`);

  return (
    <button onClick={onOpen}
      style={{ width: '100%', display: 'flex', gap: 10, alignItems: 'center', padding: '12px 18px', background: 'transparent', border: 'none', borderBottom: `1px solid ${P.line}`, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' }}>
      {chat.photo
        ? <img src={chat.photo} alt="" style={{ width: 42, height: 42, borderRadius: 9, objectFit: 'cover', flexShrink: 0 }} />
        : <span style={{ width: 42, height: 42, borderRadius: 9, background: P.raised, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon size={18} color={P.textSec} /></span>}
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 1 }}>
          <Icon size={12} color={P.textSec} style={{ flexShrink: 0 }} />
          <span style={{ fontSize: 13, fontWeight: chat.unanswered ? 700 : 600, color: P.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{chat.name || net}</span>
          <span style={{ fontSize: 10.5, color: P.textSec, marginLeft: 'auto', flexShrink: 0 }}>{ago}</span>
        </span>
        <span style={{ display: 'flex', gap: 6, fontSize: 11.5, color: P.textSec, whiteSpace: 'nowrap', minWidth: 0 }}>
          {chat.unanswered && <span style={{ color: P.accentText, fontWeight: 600, flexShrink: 0 }}>{t('socialChat.unanswered')}</span>}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{chat.car ? `${net} · ${chat.car}` : `${net} · ${chat.message || ''}`}</span>
        </span>
      </span>
    </button>
  );
}
