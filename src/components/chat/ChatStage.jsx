// The lead's pipeline stage inside an open conversation: the button in the header and the strip
// it opens. One copy for both kinds of chat, so a Facebook / Instagram buyer reads like any other:
// SellerInbox.jsx (Drevo chats) and social/SocialThread.jsx. Read-only: stages move in Leads.
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, GitBranch } from 'lucide-react';
import { premiumDark as P } from '../../theme/tokens';
import { STAGE_ORDER, STAGE_CONFIG } from '../../lib/leadsHelpers';

// The pipeline path a live deal walks. 'lost' is deliberately not in the row —
// it is not a step on the way anywhere, so it is stated on its own when a deal
// actually died there.
export const STAGE_PATH = STAGE_ORDER.filter(x => x !== 'lost');

export function StageButton({ stage, stageCfg, hidden, show, onToggle, t, prem, rowActive, radius }) {
  const { t: tr } = useTranslation();
  return (
    <button onClick={onToggle}
      aria-expanded={show}
      aria-label={stage ? tr('sellerInbox.stageAria', { stage: tr(`salesmanLite.stages.${stage}`, { defaultValue: stageCfg?.label || stage }) })
        : hidden ? tr('sellerInbox.notAssignedAria') : tr('sellerInbox.notInPipelineAria')}
      style={{ display:'flex', alignItems:'center', gap:5, background: show ? rowActive : 'none',
               border: prem ? 'none' : `1px solid ${t.border}`, borderRadius: radius ?? (prem ? P.radius.pill : 8), padding: prem ? '6px 11px' : '5px 9px', fontSize:11.5, ...(prem && !show ? { background:P.raised } : null),
               color:t.text, cursor:'pointer', fontFamily:t.font, whiteSpace:'nowrap' }}>
      <GitBranch size={12} style={{ color:t.sub, flexShrink:0 }} />
      {stage ? tr(`salesmanLite.stages.${stage}`, { defaultValue: stageCfg?.label }) : (hidden ? tr('sellerInbox.inPipeline') : tr('sellerInbox.noLead'))}
      <ChevronDown size={11} style={{ color:t.sub, flexShrink:0, transform: show ? 'rotate(180deg)' : 'none', transition:'transform .15s' }} />
    </button>
  );
}

// Expands INSIDE the thread rather than floating over it: ChatThread's root
// is overflow:hidden, so an absolutely positioned popover would be clipped,
// and portalling something this small buys nothing but overlay bugs.
export function StageStrip({ stage, stageIdx, hidden, t, prem }) {
  const { t: tr } = useTranslation();
  return (
    <div style={{ padding:'10px 14px', borderBottom:`1px solid ${t.border}`, background:t.panel, flexShrink:0 }}>
      {!stage ? (
        <p style={{ margin:0, fontSize:11.5, color:t.sub, lineHeight:1.5 }}>
          {hidden
            ? tr('sellerInbox.hiddenStage')
            : tr('sellerInbox.notYet')}
        </p>
      ) : stage === 'lost' ? (
        <p style={{ margin:0, fontSize:11.5, color:t.sub, lineHeight:1.5 }}>
          {tr('sellerInbox.lostNote')}
        </p>
      ) : (
        <div style={{ display:'flex', alignItems:'center', gap:4, overflowX:'auto', paddingBottom:2 }}>
          {STAGE_PATH.map((key, i) => {
            const done = i < stageIdx;
            const here = i === stageIdx;
            return (
              <div key={key} style={{ display:'flex', alignItems:'center', gap:4, flexShrink:0 }}>
                {i > 0 && <span style={{ width:10, height:1, background:t.border, flexShrink:0 }} />}
                <span style={{
                  display:'inline-flex', alignItems:'center', gap:4, padding:'3px 8px', borderRadius:20,
                  fontSize:11, whiteSpace:'nowrap',
                  // premium: the current stage is ink (picked), never red.
                  background: here ? (prem ? P.text : 'rgba(220,38,38,0.12)') : 'transparent',
                  border: `1px solid ${here ? (prem ? P.text : 'rgba(220,38,38,0.35)') : t.border}`,
                  color: here ? (prem ? P.card : '#f87171') : done ? t.text : t.sub,
                  fontWeight: here ? 700 : 500,
                }}>
                  <span aria-hidden style={{ width:5, height:5, borderRadius:'50%', flexShrink:0,
                    background: here ? (prem ? P.card : '#dc2626') : done ? t.sub : 'transparent',
                    border: done || here ? 'none' : `1px solid ${t.border}` }} />
                  {STAGE_CONFIG[key]?.label || key}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
