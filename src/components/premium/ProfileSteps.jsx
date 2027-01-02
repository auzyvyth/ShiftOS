import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { premiumDark as PD } from '../../theme/tokens';

// PROFILE-STEPS (owner, 2026-12-31: "everything to be like connected so our users knows what to do when they land on
// any section"). Settings > Public Profile reads as six numbered steps, ONE TAB EACH (owner, 2027-01-02: "make it into
// tabs instead of just one long scroll ... load faster"). This file is the shared furniture only: which tab is open,
// the tab bar, each step's heading, the small "i" circle that holds the long words, and the "Next" button.
// CONNECTS TO: SalesmanPremium.jsx (steps 1 to 3 and the step list), PageSiteCard.jsx (steps 4 to 6).
export const STEPS = ['you', 'id', 'link', 'look', 'delivered', 'sections'];
export const stepId = (key) => `sp-step-${key}`;
// Room for the panel's top bar and the sticky step list above the card we scroll to.
export const STEP_ANCHOR = { scrollMarginTop: 132 };
// The tab a deep link's field sits on (the SEO checklist and the dashboard send people to a field, not to a tab).
export const FIELD_STEP = { 'sp-name-field': 'you', 'sp-nick-field': 'you', 'sp-bio-field': 'you', 'sp-photo-field': 'link', 'sp-hero-field': 'look', 'sp-look': 'look' };

const StepTabsContext = createContext({ active: 'you', seen: STEPS, show: () => {}, go: () => {}, trim: () => {} });
export const StepTabsProvider = StepTabsContext.Provider;
export const useStepContext = () => useContext(StepTabsContext);

// A step is only built once it has been opened, and stays built (hidden) after that, so nothing typed in it is lost
// by looking at another one. `trim` forgets the others once the seller has left the screen.
export function useStepTabs() {
  const [state, setState] = useState({ active: 'you', seen: ['you'] });
  const show = useCallback((key) => setState((s) => (s.active === key && s.seen.includes(key) ? s
    : { active: key, seen: s.seen.includes(key) ? s.seen : [...s.seen, key] })), []);
  const go = useCallback((key) => {
    show(key);
    // Only scroll when the new tab would start above the fold (the Next button sits at the foot of a long one).
    requestAnimationFrame(() => {
      const el = document.getElementById(stepId(key));
      if (el && el.getBoundingClientRect().top < STEP_ANCHOR.scrollMarginTop) el.scrollIntoView({ block: 'start' });
    });
  }, [show]);
  const trim = useCallback(() => setState((s) => (s.seen.length > 1 ? { active: s.active, seen: [s.active] } : s)), []);
  return useMemo(() => ({ active: state.active, seen: state.seen, show, go, trim }), [state, show, go, trim]);
}

export function StepPanel({ step, gap = 14, children }) {
  const { active, seen } = useStepContext();
  if (!seen.includes(step)) return null;
  const open = active === step;
  return (
    <div id={stepId(step)} role="tabpanel" style={{ ...STEP_ANCHOR, display: open ? 'flex' : 'none', flexDirection: 'column', gap }}>
      {children}
    </div>
  );
}

/** A heading row with an "i" circle at the end; the long words open under it on tap. */
export function TipRow({ tip, children, style }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div style={style}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10 }}>{children}</div>
        {tip && (
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={t('profileSteps.info')}
            style={{ flexShrink: 0, width: 22, height: 22, padding: 0, borderRadius: '50%', border: `1px solid ${PD.textMuted}`, background: 'transparent', color: PD.textSec, fontFamily: 'inherit', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
            i
          </button>
        )}
      </div>
      {tip && open && (
        <p style={{ margin: '8px 0 0', padding: '10px 12px', borderRadius: 10, border: `1px solid ${PD.line}`, fontSize: 12.5, lineHeight: 1.5, color: PD.textSec }}>{tip}</p>
      )}
    </div>
  );
}

export function StepHead({ step, title, sub, tip }) {
  return (
    <TipRow tip={tip}>
      <span aria-hidden="true" style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: 8, border: `2px solid ${PD.textMuted}`, color: PD.text, fontSize: 13, fontWeight: 700 }}>
        {STEPS.indexOf(step) + 1}
      </span>
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: PD.text }}>{title}</p>
        {sub && <p style={{ margin: '2px 0 0', fontSize: 12, color: PD.textMuted }}>{sub}</p>}
      </div>
    </TipRow>
  );
}

/** "Next: ..." at the foot of a step. White fill is kept for picked things, so this one is a red outline. */
export function NextButton({ to, label }) {
  const { go } = useStepContext();
  return (
    <button type="button" onClick={() => go(to)}
      style={{ width: '100%', minHeight: 46, padding: '0 16px', borderRadius: 10, border: `1px solid ${PD.accent}`, background: 'transparent', color: PD.text, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
      {label}
    </button>
  );
}

/** The six steps as tabs, a tick on the ones already filled. `top` = where it sticks (under the top bar). */
export function StepNav({ done = {}, top = 0 }) {
  const { t } = useTranslation();
  const { active, go } = useStepContext();
  return (
    <nav role="tablist" aria-label={t('profileSteps.stepsLabel')}
      style={{ position: 'sticky', top, zIndex: 8, display: 'grid', gridTemplateColumns: `repeat(${STEPS.length}, minmax(0, 1fr))`, gap: 2, padding: '8px 0 0', background: PD.canvas, borderBottom: `1px solid ${PD.line}`, transition: 'top .25s ease' }}>
      {STEPS.map((key, i) => (
        <button key={key} type="button" role="tab" aria-selected={active === key} onClick={() => go(key)}
          style={{ display: 'grid', justifyItems: 'center', gap: 4, padding: '0 0 6px', border: 'none', borderBottom: `3px solid ${active === key ? PD.accent : 'transparent'}`, background: 'transparent', color: active === key ? PD.text : PD.textSec, fontFamily: 'inherit', fontSize: 10.5, fontWeight: active === key ? 800 : 600, cursor: 'pointer', minWidth: 0 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: 8, border: `2px solid ${done[key] ? '#fff' : active === key ? PD.accent : PD.textMuted}`, background: done[key] ? '#fff' : 'transparent', color: done[key] ? '#111' : active === key ? PD.text : PD.textSec, fontSize: 13, fontWeight: 700 }}>
            {done[key] ? <Check size={15} strokeWidth={3} aria-label={t('profileSteps.done')} /> : i + 1}
          </span>
          <span style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t(`profileSteps.path.${key}`)}</span>
        </button>
      ))}
    </nav>
  );
}
