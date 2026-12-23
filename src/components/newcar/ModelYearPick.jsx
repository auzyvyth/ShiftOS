import React from "react";
import { useTranslation } from "react-i18next";

// MODEL-YEAR (owner, 2026-12-21: a Perodua advisor still had last year's new stock and asked to
// change the year on her card). The "Tahun model" choice on a price-list model card.
//
// Shown by: NewCarForm.jsx (Add car > New > model, and editing a model card).
// Writes: nothing itself. NewCarForm saves the pick into car_listings.year, the same update that
// saves colour and description (RLS: salesman_updates_own_listings).
// DB: trigger new_car_card_fill keeps a set year (`coalesce(new.year, current year)`), so no
// migration was needed. Price, variants and specs still come from new_car_models for every year:
// a model that really changed between years would need its older version in the price list
// (deferred, see docs/HANDOVER.md "Model year on new-car cards").
// One card per model per seller (index car_listings_one_card_per_model), so a seller picks ONE
// year for a model. Listing both years side by side was scoped as a later step.
//
// Design rules: white fill, colour on the border only (no tint), square-ish corners (no pills).

export function modelYearChoices(current) {
  const now = new Date().getFullYear();
  const list = [now, now - 1];
  const cur = Number(current);
  if (cur && !list.includes(cur)) list.push(cur);
  return list.sort((a, b) => b - a);
}

export default function ModelYearPick({ value, onChange, th }) {
  const { t } = useTranslation();
  const now = new Date().getFullYear();
  const years = modelYearChoices(value);
  const picked = Number(value) || now;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 12.5, fontWeight: 600, color: th.sub }}>{t("newCarForm.modelYear")}</span>
      <div role="radiogroup" aria-label={t("newCarForm.modelYear")} style={{ display: "flex", gap: 8 }}>
        {years.map((y) => {
          const on = y === picked;
          return (
            <button key={y} type="button" role="radio" aria-checked={on} onClick={() => onChange(y)}
              style={{
                flex: 1, padding: "10px 12px", borderRadius: 10, cursor: "pointer", fontFamily: "inherit",
                fontSize: 14, fontWeight: on ? 700 : 600, fontVariantNumeric: "tabular-nums",
                background: th.input, color: th.fg, border: `${on ? 2 : 1}px solid ${on ? "var(--sp-accent,#dc2626)" : th.line}`,
              }}>
              {y}
            </button>
          );
        })}
      </div>
      <span style={{ fontSize: 11.5, color: th.sub, lineHeight: 1.5 }}>
        {picked < now ? t("newCarForm.modelYearOlderNote") : t("newCarForm.modelYearNote")}
      </span>
    </div>
  );
}
