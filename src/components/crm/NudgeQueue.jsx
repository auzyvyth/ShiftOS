import React, { useState } from 'react';
import { BellRing, Clock, MessageCircle, MoreVertical, Sparkles, X } from 'lucide-react';
import { premiumDark as PD, premiumLight as PL } from '../../theme/tokens';
import { useTranslation } from 'react-i18next';

// RAPTOR-1 — the review queue for follow-up nudges that have come due.
//
// The whole point of this surface is that a HUMAN reads the draft and sends
// it. There is no send button here that talks to a buyer directly: "Open
// WhatsApp" hands the salesman a pre-filled chat and they press send in
// WhatsApp themselves. Do not add an auto-send path.
//
// Two palettes, same component, matching OutreachHub: LIGHT on the dealer
// dashboard, DARK on the salesman panel (where a white card on #080a12 was the
// bug). The theme is passed straight through from OutreachHub.
const PALETTES = {
  light: {
    surface:'#fff', surfaceAlt:'#f9fafb', fill:'var(--sp-text,#f3f4f6)', border:'var(--sp-soft,#e5e7eb)',
    text:'#111827', textSec:'var(--sp-faint,#374151)', textMuted:'var(--sp-muted,#6b7280)', textDim:'var(--sp-sec,#9ca3af)',
    accent:'var(--sp-accent,#dc2626)', accentSoft:'rgba(220,38,38,0.08)',
    okText:'#16a34a', violetText:'#6d28d9', warnText:'#b45309',
  },
  dark: {
    surface:'var(--sp-card,#0d1117)', surfaceAlt:'rgba(255,255,255,0.04)', fill:'rgba(255,255,255,0.06)',
    border:'rgba(255,255,255,0.07)',
    text:'var(--sp-text,#f1f5f9)', textSec:'var(--sp-sec,#94a3b8)', textMuted:'var(--sp-sec,#94a3b8)', textDim:'var(--sp-muted,#64748b)',
    accent:'#f87171', accentSoft:'rgba(220,38,38,0.14)',
    okText:'#4ade80', violetText:'#c4b5fd', warnText:'#fbbf24',
  },
  // Salesman Premium (SIMPLE-2): tone instead of borders, no amber or violet.
  premium: {
    surface:PD.card, surfaceAlt:PD.raised, fill:PD.line, border:'transparent',
    text:PD.text, textSec:PD.textSec, textMuted:PD.textSec, textDim:PD.textMuted,
    accent:PD.accentText, accentSoft:PD.raised,
    okText:PD.up, violetText:PD.textSec, warnText:PD.accentText,
  },
  // Dealer dashboard (premiumLight): floating white card, grey rows, no tints.
  plight: {
    surface:PL.card, surfaceAlt:PL.raised, fill:PL.line, border:'transparent',
    text:PL.text, textSec:PL.textSec, textMuted:PL.textSec, textDim:PL.textMuted,
    accent:PL.accentText, accentSoft:PL.raised,
    okText:PL.up, violetText:PL.textSec, warnText:PL.accentText,
  },
};

const fmtWhen = (iso) => {
  const d = new Date(iso);
  const mins = (d.getTime() - Date.now()) / 60000;
  const abs = Math.abs(mins);
  const tail = abs < 60 ? `${Math.round(abs)}m`
    : abs < 1440 ? `${Math.round(abs / 60)}h`
    : `${Math.round(abs / 1440)}d`;
  return mins >= 0 ? `in ${tail}` : `${tail} overdue`;
};

const fmtDate = (iso) => new Date(iso).toLocaleString('en-MY', {
  weekday: 'short', hour: 'numeric', minute: '2-digit', hour12: true,
});

