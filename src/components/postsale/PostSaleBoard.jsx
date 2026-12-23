import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronRight, CheckCircle2, Car, Clock, AlertTriangle, UserRound, RefreshCw, X } from 'lucide-react';
import useHandover from '../../hooks/useHandover';
import { useModalHistory } from '../../hooks/useModalHistory';
import PostSaleChecklist from './PostSaleChecklist';
import { premiumDark as PD, premiumLight as PL } from '../../theme/tokens';
import { useTranslation } from 'react-i18next';

// Target handover turnaround in Malaysia (settle loan -> JPJ -> road tax ->
// handover) is roughly 2-3 weeks. Past 21 days a deal is overdue.
const SLA_WARN_DAYS = 14;
const SLA_BREACH_DAYS = 21;
function daysSince(ts) {
  if (!ts) return null;
  return Math.floor((Date.now() - new Date(ts)) / 86400000);
}

// Lists won deals that still need post-sale processing. dealerId scopes to a
// dealership; pass salesmanId to scope to one salesman's own sold deals.
//
// `controller` is a useHandover() instance owned by the page. Pass it wherever
// other surfaces (a pipeline card, a customer row) show handover state too, so
// all of them read and refresh the same data. Left out, the board keeps its own
// instance and behaves standalone — that is the dealer dashboard's case.
export default function PostSaleBoard({
  dealerId,
  salesmanId = null,
  dark = false,
  // "premium" = Salesman Premium's premiumDark look (SIMPLE-2). The dealer
  // dashboard (light) and the linked-salesman panel (`dark`) pass nothing.
  theme = null,
  controller = null,
  openDealId = null,
  onViewCustomer = null,
  onExpiryWritten = null,
}) {
  const { t: tr } = useTranslation();
  // Hooks can't be conditional: always call it, but starve it of a dealerId
  // when the page already handed us a controller so it never double-fetches.
  const ownController = useHandover(controller ? null : dealerId, salesmanId);
  const h = controller || ownController;
  const { deals, tasksByLead, progressByLead: progressMap, nextStepByLead: nextStepMap, loading, error, refresh, setTasksForLead } = h;

  const [open, setOpen] = useState(null);
  const [hideDone, setHideDone] = useState(true);
  // Premium opens a deal's checklist as a pop-up instead of inside the card:
  // eight steps in a card pushed every other deal off the screen (owner,
  // 2026-10-25). The dealer dashboard and the linked panel keep the inline view.
  // "plight" (dealer dashboard, premiumLight) opens deals the same way.
  const premiumSheet = theme === 'premium' || theme === 'plight';
  const sheetDeal = premiumSheet && open ? deals.find((d) => d.id === open) || null : null;
  const closeSheet = () => setOpen(null);
  useModalHistory(!!sheetDeal, closeSheet);
  useEffect(() => {
    if (!sheetDeal) return undefined;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [!!sheetDeal]); // eslint-disable-line react-hooks/exhaustive-deps
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && window.innerWidth < 640);
  useEffect(() => {
    if (!premiumSheet) return undefined;
    const onResize = () => setNarrow(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [premiumSheet]);

  // Deep link from another tab ("open this buyer's handover") — expand that
  // deal and scroll it into view once it is on screen.
  useEffect(() => {
    if (!openDealId) return;
    setOpen(openDealId);
    const el = document.getElementById(`handover-deal-${openDealId}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [openDealId, deals]);

  // Theme tokens — light (dealer dashboard shell), dark (salesman panel) or
  // premium (Salesman Premium: tone instead of borders, mint the only green).
  const premium = theme === 'premium' || theme === 'plight';
  const light = theme === 'plight';
  const K = light ? PL : PD;
  const doneHue = premium ? K.up : '#059669';
  const t = premium
    ? { panelBg: 'transparent', cardBg: K.card, border: 'transparent', divider: K.line, text: K.text, sub: K.textSec, chip: K.raised, chipBorder: 'transparent', chipText: K.text, track: K.hover, btnBg: K.raised }
    : dark
    ? { panelBg: 'rgba(255,255,255,0.03)', cardBg: 'rgba(255,255,255,0.03)', border: 'rgba(255,255,255,0.08)', divider: 'rgba(255,255,255,0.06)', text: 'var(--sp-text,#f1f5f9)', sub: 'var(--sp-sec,#9ca3af)', chip: 'rgba(255,255,255,0.06)', chipBorder: 'rgba(255,255,255,0.1)', chipText: '#d1d5db', track: 'rgba(255,255,255,0.1)', btnBg: 'rgba(255,255,255,0.06)' }
    : { panelBg: '#fff', cardBg: '#fff', border: 'var(--sp-soft,#e5e7eb)', divider: 'var(--sp-text,#f3f4f6)', text: '#111827', sub: 'var(--sp-muted,#6b7280)', chip: 'var(--sp-text,#f3f4f6)', chipBorder: 'var(--sp-soft,#e5e7eb)', chipText: 'var(--sp-faint,#374151)', track: 'var(--sp-soft,#e5e7eb)', btnBg: 'var(--sp-text,#f3f4f6)' };
  // Premium: no outer panel; each deal is its own card, like the other tabs.
  const PANEL = premium
    ? { background: 'transparent' }
    : { background: t.panelBg, border: `1px solid ${t.border}`, borderRadius: 16, padding: 'clamp(12px, 3vw, 18px)' };
  const EMPTY = premium ? { background: K.card, borderRadius: K.radius.card, padding: '28px 16px', boxShadow: light ? K.shadow : 'none' } : null;

  if (loading && deals.length === 0) return <div style={{ ...PANEL, ...EMPTY }}><p style={{ fontSize: 13, color: t.sub, margin: 0 }}>{tr("psBoard.loadingSoldDeals")}</p></div>;

  // A failed read used to render as "No sold deals yet" — the one empty state
  // that makes a salesman think their win vanished. Say what happened instead.
  if (error && deals.length === 0) {
    return (
      <div style={{ ...PANEL, ...EMPTY, textAlign: 'center' }}>
        <AlertTriangle size={24} color="var(--sp-accent,#dc2626)" style={{ marginBottom: 8 }} />
        <p style={{ fontSize: 13, color: t.text, margin: '0 0 10px' }}>{tr("psBoard.couldNotLoadYourSold")}</p>
        <button onClick={refresh} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: t.chipText, background: t.btnBg, border: `1px solid ${t.border}`, borderRadius: 8, padding: '7px 12px', cursor: 'pointer' }}>
          <RefreshCw size={13} /> {tr("psBoard.tryAgain")}
        </button>
      </div>
    );
  }

  const visible = (hideDone ? deals.filter((d) => progressMap[d.id] !== 100) : deals)
    .slice()
    .sort((a, b) => {
      // Active deals first; among them the most RECENT on top so newly added
      // customers surface immediately. Done deals sink to the bottom.
      const aDone = progressMap[a.id] === 100, bDone = progressMap[b.id] === 100;
      if (aDone !== bDone) return aDone ? 1 : -1;
      return (daysSince(a.updated_at) || 0) - (daysSince(b.updated_at) || 0);
    });

  const overdueCount = deals.filter(
    (d) => progressMap[d.id] !== 100 && (daysSince(d.updated_at) || 0) > SLA_BREACH_DAYS
  ).length;
  const doneCount = deals.filter((d) => progressMap[d.id] === 100).length;

  if (deals.length === 0) {
    return (
      <div style={{ ...PANEL, ...EMPTY, textAlign: 'center', color: t.sub }}>
        <Car size={28} style={{ opacity: 0.4, marginBottom: 8 }} />
        <p style={{ fontSize: 13, margin: 0 }}>{tr("psBoard.noSoldDealsYetWon")}</p>
      </div>
    );
  }

  return (
    <div style={{ ...PANEL, display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Premium shows this row only when it has something to say. */}
      {!(theme === 'premium' && overdueCount === 0 && doneCount === 0) && (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {/* Premium's Handover pill already carries this count as its badge. */}
          {theme !== 'premium' && (
            <p style={{ fontSize: 12, color: t.sub, margin: 0 }}>
              {deals.filter((d) => progressMap[d.id] !== 100).length} {tr("psBoard.inProcessing")}
            </p>
          )}
          {overdueCount > 0 && (
            <span style={premium
              ? { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: K.accentText, background: K.raised, borderRadius: 999, padding: '4px 10px' }
              : { display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: 'var(--sp-accent,#dc2626)', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8, padding: '3px 9px' }}>
              <AlertTriangle size={12} />{overdueCount} overdue
            </span>
          )}
          {/* Premium: "Show completed (N)" already gives this count. */}
          {doneCount > 0 && !premium && (
            <span style={{ fontSize: 11, fontWeight: 600, color: '#059669', background: 'rgba(5,150,105,0.08)', border: '1px solid rgba(5,150,105,0.2)', borderRadius: 8, padding: '3px 9px' }}>
              {doneCount} completed
            </span>
          )}
        </div>
        {doneCount > 0 ? (
          <button onClick={() => setHideDone((v) => !v)} style={{ fontSize: 11, fontWeight: 600, color: t.sub, background: t.btnBg, border: `1px solid ${t.border}`, borderRadius: premium ? 999 : 8, padding: premium ? '6px 12px' : '5px 10px', cursor: 'pointer', fontFamily: 'inherit' }}>
            {hideDone ? tr("psBoard.showCompleted", { n: doneCount }) : tr("psBoard.hideCompleted")}
          </button>
        ) : !premium && (
          <span style={{ fontSize: 11, fontWeight: 600, color: t.sub, opacity: 0.7 }}>{tr("psBoard.noCompletedYet")}</span>
        )}
      </div>
      )}

      {visible.map((d) => {
        const car = d.car_listings;
        const carLabel = car ? `${car.year || ''} ${car.brand || ''} ${car.model || ''}`.trim() : 'No car linked';
        const prog = progressMap[d.id];
        const isOpen = open === d.id;
        const done = prog === 100;
        const age = daysSince(d.updated_at);
        const slaColor = premium
          ? (done ? doneHue : age > SLA_BREACH_DAYS ? K.accentText : age >= SLA_WARN_DAYS ? K.text : K.textMuted)
          : (done ? '#059669' : age > SLA_BREACH_DAYS ? 'var(--sp-accent,#dc2626)' : age >= SLA_WARN_DAYS ? '#d97706' : 'var(--sp-sec,#9ca3af)');
        const blocker = done ? null : nextStepMap[d.id];
        return (
          <div key={d.id} id={`handover-deal-${d.id}`} style={{ background: t.cardBg, border: `1px solid ${t.border}`, borderRadius: premium ? K.radius.card : 12, overflow: 'hidden', boxShadow: light ? K.shadow : 'none' }}>
            <button
              onClick={() => setOpen(isOpen ? null : d.id)}
              style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: premium ? '14px 16px' : '12px 14px', background: 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit' }}
            >
              {isOpen && !premiumSheet ? <ChevronDown size={16} color="var(--sp-sec,#9ca3af)" /> : <ChevronRight size={16} color="var(--sp-sec,#9ca3af)" />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 14, fontWeight: 700, color: t.text, margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.buyer_name || tr("psBoard.buyer")}</p>
                <p style={{ fontSize: 11.5, color: t.sub, margin: '2px 0 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {carLabel}{d.salesman_profile?.full_name ? ` · ${d.salesman_profile.full_name.split(' ')[0]}` : ''}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '5px 0 0', flexWrap: 'wrap' }}>
                  {age !== null && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 10.5, fontWeight: 600, color: slaColor }}>
                      <Clock size={10} />
                      {done ? tr("psBoard.completed") : age > SLA_BREACH_DAYS ? tr("psBoard.overdue", { n: age }) : age === 0 ? tr("psBoard.wonToday") : tr("psBoard.inHandover", { n: age })}
                    </span>
                  )}
                  {blocker && (
                    <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 600, color: t.chipText, background: t.chip, border: `1px solid ${t.chipBorder}`, borderRadius: premium ? 999 : 6, padding: premium ? '2px 9px' : '1px 7px', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {tr("psBoard.next")} {blocker.label}<span style={{ color: t.sub }}> · {blocker.owner}</span>
                    </span>
                  )}
                </div>
              </div>
              {done ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: doneHue, flexShrink: 0 }}>
                  <CheckCircle2 size={14} /> {tr("psBoard.done")}
                </span>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, width: 90 }}>
                  <div style={{ flex: 1, height: 5, borderRadius: 99, background: t.track, overflow: 'hidden' }}>
                    <div style={{ width: `${prog < 0 ? 0 : prog}%`, height: '100%', background: 'var(--sp-accent,#dc2626)' }} />
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: t.sub, minWidth: 30, textAlign: 'right' }}>{prog < 0 ? '–' : `${prog}%`}</span>
                </div>
              )}
            </button>
            {isOpen && !premiumSheet && (
              <div style={{ padding: premium ? '0 16px 16px' : '0 14px 14px', borderTop: `1px solid ${t.divider}` }}>
                <div style={{ paddingTop: 12 }}>
                  <PostSaleChecklist lead={d} dark={dark} theme={theme} onTasksChange={(tasks) => setTasksForLead(d.id, tasks)} onExpiryWritten={onExpiryWritten} />
                </div>
                {onViewCustomer && (
                  <button
                    onClick={() => onViewCustomer(d)}
                    style={{ marginTop: 12, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: t.chipText, background: t.btnBg, border: `1px solid ${t.border}`, borderRadius: premium ? 999 : 8, padding: premium ? '8px 14px' : '7px 12px', cursor: 'pointer', fontFamily: 'inherit' }}
                  >
                    <UserRound size={13} /> {tr("psBoard.viewCustomerRecord")}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
      {sheetDeal && createPortal(
        <HandoverSheet
          K={K}
          theme={theme}
          deal={sheetDeal}
          narrow={narrow}
          progress={progressMap[sheetDeal.id]}
          initialTasks={tasksByLead[sheetDeal.id] || null}
          onClose={closeSheet}
          onTasksChange={(tasks) => setTasksForLead(sheetDeal.id, tasks)}
          onExpiryWritten={onExpiryWritten}
          // closeAndRun: shut this pop-up before the customer view opens.
          onViewCustomer={onViewCustomer ? () => { const d = sheetDeal; closeSheet(); onViewCustomer(d); } : null}
        />,
        document.body,
      )}
    </div>
  );
}

// One deal's handover checklist as a pop-up (Salesman Premium). Bottom sheet
// on a phone, a centred box on desktop. The header carries the deal's live
// progress, so the checklist inside drops its own bar.
function HandoverSheet({ K = PD, theme = 'premium', deal, narrow, progress, initialTasks, onClose, onTasksChange, onExpiryWritten, onViewCustomer }) {
  const { t: tr } = useTranslation();
  const car = deal.car_listings;
  const carLabel = car ? `${car.year || ''} ${car.brand || ''} ${car.model || ''}`.trim() : 'No car linked';
  const done = progress === 100;
  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 9990, background: theme === 'plight' ? 'rgba(17,24,39,0.45)' : 'rgba(0,0,0,0.6)', backdropFilter: 'blur(3px)', display: 'flex', alignItems: narrow ? 'flex-end' : 'center', justifyContent: 'center', padding: narrow ? 0 : 24 }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr("psBoard.handoverAria", { name: deal.buyer_name || tr("psBoard.buyer") })}
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: narrow ? '100%' : 560, maxHeight: narrow ? '90vh' : '86vh', display: 'flex', flexDirection: 'column', background: K.card, color: K.text, borderRadius: narrow ? `${K.radius.card}px ${K.radius.card}px 0 0` : K.radius.card, overflow: 'hidden', fontFamily: 'var(--xd-font-body)' }}
      >
        <div style={{ padding: '16px 16px 14px', borderBottom: `1px solid ${K.line}`, flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{deal.buyer_name || tr("psBoard.buyer")}</p>
              <p style={{ margin: '2px 0 0', fontSize: 12, color: K.textSec, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{carLabel}</p>
            </div>
            <button onClick={onClose} aria-label={tr("psBoard.close")} style={{ width: 32, height: 32, flexShrink: 0, borderRadius: '50%', background: K.raised, border: 'none', color: K.textSec, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <X size={16} />
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
            <div style={{ flex: 1, height: 6, borderRadius: 99, background: K.hover, overflow: 'hidden' }}>
              <div style={{ width: `${progress > 0 ? progress : 0}%`, height: '100%', background: done ? K.up : K.accent, transition: 'width 0.3s' }} />
            </div>
            <span style={{ fontSize: 12, fontWeight: 700, color: done ? K.up : K.textSec, minWidth: 64, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
              {done ? tr("psBoard.completed") : progress < 0 ? '–' : `${progress}%`}
            </span>
          </div>
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', padding: 16 }}>
          <PostSaleChecklist lead={deal} dark={theme !== 'plight'} theme={theme} initialTasks={initialTasks} onTasksChange={onTasksChange} onExpiryWritten={onExpiryWritten} />
        </div>
        {onViewCustomer && (
          <div style={{ padding: `12px 16px calc(12px + env(safe-area-inset-bottom))`, borderTop: `1px solid ${K.line}`, flexShrink: 0 }}>
            <button
              onClick={onViewCustomer}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: K.text, background: K.raised, border: 'none', borderRadius: 999, padding: '9px 15px', cursor: 'pointer', fontFamily: 'inherit' }}
            >
              <UserRound size={13} /> {tr("psBoard.viewCustomerRecord")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
