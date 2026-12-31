import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { premiumDark as P } from "../../theme/tokens";
import { EMPTY_FILTERS, activeFilterCount, filterOptions } from "../../utils/listingSearch";

// The search field + "Filters" button above the Listings tab's status tabs (Spark, Drive, Apex).
// The panel is closed until asked for, so the tab gains one row only. State lives here; the tab
// filters its own list with `filterListings` (utils/listingSearch.js).

// Clears the search when `resetKey` changes to something (the add form opening, the share tour
// pointing at a car): that car must not be hidden by what was typed before.
export function useListingSearch(resetKey) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  useEffect(() => { if (resetKey) setFilters(EMPTY_FILTERS); }, [resetKey]);
  return { filters, setFilters, clear: () => setFilters(EMPTY_FILTERS) };
}

export default function ListingSearch({ cars, filters, onChange, onClear, showDealerOnly = false, onDealerOnly }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const count = activeFilterCount(filters);
  const { brands, years, transmissions } = filterOptions(cars);
  const dealerCount = cars.filter((c) => c.isDealerStock).length;
  const set = (key) => (e) => onChange({ ...filters, [key]: e.target.value });

  // White-on-dark as the panel already is; a set filter is shown by its BORDER, never a tinted fill.
  const box = (on) => ({ height: 40, boxSizing: "border-box", borderRadius: P.radius.row, border: `1px solid ${on ? P.accent : P.line}`, background: P.card, color: P.text, fontFamily: "inherit", fontSize: 13, outline: "none" });
  // 16px in fields: anything smaller makes an iPhone zoom the page on focus.
  const field = (on) => ({ ...box(on), width: "100%", minWidth: 0, padding: "0 10px", fontSize: 16, background: P.raised });
  const label = { display: "flex", flexDirection: "column", gap: 4, minWidth: 0, fontSize: 12, color: P.textMuted };

  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: "flex", gap: 8 }}>
        <div style={{ ...box(!!filters.q), flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 8, padding: "0 4px 0 12px" }}>
          <Search size={15} color={P.textMuted} style={{ flexShrink: 0 }} />
          <input
            type="text" inputMode="search" enterKeyHint="search" value={filters.q} onChange={set("q")}
            onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
            placeholder={t("listingSearch.placeholder")} aria-label={t("listingSearch.placeholder")}
            style={{ flex: 1, minWidth: 0, height: "100%", background: "none", border: "none", outline: "none", color: P.text, fontFamily: "inherit", fontSize: 16 }}
          />
          {filters.q && (
            <button type="button" onClick={() => onChange({ ...filters, q: "" })} aria-label={t("listingSearch.clear")}
              style={{ width: 32, height: 32, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", color: P.textSec, cursor: "pointer" }}>
              <X size={15} />
            </button>
          )}
        </div>
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
          style={{ ...box(open || count > 0), flexShrink: 0, display: "flex", alignItems: "center", gap: 7, padding: "0 14px", fontWeight: 600, cursor: "pointer" }}>
          <SlidersHorizontal size={14} />
          {t("listingSearch.filters")}{count > 0 ? ` (${count})` : ""}
        </button>
      </div>

      {open && (
        <div style={{ marginTop: 8, padding: 14, borderRadius: P.radius.row, border: `1px solid ${P.line}`, background: P.card }}>
          {showDealerOnly && (
            <label style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 32, marginBottom: 12, fontSize: 13, fontWeight: 600, color: P.text, cursor: "pointer" }}>
              <input type="checkbox" checked={filters.dealerOnly} onChange={(e) => onDealerOnly(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: P.accent, flexShrink: 0 }} />
              <span style={{ flex: 1 }}>{t("listingSearch.dealerOnly")}</span>
              <span style={{ fontWeight: 500, color: P.textMuted, fontVariantNumeric: "tabular-nums" }}>{dealerCount}</span>
            </label>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(135px,1fr))", gap: 10 }}>
            <label style={label}>{t("listingSearch.brand")}
              <select value={filters.brand} onChange={set("brand")} style={field(!!filters.brand)}>
                <option value="">{t("listingSearch.all")}</option>
                {brands.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </label>
            <label style={label}>{t("listingSearch.yearFrom")}
              <select value={filters.yearFrom} onChange={set("yearFrom")} style={field(!!filters.yearFrom)}>
                <option value="">{t("listingSearch.all")}</option>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </label>
            <label style={label}>{t("listingSearch.priceMin")}
              <input type="text" inputMode="numeric" value={filters.priceMin} onChange={set("priceMin")} placeholder="RM" style={field(!!filters.priceMin)} />
            </label>
            <label style={label}>{t("listingSearch.priceMax")}
              <input type="text" inputMode="numeric" value={filters.priceMax} onChange={set("priceMax")} placeholder="RM" style={field(!!filters.priceMax)} />
            </label>
            <label style={label}>{t("listingSearch.transmission")}
              <select value={filters.transmission} onChange={set("transmission")} style={field(!!filters.transmission)}>
                <option value="">{t("listingSearch.all")}</option>
                {transmissions.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </label>
          </div>
          {count > 0 && (
            <button type="button" onClick={onClear}
              style={{ marginTop: 12, height: 32, padding: 0, background: "none", border: "none", color: P.textSec, fontFamily: "inherit", fontSize: 12.5, fontWeight: 600, cursor: "pointer", textDecoration: "underline" }}>
              {t("listingSearch.clearAll")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