export default function NudgeQueue({ due, scheduled, onSend, onSnooze, onDismiss, theme = 'light' }) {
  const { t } = useTranslation();
  const P = PALETTES[theme] || PALETTES.light;
  const prem = theme === 'premium';
  const plight = theme === 'plight';
  const K = prem ? PD : plight ? PL : null;
  const slim = !!K;
  const FONT = slim ? 'inherit' : "system-ui,sans-serif";
  const [openId, setOpenId]   = useState(null);   // expanded row (editable draft)
  const [menuId, setMenuId]   = useState(null);   // which row's overflow menu is open
  const [edits, setEdits]     = useState({});     // per-nudge edited draft text

  if (!due.length && !scheduled.length) return null;

  const draftOf = (n) => (edits[n.id] !== undefined ? edits[n.id] : n.draft_message);

  return (
    <div style={{ background:P.surface, border:`1px solid ${P.border}`, borderRadius: slim ? K.radius.card : 16, boxShadow: plight ? PL.shadow : undefined, marginBottom:20, overflow:'hidden' }}>
      <div style={{ display:'flex', alignItems:'center', gap:9, flexWrap:'wrap', padding:'13px 16px', borderBottom: due.length ? `1px solid ${slim ? K.line : P.border}` : 'none' }}>
        <BellRing size={15} style={{ color:P.accent, flexShrink:0 }} />
        <p style={{ fontSize:13, fontWeight:700, color:P.text, margin:0, flex:1 }}>
          {t("nudgeQ.followUpsDue")}
        </p>
        {due.length > 0 && (
          <span style={{ fontSize:11, fontWeight:700, color:P.accent, background:P.accentSoft, borderRadius:20, padding:'2px 10px' }}>
            {due.length} ready
          </span>
        )}
        {scheduled.length > 0 && (
          <span style={{ fontSize:11, fontWeight:600, color:P.textMuted, background:P.fill, borderRadius:20, padding:'2px 10px' }}>
            {scheduled.length} scheduled
          </span>
        )}
      </div>

      {due.length === 0 ? (
        <p style={{ fontSize:12, color:P.textMuted, margin:0, padding:'12px 16px' }}>
          {t("nudgeQ.nothingDueRightNowNext")} {fmtDate(scheduled[0].scheduled_for)} · {scheduled[0].lead?.buyer_name || 'lead'}
        </p>
      ) : due.map((n, i) => {
        const lead = n.lead || {};
        const car  = lead.car_listing;
        const expanded = openId === n.id;
        // The buyer was contacted after this nudge was queued — the draft may
        // already be stale, so say so rather than letting them repeat themselves.
        const contactedSince = lead.last_contacted_at && n.created_at
          && new Date(lead.last_contacted_at) > new Date(n.created_at);

        return (
          <div key={n.id} style={{ borderTop: i === 0 ? 'none' : `1px solid ${P.fill}`, padding:'12px 16px' }}>
            <div style={{ display:'flex', alignItems:'flex-start', gap:10 }}>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ display:'flex', alignItems:'center', gap:7, flexWrap:'wrap', marginBottom:3 }}>
                  <span style={{ fontSize:13.5, fontWeight:600, color:P.text }}>{lead.buyer_name || t("nudgeQ.unknown")}</span>
                  <span style={{ fontSize:10, fontWeight:700, color:P.warnText, background: slim ? K.raised : 'rgba(217,119,6,0.1)', borderRadius:5, padding:'1px 6px' }}>
                    {fmtWhen(n.scheduled_for)}
                  </span>
                  {n.ai_drafted && (
                    <span style={{ fontSize:10, fontWeight:700, color:P.violetText, background: slim ? K.raised : 'rgba(124,58,237,0.09)', borderRadius:5, padding:'1px 6px', display:'inline-flex', alignItems:'center', gap:3 }}>
                      <Sparkles size={9} /> {t("nudgeQ.aiDraft")}
                    </span>
                  )}
                </div>
                <p style={{ fontSize:11.5, color:P.textMuted, margin:0 }}>
                  {car ? `${car.brand} ${car.model}` : t("nudgeQ.carEnquiry")}{n.reason ? ` · ${n.reason}` : ''}
                </p>
                {contactedSince && (
                  <p style={{ fontSize:11, color:P.warnText, margin:'4px 0 0', fontWeight:600 }}>
                    {t("nudgeQ.youVeContactedThemSince")}
                  </p>
                )}
              </div>

              <div style={{ position:'relative', flexShrink:0 }}>
                <button onClick={() => setMenuId(menuId === n.id ? null : n.id)} aria-label={t("nudgeQ.moreActions")}
                  style={{ background:'none', border:'none', padding:4, cursor:'pointer', color:P.textDim, display:'flex' }}>
                  <MoreVertical size={16} />
                </button>
                {menuId === n.id && (
                  <>
                    {/* click-catcher so the menu closes on an outside tap */}
                    <div onClick={() => setMenuId(null)} style={{ position:'fixed', inset:0, zIndex:20 }} />
                    <div style={{ position:'absolute', right:0, top:26, zIndex:21, background: slim ? K.hover : P.surface, border:`1px solid ${P.border}`, borderRadius:10, boxShadow:'0 8px 24px rgba(0,0,0,0.12)', overflow:'hidden', minWidth:150 }}>
                      {[
                        { label: t("nudgeQ.snooze1Day"),  days: 1 },
                        { label: t("nudgeQ.snooze3Days"), days: 3 },
                      ].map(opt => (
                        <button key={opt.label} onClick={() => {
                            const d = new Date(); d.setDate(d.getDate() + opt.days); d.setHours(9, 0, 0, 0);
                            setMenuId(null); onSnooze(n.id, d);
                          }}
                          style={{ display:'flex', alignItems:'center', gap:7, width:'100%', padding:'9px 12px', background:'none', border:'none', cursor:'pointer', fontSize:12, color:P.textSec, textAlign:'left', fontFamily:FONT }}>
                          <Clock size={12} /> {opt.label}
                        </button>
                      ))}
                      <button onClick={() => { setMenuId(null); onDismiss(n.id); }}
                        style={{ display:'flex', alignItems:'center', gap:7, width:'100%', padding:'9px 12px', background:'none', border:'none', borderTop:`1px solid ${P.fill}`, cursor:'pointer', fontSize:12, color:P.accent, textAlign:'left', fontFamily:FONT }}>
                        <X size={12} /> {t("nudgeQ.dismiss")}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>

            {expanded ? (
              <textarea value={draftOf(n)} onChange={e => setEdits(p => ({ ...p, [n.id]: e.target.value }))} rows={5}
                style={{ width:'100%', boxSizing:'border-box', margin:'9px 0 0', background:P.surfaceAlt, border:`1px solid ${P.border}`, borderRadius:9, padding:'11px 13px', fontSize:12.5, color:P.text, lineHeight:1.7, fontFamily:FONT, resize:'vertical', outline:'none' }} />
            ) : (
              <button onClick={() => setOpenId(n.id)}
                style={{ width:'100%', textAlign:'left', margin:'9px 0 0', background:P.surfaceAlt, border:`1px solid ${P.border}`, borderRadius:9, padding:'9px 12px', fontSize:12, color:P.textSec, lineHeight:1.6, cursor:'pointer', fontFamily:FONT, overflow:'hidden', display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical' }}>
                {draftOf(n)}
              </button>
            )}

            <div style={{ display:'flex', alignItems:'center', gap:8, marginTop:9, flexWrap:'wrap' }}>
              <button onClick={() => onSend(n, draftOf(n))}
                style={{ flex:'1 1 200px', padding:'10px 14px', borderRadius: slim ? 999 : 10, background: slim ? K.accent : 'linear-gradient(135deg,#22c55e,#16a34a)', border:'none', color: slim ? K.onAccent : P.surface, fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:FONT, display:'flex', alignItems:'center', justifyContent:'center', gap:7 }}>
                <MessageCircle size={14} /> {t("nudgeQ.reviewSendInWhatsapp")}
              </button>
              {expanded && (
                <button onClick={() => setOpenId(null)}
                  style={{ padding:'10px 14px', borderRadius:10, background:P.surface, border:`1px solid ${P.border}`, color:P.textMuted, fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:FONT }}>
                  {t("nudgeQ.collapse")}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
