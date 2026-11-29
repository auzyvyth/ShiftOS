import React from "react";
import { TERMS, PRIVACY, DPA, LEGAL_META } from "../../legal/legalDocs";

// Two surfaces read this text: the dealer signup is still DARK, the sole-seller signup is LIGHT (the light
// wizard showed the dark colours as white on white). `light` swaps every colour; the words never change.
const PAL = {
  dark:  { head: "#E8EDF5", rule: "1px solid rgba(220,38,38,0.3)", body: "rgba(232,237,245,0.55)", label: "rgba(220,38,38,0.8)", note: "rgba(220,38,38,0.05)", noteLine: "1px solid rgba(220,38,38,0.15)", noteText: undefined },
  light: { head: "#111827", rule: "1px solid rgba(17,24,39,0.12)", body: "#374151", label: "#b91c1c", note: "#eceef1", noteLine: "none", noteText: "#374151" },
};

function LegalSection({ title, children, c, light }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <div style={light
        ? { fontSize: 15, fontWeight: 700, letterSpacing: "0.04em", color: c.head, borderBottom: c.rule, paddingBottom: 8, marginBottom: 14 }
        : { fontFamily: "'Bebas Neue',cursive", fontSize: 18, letterSpacing: 3, color: c.head, borderBottom: c.rule, paddingBottom: 6, marginBottom: 14 }}>{title}</div>
      {children}
    </div>
  );
}

function LP({ children, c, style }) {
  return <p style={{ fontSize: 12, color: c.body, lineHeight: 1.75, marginBottom: 10, ...style }}>{children}</p>;
}

function LH({ children, c }) {
  return <p style={{ fontSize: 11, fontFamily: "'Azeret Mono',monospace", color: c.label, letterSpacing: 1, marginTop: 14, marginBottom: 6 }}>{children}</p>;
}

export default function LegalContent({ light = false }) {
  const c = light ? PAL.light : PAL.dark;
  return (
    <div style={{ padding: "0 2px" }}>
      <LegalSection c={c} light={light} title="TERMS OF SERVICE — ShiftOS / drevo.my">
        <LP c={c}>Effective Date: {LEGAL_META.effectiveDate}. {TERMS.intro}</LP>
        {TERMS.sections.map((sec) => (
          <React.Fragment key={sec.h}>
            <LH c={c}>{sec.h}</LH>
            {sec.p.map((para, i) => <LP key={i} c={c}>{para}</LP>)}
          </React.Fragment>
        ))}
      </LegalSection>

      <LegalSection c={c} light={light} title="PRIVACY POLICY — ShiftOS / drevo.my">
        <LP c={c}>Effective Date: {LEGAL_META.effectiveDate}. {PRIVACY.intro}</LP>
        {PRIVACY.sections.map((sec) => (
          <React.Fragment key={sec.h}>
            <LH c={c}>{sec.h}</LH>
            {sec.p.map((para, i) => <LP key={i} c={c}>{para}</LP>)}
          </React.Fragment>
        ))}
      </LegalSection>

      <LegalSection c={c} light={light} title="DATA PROCESSING AGREEMENT — ShiftOS / drevo.my">
        <LP c={c}>{DPA.intro}</LP>
        {DPA.sections.map((sec) => (
          <React.Fragment key={sec.h}>
            <LH c={c}>{sec.h}</LH>
            {sec.p.map((para, i) => <LP key={i} c={c}>{para}</LP>)}
          </React.Fragment>
        ))}
        <LP c={c} style={{ marginTop: 20, padding: "12px 14px", background: c.note, border: c.noteLine, borderRadius: light ? 10 : 2, color: c.noteText || c.body }}>
          By scrolling to the bottom and clicking "I Agree — Continue", you confirm that you have read, understood, and agree to the Terms of Service, Privacy Policy, and Data Processing Agreement above. Your consent is recorded with a timestamp in compliance with the Personal Data Protection Act 2010 (Malaysia).
        </LP>
      </LegalSection>
    </div>
  );
}
