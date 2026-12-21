// CHAT-SEND: the small pieces every + sheet form shares (field, choice buttons, send button, error line), so the
// seven forms in sellerForms.jsx and buyerForms.jsx look the same. White fills, colour on borders only, radius 10.
import React from 'react';
import { Loader2 } from 'lucide-react';
import { C } from './chatKinds';

export const fieldStyle = {
  width: '100%', boxSizing: 'border-box', minHeight: 44, borderRadius: 10, border: `1px solid ${C.line}`,
  background: C.white, color: C.ink, padding: '0 12px', fontSize: 15, fontFamily: C.font, outline: 'none',
};

export function Field({ label, hint, children }) {
  return (
    <label style={{ display: 'block', marginTop: 12 }}>
      <span style={{ display: 'block', fontSize: 12.5, fontWeight: 600, color: C.sub, marginBottom: 6 }}>{label}</span>
      {children}
      {hint && <span style={{ display: 'block', fontSize: 11.5, color: C.muted, marginTop: 5, lineHeight: 1.4 }}>{hint}</span>}
    </label>
  );
}

// A row of choices. The picked one gets a red border and red words; the fill stays white.
export function Choices({ label, options, value, onChange }) {
  return (
    <div style={{ marginTop: 12 }}>
      {label && <p style={{ margin: '0 0 6px', fontSize: 12.5, fontWeight: 600, color: C.sub }}>{label}</p>}
      <div role="radiogroup" aria-label={label} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {options.map(([v, text]) => {
          const on = value === v;
          return (
            <button key={String(v)} type="button" role="radio" aria-checked={on} onClick={() => onChange(on ? null : v)}
              style={{ minHeight: 40, padding: '0 13px', borderRadius: 10, border: `1.5px solid ${on ? C.red : C.line}`, background: C.white,
                color: on ? C.redDark : C.ink, fontSize: 13.5, fontWeight: on ? 700 : 500, fontFamily: C.font, cursor: 'pointer' }}>
              {text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SendButton({ children, onClick, disabled, busy }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled || busy}
      style={{ width: '100%', minHeight: 48, marginTop: 16, borderRadius: 10, border: `1.5px solid ${disabled ? C.line : C.ink}`,
        // Ink, not red: the owner's rule keeps colour to borders; the approved mockup's main buttons are ink.
        background: disabled ? C.white : C.ink, color: disabled ? C.muted : C.white, fontSize: 15, fontWeight: 700, fontFamily: C.font,
        cursor: disabled || busy ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      {busy && <Loader2 size={16} className="animate-spin" />}{children}
    </button>
  );
}

export const ErrorLine = ({ text }) => (text
  ? <p role="alert" style={{ margin: '10px 0 0', fontSize: 12.5, color: C.redDark, lineHeight: 1.45 }}>{text}</p>
  : null);

export const Intro = ({ text }) => <p style={{ margin: '0 0 4px', fontSize: 13, color: C.sub, lineHeight: 1.5 }}>{text}</p>;

// Digits only, for money and mileage boxes.
export const digits = (v, max = 7) => String(v ?? '').replace(/\D/g, '').slice(0, max);
