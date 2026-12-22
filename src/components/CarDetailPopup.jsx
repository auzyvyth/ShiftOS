import React from "react";
import { useModalHistory } from '../hooks/useModalHistory';
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import {
  Car, ChevronLeft, ChevronRight, Copy, FileText, Hash,
  MapPin, PlayCircle, X, ZoomIn,
} from "lucide-react";
import { DOC_TYPES } from "../utils/docTypes";
import { getCategoryCfg } from "../utils/serviceCategories";
import { calcMonthly, defaultEir } from "../utils/financing";
import { isHttpUrl } from "../utils/newCars";
import { panel, panelType as T, panelRadius, premiumDark as P, withAlpha } from "../theme/tokens";

// Shared by SalesmanLite and SalesmanPremium (both used to carry their own
// near-identical ~900-line copy of this popup — see CLAUDE.md "one
// implementation, shared"). Each caller supplies its own `actions` (Copy
// Link / WA Caption / AI Caption / Broadcast etc.) since those differ by
// plan; everything else — gallery, fields, tabs — is identical.
//
// theme="premium" (SIMPLE-2, 2026-10-25): Salesman Premium is moving to the
// `premiumDark` palette, so its popup maps the same layout onto those tones:
// depth by tone (no outlines), red only for fills, mint the only green, and
// the rainbow chips (performance figures, document types, add-on categories,
// the "save" badge) go neutral. Lite passes nothing and keeps `panel`.
const PREMIUM_C = {
  ...panel,
  bg: P.canvas, surface: P.card, surfaceRaised: P.hover,
  fillSubtle: P.raised, fill: P.raised, fillStrong: P.hover,
  line: P.line, border: "transparent", borderStrong: "rgba(255,255,255,0.12)",
  text: P.text, textSec: P.textSec, textMuted: P.textMuted, textDim: P.textMuted,
  accent: P.accent, danger: P.accentText, dangerText: P.accentText,
  warnText: P.textSec, successText: P.up, info: P.textSec, infoText: P.text, infoTextHi: P.text,
};
const PREMIUM_R = { ...panelRadius, sm: P.radius.row, md: P.radius.row, lg: P.radius.card };

// A plain comma/newline split also cuts a thousands-separator number in half
// — "28,595 km" typed into the features box became two tags, "28" and "595
// km". Numbers are masked out before splitting and restored after.
const parseTags = (str) => {
  if (!str) return [];
  const numbers = [];
  const masked = String(str).replace(/\d{1,3}(?:,\d{3})+/g, (m) => {
    numbers.push(m);
    return `@@N${numbers.length - 1}@@`;
  });
  return masked
    .split(/[\n,]+/)
    .map((s) => s.replace(/@@N(\d+)@@/g, (_, i) => numbers[Number(i)]).trim())
    .filter(Boolean);
};

const copyText = (text, label) => {
  if (!text) return;
  navigator.clipboard.writeText(String(text)).then(() => toast.success(`${label} copied`));
};

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" }) : null);

const Row = ({ C, k, v, valueColor }) => (
  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "9px 0", borderBottom: `1px solid ${C.line}` }}>
    <span style={{ fontSize: T.size.sm, color: C.textMuted }}>{k}</span>
    <span style={{ fontSize: T.size.base, color: valueColor || C.textSec, textAlign: "right" }}>{v ?? "—"}</span>
  </div>
);

const Grid = ({ C, rows }) => (
  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 20 }}>
    {rows.map(({ k, v, valueColor }) => <Row key={k} C={C} k={k} v={v} valueColor={valueColor} />)}
  </div>
);

const TABS = ["specs", "mechanical", "paperwork", "features", "options"];

