// OFFER-NOTE: the precaution line under a seller's rebate and gifts. Words and dates: utils/offerNote.js.
// Owner design rules: no tint, no pill, no badge; only the small icon carries colour, the words follow the page's text.
import React from 'react';
import { Info } from 'lucide-react';
import { offerNote } from '../../utils/offerNote';
import { malaysiaDate } from '../../utils/myDay';

export default function OfferNote({ until, lang = 'en', many = false, style }) {
  return (
    <p className="offer-note" style={{ display: 'flex', alignItems: 'flex-start', gap: 6, margin: '8px 0 0', fontSize: 12.5, lineHeight: 1.45, fontWeight: 500, textAlign: 'left', ...style }}>
      <Info size={14} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2, color: 'var(--sp-accent,#dc2626)' }} />
      <span>{offerNote(until, malaysiaDate(), lang, many)}</span>
    </p>
  );
}
