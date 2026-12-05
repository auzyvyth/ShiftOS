import { valLabel } from '../../utils/valLabel';

// One filter the assistant applied, in the buyer's language.
export function chipLabel(c, t) {
  if (c.not) return t('askbot.c.not', { x: chipLabel({ ...c, not: false }, t) });
  const n = (v) => Number(v).toLocaleString('en-MY');
  switch (c.kind) {
    case 'seats': return c.exact != null ? t('askbot.c.seatsExact', { n: c.exact }) : t('askbot.c.seatsMin', { n: c.min });
    case 'hp': return c.max != null ? t('askbot.c.hpMax', { n: c.max }) : t('askbot.c.hpMin', { n: c.min });
    case 'cc': return t('askbot.c.cc', { v: c.label });
    case 'price':
      if (c.monthly) return t('askbot.c.monthly', { m: n(c.monthly), max: n(c.max) });
      if (c.min != null && c.max != null) return t('askbot.c.priceRange', { a: n(c.min), b: n(c.max) });
      return c.max != null ? t('askbot.c.priceMax', { n: n(c.max) }) : t('askbot.c.priceMin', { n: n(c.min) });
    case 'mileage': return t('askbot.c.km', { n: n(c.max) });
    case 'year':
      if (c.min != null && c.max != null) return c.min === c.max ? String(c.min) : t('askbot.c.yearRange', { a: c.min, b: c.max });
      return c.min != null ? t('askbot.c.yearMin', { y: c.min }) : t('askbot.c.yearMax', { y: c.max });
    case 'colour': return c.values.map((v) => t(`askbot.colour.${v}`, { defaultValue: v })).join(' / ').toLowerCase();
    case 'body': return c.values.map((v) => valLabel('body', v)).join(' / ');
    case 'fuel': return c.values.length > 1 ? 'hybrid' : c.values[0].toLowerCase();
    case 'tx': return c.value === 'Auto' ? t('askbot.c.auto') : 'manual';
    case 'state': return t('askbot.c.inState', { s: c.value });
    case 'brand':
      if (c.group) return t(`askbot.g.${c.group}`);
      return c.values ? c.values.join(', ') : c.value;
    case 'need': return t(`askbot.need.${c.value}`, { defaultValue: c.value });
    case 'model': return `${c.brand} ${c.model}`;
    case 'condition': return c.value === 'recon' ? t('askbot.c.recon') : t('askbot.c.used');
    case 'owners': return t('askbot.c.owner');
    case 'hot': return t('askbot.c.hot');
    case 'term': return `"${c.value}"`;
    default: return c.label;
  }
}

export const summaryOf = (constraints, t) => constraints.map((c) => chipLabel(c, t)).join(', ');
