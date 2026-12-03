import i18n from "../i18n/config";

// Stored option values (what CarForm saves: fuel, gearbox, colour, body) shown in
// the buyer's language via cdp.val.*. Free text a seller typed ("Pearl White") is
// not in the list and passes through unchanged.
export const valLabel = (group, v) => {
  if (!v) return v;
  const k = String(v).toLowerCase().replace(/[^a-z0-9]/g, "");
  return i18n.t(`cdp.val.${group}.${k}`, { defaultValue: v });
};
