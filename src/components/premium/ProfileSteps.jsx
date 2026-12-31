import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { premiumDark as PD } from '../../theme/tokens';

// PROFILE-STEPS (owner, 2026-12-31: "everything to be like connected so our users knows what to do when they land on
// any section"). Settings > Public Profile reads as six numbered steps. This file is the shared furniture only:
// the step list, each step's heading, the small "i" circle that holds the long words, and the "Next" button.
// CONNECTS TO: SalesmanPremium.jsx (steps 1 to 3 and the step list), PageSiteCard.jsx (steps 4 to 6).
export const STEPS = ['you', 'id', 'link', 'look', 'delivered', 'sections'];
export const stepId = (key) => `sp-step-${key}`;
// Room for the panel's top bar and the sticky step list above the card we scroll to.
export const STEP_ANCHOR = { scrollMarginTop: 132 };
export const goStep = (key) => document.getElementById(stepId(key))?.scrollIntoView({ behavior: 'smooth', block: 'start' });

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
  return (
    <button type="button" onClick={() => goStep(to)}
      style={{ width: '100%', minHeight: 46, padding: '0 16px', borderRadius: 10, border: `1px solid ${PD.accent}`, background: 'transparent', color: PD.text, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
      {label}
    </button>
  );
}

/** The six steps, tappable, a tick on the ones already filled. `top` = where it sticks (under the top bar). */
export function StepNav({ done = {}, top = 0 }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('profileSteps.stepsLabel')}
      style={{ position: 'sticky', top, zIndex: 8, display: 'grid', gridTemplateColumns: `repeat(${STEPS.length}, minmax(0, 1fr))`, gap: 2, padding: '8px 0', background: PD.canvas, borderBottom: `1px solid ${PD.line}` }}>
      {STEPS.map((key, i) => (
        <button key={key} type="button" onClick={() => goStep(key)}
          style={{ display: 'grid', justifyItems: 'center', gap: 4, padding: 0, border: 'none', background: 'transparent', color: PD.textSec, fontFamily: 'inherit', fontSize: 10.5, fontWeight: 600, cursor: 'pointer', minWidth: 0 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: 8, border: `2px solid ${done[key] ? '#fff' : PD.textMuted}`, background: done[key] ? '#fff' : 'transparent', color: done[key] ? '#111' : PD.textSec, fontSize: 13, fontWeight: 700 }}>
            {done[key] ? <Check size={15} strokeWidth={3} aria-label={t('profileSteps.done')} /> : i + 1}
          </span>
          <span style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t(`profileSteps.path.${key}`)}</span>
        </button>
      ))}
    </nav>
  );
}
