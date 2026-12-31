// One pick on one end of a Min/Max (or From/To) range. Used by the tabbed range popup on the
// /showroom chips (components/listing/showroom/FilterChips.jsx). Reads and writes nothing.

// `values` = { lo, hi } as the picker holds them ('' = no limit). The range never crosses: when
// the new pick clashes, the OTHER end is cleared. `sameOk` = both ends may be equal (years).
export function rangePick(values, end, value, { sameOk = false } = {}) {
  const next = { ...values, [end]: value };
  const lo = Number(next.lo);
  const hi = Number(next.hi);
  if (lo && hi && (sameOk ? lo > hi : lo >= hi)) next[end === 'lo' ? 'hi' : 'lo'] = '';
  return next;
}