export default function CarDetailPopup({
  selectedCar, carStatsMap,
  carDetailImgIdx, carDetailTab, carDetailLbOpen, isMobile,
  setCarDetailImgIdx, setCarDetailTab, setCarDetailLbOpen, setSelectedCar,
  actions = [], theme,
  // A block the host page adds under the tabs (Salesman Premium: the Pro per-car platform views,
  // src/components/pro/CarPlatformViews.jsx). Lite and the dealer pass nothing.
  extra = null,
}) {
  const mono = theme === "premium";
  const C = mono ? PREMIUM_C : panel;
  const R = mono ? PREMIUM_R : panelRadius;
  const font = mono ? "inherit" : "system-ui, sans-serif";
  const pick = mono ? P.text : C.accent; // selected thumb + tab: ink on premium, red fills only
  // Back closes the photo viewer first, then the car (before the early return:
  // hooks must run on every render).
  const { t } = useTranslation();
  useModalHistory(!!selectedCar, () => setSelectedCar(null));
  useModalHistory(!!selectedCar && !!carDetailLbOpen, () => setCarDetailLbOpen(false));
  const car = selectedCar;
  if (!car) return null;

  const images = Array.isArray(car.images) && car.images.length > 0 ? car.images : [];
  const sp = car.selling_price || 0;
  const op = car.original_price || null;
  const saving = op && op > sp ? op - sp : 0;
  const monthly = calcMonthly(sp, car);
  const stats = carStatsMap[car.id] ?? {};
  const views = stats.views || 0;
  const enqs = stats.enquiries || 0;
  const cvr = views > 0 ? ((enqs / views) * 100).toFixed(1) : null;
  const features = parseTags(car.features);
  const docs = Array.isArray(car.car_documents) ? car.car_documents : [];

  const rtExpiry = car.road_tax_expiry ? new Date(car.road_tax_expiry) : null;
  const rtDays = rtExpiry ? Math.ceil((rtExpiry - Date.now()) / 86400000) : null;
  const rtColor = rtDays == null ? C.textSec : rtDays < 0 ? C.dangerText : rtDays <= 30 ? C.warnText : C.textSec;
  const rtLabel = rtExpiry ? `${fmtDate(rtExpiry)}${rtDays < 0 ? " (expired)" : rtDays <= 30 ? ` (${rtDays}d left)` : ""}` : null;

  const close = () => {
    setSelectedCar(null);
    setCarDetailImgIdx(0);
    setCarDetailTab("specs");
    setCarDetailLbOpen(false);
  };

  const navBtn = (side, onClick) => (
    <button
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      style={{ position: "absolute", [side]: 8, top: "50%", transform: "translateY(-50%)", width: 30, height: 30, borderRadius: R.sm, background: "rgba(0,0,0,0.55)", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
    >
      {side === "left" ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
    </button>
  );

  const identityChip = (label, value, onCopy) => (
    <button
      key={label}
      onClick={onCopy}
      style={{ display: "flex", alignItems: "center", gap: 6, background: C.fill, border: `1px solid ${C.border}`, borderRadius: R.sm, padding: "6px 10px", cursor: "pointer" }}
    >
      <Hash size={11} color={C.textMuted} />
      <span style={{ fontSize: T.size.sm, color: C.textMuted }}>{label}</span>
      <span style={{ fontSize: T.size.base, color: C.text, fontFamily: "monospace" }}>{value}</span>
      <Copy size={10} color={C.textMuted} />
    </button>
  );

  return (
    <>
      <div
        onClick={close}
        style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(0,0,0,0.82)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", overflowY: "auto" }}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ position: "relative", margin: isMobile ? 0 : "24px auto", maxWidth: isMobile ? "100vw" : 1000, width: isMobile ? "100vw" : "calc(100vw - 48px)", height: isMobile ? "100dvh" : undefined, maxHeight: isMobile ? "100dvh" : "calc(100vh - 48px)", background: C.surface, border: `1px solid ${C.border}`, borderRadius: isMobile ? 0 : R.lg, overflow: "hidden", display: "flex", flexDirection: "column", fontFamily: font }}
        >
          <button
            onClick={close}
            style={{ position: "absolute", top: 14, right: 14, zIndex: 10, width: 36, height: 36, borderRadius: R.sm, background: C.fill, border: `1px solid ${C.border}`, color: C.textMuted, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            <X size={16} />
          </button>

          <div style={{ display: "flex", flex: 1, minHeight: 0, overflowY: "auto", flexDirection: isMobile ? "column" : "row" }}>
            {/* LEFT — gallery + details */}
            <div style={{ flex: 1, minWidth: 0, padding: isMobile ? 16 : 24, borderRight: isMobile ? "none" : `1px solid ${C.border}`, overflowY: isMobile ? "visible" : "auto" }}>
              {images.length > 0 ? (
                <div style={{ display: "flex", gap: 8 }}>
                  <div style={{ width: 60, display: "flex", flexDirection: "column", gap: 5, maxHeight: isMobile ? 180 : 300, overflowY: "auto" }}>
                    {images.map((img, i) => (
                      <div
                        key={i}
                        onClick={() => setCarDetailImgIdx(i)}
                        style={{ width: 60, height: 44, borderRadius: 4, cursor: "pointer", flexShrink: 0, background: C.bg, border: i === carDetailImgIdx ? `1px solid ${pick}` : `1px solid ${C.border}`, overflow: "hidden", opacity: i === carDetailImgIdx ? 1 : 0.45 }}
                      >
                        <img src={img} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
                      </div>
                    ))}
                  </div>
                  <div style={{ flex: 1, position: "relative", background: C.bg, borderRadius: R.sm, overflow: "hidden", height: isMobile ? 180 : 300, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <img
                      src={images[carDetailImgIdx]}
                      alt=""
                      onClick={() => setCarDetailLbOpen(true)}
                      style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", cursor: "zoom-in", display: "block" }}
                    />
                    {images.length > 1 && (
                      <>
                        {navBtn("left", () => setCarDetailImgIdx((i) => (i - 1 + images.length) % images.length))}
                        {navBtn("right", () => setCarDetailImgIdx((i) => (i + 1) % images.length))}
                      </>
                    )}
                    <button
                      onClick={() => setCarDetailLbOpen(true)}
                      style={{ position: "absolute", bottom: 8, right: 8, width: 28, height: 28, borderRadius: R.sm, background: "rgba(0,0,0,0.55)", backdropFilter: "blur(8px)", border: "1px solid rgba(255,255,255,0.12)", color: C.textMuted, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
                    >
                      <ZoomIn size={13} />
                    </button>
                    {images.length > 1 && (
                      <span style={{ position: "absolute", bottom: 8, left: 8, fontSize: T.size.sm, color: C.textMuted, background: "rgba(0,0,0,0.55)", borderRadius: 4, padding: "2px 7px" }}>
                        {carDetailImgIdx + 1} / {images.length}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div style={{ height: isMobile ? 160 : 260, background: C.fillSubtle, borderRadius: R.sm, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Car size={40} color={C.textDim} />
                </div>
              )}

              {/* Header */}
              <div style={{ marginTop: 18 }}>
                <p style={{ fontSize: T.size.xs, color: C.textMuted, textTransform: "uppercase", letterSpacing: T.track.label, margin: 0 }}>{car.brand}</p>
                <p style={{ fontSize: T.size.xl, fontWeight: T.weight.normal, color: C.text, margin: "4px 0 0", lineHeight: 1.2 }}>
                  {car.model}{car.variant ? ` ${car.variant}` : ""}
                </p>
                <p style={{ fontSize: T.size.sm, color: C.textMuted, margin: "6px 0 0" }}>
                  {[car.year, car.body_type, car.transmission, car.fuel_type].filter(Boolean).join(" · ")}
                </p>
                {(car.city || car.state) && (
                  <p style={{ fontSize: T.size.sm, color: C.textMuted, margin: "4px 0 0", display: "flex", alignItems: "center", gap: 4 }}>
                    <MapPin size={11} /> {[car.city, car.state].filter(Boolean).join(", ")}
                  </p>
                )}
              </div>

              {/* Description — the seller's own free-text "About" copy, previously write-only */}
              {car.specs && (
                <p style={{ fontSize: T.size.base, color: C.textSec, margin: "10px 0 0", lineHeight: 1.5 }}>{car.specs}</p>
              )}

              {/* Identity — VIN / plate, tap to copy. The reason this popup got rebuilt. */}
              {(car.vin_number || car.plate_number) && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                  {car.vin_number && identityChip("VIN", car.vin_number, () => copyText(car.vin_number, "VIN"))}
                  {car.plate_number && identityChip("Plate", car.plate_number, () => copyText(car.plate_number, "Plate number"))}
                </div>
              )}

              {/* Price */}
              <div style={{ marginTop: 14 }}>
                <p style={mono ? { fontSize: 28, fontWeight: 700, letterSpacing: "-0.01em", fontVariantNumeric: "tabular-nums", color: C.text, margin: 0, lineHeight: 1.1 } : { fontFamily: "'Bebas Neue', sans-serif", fontSize: T.size.hero, color: C.text, margin: 0, lineHeight: 1 }}>
                  {sp ? `RM ${sp.toLocaleString("en-MY")}` : "—"}
                </p>
                {saving > 0 && (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 4 }}>
                    <span style={{ fontSize: T.size.sm, color: C.textDim, textDecoration: "line-through" }}>RM {op.toLocaleString("en-MY")}</span>
                    <span style={{ fontSize: T.size.xs, color: C.infoTextHi, background: withAlpha(C.info, 0.12), border: `1px solid ${withAlpha(C.info, 0.25)}`, borderRadius: 4, padding: "1px 6px" }}>
                      {t("carPopup.save")} RM {saving.toLocaleString("en-MY")}
                    </span>
                  </div>
                )}
                {monthly > 0 && (
                  <p style={{ fontSize: T.size.sm, color: C.textMuted, marginTop: 4 }}>{t("carPopup.estMonthly", { amount: monthly.toLocaleString(), rate: defaultEir(car) })}</p>
                )}
              </div>

              {/* The five-figure strip (mileage, engine, transmission, fuel, colour)
                  was removed 2026-10-25 (owner): each figure was already in the
                  line under the title and again in the Specs tab. Engine size
                  lived only in the strip, so it moved into Specs. */}
              {/* Tabs */}
              <div style={{ display: "flex", borderBottom: `1px solid ${C.border}`, margin: "18px 0 16px", overflowX: "auto" }}>
                {TABS.map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setCarDetailTab(tab)}
                    style={{ padding: "8px 14px", fontSize: T.size.sm, whiteSpace: "nowrap", color: carDetailTab === tab ? C.text : C.textMuted, background: "none", border: "none", borderBottom: carDetailTab === tab ? `2px solid ${pick}` : "2px solid transparent", cursor: "pointer", fontFamily: font }}
                  >
                    {t(`carPopup.tab.${tab}`)}
                  </button>
                ))}
              </div>

              {carDetailTab === "specs" && (
                <Grid C={C} rows={[
                  { k: t("carPopup.k.year"), v: car.year || "—" },
                  { k: t("carPopup.k.condition"), v: car.condition || "—" },
                  { k: t("carPopup.k.bodyType"), v: car.body_type || "—" },
                  { k: t("carPopup.k.colour"), v: car.colour || "—" },
                  { k: t("carPopup.k.mileage"), v: car.mileage ? `${Number(car.mileage).toLocaleString()} km` : "—" },
                  { k: t("carPopup.k.transmission"), v: car.transmission || "—" },
                  { k: t("carPopup.k.engine"), v: car.engine_cc ? `${Number(car.engine_cc).toLocaleString()} cc` : "—" },
                  { k: t("carPopup.k.fuelType"), v: car.fuel_type || "—" },
                  { k: t("carPopup.k.location"), v: [car.city, car.state].filter(Boolean).join(", ") || "—" },
                ]} />
              )}

              {carDetailTab === "mechanical" && (
                <Grid C={C} rows={[
                  { k: t("carPopup.k.horsepower"), v: car.horsepower ? `${car.horsepower} hp` : "—" },
                  { k: t("carPopup.k.cylinders"), v: car.cylinders ? `${car.cylinders} cyl` : "—" },
                  { k: t("carPopup.k.doors"), v: car.doors || "—" },
                  { k: t("carPopup.k.seats"), v: car.seats || "—" },
                  { k: t("carPopup.k.fuelConsumption"), v: car.fuel_consumption ? `${car.fuel_consumption} L/100km` : "—" },
                ]} />
              )}

              {carDetailTab === "paperwork" && (
                <div>
                  <Grid C={C} rows={[
                    { k: t("carPopup.k.vin"), v: car.vin_number || "—" },
                    { k: t("carPopup.k.plate"), v: car.plate_number || "—" },
                    { k: t("carPopup.k.regDate"), v: fmtDate(car.registration_date) || "—" },
                    { k: t("carPopup.k.prevOwners"), v: car.previous_owners ?? "—" },
                    { k: t("carPopup.k.chassis"), v: car.chassis_status ? car.chassis_status.replace(/_/g, " ") : "—" },
                    { k: t("carPopup.k.roadTax"), v: rtLabel || "—", valueColor: rtColor },
                    { k: t("carPopup.k.warranty"), v: car.warranty_months > 0 ? t("carPopup.months", { count: car.warranty_months }) : "—" },
                    { k: t("carPopup.k.paymentType"), v: car.payment_type ? car.payment_type.replace(/_/g, " ") : "—" },
                    { k: t("carPopup.k.loanEligible"), v: car.loan_eligible == null ? "—" : car.loan_eligible ? t("carPopup.yes") : t("carPopup.no") },
                    { k: t("carPopup.k.deposit"), v: car.deposit_amount > 0 ? `RM ${Number(car.deposit_amount).toLocaleString("en-MY")}` : "—" },
                  ]} />

                  <p style={{ fontSize: T.size.xs, textTransform: "uppercase", letterSpacing: T.track.label, color: C.textMuted, fontWeight: T.weight.semibold, margin: "18px 0 4px" }}>{t("carPopup.reconImport")}</p>
                  <Grid C={C} rows={[
                    { k: t("carPopup.k.unitType"), v: car.is_recon === true ? t("carPopup.recon") : car.is_recon === false ? t("carPopup.local") : "—" },
                    { k: t("carPopup.k.auctionGrade"), v: car.auction_grade || "—" },
                    { k: t("carPopup.k.interiorGrade"), v: car.interior_grade || "—" },
                    { k: t("carPopup.k.importCountry"), v: car.import_country || "—" },
                    { k: t("carPopup.k.auctionHouse"), v: car.auction_house || "—" },
                    { k: t("carPopup.k.localReg"), v: fmtDate(car.local_reg_date) || "—" },
                  ]} />

                  <p style={{ fontSize: T.size.xs, textTransform: "uppercase", letterSpacing: T.track.label, color: C.textMuted, fontWeight: T.weight.semibold, margin: "18px 0 8px" }}>{t("carPopup.documents")}</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
                    {docs.length === 0 ? (
                      <p style={{ fontSize: T.size.base, color: C.textMuted, margin: 0 }}>{t("carPopup.noDocs")}</p>
                    ) : (
                      docs.map((d, i) => {
                        const cfg = DOC_TYPES.find((t) => t.key === d.type) || DOC_TYPES[DOC_TYPES.length - 1];
                        return (
                          <span key={i} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: T.size.sm, color: mono ? C.textSec : cfg.color, background: mono ? C.fill : withAlpha(cfg.color, 0.1), border: `1px solid ${mono ? "transparent" : withAlpha(cfg.color, 0.25)}`, borderRadius: R.sm, padding: "4px 10px" }}>
                            <FileText size={11} /> {cfg.label}
                          </span>
                        );
                      })
                    )}
                  </div>
                  {isHttpUrl(car.video_url) && (
                    <a href={car.video_url} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: T.size.base, color: C.infoText, textDecoration: "none" }}>
                      <PlayCircle size={14} /> {t("carPopup.watchVideo")}
                    </a>
                  )}
                </div>
              )}

              {carDetailTab === "features" && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {features.length === 0 ? (
                    <p style={{ fontSize: T.size.base, color: C.textMuted }}>{t("carPopup.noFeatures")}</p>
                  ) : (
                    features.map((f, i) => (
                      <span key={i} style={{ fontSize: T.size.sm, color: C.textSec, background: C.fill, border: `1px solid ${C.border}`, borderRadius: 4, padding: "4px 10px" }}>{f}</span>
                    ))
                  )}
                </div>
              )}

              {carDetailTab === "options" && (
                <div>
                  {!car.options || !car.options.trim() ? (
                    <p style={{ fontSize: T.size.base, color: C.textMuted }}>{t("carPopup.noOptions")}</p>
                  ) : (
                    <p style={{ fontSize: T.size.base, color: C.textSec, lineHeight: 1.5, margin: 0 }}>{car.options}</p>
                  )}
                </div>
              )}

              {extra}

              {/* What's Included — dealer add-on services bundled into the sale */}
              {Array.isArray(car.included_services) && car.included_services.length > 0 && (
                <div style={{ marginTop: 20, paddingTop: 16, borderTop: `1px solid ${C.line}` }}>
                  <p style={{ fontSize: T.size.xs, textTransform: "uppercase", letterSpacing: T.track.label, color: C.textMuted, fontWeight: T.weight.semibold, marginBottom: 10 }}>{t("carPopup.included")}</p>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                    {car.included_services.map((svc, i) => {
                      const cfg = getCategoryCfg(svc.category);
                      const CatIcon = cfg.icon;
                      return (
                        <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, background: mono ? C.fill : withAlpha(cfg.color, 0.07), border: `1px solid ${mono ? "transparent" : withAlpha(cfg.color, 0.2)}`, borderRadius: R.sm, padding: "6px 12px" }}>
                          <CatIcon size={12} style={{ color: mono ? C.textSec : cfg.color, flexShrink: 0 }} />
                          <span style={{ fontSize: T.size.sm, color: mono ? C.text : cfg.color, fontWeight: T.weight.semibold }}>{svc.name}</span>
                        </div>
                      );
                    })}
                  </div>
                  {car.included_services_cost > 0 && (
                    <p style={{ fontSize: T.size.sm, color: C.textMuted, marginTop: 10 }}>
                      {t("carPopup.addonValue")} <span style={{ color: C.infoText, fontWeight: T.weight.bold }}>RM {Number(car.included_services_cost).toLocaleString("en-MY")}</span>
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* RIGHT — actions + CVR */}
            {/* `0 1 200px`, not `0 0 200px`: a column that cannot shrink
                overflows the dialog rather than fitting inside it the moment
                the dialog is narrower than left-pane + 200, which is how a
                button ends up clipped by the dialog's own overflow. minWidth 0
                is the other half of that rule — without it a flex child still
                refuses to go below its content width. */}
            <div style={{ flex: isMobile ? "none" : "0 1 200px", minWidth: 0, width: isMobile ? "100%" : undefined, padding: isMobile ? "12px 16px 32px" : 20, display: "flex", flexDirection: "column", gap: 8, borderTop: isMobile ? `1px solid ${C.border}` : "none" }}>
              <p style={{ fontSize: T.size.xs, color: C.textMuted, letterSpacing: T.track.label, textTransform: "uppercase", margin: "0 0 4px" }}>{t("carPopup.actions")}</p>
              {actions.map(({ key, label, color, bg, border, onClick }) => (
                <button
                  key={key}
                  onClick={onClick}
                  style={{ width: "100%", minWidth: 0, background: bg, border: `1px solid ${border}`, borderRadius: R.sm, padding: "10px 12px", fontSize: T.size.sm, fontWeight: T.weight.medium, color, cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", rowGap: 2, fontFamily: font }}
                >
                  {label}
                </button>
              ))}

              {/* Performance */}
              <div style={{ marginTop: 8, background: C.fillSubtle, border: `1px solid ${C.border}`, borderRadius: R.sm, padding: 12 }}>
                <p style={{ fontSize: T.size.xs, color: C.textMuted, letterSpacing: T.track.label, textTransform: "uppercase", margin: "0 0 8px" }}>{t("carPopup.performance")}</p>
                {[
                  { label: t("carPopup.views"), val: views, color: mono ? C.text : C.infoText },
                  { label: t("carPopup.enquiries"), val: enqs, color: mono ? C.text : C.warnText },
                  { label: t("carPopup.cvr"), val: cvr !== null ? `${cvr}%` : "—", color: mono ? C.text : C.successText },
                ].map(({ label, val, color }) => (
                  <div key={label} style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ fontSize: T.size.sm, color: C.textMuted }}>{label}</span>
                    <span style={{ fontSize: T.size.base, fontWeight: T.weight.semibold, color }}>{val}</span>
                  </div>
                ))}
              </div>

              {/* Status */}
              <div style={{ background: C.fillSubtle, border: `1px solid ${C.border}`, borderRadius: R.sm, padding: 12 }}>
                <p style={{ fontSize: T.size.xs, color: C.textMuted, letterSpacing: T.track.label, textTransform: "uppercase", margin: "0 0 6px" }}>{t("carPopup.status")}</p>
                <span style={{ fontSize: T.size.base, fontWeight: T.weight.semibold, textTransform: "capitalize", color: car.status === "available" ? C.successText : car.status === "sold" ? C.textMuted : C.warnText }}>
                  {car.status || "available"}
                </span>
                {car.created_at && (
                  <p style={{ fontSize: T.size.sm, color: C.textMuted, margin: "8px 0 0" }}>{t("carPopup.listed", { date: fmtDate(car.created_at) })}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox */}
      {carDetailLbOpen && images.length > 0 && (
        <div
          onClick={() => setCarDetailLbOpen(false)}
          style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,0.96)", display: "flex", alignItems: "center", justifyContent: "center" }}
        >
          <button
            onClick={() => setCarDetailLbOpen(false)}
            style={{ position: "absolute", top: 16, right: 16, width: 40, height: 40, borderRadius: R.sm, background: C.fillStrong, border: `1px solid ${C.borderStrong}`, color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10 }}
          >
            <X size={18} />
          </button>
          {images.length > 1 && (
            <span style={{ position: "absolute", top: 20, left: "50%", transform: "translateX(-50%)", fontSize: T.size.sm, color: C.textMuted, background: "rgba(0,0,0,0.5)", borderRadius: 20, padding: "4px 12px" }}>
              {carDetailImgIdx + 1} / {images.length}
            </span>
          )}
          {images.length > 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); setCarDetailImgIdx((i) => (i - 1 + images.length) % images.length); }}
              style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)", width: 44, height: 44, borderRadius: R.sm, background: C.fillStrong, border: `1px solid ${C.borderStrong}`, color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              <ChevronLeft size={22} />
            </button>
          )}
          <img
            src={images[carDetailImgIdx]}
            alt=""
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "calc(100vw - 120px)", maxHeight: "90vh", objectFit: "contain", borderRadius: 4, display: "block" }}
          />
          {images.length > 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); setCarDetailImgIdx((i) => (i + 1) % images.length); }}
              style={{ position: "absolute", right: 16, top: "50%", transform: "translateY(-50%)", width: 44, height: 44, borderRadius: R.sm, background: C.fillStrong, border: `1px solid ${C.borderStrong}`, color: C.text, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              <ChevronRight size={22} />
            </button>
          )}
        </div>
      )}
    </>
  );
}
