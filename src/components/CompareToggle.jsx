// NEWCAR-CMP: the compare button for a new MODEL (the same round button ShowroomCard has for a listing).
// `ids` are that model's cards (hooks/useModelCards.js): any one of them in the tray means "added", and
// tapping again takes them out. No card yet = no button.
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight } from 'lucide-react';
import { useCompare, MAX } from '../hooks/useCompare';

export default function CompareToggle({ ids, name, className = 'sc-tool cmp-tog', label }) {
  const { compareIds, addToCompare, removeFromCompare } = useCompare();
  const { t } = useTranslation();
  if (!ids?.length) return null;
  const inTray = ids.filter((id) => compareIds.includes(id));
  const on = inTray.length > 0;
  const full = !on && compareIds.length >= MAX;
  const words = on ? t('card.removeCompare') : t('card.compare');
  return (
    <button
      type="button"
      className={`${className}${on ? ' on' : ''}`}
      aria-pressed={on}
      aria-label={`${words} ${name || ''}`.trim()}
      title={words}
      data-usage={on ? undefined : 'compare'}
      disabled={full}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (on) inTray.forEach(removeFromCompare);
        else addToCompare(ids[0]);
      }}
    >
      <ArrowLeftRight size={15} aria-hidden="true" />
      {label && <span>{on ? label.on : label.off}</span>}
    </button>
  );
}
