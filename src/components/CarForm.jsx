/*
 * CarForm.jsx — the one multi-step "add / edit a car" form, shown by SalesmanLite, SalesmanPremium
 * (and salesmanPremium/ListingsTab), DashboardPage, dashboard/StockTab and ManagerPanel.
 * Writes car_listings (+ stock_units for a dealer's cost); logs unknown models to unmatched_car_catalogue;
 * reads dealer_products for included services. DB functions: my_chassis_in_use,
 * count_other_dealer_vin_plate (duplicate checks). Server: /api/car-specs.
 * Car video (CAR-VIDEO): carVideo/CarVideoUpload -> edge function car-video-upload -> Cloudflare R2;
 * only the address is saved, in car_listings.video_url.
 * A listing cap is enforced by DB triggers (enforce_listing_cap*), not here.
 * Map: docs/HANDOVER.md, tables: docs/DATABASE_MAP.md.
 */
import React, { useState, useRef, useEffect, useMemo, createContext, useContext } from "react";
import { useModalHistory } from '../hooks/useModalHistory';
import { createPortal } from "react-dom";
// Every pop-up CarForm opens (option picker, full-screen photos, the "Post Anyway?" check) sits on
// this layer. CarForm itself is shown inside other pop-ups: the dealer's Add car (9000) and the
// Stock editor (11000), so a lower layer opened BEHIND them and Save looked dead (DASH-TEST 1).
// Keep it above the highest host that renders <CarForm>.
const FORM_POPUP_Z = 12000;
import { useNavigate } from "react-router-dom";
import { STATE_CITIES, cityOptionsFor, matchKnownLocation } from "../utils/locations";
import { toast } from "sonner";
import { supabase } from "../supabaseClient";
import {
  Check,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Car,
  MapPin,
  DollarSign,
  FileText,
  Camera,
  Gauge,
  Clipboard,
  ClipboardCheck,
  ShieldCheck,
  Globe,
  Tag,
  Search,
  X as XIcon,
  BadgeCheck,
  Upload,
  GripVertical,
  Maximize2,
  AlertTriangle,
} from "lucide-react";
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import DamageMap from "./DamageMap";
import { getCategoryCfg } from "../utils/serviceCategories";
import { getEmbedUrl } from "../utils/videoEmbed";
import CarVideoUpload from "./carVideo/CarVideoUpload";
import SectionBoundary from "./SectionBoundary";
import { isDirectVideoUrl } from "../../supabase/functions/_shared/carVideo.js";
import { useProfile, getDealerIdFromProfile } from "../hooks/useProfile";
import { lookupFullSpec } from "../utils/carSpecs";
import { apiUrl } from "../utils/apiUrl";
import { compressImageFile, asJpegFile, compressListingPhoto } from "../utils/compressImage";
import { uploadCarPhoto } from "../utils/uploadCarPhoto";
import { DB_TYRES, cleanTyres, shootAsksTyres } from "../utils/tyres";
import { shotIdOf } from "../utils/photoTags";
import { seedFromForm, formHasShoot, mergeShootImages } from "../utils/shotPlan";
// The guided shoot flow opens only from the Photos step, so it is not part of the form's own chunk.
const ShootFlow = React.lazy(() => import("./shoot/ShootFlow"));
import { buildCopyText, buildListingFacts } from "../utils/listingCopy";
import { CAR_DATA } from "../data/carData";
import { CONDITIONS, BODY_TYPES, FUEL_TYPES, CC_PRESETS, DRIVETRAINS, normTransmission, normFuel, normBodyType, normCondition } from "../utils/carFormOptions";
import { useHasDrive } from "../utils/driveColumn";
import QuickCarFlow from "./carform/QuickCarFlow";
import NewCarForm from "./newcar/NewCarForm";
import CarKindChooser from "./newcar/CarKindChooser";
import { PRIVATE_CAR_LIMIT, isPrivateLimitError } from "../utils/privateCars";
import QuickSteps, { Tile, BigNumber, fmtNum } from "./carform/QuickSteps";
import { getListingGaps } from "../utils/listingCompleteness";
import { TRUST_DOCS, TRUST_DOC_KEYS, GERAN_REASONS, getTrustTier } from "../utils/trustDocs";
import { DOC_TYPES } from "../utils/docTypes";
import { decodeVin, isLikelyVin } from "../utils/vinDecode";
import { decodeChassis, isChassisCode, isMalaysianVin, generationYears, specVariantDiffers, specProbeYear } from "../utils/chassisDecode";
import { isPremiumSalesman } from "../utils/salesmanPlan";
import { suggestCommission, describeCommissionRule } from "../utils/commission";
import { CAR_DOCS_BUCKET, openDoc, removeDocFile } from "../utils/carDocs";
import { minPhotosFor, photosMissingLabel } from "../utils/listingRules";
import { scrollToField, friendlySaveError } from "../utils/formFocus";
import { askSocialConsent } from "./social/askSocialConsent";
import { isChassisDupError, chassisDupMessage } from "../utils/chassisDup";
import { useTranslation } from 'react-i18next';
import DateField from './popups/DateField';
import { showNotice } from './popups/dialog';

// ─── Data ────────────────────────────────────────────────────────────────────
const initialListing = {
  listing_title: "",
  specs_overridden: false,
  brand: "",
  model: "",
  variant: "",
  year: "",
  bodyType: "",
  fuelType: "",
  transmission: "Auto",
  drivetrain: "",
  condition: "used",
  engineCc: "",
  horsepower: "",
  cylinders: "",
  doors: "",
  seats: "",
  fuelEconomyKpl: "",
  mileage: "",
  colour: "",
  registrationDate: "",
  plate_number: "",
  vin_number: "",
  state: "",
  city: "",
  basePrice: "",
  sellingPrice: "",
  hidePrice: false,
  commissionAmount: "",
  specs: "",
  options: "",
  features: "",
  images: [],
  // Recon / grading fields
  isRecon: false,
  auctionGrade: "",
  interiorGrade: "",
  importCountry: "",
  auctionHouse: "",
  localRegDate: "",
  chassisStatus: "",
  damageMap: [],
  // SHOOT-1: { fl, fr, rl, rr } brand / size / DOT, typed beside each tyre photo. Saved only once DB_TYRES is on.
  tyres: null,
  // Condition report — the declaration is what makes an empty map mean
  // "no visible damage" instead of "never inspected".
  conditionDeclared: false,
  // Services
  included_services: [],
  baseReconCost: 0, // recon_cost excluding services (computed at pre-fill)
  // Video
  video_url: "",
  // Documents
  car_documents: [],
  // Only set when there's no registration_card document — the declared reason
  // the geran can't be supplied. Published to buyers, not a silent skip.
  geranReason: "",
  // Extra fields
  previous_owners: "",
  road_tax_expiry: "",
  loan_eligible: true,
  warranty_months: "",
  deposit_amount: "",
  payment_type: "loan",
  // Lives on stock_units, not car_listings — patched after save (see handleSubmit)
  // and prefilled by its own effect below. Defaults to 'unknown', matching the
  // DB default, so a car is never shown as "clear" without someone confirming it.
  encumbranceStatus: "unknown",
};

// CAR_DATA moved to ../data/carData so lightweight consumers avoid this module.
export { CAR_DATA };

const ALL_BRANDS = Object.keys(CAR_DATA).sort();




const STEPS = [
  { id: 1, label: "Photos",   icon: Camera,         desc: "Upload images first" },
  { id: 2, label: "Car",      icon: Car,            desc: "Brand, model & condition" },
  { id: 3, label: "Technical",icon: Gauge,          desc: "Specs & history" },
  { id: 4, label: "Pricing",  icon: DollarSign,     desc: "Price, location & add-ons" },
  { id: 5, label: "Details",  icon: FileText,       desc: "Features & documents" },
  { id: 6, label: "Review",   icon: ClipboardCheck, desc: "Confirm everything before publishing" },
];
// Location used to be its own step — a whole screen for State + City, which
// are prefilled from the seller's profile, so for most sellers it was a "tap
// Continue" screen. It now sits at the top of Pricing as a one-line summary.
// Drafts saved under the old 7-step numbering are remapped on resume
// (DRAFT_STEP_V1_TO_V2) so a resumed draft never lands on the wrong screen.
const DRAFT_STEP_V1_TO_V2 = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 4, 6: 5, 7: 6 };

function SortableSection({ id, section, complete, collapsed, onToggle, children }) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };
  const Icon = section.icon;
  return (
    <div
      ref={setNodeRef}
      style={style}
      className="mb-2 rounded-xl border border-gray-200 bg-white"
    >
      <div
        className="flex items-center gap-3 px-4 py-3 cursor-pointer select-none rounded-t-xl overflow-hidden"
        onClick={onToggle}
      >
        <button
          type="button"
          className="text-gray-400 hover:text-gray-600 touch-none flex-shrink-0"
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          aria-label={t("carForm.dragToReorder")}
        >
          <GripVertical className="w-4 h-4" />
        </button>
        <Icon className="w-4 h-4 text-blue-500 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-gray-900">{t(`carForm.stepName.${section.id}`, { defaultValue: section.label })}</span>
            {complete && <Check className="w-3.5 h-3.5 text-green-400 flex-shrink-0" />}
          </div>
          <p className="text-xs text-gray-500">{t(`carForm.stepDesc.${section.id}`, { defaultValue: section.desc })}</p>
        </div>
        {collapsed
          ? <ChevronDown className="w-4 h-4 text-gray-500 flex-shrink-0" />
          : <ChevronUp className="w-4 h-4 text-gray-500 flex-shrink-0" />
        }
      </div>
      {!collapsed && (
        <div className="px-4 pb-5 pt-1 border-t border-gray-200">
          {children}
        </div>
      )}
    </div>
  );
}


// The four named trust documents get their own upload slots, so the free-form
// picker only offers what's left. Keeps one document per named slot and stops
// a dealer filing the geran under "Other".
const OTHER_DOC_TYPES = DOC_TYPES.filter((d) => !TRUST_DOC_KEYS.includes(d.key));

// buildCopyText / buildListingFacts live in src/utils/listingCopy.js; re-exported
// here so existing imports keep working.
export { buildCopyText, buildListingFacts };


// ─── Sub-components ───────────────────────────────────────────────────────────
// Common features buyers actually search for — rendered as tap-to-add chips in
// step 6 so dealers populate the SEO-critical features field without typing.
// Whatever they enter flows into the car-page prerender's alt text + schema.
// "About this car" line starters (step 6). The things a buyer asks on the
// phone and no spec field holds. Seller finishes each line; nothing is claimed
// on their behalf.
const ABOUT_PROMPTS = ["Service record", "Owners", "Accident history", "Recently replaced", "Condition", "Why it's for sale"];

const COMMON_FEATURES = [
  "Sunroof", "Panoramic roof", "Bucket seats", "Leather seats", "Ventilated seats",
  "Power seats", "360 camera", "Reverse camera", "Apple CarPlay", "Android Auto",
  "Push start", "Keyless entry", "HUD", "Blind spot monitor", "Adaptive cruise",
  "Digital cockpit", "Ambient lighting", "Carbon pack", "Sports exhaust",
  "Forged wheels", "Paddle shift", "Electric tailgate",
];

function parseTags(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map((s) => String(s).trim()).filter(Boolean);
  return String(raw).split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
}

function PillSelect({ options, value, onChange, disabled = false }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          disabled={disabled}
          onClick={() => onChange(opt)}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-all border ${value === opt ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-gray-200 text-gray-600 hover:border-blue-400 hover:text-blue-600"} ${disabled ? "opacity-60 cursor-not-allowed" : ""}`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

// Tap-to-pick row that opens a bottom sheet — replaces both native <select>
// (styling parity) and the free-text Combobox (kills the unwanted mobile
// keyboard) for any field backed by an enumerated list. Options may be plain
// strings or { value, label, color? } for cases needing a distinct value/label
// (e.g. DOC_TYPES) or a colour swatch. allowCustom keeps the old Combobox
// behavior of accepting a value not in the list (Brand/Model/City aren't
// exhaustive lists).
function PickerField({ label, value, onChange, options, placeholder = "Select…", disabled, allowCustom = false }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  useModalHistory(open, () => setOpen(false));
  const [query, setQuery] = useState("");
  const normalized = options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  const selected = normalized.find((o) => o.value === value);
  const searchable = normalized.length > 12 || allowCustom;
  const filtered = query
    ? normalized.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()))
    : normalized;
  const exactMatch = filtered.some((o) => o.label.toLowerCase() === query.toLowerCase());

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    setQuery("");
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const pick = (v) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => !disabled && setOpen(true)}
        disabled={disabled}
        className="w-full flex items-center justify-between gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-none text-left transition-colors hover:border-gray-300 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <span className={`truncate text-sm ${value ? "text-gray-900 font-medium" : "text-gray-400"}`}>
          {selected ? selected.label : value || placeholder}
        </span>
        <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />
      </button>
      {open &&
        createPortal(
           <div className="fixed inset-0 flex items-start justify-center pt-4 sm:pt-16" style={{ zIndex: FORM_POPUP_Z }}>
            <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
              <div className="relative w-full sm:max-w-md bg-white rounded-2xl max-h-[85vh] flex flex-col shadow-xl mx-3 sm:mx-0">
              <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 flex-shrink-0">
                <p className="text-sm font-semibold text-gray-900">{label}</p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-colors"
                >
                  <XIcon className="w-4 h-4" />
                </button>
              </div>
              {searchable && (
                <div className="px-5 py-3 border-b border-gray-100 flex-shrink-0">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      autoFocus
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder={t("carForm.search")}
                      className="w-full pl-9 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              )}
              <div className="overflow-y-auto flex-1 py-1.5">
                {allowCustom && query && !exactMatch && (
                  <button
                    type="button"
                    onClick={() => pick(query)}
                    className="w-full flex items-center gap-2 px-5 py-3 text-left text-sm text-blue-600 hover:bg-blue-50 transition-colors border-b border-gray-100"
                  >
                    {t("carForm.use")}{query}
                  </button>
                )}
                {filtered.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => pick(o.value)}
                    className={`w-full flex items-center justify-between gap-3 px-5 py-3 text-left text-sm transition-colors ${value === o.value ? "text-blue-600 font-semibold bg-blue-50" : "text-gray-900 hover:bg-gray-50"}`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {o.color && (
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: o.color }} />
                      )}
                      <span className="truncate">{o.label}</span>
                    </span>
                    {value === o.value && <Check className="w-4 h-4 flex-shrink-0" />}
                  </button>
                ))}
                {filtered.length === 0 && !(allowCustom && query) && (
                  <p className="px-5 py-6 text-center text-sm text-gray-400">{t("carForm.noMatches")}</p>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

// Typing-assist textarea for long-form listing copy (the About section).
// Mimics how sellers hand-type Carlist-style descriptions:
//  - Enter continues a list line: "1. …" -> "2. ", and "-", "•" or an
//    emoji-prefixed line repeats its marker. Enter on an empty item exits
//    the list (marker is stripped), same as Google Keep.
//  - Double-space ends the sentence with ". " like phone keyboards. Done in
//    onChange (not keydown) because Android IMEs don't reliably emit key
//    events for space.
//  - Quick-insert chips drop common emoji markers at the cursor.
const QUICK_MARKS = ["✅", "•", "🔥", "⭐", "📌", "🛠️", "🚗", "💯"];
function SmartTextarea({ value, onValueChange, placeholder, rows = 6 }) {
  const { t } = useTranslation();
  const ref = useRef(null);

  const applyEdit = (next, caret) => {
    onValueChange(next);
    requestAnimationFrame(() => {
      const el = ref.current;
      if (el) {
        el.focus();
        el.setSelectionRange(caret, caret);
      }
    });
  };

  const handleChange = (e) => {
    const el = e.target;
    const next = el.value;
    const caret = el.selectionStart;
    // Just-typed double space after a word/number -> ". "
    if (
      next.length === value.length + 1 &&
      caret >= 3 &&
      next.slice(caret - 2, caret) === "  " &&
      /[\p{L}\p{N}]/u.test(next[caret - 3])
    ) {
      applyEdit(next.slice(0, caret - 2) + ". " + next.slice(caret), caret);
      return;
    }
    onValueChange(next);
  };

  const handleKeyDown = (e) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    const el = e.target;
    const s = el.selectionStart;
    if (s !== el.selectionEnd) return;
    const lineStart = value.lastIndexOf("\n", s - 1) + 1;
    const line = value.slice(lineStart, s);
    const num = line.match(/^(\d+)([.)])\s+/);
    const bul = num ? null : line.match(/^([-*•]|\p{Extended_Pictographic}\ufe0f?)\s+/u);
    const m = num || bul;
    if (!m) return;
    e.preventDefault();
    // Stop the Enter from also bubbling to the wizard's field-advance handler
    e.stopPropagation();
    const content = line.slice(m[0].length);
    if (!content.trim()) {
      applyEdit(value.slice(0, lineStart) + value.slice(s), lineStart);
    } else {
      const marker = num ? `${Number(num[1]) + 1}${num[2]} ` : `${bul[1]} `;
      const insert = `\n${marker}`;
      applyEdit(value.slice(0, s) + insert + value.slice(s), s + insert.length);
    }
  };

  const insertMark = (mark) => {
    const el = ref.current;
    const s = el && document.activeElement === el ? el.selectionStart : value.length;
    const end = el && document.activeElement === el ? el.selectionEnd : value.length;
    // Markers start a line — if the cursor is mid-line, break to a new one
    const atLineStart = s === 0 || value[s - 1] === "\n";
    const insert = `${atLineStart ? "" : "\n"}${mark} `;
    applyEdit(value.slice(0, s) + insert + value.slice(end), s + insert.length);
  };

  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-2">
        {QUICK_MARKS.map((m) => (
          <button
            key={m}
            type="button"
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => insertMark(m)}
            className="px-2.5 py-1 rounded-lg bg-gray-100 border border-gray-200 text-sm hover:border-blue-400 transition-colors"
          >
            {m}
          </button>
        ))}
        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={() => insertMark("1.")}
          className="px-2.5 py-1 rounded-lg bg-gray-100 border border-gray-200 text-xs font-semibold text-gray-600 hover:border-blue-400 hover:text-blue-600 transition-colors"
        >
          {t("carForm.1List")}
        </button>
      </div>
      <textarea
        ref={ref}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        rows={rows}
        className={textareaCls}
      />
      <p className="text-xs text-gray-400 mt-1.5">
        {t("carForm.enterContinuesANumberedOr")}
      </p>
    </div>
  );
}

// Review-step building blocks: a titled card with an Edit jump, and a
// label/value cell that renders nothing when the value is empty.
function ReviewSection({ title, onEdit, children }) {
  const { t } = useTranslation();
  return (
    <div className="rounded-2xl border border-gray-200 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 bg-gray-50 border-b border-gray-100">
        <span className="text-xs font-bold uppercase tracking-wide text-gray-500">{title}</span>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors"
          >
            {t("carForm.edit")}
          </button>
        )}
      </div>
      <div className="px-4 py-3">{children}</div>
    </div>
  );
}

function ReviewItem({ label, value }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="min-w-0">
      <p className="text-[11px] text-gray-500">{label}</p>
      <p className="text-sm font-medium text-gray-900 truncate">{value}</p>
    </div>
  );
}

// PRICE-HIDE: one switch, shown under the asking price in both form flows.
function HidePriceToggle({ checked, onChange, t }) {
  return (
    <label className="flex items-start gap-3 px-4 py-3 rounded-xl bg-gray-100 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={!!checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 accent-red-600 shrink-0"
      />
      <span className="min-w-0">
        <span className="block text-sm font-medium text-gray-900">{t("carForm.hidePrice")}</span>
        <span className="block text-xs text-gray-500 mt-0.5">{t("carForm.hidePriceHint")}</span>
      </span>
    </label>
  );
}

// FORM-ERR-1: a field that is flagged (the seller pressed Continue / Publish while it was wrong) shows WHY under
// itself, in red, and carries data-field so the page can slide to it. The map is filled by CarForm and holds only
// problems that still exist, so a message disappears the moment the field is fixed.
const FieldErrorCtx = createContext({});
function Field({ label, required, hint, fieldKey, children }) {
  const errors = useContext(FieldErrorCtx);
  const err = fieldKey ? errors[fieldKey] : null;
  return (
    <div
      className="space-y-2"
      data-field={fieldKey || undefined}
      style={err ? { outline: "2px solid rgba(220,38,38,0.30)", outlineOffset: 6, borderRadius: 12 } : undefined}
    >
      <div>
        <label className="block text-sm font-medium text-gray-700">
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </label>
        {hint && <p className="text-xs text-gray-500 mt-0.5">{hint}</p>}
      </div>
      {children}
      {err && <p role="alert" className="text-xs font-medium text-red-600">{err}</p>}
    </div>
  );
}

// Progressive disclosure — keeps each step to its ~5 core inputs by default and
// tucks the optional/secondary fields behind a toggle. Only OPTIONAL fields go
// inside (no step validation depends on them being mounted), so collapsing never
// blocks the wizard. State lives here because renderSectionContent is a plain
// function call, not a component (Rules of Hooks).
function MoreDetails({ children, label: labelProp, collapsible = false }) {
  const { t } = useTranslation();
  const label = labelProp ?? t("carForm.moreDetailsOptional");
  // Most optional groups render inline so nothing useful hides behind a toggle.
  // Only the engine-spec group passes `collapsible` — buyers rarely need
  // bhp/cylinders/doors/seats, and a salesman's VIN decode fills them anyway,
  // so it stays tucked away to keep the form short.
  const [open, setOpen] = useState(false);
  useModalHistory(open, () => setOpen(false));
  if (!collapsible) {
    return (
      <div>
        <p className="text-sm font-medium text-gray-500">{label}</p>
        <div className="mt-4 space-y-4">{children}</div>
      </div>
    );
  }
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-gray-700 transition-colors"
      >
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        {label}
      </button>
      {open && <div className="mt-4 space-y-4">{children}</div>}
    </div>
  );
}

const inputCls =
  "w-full px-4 py-2.5 bg-white border border-gray-200 rounded-none text-gray-900 placeholder-gray-400 focus:outline-none focus:border-blue-500 transition-colors";
const textareaCls =
  "w-full px-4 py-2.5 bg-white border border-gray-200 rounded-none text-gray-900 placeholder-gray-400 focus:outline-none focus:border-blue-500 transition-colors resize-none";

function VideoPreview({ url }) {
  const { t } = useTranslation();
  const embedUrl = getEmbedUrl(url);
  if (!embedUrl)
    return (
      <p className="text-xs text-yellow-600 mt-1">
        {t("carForm.couldNotParseVideoUrl")}
      </p>
    );
  return (
    <div className="aspect-video w-full max-w-sm rounded-lg overflow-hidden border border-gray-200 mt-2">
      <iframe
        src={embedUrl}
        className="w-full h-full"
        allowFullScreen
        title={t("carForm.carVideoPreview")}
      />
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const cfDraftKey = (uid) => `carform_draft_${uid}`;
// One id per PAGE LOAD (owner, 2026-12-03: "only after the page is closed or refreshed"). A draft
// carries the id of the page load that wrote it; the resume banner shows only for a draft from an
// EARLIER load. Closing the form and opening it again in the same load asks "close unsaved?" first,
// so that is a deliberate discard, not a reason to offer it back.
const CF_PAGE_LOAD = Math.random().toString(36).slice(2);
// What the seller does to a car, as opposed to what the form fills in by itself (location, plan
// defaults). Touching one of these while the banner is up = starting a new car.
const CF_USER_FIELDS = ["images", "brand", "model", "year", "variant", "mileage", "colour", "plate_number", "vin_number"];
const cfSaveDraft = (uid, form, step) => {
  try {
    // form.images can hold raw File objects for photos still mid-upload.
    // File/Blob has no enumerable properties, so JSON.stringify silently
    // turns each into `{}` — restoring that draft later leaves nameless
    // placeholders in form.images that crash uploadImages() on publish
    // ("Cannot read properties of undefined (reading 'replace')"). Only
    // already-uploaded URLs survive a draft; unfinished files are dropped
    // and the user re-adds them.
    const safeImages = (form.images || []).filter((img) => typeof img === "string");
    localStorage.setItem(cfDraftKey(uid), JSON.stringify({ v: 2, sid: CF_PAGE_LOAD, form: { ...form, images: safeImages }, step, savedAt: Date.now() }));
  } catch (_) {}
};
const cfLoadDraft = (uid) => { try { const r = localStorage.getItem(cfDraftKey(uid)); if (!r) return null; const d = JSON.parse(r); if (Date.now() - d.savedAt > DRAFT_TTL_MS) { localStorage.removeItem(cfDraftKey(uid)); return null; } return d; } catch (_) { return null; } };
// The old draft + what the seller did on screen since, as ONE form. A field filled this session wins;
// photos = this session's first, then the draft's not already there, max 30. Used by Resume, so a
// photo already on screen is never dropped and `previews` stays one-to-one with `form.images`.
const cfMergeDraft = (saved, cur, initial) => {
  const merged = { ...saved };
  for (const [k, v] of Object.entries(cur)) {
    if (k === "images") continue;
    const filled = Array.isArray(v) ? v.length > 0 : v !== "" && v != null && v !== false;
    if (filled && v !== initial?.[k]) merged[k] = v;
  }
  const savedImgs = (Array.isArray(saved.images) ? saved.images : []).filter((u) => typeof u === "string");
  const extra = savedImgs.filter((u) => !cur.images.includes(u)).slice(0, Math.max(0, 30 - cur.images.length));
  merged.images = [...cur.images, ...extra];
  return { merged, extra };
};
const cfClearDraft = (uid) => { try { localStorage.removeItem(cfDraftKey(uid)); } catch (_) {} };

// intakeDone: set by the dealer 2-phase flow (AddCarForm -> CarForm). AddCarForm's
// Identity/Pricing steps already captured brand/model/variant/year/mileage/colour/
// plate/VIN/CC/transmission/fuel/body/prices/commission/warranty/services, so those
// inputs are hidden here (values carry over via the `listing` prefill) and their
// step validations are relaxed. Standalone CarForm (salesman flows, plain edits)
// still shows everything.
// A new-car advisor (seller_type 'new_car') gets the new-car form in place of
// this one: new cars come from the price list, never typed (NEWCAR-1). The
// used-car form is one tap away for the used or recon car they also sell, and
// editing one of those opens it directly.
// Which form to show depends on the profile, so the choice waits for it: a
// panel passes the profile it already holds (`sellerProfile`); otherwise we
// wait for useProfile. Rendering the used form while it loaded is what made a
// new-car advisor see the wrong form flash up and then swap.
export default function CarForm(props) {
  const { t } = useTranslation();
  const { profile: fetched, loading } = useProfile();
  const profile = props.sellerProfile || fetched;
  const [usedForm, setUsedForm] = useState(false);
  const { listing } = props;
  if (!profile && loading) return <p style={{ padding: 24, textAlign: "center", fontSize: 13, color: "var(--sp-muted,#6b7280)" }}>{t("carForm.loadingForm")}</p>;
  // A salesman adding a car picks Used / Recon / New first. Edits skip it: the
  // car already is one of those.
  if (profile?.role === "salesman" && !listing) {
    return <CarKindChooser dark={!!props.dark} profile={profile} onCreate={props.onCreate} onOpenNewCars={props.onOpenNewCars}
      renderUsed={(d) => <UsedCarForm {...props} defaultValues={{ ...(props.defaultValues || {}), ...d }} />} />;
  }
  // A price-list card always edits in the new-car form, whatever the seller's
  // type (a broker can hold cards too).
  const newCar = listing
    ? !!listing.new_car_model_id
    : profile?.seller_type === "new_car" && !usedForm;
  if (newCar) {
    return (
      <NewCarForm dark={!!props.dark} profile={profile} listing={listing} onCreate={props.onCreate} onUpdate={props.onUpdate}
        onOpenNewCars={props.onOpenNewCars} onUseUsedForm={listing ? null : () => setUsedForm(true)} />
    );
  }
  return <UsedCarForm {...props} />;
}

function UsedCarForm({ onCreate, listing, onUpdate, defaultValues, onBack, intakeDone, onUpgrade, dark }) {
  const { t } = useTranslation();
  const { profile } = useProfile();
  const dealerId = getDealerIdFromProfile(profile);
  // VIN decode is a Premium-salesman convenience only. It's gated off for
  // Salesman Lite (the decode doesn't work reliably and Lite is the free tier).
  // Dealers go through AddCarForm's intake first, so they keep their decode there.
  const isSalesman = profile?.role === "salesman";
  const isPremiumPlan = isSalesman && isPremiumSalesman(profile);
  // Salesman Lite & Premium are sole sellers (dealer_id NULL, no salesman
  // reporting to them — anyone doing that is a broker, not an employee), so a
  // flat commission payout to "the salesman who closes this deal" doesn't
  // apply. Their margin (selling price − base price) IS their earnings, shown
  // automatically instead of asking them to type a number.
  const hideCommission = isSalesman;
  // New listings get the quick one-question-per-screen stages, and so does the
  // dealer intake path (AddCarForm -> CarForm): there every stage lands on its
  // "Check and continue" summary or the first gap, and the screens AddCarForm
  // already asked (prices, commission, warranty, services) are skipped. Plain
  // edits keep the classic layout — fixing one field should not mean walking
  // ten screens.
  const quickMode = !listing || !!intakeDone;
  // Step dots + sticky footer colours. `dark` is passed only by Salesman Premium,
  // whose sheet is premiumDark (the rest of the form follows its .pd-form
  // stylesheet, src/pages/salesmanPremium/premiumForm.css).
  const sd = dark
    ? { dot: "var(--sp-hover,#1f232a)", dotLine: "rgba(255,255,255,0.14)", faint: "var(--sp-muted,#848b98)", done: "var(--sp-sec,#a3a9b5)", current: "#f87171", track: "rgba(255,255,255,0.10)" }
    : { dot: "#fff", dotLine: "#d1d5db", faint: "var(--sp-sec,#9ca3af)", done: "var(--sp-faint,#374151)", current: "var(--sp-accent,#dc2626)", track: "var(--sp-soft,#e5e7eb)" };

  // In create mode, pre-fill state/city (and any other defaults) from the caller.
  // In edit mode, initialListing is unused — the pre-fill effect below populates from `listing`.
  // Driven wheels is asked only once the database has the column.
  const hasDrive = useHasDrive();
  const [form, setForm] = useState(() => listing ? initialListing : {
    ...initialListing,
    ...(defaultValues || {}),
    // Any location a caller seeds goes through the same matcher as the profile
    // prefill below — one rule for what this form will accept, not two.
    ...(defaultValues?.state || defaultValues?.city
      ? matchKnownLocation(defaultValues.state, defaultValues.city)
      : {}),
  });
  const initialFormRef = useRef(form);
  const [step, setStep] = useState(1);
  // Quick stages a seller has already walked through: coming back to one lands
  // on its summary instead of restarting at its first question.
  const [visitedStages, setVisitedStages] = useState({});
  const prevStepRef = useRef(1);
  useEffect(() => {
    const prev = prevStepRef.current;
    if (step > prev) setVisitedStages((v) => (v[prev] ? v : { ...v, [prev]: true }));
    prevStepRef.current = step;
  }, [step]);
  const [damageYes, setDamageYes] = useState(false);
  const [draftBanner, setDraftBanner] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [gapConfirm, setGapConfirm] = useState(null); // array of missing-field labels awaiting "post anyway" confirmation
  useModalHistory(!!gapConfirm, () => setGapConfirm(null));
  const [previews, setPreviews] = useState([]);
  const [copied, setCopied] = useState(false);
  const [draggingIndex, setDraggingIndex] = useState(null);
  const [dropTargetIndex, setDropTargetIndex] = useState(null);
  const [photosFull, setPhotosFull] = useState(false);
  useModalHistory(photosFull, () => setPhotosFull(false));
  const [draftId, setDraftId] = useState(null);
  const [imgProgress, setImgProgress] = useState([]);
  const [dupWarning, setDupWarning] = useState({ plate: null, vin: null });
  // Cross-dealer clone signal: same VIN/plate live on another dealer's listing.
  const [conflictWarning, setConflictWarning] = useState({ plate: null, vin: null });
  const [capError, setCapError] = useState(false);
  // PRIVATE-1: a standalone seller can save a new car privately (only they see
  // it; up to PRIVATE_CAR_LIMIT, enforced by trg_private_car_rules). Not offered
  // to dealers or linked salesmen, and never on an edit (the status menu does that).
  const [keepPrivate, setKeepPrivate] = useState(false);
  // entry shape: { name: string, status: 'uploading'|'done'|'error' }
  const DEFAULT_ORDER = STEPS.map((s) => s.id);
  const [sectionOrder, setSectionOrder] = useState(DEFAULT_ORDER);
  const [collapsed, setCollapsed] = useState({});
  // Location row on the Pricing step: a one-line summary when State + City are
  // already known (prefilled from the profile), the two pickers when not, or
  // when the seller taps Change.
  const [locOpen, setLocOpen] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const photosInputRef = useRef(null);
  const previewUrlsRef = useRef([]);
  const formRef = useRef(null);
  // FORM-ERR-1: which fields the seller has been told about (a problem only shows under a field once it was
  // flagged, and goes away when fixed), the field to slide to after a step change, and the last save failure.
  const [flagged, setFlagged] = useState({});
  const pendingScrollRef = useRef(null);
  const [saveError, setSaveError] = useState(null);

  // ── Duplicate plate/VIN detection ───────────────────────────────────────
  const checkDuplicate = async (field, value) => {
    const trimmed = value.trim().toUpperCase();
    if (!trimmed || !dealerId) {
      setDupWarning(p => ({ ...p, [field]: null }));
      setConflictWarning(p => ({ ...p, [field]: null }));
      return;
    }
    let label = null;
    if (field === 'vin') {
      // One rule, in the database: my_chassis_in_use (same chassis ignoring case, spaces, hyphens).
      const { data: hit } = await supabase.rpc('my_chassis_in_use', { p_value: trimmed, p_exclude: listing?.id ?? null });
      label = hit || null;
    } else {
      const q = supabase.from('car_listings').select('brand, model, year').eq('dealer_id', dealerId).eq('plate_number', trimmed).neq('status', 'archived').limit(1);
      const { data: rows } = listing?.id ? await q.neq('id', listing.id) : await q;
      const r = rows?.[0];
      label = r ? [r.brand, r.model, r.year].filter(Boolean).join(' ') : null;
    }
    setDupWarning(p => ({ ...p, [field]: label ? `Already exists: ${label}` : null }));

    // Cross-dealer clone check: same VIN/plate live on a DIFFERENT dealer.
    const { data: otherCount } = await supabase.rpc('count_other_dealer_vin_plate', {
      p_field: field,
      p_value: trimmed,
      p_dealer_id: dealerId,
      p_exclude_listing: listing?.id ?? null,
    });
    setConflictWarning(p => ({ ...p, [field]: (otherCount || 0) > 0 }));
  };

  // ── Draft save (new listings only, not edits) ────────────────────────────
  useEffect(() => {
    if (!profile?.id || listing) return;
    const draft = cfLoadDraft(profile.id);
    if (draft && draft.sid !== CF_PAGE_LOAD) setDraftBanner(true);
  }, [profile?.id, listing]);

  useEffect(() => {
    // While the banner is up nothing is saved (it would overwrite the draft on offer). The moment the
    // seller starts on a car instead (a photo, a brand, a year...), the banner goes and this car is
    // what gets saved: it never sits above a form someone is filling in.
    if (!profile?.id || listing) return;
    if (draftBanner) {
      const init = initialFormRef.current;
      const touched = CF_USER_FIELDS.some((k) => (k === "images" ? form.images.length > 0 : form[k] !== init[k]));
      if (touched) setDraftBanner(false);
      return;
    }
    const t = setTimeout(() => {
      cfSaveDraft(profile.id, form, step);
      setDraftSavedAt(Date.now());
    }, 800);
    return () => clearTimeout(t);
  }, [form, step, profile?.id, listing, draftBanner]);

  // Force-save immediately when the page is closed/refreshed so the debounce
  // window never causes a loss of the last few keystrokes.
  useEffect(() => {
    if (!profile?.id || listing) return;
    const handleUnload = () => {
      if (!draftBanner) cfSaveDraft(profile.id, form, step);
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [profile?.id, listing, draftBanner, form, step]);

  // Load saved section order from profile
  useEffect(() => {
    if (!profile) return;
    const saved = profile.form_layout;
    if (Array.isArray(saved) && saved.length === STEPS.length) {
      setSectionOrder(saved);
    }
  }, [profile?.id]);

  // ── Documents state ──────────────────────────────────────────────────────
  const [docTypeInput, setDocTypeInput] = useState("insurance");
  const [docUploading, setDocUploading] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState(null);

  // slotType — the upload came from one of the named trust-document slots, so
  // the file REPLACES whatever sits in that slot rather than appending a second
  // copy. Without it the file appends using the free-form type picker.
  const ALLOWED_DOC_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
  const MAX_DOC_BYTES = 10 * 1024 * 1024;

  const handleDocumentFile = async (e, slotType) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_DOC_TYPES.includes(file.type)) {
      toast.error(t("carForm.onlyPdfJpgPngOr"));
      e.target.value = "";
      return;
    }
    if (slotType) setUploadingSlot(slotType);
    else setDocUploading(true);
    try {
      // Compress photographed documents before the size check, so a 12MB phone
      // snap of a geran uploads instead of being rejected. Bigger and higher
      // quality than listing photos (1800/0.9 vs 1200/0.82) because these have
      // to stay READABLE — a compressed-to-mush geran is worthless. PDFs pass
      // through untouched: compressing one needs a real PDF library, and a
      // document-scan PDF is almost always well under the cap anyway.
      const upload = file.type === "application/pdf"
        ? file
        : await compressImage(file, 2400, 0.9);
      if (upload.size > MAX_DOC_BYTES) {
        toast.error(
          file.type === "application/pdf"
            ? "PDF is too large — max 10MB"
            : "Image is still over 10MB after compression — try a smaller one",
        );
        setUploadingSlot(null);
        setDocUploading(false);
        e.target.value = "";
        return;
      }
      // Owner-scoped + random, same as photo uploads (uploadOne, above) — the
      // storage RLS delete policy matches on foldername[1] = auth.uid(), and a
      // flat docs/ path with no owner folder can never satisfy it, so a
      // replaced/removed document was orphaned in storage forever.
      const rand = globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
      const folder = profile?.id ? `${profile.id}/` : "";
      const path = `${folder}docs/${Date.now()}-${rand}-${(upload.name || "document").replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      // PRIVATE bucket (src/utils/carDocs.js): a geran or loan letter carries
      // the owner's IC, address and loan balance, so it never gets a public URL.
      const { error } = await supabase.storage
        .from(CAR_DOCS_BUCKET)
        .upload(path, upload, { contentType: upload.type });
      if (error) throw error;
      const type = slotType || docTypeInput;
      setForm((f) => {
        const docs = [...(f.car_documents || [])];
        const entry = { type, name: upload.name, path, bucket: CAR_DOCS_BUCKET };
        const at = slotType ? docs.findIndex((d) => d.type === slotType) : -1;
        const prev = at >= 0 ? docs[at] : null;
        if (at >= 0) docs[at] = entry;
        else docs.push(entry);
        // The slot's old file is now replaced — its storage object would
        // otherwise sit orphaned forever, same problem removeDocument fixes.
        if (prev?.path) removeDocFile(supabase, prev);
        // Attaching the geran clears any "can't provide it" reason — the
        // document is the stronger answer and the two must never both be set.
        return {
          ...f,
          car_documents: docs,
          ...(type === "registration_card" ? { geranReason: "" } : null),
        };
      });
    } catch (err) {
      const f = friendlySaveError(err, t);
      toast.error(t("formErrors.uploadFailed", { defaultValue: "The document did not upload. {{why}}", why: f.message }));
    }
    setUploadingSlot(null);
    setDocUploading(false);
    e.target.value = "";
  };

  const removeDocument = (i) => {
    const doc = (form.car_documents || [])[i];
    setForm((f) => ({
      ...f,
      car_documents: (f.car_documents || []).filter((_, j) => j !== i),
    }));
    // Old entries (uploaded before the owner-scoped path fix) have no `path`
    // to clean up — nothing to do for those beyond dropping the array entry.
    if (doc?.path) removeDocFile(supabase, doc);
  };

  // ── Trust documents ──────────────────────────────────────────────────────
  const docInSlot = (key) =>
    (form.car_documents || []).find((d) => d.type === key) || null;
  const trustTier = getTrustTier(form.car_documents);

  // Anything not occupying a named slot: the other document types, plus any
  // SECOND copy of a named type (legacy listings can hold three service
  // invoices — they stay visible here so they can still be viewed or removed).
  const otherDocuments = (form.car_documents || [])
    .map((doc, idx) => ({ doc, idx }))
    .filter(({ doc, idx }) =>
      !TRUST_DOC_KEYS.includes(doc.type) ||
      (form.car_documents || []).findIndex((d) => d.type === doc.type) !== idx,
    );

  // The geran is the one document required to publish — either attached, or
  // declared unavailable with a reason the buyer gets to see. Edit mode is
  // exempt so quick fixes to pre-requirement listings aren't blocked.
  // A new car has no geran yet (JPJ registers it at delivery), so "new" is
  // exempt rather than forced into a "reason unavailable" the buyer would read
  // as a red flag.
  const isNewCar = form.condition === "new";
  // Editing a car on the dealer side: its cost is on the stock record, which a
  // linked salesman cannot read, so "Your cost" may be blank and is not required.
  // Solo sellers (salesman, no dealer) still have to give theirs.
  // A salesman under a dealer never sees or sets a buy price (DRAFTS-1: the owner fills it in
  // before approving; the database wipes any cost they send).
  const costHidden = profile?.role === "salesman" && !!profile?.dealer_id;
  // PRICE-HIDE (owner, 2026-12-02): the dealer side can hide a used/recon car's
  // price from buyers (public_car_listings nulls it; hiddenPrice.js). Never on a
  // new-car card, never offered to salesmen.
  const canHidePrice = profile?.role !== "salesman" && !isNewCar;
  const costOptional = costHidden || (!!listing && !(profile?.role === "salesman" && !profile?.dealer_id));
  const geranSatisfied = isNewCar || !!docInSlot("registration_card") || !!form.geranReason;
  // 5 photos for a new listing; an edit of an older car keeps its own count.
  const minPhotos = minPhotosFor(listing ? (Array.isArray(listing.images) ? listing.images.filter(Boolean).length : 0) : null);
  const photosOk = form.images.length >= minPhotos;
  // A standalone seller's NEW car can be saved with fewer photos as a private
  // draft (first-login audit, 2026-12-18: a first car needed 5 photos before
  // anything could be saved). It stays hidden from buyers until it has
  // minPhotos; publishing it is blocked on the same count (privateCars.js).
  const canDraft = !listing && profile?.role === "salesman" && !profile?.dealer_id;
  const photosToContinue = canDraft ? 1 : minPhotos;
  const savingAsDraft = canDraft && !photosOk;

  // ── Included services state ──────────────────────────────────────────────
  const [servicesOpen, setServicesOpen] = useState(quickMode);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [serviceCatalogue, setServiceCatalogue] = useState([]);
  const [catalogueLoaded, setCatalogueLoaded] = useState(false);
  const [serviceSearch, setServiceSearch] = useState("");
  const [commissionConfig, setCommissionConfig] = useState(null); // SET-4
  const [handlesRti, setHandlesRti] = useState(true); // profiles.handles_roadtax_insurance
  // Where the dealer is. Only used as the SECOND fallback for the location
  // prefill below — a salesman created by a dealer often has no city of their
  // own, but the cars they list sit in the dealer's yard.
  const [dealerLocation, setDealerLocation] = useState(null);
  const navigate = useNavigate();

  // SET-4: load dealer commission rule for the suggested-commission helper
  // (irrelevant for a sole seller — see hideCommission above)
  useEffect(() => {
    if (!dealerId || hideCommission) return;
    supabase.from("profiles").select("commission_config, handles_roadtax_insurance, state, city").eq("id", dealerId).maybeSingle()
      .then(({ data }) => {
        setCommissionConfig(data?.commission_config || null);
        setHandlesRti(data?.handles_roadtax_insurance !== false);
        setDealerLocation(data ? { state: data.state || "", city: data.city || "" } : null);
      });
  }, [dealerId]);

  // ── Location prefill ─────────────────────────────────────────────────────
  // Every seller states their state and city at onboarding, then had to pick
  // them again on every single listing. This fills them in from the profile
  // the form already loads, so the step is a confirmation rather than data
  // entry — and it stays fully editable, because a car is not always where its
  // seller is.
  //
  // It lives HERE, not in each caller: the dealer dashboard passed
  // `defaultValues` for this and Salesman Lite, Salesman Premium and the
  // manager panel did not, which is exactly the kind of per-caller drift that
  // leaves three of five surfaces without the feature.
  //
  // Rules, in order: never in edit mode; never over a value that is already
  // there (a restored draft, or `defaultValues` from the caller); own profile
  // first, then the dealer's. The functional updater reads the CURRENT form, so
  // it cannot race the draft-restore effect above.
  useEffect(() => {
    if (listing || !profile?.id) return;
    const { state: st, city: ct } = matchKnownLocation(
      profile.state || dealerLocation?.state,
      profile.city || dealerLocation?.city,
    );
    if (!st) return;
    setForm((f) => (f.state || f.city ? f : { ...f, state: st, city: ct }));
  }, [listing, profile?.id, profile?.state, profile?.city, dealerLocation]);

  useEffect(() => {
    previewUrlsRef.current = previews;
  }, [previews]);
  // Lock body scroll while the fullscreen photo manager is open.
  useEffect(() => {
    document.body.style.overflow = photosFull ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [photosFull]);
  // Lock body scroll while the completeness-gap confirmation is open.
  useEffect(() => {
    document.body.style.overflow = gapConfirm ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [gapConfirm]);
  useEffect(
    () => () => {
      previewUrlsRef.current.forEach((p) => {
        if (typeof p !== "string") URL.revokeObjectURL(p);
      });
    },
    [],
  );

  // Pre-fill form when in edit mode
  useEffect(() => {
    if (listing) {
      setForm({
        listing_title: listing.listing_title || "",
        specs_overridden: !!listing.specs_overridden,
        brand: listing.brand || "",
        model: listing.model || "",
        variant: listing.variant || "",
        year: String(listing.year || ""),
        // An old row may hold a word the form cannot show ("CVT", "Good", "Wagon"); clean it on
        // load so the pills show it and the save writes the clean word (LISTING-RULES 2026-12-14).
        bodyType: normBodyType(listing.body_type) || "",
        fuelType: normFuel(listing.fuel_type) || "",
        transmission: listing.transmission ? (normTransmission(listing.transmission) || "") : "Auto",
        drivetrain: listing.drivetrain || "",
        condition: normCondition(listing.condition, listing.is_recon) || "used",
        engineCc: listing.engine_cc ? String(listing.engine_cc) : "",
        horsepower: listing.horsepower ? String(listing.horsepower) : "",
        cylinders: listing.cylinders ? String(listing.cylinders) : "",
        doors: listing.doors ? String(listing.doors) : "",
        seats: listing.seats ? String(listing.seats) : "",
        fuelEconomyKpl: listing.fuel_consumption ? String(listing.fuel_consumption) : "",
        mileage: listing.mileage ? String(listing.mileage) : "",
        colour: listing.colour || "",
        registrationDate: listing.registration_date || "",
        plate_number: listing.plate_number || "",
        vin_number: listing.vin_number || "",
        // Edit mode. `defaultValues` is how the dealer dashboard seeds a stock
        // unit's location when publishing one that has none; it goes through the
        // same matcher as the prefill so a state this form cannot render never
        // reaches the select from either direction.
        ...(listing.state
          ? { state: listing.state, city: listing.city || "" }
          : matchKnownLocation(defaultValues?.state, defaultValues?.city)),
        basePrice: listing.base_price ? String(listing.base_price) : "",
        sellingPrice: listing.selling_price
          ? String(listing.selling_price)
          : "",
        hidePrice: listing.hide_price === true,
        commissionAmount: listing.commission_amount
          ? String(listing.commission_amount)
          : "",
        specs: listing.specs || "",
        options: listing.options || "",
        features: listing.features || "",
        images: listing.images || [],
        isRecon: listing.is_recon || false,
        auctionGrade: listing.auction_grade || "",
        interiorGrade: listing.interior_grade || "",
        importCountry: listing.import_country || "",
        auctionHouse: listing.auction_house || "",
        localRegDate: listing.local_reg_date || "",
        chassisStatus: listing.chassis_status || "",
        damageMap: listing.damage_map || [],
        tyres: listing.tyres || null,
        conditionDeclared: !!listing.condition_declared_at,
        included_services: listing.included_services || [],
        // base recon = total recon minus previously-stored services cost
        baseReconCost: Math.max(
          0,
          (listing.recon_cost || 0) - (listing.included_services_cost || 0),
        ),
        video_url: listing.video_url || "",
        car_documents: listing.car_documents || [],
        geranReason:
          listing.geran_status && listing.geran_status !== "held"
            ? listing.geran_status
            : "",
        previous_owners:
          listing.previous_owners != null
            ? String(listing.previous_owners)
            : "",
        road_tax_expiry: listing.road_tax_expiry || "",
        loan_eligible: listing.loan_eligible !== false,
        payment_type: listing.payment_type || "loan",
        warranty_months:
          listing.warranty_months != null
            ? String(listing.warranty_months)
            : "",
        deposit_amount:
          listing.deposit_amount != null ? String(listing.deposit_amount) : "",
      });
      setPreviews(listing.images || []);
      setStep(1);
    }
  }, [listing]);

  // encumbrance_status lives on stock_units, not car_listings, so it never
  // arrives via the `listing` prop above — fetch it directly by listing_id,
  // the same table/key the save handler patches it back to (see handleSubmit).
  useEffect(() => {
    if (!listing?.id || !dealerId) return;
    supabase
      .from("stock_units")
      .select("encumbrance_status, purchase_price")
      .eq("listing_id", listing.id)
      .eq("dealer_id", dealerId)
      .maybeSingle()
      .then(({ data }) => {
        // A dealer car's cost lives on the stock record, not the listing
        // (20261109f), so an edit fills "Your cost" from here. Only the dealer,
        // accountant and manager can read it; a salesman gets no row.
        if (data) setForm((f) => ({
          ...f,
          encumbranceStatus: data.encumbrance_status || "unknown",
          basePrice: f.basePrice || (Number(data.purchase_price) > 0 ? String(data.purchase_price) : ""),
        }));
      });
  }, [listing?.id, dealerId]);

  // ── Auto-fill specs when brand + model + year are known ────────────────────
  // The LOCAL table is the only source that locks the fields. It is curated,
  // Malaysian-market and reviewed; /api/car-specs is the long tail and stays a
  // suggestion the seller can edit. A spec the catalogue knows must not be
  // retypeable, because two people typing the same 2019 Civic differently is
  // exactly what makes an engine-size or body-type filter untrustworthy.
  const [autoFilled, setAutoFilled] = useState(false);
  const [specLock, setSpecLock] = useState(null);      // the matched catalogue row
  const [specsUnlocked, setSpecsUnlocked] = useState(false);
  useEffect(() => {
    setAutoFilled(false);
    setSpecLock(null);
  }, [form.brand, form.model, form.year]);
  // A new match re-locks: the seller corrected the specs for a DIFFERENT car.
  useEffect(() => {
    setSpecsUnlocked(false);
  }, [specLock]);
  const specsLocked = !!specLock && !specsUnlocked;
  const unlockSpecs = () => {
    setSpecsUnlocked(true);
    set("specs_overridden", true);
  };

  useEffect(() => {
    if (!form.brand || !form.model || !form.year || listing) return;
    const y = parseInt(form.year);
    if (!y || y < 1990) return;

    const cacheKey = `carspec_${form.brand}_${form.model}_${y}`.toLowerCase().replace(/\s+/g, "_");

    const applySpec = (spec) => {
      if (!spec) return;
      setForm((f) => ({
        ...f,
        ...(spec.engine_cc   ? { engineCc:    String(spec.engine_cc)  } : {}),
        // The spec lookup can answer words the form does not offer ("Wagon", "CVT"): only the
        // cleaned word goes in, or nothing (LISTING-RULES 2026-12-14).
        ...(normTransmission(spec.transmission) ? { transmission: normTransmission(spec.transmission) } : {}),
        ...(normFuel(spec.fuel_type)            ? { fuelType:     normFuel(spec.fuel_type)            } : {}),
        ...(normBodyType(spec.body_type)        ? { bodyType:     normBodyType(spec.body_type)        } : {}),
        ...(spec.horsepower       ? { horsepower:     String(spec.horsepower)       } : {}),
        ...(spec.cylinders        ? { cylinders:      String(spec.cylinders)        } : {}),
        ...(spec.doors            ? { doors:          String(spec.doors)            } : {}),
        ...(spec.seats            ? { seats:          String(spec.seats)            } : {}),
        ...(spec.fuel_consumption ? { fuelEconomyKpl: String(spec.fuel_consumption) } : {}),
      }));
      setAutoFilled(true);
    };

    // 1. Try the curated local table first, for ANY brand (no network cost).
    //    Covers Perodua/Proton + the common CBU sellers with Malaysian-spec data.
    const local = lookupFullSpec(form.brand, form.model, y);
    if (local) { applySpec(local); setSpecLock(local); return; }

    // 2. Check localStorage cache
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) { applySpec(JSON.parse(cached)); return; }
    } catch (_) {}

    // 3. Hit the serverless proxy
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(apiUrl(`/api/car-specs?make=${encodeURIComponent(form.brand)}&model=${encodeURIComponent(form.model)}&year=${y}`), {
          headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {},
        });
        if (!res.ok) return;
        const { spec } = await res.json();
        if (spec) {
          try { localStorage.setItem(cacheKey, JSON.stringify(spec)); } catch (_) {}
          applySpec(spec);
        }
      } catch (_) {}
    })();
  }, [form.brand, form.model, form.year]);

  // ── VIN / chassis decode (salesman flows) ─────────────────────────────────
  // This button's ONE job is IDENTITY: brand, model, and a year when the source
  // knows one. It deliberately does not fill specs — the effect above already
  // does that from brand + model + year (local table, then cache, then the
  // /api/car-specs proxy), and a second spec path here is exactly the kind of
  // drift that ends with two tables disagreeing.
  //
  // Three ways in, because a Malaysian forecourt holds three kinds of car and
  // only one of them has a VIN that NHTSA has ever seen:
  //   1. Japanese chassis code (FL5-1234567) -> local table, no network. A
  //      recon unit has no 17-char VIN at all, so gating this button on
  //      isLikelyVin() alone left it permanently disabled for the whole recon
  //      segment: no request, no message, nothing happened when it was tapped.
  //   2. Malaysian-built VIN (Perodua, Proton) -> don't call NHTSA. It is the
  //      US federal catalogue and has never held either marque.
  //   3. Anything else 17 characters -> NHTSA, unchanged.
  // Only ever fills blanks — never clobbers what the seller typed.
  const [decodingVin, setDecodingVin] = useState(false);
  const [vinDecodeMsg, setVinDecodeMsg] = useState(null); // { ok, text } | null
  // SHOOT-1: the guided photo flow, and a VIN decode to run once its result has landed in `form`.
  const [shootOpen, setShootOpen] = useState(false);
  // SHOOT-EDIT: { seed, startAt } when the shoot is reopened to retake a photo or fix a typed fact.
  const [shootEdit, setShootEdit] = useState(null);
  const [pendingDecode, setPendingDecode] = useState(false);
  const handleDecodeVin = async () => {
    setVinDecodeMsg(null);
    const raw = String(form.vin_number || "").trim().toUpperCase();
    const blank = (v) => !String(v ?? "").trim();
    const say = (ok, text) => setVinDecodeMsg({ ok, text });
    const fillsItself = "Set the brand, model and year below and the specs fill in on their own.";

    let ident = null;  // { brand, model, year } — identity only
    let extra = null;  // NHTSA spec extras, which are VIN-specific
    let lead = "";
    let specGap = false;      // decoded fine, but carSpecs has no row for this model
    let specVariant = null;   // decoded a variant whose specs differ from the base row

    const chassis = isLikelyVin(raw) ? null : decodeChassis(raw);
    if (chassis) {
      ident = { brand: chassis.brand, model: chassis.model, year: null };
      const yrs = generationYears(chassis);
      lead = `${chassis.code} is a ${chassis.model}${yrs ? `, ${yrs}` : ""}` +
        (chassis.alt ? ` (also sold as ${chassis.alt})` : "");
    } else if (isLikelyVin(raw)) {
      if (isMalaysianVin(raw)) {
        say(false, `That is a Malaysian-built VIN, and the decoder reads a US database that has never held one. ${fillsItself}`);
        return;
      }
      setDecodingVin(true);
      const r = await decodeVin(raw);
      setDecodingVin(false);
      if (!r) {
        say(false, `No match — the decoder reads a US database, so Japan-market and Malaysian cars miss. ${fillsItself}`);
        return;
      }
      ident = { brand: r.make, model: r.model, year: r.year };
      extra = r;
      lead = "VIN decoded";
    } else if (isChassisCode(raw)) {
      say(false, `We don't have "${raw}" in the chassis table yet. ${fillsItself}`);
      return;
    } else {
      say(false, "Enter a 17-character VIN, or the Japanese chassis code from the grant (e.g. FL5-1234567).");
      return;
    }

    // Match what we found against the form's own vocabulary, so the pickers
    // show a real selection rather than a near-miss string.
    const pick = (list, v) => list.find((o) => o.toLowerCase() === String(v || "").toLowerCase());
    const updates = {};
    if (blank(form.brand) && ident.brand) updates.brand = pick(ALL_BRANDS, ident.brand) || ident.brand;
    const brandNow = updates.brand || form.brand;
    if (blank(form.model) && ident.model) updates.model = pick(CAR_DATA[brandNow] || [], ident.model) || ident.model;
    if (blank(form.year) && ident.year) updates.year = String(ident.year);

    // NHTSA also returns per-VIN specs. Those beat a model average, so they are
    // the one thing this handler does fill — still blanks only.
    const filled = [];
    const put = (k, v, label) => {
      if (!v || !blank(form[k])) return;
      updates[k] = String(v);
      filled.push(label);
    };
    if (extra) {
      if (blank(form.engineCc) && extra.cc) updates.engineCc = String(extra.cc);
      if (blank(form.bodyType) && extra.body && BODY_TYPES.includes(extra.body)) updates.bodyType = extra.body;
      put("horsepower", extra.horsepower, `${extra.horsepower} bhp`);
      put("cylinders", extra.cylinders, `${extra.cylinders}-cyl`);
      put("doors", extra.doors, `${extra.doors} doors`);
      put("seats", extra.seats, `${extra.seats} seats`);
    } else if (chassis) {
      // The chassis path had no spec route at all, so a recon decode set a brand
      // and a model and stopped. Two things closed it off: the block above is
      // gated on `extra`, which only the NHTSA branch ever sets, and the spec
      // autofill effect bails on a blank year — which this path leaves blank on
      // purpose, because a chassis code names a GENERATION and cannot tell you a
      // build year.
      //
      // It does not need one. carSpecs rows are keyed on generation ranges
      // (yearFrom..yearTo), so the generation's own start year selects the right
      // row. Nothing is written to form.year — we are reading the generation's
      // specs, not claiming the car was built in chassis.from.
      // Both helpers live in chassisDecode.js so the test exercises the real
      // thing rather than a copy of it. See their comments for why a variant is
      // skipped and why the probe year is the middle of the generation.
      const variantDiffers = specVariantDiffers(chassis);
      const spec = variantDiffers
        ? null
        : lookupFullSpec(ident.brand, ident.model, specProbeYear(chassis));
      if (variantDiffers) specVariant = chassis.alt;
      if (spec) {
        if (blank(form.engineCc) && spec.engine_cc) updates.engineCc = String(spec.engine_cc);
        if (blank(form.bodyType) && spec.body_type && BODY_TYPES.includes(spec.body_type)) updates.bodyType = spec.body_type;
        if (blank(form.fuelType) && spec.fuel_type && FUEL_TYPES.includes(spec.fuel_type)) updates.fuelType = spec.fuel_type;
        put("horsepower", spec.horsepower, `${spec.horsepower} bhp`);
        put("cylinders", spec.cylinders, `${spec.cylinders}-cyl`);
        put("doors", spec.doors, `${spec.doors} doors`);
        put("seats", spec.seats, `${spec.seats} seats`);
        put("fuelEconomyKpl", spec.fuel_consumption, `${spec.fuel_consumption} km/L`);
      } else {
        specGap = true;
      }
    }
    if (Object.keys(updates).length) { setForm((f) => ({ ...f, ...updates })); setAutoFilled(true); }

    // A chassis code names a generation, never a build year. If the seller has
    // already typed a year that sits outside it, one of the two is wrong.
    const yr = parseInt(updates.year || form.year, 10);
    if (chassis && yr && chassis.from && (yr < chassis.from || (chassis.to && yr > chassis.to))) {
      say(false, `${lead}. Your year (${yr}) is outside that generation — check the year or the chassis code.`);
      return;
    }

    const named = [updates.brand, updates.model, updates.year].filter(Boolean).join(" ");
    const parts = [named && `set ${named}`, filled.length && `filled ${filled.join(", ")}`].filter(Boolean);
    // Don't promise specs we do not hold. "Add the year and they fill in" is
    // true only when there IS a row to find; for a model missing from the spec
    // table it sends the seller to add a year and watch nothing happen.
    const tail = specVariant
      ? ` That code is the ${specVariant}, and its engine and output differ from the standard model — fill the Technical section in by hand rather than trusting a model average.`
      : specGap
        ? " We don't hold the specs for this model yet — fill the Technical section in by hand."
        : (blank(form.year) && !updates.year ? " Add the year and the rest fills in on its own." : "");
    if (!parts.length) { say(true, `${lead}. Everything it could set was already filled in.${tail}`); return; }
    say(true, `${lead} — ${parts.join(", ")}.${tail}`);
  };

  // Fetch dealer products when picker is first opened
  useEffect(() => {
    if ((!pickerOpen && !(quickMode && !intakeDone)) || catalogueLoaded || !dealerId) return;
    (async () => {
      const { data } = await supabase
        .from("dealer_products")
        .select("id, name, category, cost_price, selling_price")
        .eq("dealer_id", dealerId)
        .eq("is_active", true)
        .order("name");
      setServiceCatalogue(data || []);
      setCatalogueLoaded(true);
    })();
  }, [pickerOpen, dealerId]);

  const addService = (product) => {
    const entry = {
      product_id: product.id,
      name: product.name,
      category: product.category,
      cost: Number(product.cost_price) || 0,
      selling_price: Number(product.selling_price) || 0,
      icon: product.category,
    };
    setForm((f) => ({
      ...f,
      included_services: [...(f.included_services || []), entry],
    }));
    setPickerOpen(false);
    setServiceSearch("");
  };

  const removeService = (idx) => {
    setForm((f) => ({
      ...f,
      included_services: (f.included_services || []).filter(
        (_, i) => i !== idx,
      ),
    }));
  };

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const handleChange = (e) => set(e.target.name, e.target.value);

  // Commission fills itself from the dealer's rule as the prices go in, and
  // keeps following them until someone types their own figure. "Theirs" = any
  // value that isn't the last one we wrote, so an edited listing or a restored
  // draft keeps what was saved.
  const suggestedCommission = hideCommission
    ? null
    : suggestCommission(commissionConfig, { sell: form.sellingPrice, cost: form.basePrice });
  const lastAutoCommission = useRef(null);
  useEffect(() => {
    if (suggestedCommission == null) return;
    const cur = form.commissionAmount;
    if (cur !== "" && cur !== lastAutoCommission.current) return;
    const next = String(suggestedCommission);
    lastAutoCommission.current = next;
    if (cur !== next) set("commissionAmount", next);
  }, [suggestedCommission]); // eslint-disable-line react-hooks/exhaustive-deps
  const modelOptions =
    form.brand && CAR_DATA[form.brand] ? CAR_DATA[form.brand] : [];
  // The model picker allows a custom value, and that freedom is what produced
  // "ALPHARD 2.5L", "CIVIC 2.0L(T) HATCHBACK" and "RX350 2.4L(T)" in the live
  // data — 12 Alphards spelled four ways, only the clean one resolving against
  // the spec table or a buyer's model filter. Blocking it outright would trap a
  // seller whose model we genuinely lack, so say what it costs instead.
  const offCatalogueModel =
    !!form.brand && !!form.model && modelOptions.length > 0 &&
    !modelOptions.some((m) => m.toLowerCase() === form.model.trim().toLowerCase());
  // Brand keeps the same custom-value freedom as Model, for the same reason —
  // ALL_BRANDS covers what we've seen so far, not every brand a real seller
  // might have. Same fix: don't block the listing, just log what was typed so
  // real gaps can be reviewed instead of guessed at (see logCatalogueGaps).
  const offCatalogueBrand =
    !!form.brand && !ALL_BRANDS.some((b) => b.toLowerCase() === form.brand.trim().toLowerCase());
  // Decode accepts a full VIN OR a Japanese chassis code. Gating on the VIN
  // alone is what left the button permanently dead for recon stock.
  const canDecodeVin =
    isLikelyVin(form.vin_number) || isChassisCode(form.vin_number);
  // The seller's own city rides along when it is not one of ours, so the
  // prefill above has something the dropdown can actually show.
  const cityOptions = cityOptionsFor(form.state, form.city);

  // SHOOT-1: after a shoot, read the VIN once it is in `form`. The decode button is a Premium tool, so a
  // free seller's shoot never runs it. It fills blanks only, exactly like the button.
  useEffect(() => {
    if (!pendingDecode) return;
    setPendingDecode(false);
    if (isPremiumPlan && canDecodeVin && !decodingVin) handleDecodeVin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingDecode]);

  // Auto-suggest auction grade based on mileage + age
  const suggestedGrade = useMemo(() => {
    const km = parseInt(form.mileage) || 0;
    const age =
      new Date().getFullYear() -
      (parseInt(form.year) || new Date().getFullYear());
    if (km < 30000 && age < 3) return "4.5";
    if (km < 70000 || age < 6) return "4";
    if (km < 100000 || age < 9) return "3.5";
    return "3";
  }, [form.mileage, form.year]);

  // ── Copy listing data handler ──
  const handleCopy = () => {
    const src = listing || {
      brand: form.brand,
      model: form.model,
      variant: form.variant,
      year: form.year,
      body_type: form.bodyType,
      fuel_type: form.fuelType,
      transmission: form.transmission,
      condition: form.condition,
      engine_cc: form.engineCc,
      mileage: form.mileage,
      colour: form.colour,
      registration_date: form.registrationDate,
      vin_number: form.vin_number,
      state: form.state,
      city: form.city,
      selling_price: form.sellingPrice,
      specs: form.specs,
      options: form.options,
      features: form.features,
    };
    navigator.clipboard.writeText(buildCopyText(src));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  /* ── guided shoot (SHOOT-1) ── */
  // The shoot hands back finished facts + photo URLs (already uploaded as they were taken). They go into
  // the SAME `form` fields the typed route fills, so the duplicate checks, drafts and the save path are the
  // ones already here. A plate or VIN photo is never in `res.images` (see utils/shotPlan.js buildResult).
  const openShootEdit = (startAt = null) => {
    setPhotosFull(false); // one overlay at a time
    setShootEdit({ seed: seedFromForm(form, shotIdOf), startAt });
    setShootOpen(true);
  };
  const closeShoot = () => { setShootOpen(false); setShootEdit(null); };

  // An edited shoot swaps each retaken photo IN PLACE (the seller's #1 stays #1), adds shots taken for
  // the first time at the end, and takes the corrected facts. Brand / model / year are not touched.
  const applyShootEdit = (res) => {
    const before = form.images;
    const images = mergeShootImages(before, res.shotUrls, res.newFlaws, shotIdOf);
    setForm((f) => ({
      ...f,
      images,
      plate_number: res.plate_number || f.plate_number,
      vin_number: res.vin_number || f.vin_number,
      mileage: res.mileage || f.mileage,
      tyres: res.tyres || f.tyres,
      damageMap: res.damageMap || f.damageMap,
    }));
    // previews run beside images by index (a picker photo may still show its local copy)
    setPreviews((p) => images.map((u, i) => (i < before.length && u === before[i] ? (p[i] ?? u) : u)));
    if (res.plate_number && res.plate_number !== form.plate_number) checkDuplicate("plate", res.plate_number);
    if (res.vin_number && res.vin_number !== form.vin_number) { checkDuplicate("vin", res.vin_number); setPendingDecode(true); }
    toast.success(t("shoot.updated"));
  };

  const applyShoot = (res) => {
    const wasEdit = !!res.edit;
    closeShoot();
    if (wasEdit) { applyShootEdit(res); return; }
    const room = Math.max(0, 30 - form.images.length);
    const urls = (res.images || []).slice(0, room);
    setForm((f) => ({
      ...f,
      images: [...f.images, ...urls],
      brand: res.brand || f.brand,
      model: res.model || f.model,
      // brand + model + year is what the spec effect below needs to fill engine, gearbox, body, seats.
      year: res.year || f.year,
      plate_number: res.plate_number || f.plate_number,
      vin_number: res.vin_number || f.vin_number,
      mileage: res.mileage || f.mileage,
      tyres: res.tyres || f.tyres,
      damageMap: res.damageMap?.length ? res.damageMap : f.damageMap,
    }));
    setPreviews((p) => [...p, ...urls]);
    if (urls[0]) createDraftIfNeeded(urls[0]);
    if (res.plate_number) checkDuplicate("plate", res.plate_number);
    if (res.vin_number) { checkDuplicate("vin", res.vin_number); setPendingDecode(true); }
    toast.success(t("shoot.applied", { n: urls.length }));
  };

  /* ── image handlers ── */
  const handleFiles = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const slots = 30 - form.images.length;
    if (slots <= 0) {
      toast.error(t("carForm.youVeReachedThe30"));
      e.target.value = "";
      return;
    }
    // Hard cap: only the first `slots` files are ever processed/uploaded, even
    // if the OS picker let the user select more (the file dialog can't be capped).
    const accepted = files.slice(0, slots);
    if (accepted.length < files.length)
      toast.message(
        t("carForm.addedFirst", { n: accepted.length }),
      );
    set("images", [...form.images, ...accepted]);
    setPreviews((p) => [...p, ...accepted.map((f) => URL.createObjectURL(f))]);
    uploadImagesEager(accepted); // fire and forget
    e.target.value = "";
  };

  // `draftId` state isn't visible to a second overlapping call until the
  // insert resolves and re-renders — two file batches added in quick
  // succession both read draftId as null and both insert a draft row. The
  // ref is set synchronously, so the second call sees it immediately.
  const creatingDraftRef = useRef(false);
  const createDraftIfNeeded = async (firstUrl) => {
    if (draftId || creatingDraftRef.current) return;
    if (!dealerId) return;
    // A salesman under a dealer may only INSERT a finished car as a draft for the owner to approve
    // (DRAFTS-1); a half-filled placeholder row would land in the owner's queue. The final save inserts.
    if (isSalesman && profile?.dealer_id) return;
    creatingDraftRef.current = true;
    try {
      const { data, error } = await supabase
        .from("car_listings")
        .insert({ dealer_id: dealerId, status: "draft", images: [firstUrl] })
        .select("id")
        .single();
      if (!error && data) setDraftId(data.id);
    } catch {}
  };

  // Listing photos use the shared preset; documents pass a larger size so a
  // geran stays readable (maxDim is the LONG side: 2400 keeps an A4 scan
  // ~1700px wide, about what the old width-only 1800 limit gave).
  const compressImage = async (file, maxDim, quality) =>
    maxDim
      ? asJpegFile(file, await compressImageFile(file, { maxDim, quality }))
      : compressListingPhoto(file);

  // Upload a single file with retries. Each file gets a unique path and uses
  // upsert:true, so if a client-side timeout fires AFTER the object already
  // landed server-side (the cause of "Failed" toasts on images that actually
  // uploaded), the retry overwrites the same path and succeeds instead of
  // erroring on a 409. Status only flips to "error" once all attempts fail.
  const uploadOne = async (file, absIdx) => {
    // Compress + store + retry live in ONE place, `uploadCarPhoto`, shared with the shoot flow.
    // Status only flips to "error" once all attempts fail.
    let url;
    try {
      url = await uploadCarPhoto({ supabase, uid: profile?.id, file, compress: compressImage });
    } catch (err) {
      setImgProgress((p) =>
        p.map((e, j) => (j === absIdx ? { ...e, status: "error" } : e)),
      );
      throw err;
    }
    setForm((f) => {
      const imgs = [...f.images];
      const fileIdx = imgs.indexOf(file);
      if (fileIdx >= 0) imgs[fileIdx] = url;
      return { ...f, images: imgs };
    });
    setImgProgress((p) =>
      p.map((e, j) => (j === absIdx ? { ...e, status: "done" } : e)),
    );
    return url;
  };

  const uploadImagesEager = async (files) => {
    const startIdx = imgProgress.length;
    setImgProgress((p) => [
      ...p,
      ...files.map((f) => ({ name: f.name, status: "uploading" })),
    ]);

    // Cap concurrency so a large batch (up to 30) doesn't exhaust the browser's
    // connection pool / storage gateway — the root cause of uploads that land
    // server-side but report "Failed" to the client. Files are pulled from a
    // shared cursor by a small pool of workers.
    const CONCURRENCY = 4;
    const results = [];
    let cursor = 0;
    const worker = async () => {
      while (cursor < files.length) {
        const myIdx = cursor++;
        try {
          results[myIdx] = {
            status: "fulfilled",
            value: await uploadOne(files[myIdx], startIdx + myIdx),
          };
        } catch (err) {
          results[myIdx] = { status: "rejected", reason: err };
        }
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, files.length) }, worker),
    );

    const firstSuccess = results.find((r) => r && r.status === "fulfilled");
    if (firstSuccess) createDraftIfNeeded(firstSuccess.value);

    const failed = results.filter((r) => r && r.status === "rejected").length;
    if (failed > 0)
      toast.error(
        t("carForm.uploadFailed", { count: failed }),
      );
  };

  const moveToFirst = (i) => {
    if (i <= 0) return;
    setForm((f) => {
      const a = [...f.images];
      const [x] = a.splice(i, 1);
      a.unshift(x);
      return { ...f, images: a };
    });
    setPreviews((p) => {
      const a = [...p];
      const [x] = a.splice(i, 1);
      a.unshift(x);
      return a;
    });
  };

  const removeImage = (i) => {
    setForm((f) => ({ ...f, images: f.images.filter((_, j) => j !== i) }));
    setPreviews((p) => {
      const a = [...p];
      const [r] = a.splice(i, 1);
      if (r) URL.revokeObjectURL(r);
      return a;
    });
  };

  const reorder = (from, to) => {
    if (
      from === null ||
      to === null ||
      from === to ||
      from < 0 ||
      to < 0 ||
      from >= form.images.length ||
      to >= form.images.length
    )
      return;
    setForm((f) => {
      const a = [...f.images];
      const [m] = a.splice(from, 1);
      a.splice(to, 0, m);
      return { ...f, images: a };
    });
    setPreviews((p) => {
      const a = [...p];
      const [m] = a.splice(from, 1);
      a.splice(to, 0, m);
      return a;
    });
  };

  const moveByStep = (i, d) => {
    const n = i + d;
    if (n >= 0 && n < form.images.length) reorder(i, n);
  };
  const dragStart = (i, e) => {
    setDraggingIndex(i);
    setDropTargetIndex(i);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", String(i));
  };
  const dragOver = (i, e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dropTargetIndex !== i) setDropTargetIndex(i);
  };
  const drop = (i, e) => {
    e.preventDefault();
    const p = Number(e.dataTransfer.getData("text/plain"));
    reorder(Number.isInteger(p) ? p : draggingIndex, i);
    setDraggingIndex(null);
    setDropTargetIndex(null);
  };
  const dragEnd = () => {
    setDraggingIndex(null);
    setDropTargetIndex(null);
  };
  const clearAll = () => {
    previews.forEach(URL.revokeObjectURL);
    set("images", []);
    setPreviews([]);
    setDraggingIndex(null);
    setDropTargetIndex(null);
    if (photosInputRef.current) photosInputRef.current.value = "";
  };

  // Scroll the form back to the top whenever step changes. Auto-focusing the
  // first field is a desktop convenience (fast tab/type entry) — on touch
  // devices it force-opens the on-screen keyboard the instant a step loads,
  // which is actively harmful on Step 1 (Photos): the first focusable field
  // there ends up being the optional Walkthrough Video URL input even though
  // the actual task is tapping the photo upload button.
  useEffect(() => {
    setSaveError(null);
    // A failed Continue / Publish moved us here to show ONE field: slide to it instead of the top of the step.
    // (Quick stages are one question per screen, so they have no field to slide to.)
    const pending = pendingScrollRef.current;
    pendingScrollRef.current = null;
    if (pending && !(quickMode && step >= 2 && step <= 5)) return scrollToField(formRef.current, pending);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    const isTouchDevice = window.matchMedia?.("(pointer: coarse)").matches;
    if (isTouchDevice) return;
    const t = setTimeout(() => {
      const el = formRef.current?.querySelector(
        'input:not([type="file"]):not([type="hidden"]):not([disabled]):not([data-proxy]), [data-select]:not([disabled]), [data-datefield]:not([disabled])',
      );
      el?.focus({ preventScroll: true });
    }, 60);
    return () => clearTimeout(t);
  }, [step]);

  // On mobile, opening the keyboard shrinks the visual viewport AFTER the
  // browser has already decided whether the focused field was "in view" —
  // for a field low on a long step, it wasn't, and the keyboard covers it.
  // Re-center whatever is focused once the keyboard has finished animating
  // in, on every direct tap, not just Enter-key navigation (handleKeyDown
  // above already covers that case).
  useEffect(() => {
    const container = formRef.current;
    const isTouchDevice = window.matchMedia?.("(pointer: coarse)").matches;
    if (!container || !isTouchDevice) return undefined;
    const onFocusIn = (e) => {
      const el = e.target;
      if (!el.matches?.('input:not([type="file"]), select, textarea')) return;
      setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
    };
    container.addEventListener("focusin", onFocusIn);
    return () => container.removeEventListener("focusin", onFocusIn);
  }, []);

  // Enter key: advance to next field, or next step when all filled
  const handleKeyDown = (e) => {
    if (e.key !== "Enter") return;
    const tag = e.target.tagName.toLowerCase();
    if (tag === "textarea") return; // Enter adds newline in textareas
    if (tag === "button") return; // buttons handle their own Enter

    e.preventDefault();

    const container = formRef.current;
    if (!container) return;
    const focusable = [
      ...container.querySelectorAll(
        'input:not([type="file"]):not([type="hidden"]):not([disabled]):not([data-proxy]), [data-select]:not([disabled]), [data-datefield]:not([disabled])',
      ),
    ].filter((el) => el.offsetParent !== null);

    const idx = focusable.indexOf(e.target);
    if (idx >= 0 && idx < focusable.length - 1) {
      const next = focusable[idx + 1];
      next.focus();
      if (next.select && next.type !== "date" && next.type !== "color")
        next.select();
      next.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      // Last field — advance step (with reason if blocked) or submit
      if (step < STEPS.length) {
        goNext();
      } else {
        handleSubmit();
      }
    }
  };

  const canNext = () => {
    if (step === 1) return photosOk;
    if (step === 2) return form.brand && form.model && form.year && form.mileage && form.colour && form.condition;
    if (step === 3) return form.bodyType && form.fuelType;
    if (step === 4) return form.state && form.city && (form.basePrice || isNewCar || costOptional) && form.sellingPrice;
    if (step === 5) return listing ? true : geranSatisfied;
    return true;
  };

  // FORM-ERR-1: every required or invalid thing on a step, as { key, label, msg, step, kind }. ONE list feeds
  // the toast, the red text under the field, the "n left" count and the smooth scroll, so they cannot disagree.
  // Any step can be checked, not just the current one, so Publish can pre-flight every step even when the
  // user jumped straight to Review through the step tabs.
  const fieldProblems = (s) => {
    const out = [];
    const need = (key, label, bad) => {
      if (bad) out.push({ key, label, step: s, kind: "missing", msg: t("formErrors.fillIn", { defaultValue: "Fill in {{field}}.", field: label }) });
    };
    const invalid = (key, label, msg) => out.push({ key, label, step: s, kind: "invalid", msg });
    if (s === 1) {
      if (form.images.length < photosToContinue) out.push({ key: "photos", label: photosMissingLabel(form.images.length, photosToContinue), step: s, kind: "missing", msg: t("carForm.addAtLeast", { n: photosToContinue }) });
    }
    if (s === 2) {
      if (!intakeDone) {
        need("brand", "Brand", !form.brand); need("model", "Model", !form.model); need("year", "Year", !form.year);
        need("mileage", "Mileage", !form.mileage); need("colour", "Colour", !form.colour);
      }
      need("condition", "Condition", !form.condition);
      if (!intakeDone) {
        const y = parseInt(form.year, 10);
        if (form.year !== "" && form.year != null && (isNaN(y) || y < 1900 || y > new Date().getFullYear() + 1)) invalid("year", "Year", t("carForm.invalidYear"));
        const m = parseInt(form.mileage, 10);
        if (form.mileage !== "" && form.mileage != null && (isNaN(m) || m < 0)) invalid("mileage", "Mileage", t("carForm.invalidMileage"));
      }
    }
    if (s === 3 && !intakeDone) {
      need("bodyType", "Body type", !form.bodyType); need("fuelType", "Fuel type", !form.fuelType);
    }
    if (s === 4) {
      need("state", "State", !form.state); need("city", "City", !form.city);
      if (!intakeDone) {
        need("basePrice", "Base price", !form.basePrice && !isNewCar && !costOptional);
        need("sellingPrice", "Selling price", !form.sellingPrice);
        if (form.basePrice !== "" && form.basePrice != null && !(parseFloat(form.basePrice) >= 0)) invalid("basePrice", "Base price", t("carForm.invalidBasePrice"));
        if (form.sellingPrice !== "" && form.sellingPrice != null && !(parseFloat(form.sellingPrice) >= 0)) invalid("sellingPrice", "Selling price", t("carForm.invalidSellingPrice"));
      }
    }
    if (s === 5 && !listing && !geranSatisfied) {
      out.push({ key: "geran", label: "Geran / registration card (or the reason it's unavailable)", step: s, kind: "missing", msg: t("formErrors.geran", { defaultValue: "Attach the geran (registration card), or pick the reason you can't provide it." }) });
    }
    return out;
  };
  const missingForStep = (s) => fieldProblems(s).filter((p) => p.kind === "missing").map((p) => p.label);
  const stepMissing = missingForStep(step);
  const allProblems = () => [1, 2, 3, 4, 5].flatMap(fieldProblems);

  // The message under each flagged field. Only problems that still exist are listed, so a message goes away
  // the moment the field is fixed.
  const fieldErrors = {};
  if (Object.keys(flagged).length) {
    for (const p of allProblems()) if (flagged[p.key]) fieldErrors[p.key] = p.msg;
  }

  // Mark the problems, take the user to the first one's step, and slide the page to that field.
  const flagProblems = (list) => {
    if (!list.length) return;
    setFlagged((prev) => { const n = { ...prev }; list.forEach((p) => { n[p.key] = true; }); return n; });
    const first = list[0];
    if (first.step !== step) { pendingScrollRef.current = first.key; setStep(first.step); }
    else scrollToField(formRef.current, first.key);
  };
  // Say what is wrong in words that stay on screen (above the button), toast it, and slide there.
  const showSaveError = (message, detail) => {
    setSaveError({ message, detail });
    toast.error(message);
    scrollToField(formRef.current, "save-error", { focus: false });
  };

  // Edit mode only checks what the old disabled button required (not mileage 0 or a blank colour, which older
  // and new-car rows legitimately have), plus any number that is plainly wrong.
  const EDIT_KEYS = new Set(["photos", "brand", "model", "year", "state", "city", "basePrice", "sellingPrice"]);

  // Fast lane (new listings, not the dealer intake path): after a quick stage,
  // go to the next stage that still has a REQUIRED gap, else straight to Review.
  // Stages with nothing required left are not walked screen by screen. The data
  // is the same as tapping Continue/Skip through every optional screen (payment
  // "loan", encumbrance "unknown", no warranty, no services), so nothing is
  // invented; the optional rows stay one tap away on each stage's summary and on
  // Review's Edit buttons.
  const fastLane = quickMode && !listing && !intakeDone;
  // Owner, 2026-12-03: the fast lane no longer jumps over stages with only optional questions left
  // ("the info the form skips should still be filled"). Every stage is visited, and inside it only the
  // questions still empty are asked (QuickSteps askOptional), each one Skip-able.
  const nextNeededStep = (from) => from + 1;

  // Advance a step, or explain (via toast) exactly what's missing.
  const goNext = () => {
    const probs = fieldProblems(step);
    if (probs.length) {
      const miss = probs.filter((p) => p.kind === "missing").map((p) => p.label);
      const bad = probs.filter((p) => p.kind === "invalid").map((p) => p.msg);
      toast.error([miss.length ? t("carForm.fillIn", { list: miss.join(", ") }) : null, ...bad].filter(Boolean).join(" "));
      flagProblems(probs);
      return;
    }
    setStep((s) => Math.min(STEPS.length, s + 1));
  };

  const uploadImages = async () => {
    const urls = [];
    for (const file of form.images) {
      if (typeof file === "string") {
        urls.push(file);
        continue;
      }
      // Same uid-folder scoping as the eager path, so images uploaded at publish
      // are owner-scoped and deletable under the storage RLS delete policy.
      const folder = profile?.id ? `${profile.id}/` : "";
      const name = `${folder}${Date.now()}-${(file.name || "photo.jpg").replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error } = await supabase.storage
        .from("car-images")
        .upload(name, file, { upsert: true, contentType: file.type || "image/jpeg", cacheControl: '31536000' });
      if (error) {
        // Tag it as an IMAGE failure. A storage RLS rejection also carries
        // code 42501, which the publish catch-block otherwise reports as
        // "your account isn't fully activated" — a misdiagnosis that sent a
        // whole debugging cycle after the seller's approval status while the
        // real fault was the upload.
        const e = new Error(
          t("carForm.photoUploadFailed", { name: file.name || t("carForm.imageWord"), err: error.message || t("carForm.unknownError") }),
        );
        e.__imageUpload = true;
        throw e;
      }
      urls.push(
        supabase.storage.from("car-images").getPublicUrl(name).data.publicUrl,
      );
    }
    return urls;
  };

  // Fire-and-forget: never blocks or fails the listing save. Writes only the
  // gaps that actually happened on this submit (offCatalogueBrand/Model are
  // computed once at render time, not re-checked here) into
  // unmatched_car_catalogue so the real catalogue gaps can be reviewed and
  // backfilled instead of guessed at.
  const logCatalogueGaps = (savedListingId) => {
    const rows = [];
    if (offCatalogueBrand) {
      rows.push({ field: "brand", brand: null, typed_value: form.brand.trim(), dealer_id: dealerId, listing_id: savedListingId });
    }
    if (offCatalogueModel) {
      rows.push({ field: "model", brand: form.brand, typed_value: form.model.trim(), dealer_id: dealerId, listing_id: savedListingId });
    }
    if (rows.length) {
      supabase.from("unmatched_car_catalogue").insert(rows).then(null, () => {});
    }
  };

  const handleSubmit = async (skipGapCheck = false) => {
    // Pre-flight (new listings only): the step tabs let a user jump straight to
    // Review and hit Publish while an earlier required step is still blank
    // (brand/model are NOT NULL — that used to surface as a cryptic DB "error
    // pop up"). Catch it here: name the missing fields and bounce the user to
    // the offending step. Edit mode ("Save Changes") keeps the lighter checks so
    // quick edits of older listings aren't blocked on legacy-empty fields.
    // Edit mode used to have the bottom button DISABLED (no words) while a
    // required field was blank, so "Save Changes" looked dead. It now stays
    // pressable and says what is missing, same as a new listing.
    setSaveError(null);
    const found = allProblems();
    const blocking = listing ? found.filter((p) => EDIT_KEYS.has(p.key) || p.kind === "invalid") : found;
    if (blocking.length) {
      const first = blocking[0];
      const label = t(`carForm.stepName.${first.step}`, { defaultValue: t("carForm.stepFallback", { n: first.step }) });
      const miss = blocking.filter((p) => p.kind === "missing").map((p) => p.label);
      const bad = blocking.filter((p) => p.kind === "invalid").map((p) => p.msg);
      toast.error([miss.length ? t("carForm.requiredNotFilled", { count: miss.length, list: miss.join(", "), label }) : null, ...bad].filter(Boolean).join(" "));
      flagProblems(blocking);
      return;
    }
    if (!photosOk && !savingAsDraft) {
      toast.error(t("carForm.addAtLeast", { n: minPhotos }));
      return;
    }
    const mileage = parseInt(form.mileage);
    const basePrice = form.basePrice ? parseFloat(form.basePrice) : 0;
    const sellingPrice = parseFloat(form.sellingPrice) > 0 ? parseFloat(form.sellingPrice) : null;
    const year = parseInt(form.year);
    const engineCc = form.engineCc ? parseInt(form.engineCc) : null;

    if (isNaN(mileage) || mileage < 0) {
      toast.error(t("carForm.invalidMileage"));
      return;
    }
    if (isNaN(basePrice) || basePrice < 0) {
      toast.error(t("carForm.invalidBasePrice"));
      return;
    }
    if (isNaN(sellingPrice) || sellingPrice < 0) {
      toast.error(t("carForm.invalidSellingPrice"));
      return;
    }
    if (isNaN(year) || year < 1900) {
      toast.error(t("carForm.invalidYear"));
      return;
    }

    // Soft gate — buyer-facing gaps (missing transmission, VIN, etc.) don't
    // block the form the way a bad price/year does, but a listing this thin
    // won't sell well or read as trustworthy. Surface it once and let the
    // dealer choose to fix it or post anyway, rather than silently letting
    // an incomplete listing go live.
    if (!skipGapCheck) {
      const gaps = getListingGaps({
        images: form.images,
        selling_price: sellingPrice,
        mileage,
        transmission: form.transmission,
        fuel_type: form.fuelType,
        vin_number: form.vin_number,
        colour: form.colour,
        condition: form.condition,
        state: form.state,
      });
      if (gaps.length > 0) {
        setGapConfirm(gaps);
        return;
      }
    }

    setUploading(true);
    try {
      const imageUrls = await uploadImages();
      const servicesCost = (form.included_services || []).reduce(
        (sum, s) => sum + (s.cost || 0),
        0,
      );
      const payload = {
        listing_title: form.listing_title?.trim() || null,
        specs_overridden: !!form.specs_overridden,
        brand: form.brand,
        model: form.model,
        variant: form.variant,
        state: form.state,
        city: form.city,
        mileage,
        colour: form.colour,
        condition: form.condition,
        registration_date: form.registrationDate,
        specs: form.specs,
        options: form.options,
        features: form.features,
        base_price: basePrice,
        selling_price: sellingPrice,
        // PRICE-HIDE: sent only where the switch shows, so other forms never touch it.
        // Sent only when ticked, or when the car already carries the column, so a save never
        // names hide_price before migration 20261203a exists (staging shares the live database).
        ...(canHidePrice && (form.hidePrice || (listing && "hide_price" in listing)) ? { hide_price: !!form.hidePrice } : {}),
        // DRIVE: the field only shows once migration 20270118a exists, so the same rule as above.
        ...(form.drivetrain || (listing && "drivetrain" in listing) ? { drivetrain: form.drivetrain || null } : {}),
        // original_price is deliberately absent, not null. This payload is used
        // for updates too, and an absent key leaves the stored value alone —
        // sending null would wipe a genuine price drop recorded by
        // PriceEditModal every time someone edited the listing.
        engine_cc: engineCc,
        horsepower:       form.horsepower     ? parseInt(form.horsepower)         : null,
        cylinders:        form.cylinders      ? parseInt(form.cylinders)          : null,
        doors:            form.doors          ? parseInt(form.doors)              : null,
        seats:            form.seats          ? parseInt(form.seats)              : null,
        fuel_consumption: form.fuelEconomyKpl ? parseFloat(form.fuelEconomyKpl)  : null,
        images: imageUrls,
        year,
        transmission: form.transmission,
        body_type: form.bodyType,
        fuel_type: form.fuelType,
        plate_number: form.plate_number || null,
        vin_number: form.vin_number || null,
        // Recon / grading
        is_recon: form.isRecon,
        auction_grade: form.isRecon ? form.auctionGrade || null : null,
        interior_grade: form.isRecon ? form.interiorGrade || null : null,
        import_country: form.isRecon ? form.importCountry || null : null,
        auction_house: form.isRecon ? form.auctionHouse || null : null,
        local_reg_date: form.isRecon ? form.localRegDate || null : null,
        chassis_status: form.isRecon ? form.chassisStatus || null : null,
        damage_map: form.damageMap || [],
        // SHOOT-1: named only when the column is live (DB_TYRES) and there is something to say, or the car
        // already carries it, so a save never names `tyres` before migration 20261203d exists.
        ...(DB_TYRES && (cleanTyres(form.tyres) || (listing && "tyres" in listing)) ? { tyres: cleanTyres(form.tyres) } : {}),
        // Keep the original declaration timestamp on edit so re-saving a listing
        // does not make an old walkaround look like it happened today.
        condition_declared_at: form.conditionDeclared
          ? listing?.condition_declared_at || new Date().toISOString()
          : null,
        // Sole sellers (Lite/Premium): commission_amount is the margin itself,
        // not a typed-in payout — see hideCommission at the top of this file.
        commission_amount: hideCommission
          ? (() => {
              const base = parseFloat(form.basePrice);
              const sell = parseFloat(form.sellingPrice);
              return !isNaN(base) && !isNaN(sell) && sell > base ? sell - base : 0;
            })()
          : form.commissionAmount ? parseFloat(form.commissionAmount) : null,
        included_services: form.included_services || [],
        included_services_cost: servicesCost,
        recon_cost: (form.baseReconCost || 0) + servicesCost,
        video_url: form.video_url || null,
        car_documents: form.car_documents || [],
        geran_status: (form.car_documents || []).some(
          (d) => d.type === "registration_card",
        )
          ? "held"
          : isNewCar ? null : form.geranReason || null,
        previous_owners: form.previous_owners
          ? parseInt(form.previous_owners)
          : null,
        road_tax_expiry: form.road_tax_expiry || null,
        loan_eligible: form.loan_eligible !== false,
        warranty_months: form.warranty_months
          ? parseInt(form.warranty_months)
          : null,
        deposit_amount: form.deposit_amount
          ? parseFloat(form.deposit_amount)
          : null,
        payment_type: form.payment_type || "loan",
        // No sambung_* fields: Sambung Bayar is a criminal offence under s.38
        // Hire Purchase Act 1967, and its columns are dropped by migration
        // 20261003c. Naming a dropped column here would fail every save.
      };

      // All salesmen require approval — standalone → superadmin, under-dealer → manager
      const needsApproval = profile?.role === "salesman";

      if (listing) {
        // Edit mode — update by id
        // If resubmitting a rejected listing, return it to pending_approval
        const resubmitting = listing.status === "rejected" && needsApproval;
        const editPayload = resubmitting
          ? { ...payload, status: "pending_approval", rejection_reason: null }
          : payload;
        const { data, error } = await supabase
          .from("car_listings")
          .update(editPayload)
          .eq("id", listing.id)
          .select("*");
        if (error) throw error;
        if (!data?.length)
          throw new Error(
            "Update blocked — your dealer_id may not match your account. Run the fix SQL in Supabase (see README or ask your admin).",
          );
        const savedListing = data[0];
        onUpdate(savedListing);
        logCatalogueGaps(savedListing.id);
        // Sync services + encumbrance status to linked stock_unit
        if (savedListing?.id && dealerId) {
          await supabase
            .from("stock_units")
            .update({
              included_services: form.included_services || [],
              encumbrance_status: form.encumbranceStatus || "unknown",
            })
            .eq("listing_id", savedListing.id)
            .eq("dealer_id", dealerId);
        }
      } else {
        // Create mode — insert new record
        if (!dealerId) {
          showNotice(t("carForm.profileNotLoadedYetPlease"));
          setUploading(false);
          return;
        }
        const canPrivate = profile?.role === "salesman" && !profile?.dealer_id;
        const publishStatus = (keepPrivate || savingAsDraft) && canPrivate ? "private" : needsApproval ? "pending_approval" : "available";
        let savedListing;
        if (draftId) {
          const { data, error } = await supabase
            .from("car_listings")
            .update({ ...payload, status: publishStatus })
            .eq("id", draftId)
            .select()
            .single();
          if (error) throw error;
          savedListing = data;
        } else {
          console.log(
            "[CarForm] insert dealer_id:",
            dealerId,
            "| role:",
            profile?.role,
          );
          const { data, error } = await supabase
            .from("car_listings")
            .insert([
              {
                dealer_id: dealerId,
                ...payload,
                status: publishStatus,
                // salesman_lite owns and sells their own listings
                ...(profile?.role === "salesman"
                  ? { assigned_to: profile.id }
                  : {}),
              },
            ])
            .select()
            .single();
          if (error) throw error;
          savedListing = data;
        }
        cfClearDraft(profile?.id);
        onCreate(savedListing);
        // The car is the seller's OWN (a standalone seller, or the dealership owner: dealer_id is null
        // on both; staff and linked salesmen are not asked, set_listing_social_consent only accepts the
        // owner) and not a new-car card: ask once whether Drevo may feature it on its own pages.
        // A salesman's car waits for approval; a dealership's goes live at once (owner, 2026-12-02:
        // dealers get the same question). A private car is never asked.
        if ((publishStatus === "pending_approval" || publishStatus === "available") && !profile?.dealer_id && !savedListing.new_car_model_id) {
          askSocialConsent({
            id: savedListing.id,
            title: [savedListing.year, savedListing.brand, savedListing.model].filter(Boolean).join(" "),
          });
        }
        logCatalogueGaps(savedListing.id);
        // Sync services + encumbrance status to linked stock_unit (auto-created by trigger)
        if (savedListing?.id) {
          await supabase
            .from("stock_units")
            .update({
              included_services: form.included_services || [],
              encumbrance_status: form.encumbranceStatus || "unknown",
            })
            .eq("listing_id", savedListing.id)
            .eq("dealer_id", dealerId);
        }
        previews.forEach((p) => {
          if (typeof p !== "string") URL.revokeObjectURL(p);
        });
        setForm(initialListing);
        setPreviews([]);
        setDraggingIndex(null);
        setDropTargetIndex(null);
        setStep(1);
        setDraftId(null);
        setImgProgress([]);
      }
    } catch (err) {
      const msg = err?.message || "";
      // Checked FIRST: an image-upload failure must never be reported as an
      // account/permission problem (see uploadImages).
      if (err?.__imageUpload) {
        showSaveError(t("carForm.removePhotoRetry", { msg }));
      } else if (msg.includes("tyres")) {
        showSaveError(t("carForm.tyresNotYet"));
      } else if (msg.includes("hide_price")) {
        // Migration 20261203a not applied yet: the switch has no column to land in.
        showSaveError(t("carForm.hidePriceNotYet"));
      } else if (isChassisDupError(err)) {
        showSaveError(chassisDupMessage(err));
      } else if (isPrivateLimitError(err)) {
        showSaveError(t("carForm.privateLimit", { n: PRIVATE_CAR_LIMIT, label: t("carForm.keepItPrivate") }));
      } else if (msg.includes('listing_cap_exceeded') || (err?.code === 'P0001' && msg.includes('listing cap'))) {
        setCapError(true);
      } else if (msg.includes('subscription_inactive')) {
        showSaveError(t("carForm.yourTrialOrSubscriptionHas"));
      } else if (err?.code === '42501' || msg.toLowerCase().includes('row-level security')) {
        // A seller awaiting approval reaches this no more (20260912b lifted that
        // gate). The only accounts RLS still refuses here are suspended, declined
        // or deleted — none of which a refresh fixes, so it no longer says so.
        showSaveError(t("carForm.publishingWasBlockedYourAccount"));
      } else {
        // Everything else (a missing column, a number out of range, a timeout, no signal...) is put in plain
        // words by friendlySaveError, never "Could not publish: <database text>".
        const f = friendlySaveError(err, t);
        showSaveError(f.message, f.detail);
        if (f.fieldKey) {
          const at = allProblems().find((p) => p.key === f.fieldKey);
          if (at) flagProblems([at]);
        }
      }
    }
    setUploading(false);
  };

  async function handleSectionDragEnd({ active, over }) {
    if (!over || active.id === over.id) return;
    const oldIdx = sectionOrder.indexOf(active.id);
    const newIdx = sectionOrder.indexOf(over.id);
    const newOrder = arrayMove(sectionOrder, oldIdx, newIdx);
    setSectionOrder(newOrder);
    if (profile?.id) {
      await supabase.from("profiles").update({ form_layout: newOrder }).eq("id", profile.id);
    }
  }

  function isSectionComplete(id) {
    switch (id) {
      case 1: return photosOk;
      // In intakeDone mode the identity/technical/pricing fields are hidden here
      // (already captured by AddCarForm — some, like colour, are optional there),
      // so only require what this form still shows.
      case 2: return intakeDone ? !!form.condition : !!(form.brand && form.model && form.year && form.mileage && form.colour && form.condition);
      case 3: return intakeDone ? true : !!(form.bodyType && form.fuelType);
      case 4: return !!(form.state && form.city) && (intakeDone ? true : !!((form.basePrice || isNewCar || costOptional) && form.sellingPrice));
      case 5: return listing ? true : geranSatisfied;
      case 6: return true;
      default: return false;
    }
  }


  // Single photo thumbnail — reused by the inline strip and the fullscreen manager.
  function renderPhotoTile(src, i) {
    return (
      <div
        key={src + i}
        draggable
        onDragStart={(e) => dragStart(i, e)}
        onDragOver={(e) => dragOver(i, e)}
        onDrop={(e) => drop(i, e)}
        onDragEnd={dragEnd}
        className={`relative aspect-[4/3] sm:aspect-square rounded-lg sm:rounded-xl overflow-hidden bg-gray-100 border transition-all ${i === dropTargetIndex ? "border-blue-500 ring-2 ring-blue-500/30" : "border-gray-200"} ${i === draggingIndex ? "opacity-70 scale-[0.98]" : ""}`}
      >
        <img src={src} alt={`preview ${i + 1}`} className="w-full h-full object-cover" />
        <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-black/70 text-white text-[9px] sm:text-[10px] font-semibold">
          #{i + 1}
        </span>
        {i === 0 ? (
          <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-blue-600 text-white text-[9px] sm:text-[10px] font-semibold">
            {t("carForm.primary")}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => moveToFirst(i)}
            className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-black/70 hover:bg-black text-white text-[9px] sm:text-[10px] font-medium transition-colors"
          >
            {t("carForm.set1")}
          </button>
        )}
        {(() => {
          const id = shotIdOf(form.images[i]);
          if (!id || id === "flaw") return null;
          return (
            <button
              type="button"
              onClick={() => openShootEdit(id)}
              aria-label={t("shoot.retakeTile")}
              title={t("shoot.retakeTile")}
              className="absolute top-1 right-6 sm:right-7 h-4 sm:h-5 px-1 rounded-full bg-black/70 hover:bg-black text-white flex items-center gap-0.5 text-[9px] sm:text-[10px] font-semibold"
            >
              <Camera className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
              <span className="hidden sm:inline">{t("shoot.retakeTile")}</span>
            </button>
          );
        })()}
        <button
          type="button"
          onClick={() => removeImage(i)}
          className="absolute top-1 right-1 w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-black/70 hover:bg-red-600 text-white text-[10px] sm:text-xs font-bold transition-colors"
        >
          ×
        </button>
        <div className="absolute bottom-1 right-1 flex items-center gap-1">
          <button
            type="button"
            onClick={() => moveByStep(i, -1)}
            disabled={i === 0}
            className="w-5 h-5 rounded bg-black/70 text-white flex items-center justify-center disabled:opacity-30"
          >
            <ChevronLeft className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => moveByStep(i, 1)}
            disabled={i === previews.length - 1}
            className="w-5 h-5 rounded bg-black/70 text-white flex items-center justify-center disabled:opacity-30"
          >
            <ChevronRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  }

  // Car-step building blocks shared by the classic layout (edits, dealer
  // intake) and the quick one-question-per-screen flow (new listings), so the
  // duplicate checks, VIN decode and title counter exist exactly once.
  const renderPlateVin = () => (
    <>
          {/* Plate + VIN identify THIS car, so they sit with the car, not on
              the Photos step where they used to be. */}
          {!intakeDone && (
          <>
          <Field label={t("carForm.plateNumber")} hint={t("carForm.optionalVehicleRegistrationPlate")}>
            <input
              name="plate_number"
              value={form.plate_number}
              onChange={handleChange}
              onBlur={e => checkDuplicate('plate', e.target.value)}
              placeholder={t("carForm.eGWxy1234")}
              className={inputCls}
            />
            {dupWarning.plate && (
              <p className="text-xs text-amber-600 mt-1">{t("carForm.duplicateDetected")} {dupWarning.plate}</p>
            )}
            {conflictWarning.plate && (
              <p className="text-xs text-red-600 mt-1 font-semibold">{t("carForm.thisPlateIsAlreadyLive")}</p>
            )}
          </Field>
          <Field label={t("carForm.vinChassisNumber")} hint={isPremiumPlan ? t("carForm.17CharVinOrThe") : t("carForm.vinOrTheJapaneseChassis")}>
            <div className="flex gap-2">
              <input
                name="vin_number"
                value={form.vin_number}
                onChange={handleChange}
                onBlur={e => checkDuplicate('vin', e.target.value)}
                placeholder="e.g. JN1CA31D1XT000001 or FL5-1234567"
                className={`${inputCls} flex-1`}
                style={{ textTransform: "uppercase" }}
              />
              {isPremiumPlan && (
                <button
                  type="button"
                  onClick={handleDecodeVin}
                  disabled={decodingVin || !canDecodeVin}
                  className={`shrink-0 px-4 text-sm font-semibold text-white transition-colors ${canDecodeVin && !decodingVin ? "bg-blue-600 hover:bg-blue-700" : "bg-blue-300 cursor-not-allowed"}`}
                >
                  {decodingVin ? t("carForm.decoding") : t("carForm.decode")}
                </button>
              )}
            </div>
            {dupWarning.vin && (
              <p className="text-xs text-amber-600 mt-1">{t("carForm.duplicateDetected")} {dupWarning.vin}</p>
            )}
            {conflictWarning.vin && (
              <p className="text-xs text-red-600 mt-1 font-semibold">{t("carForm.thisVinIsAlreadyLive")}</p>
            )}
            {vinDecodeMsg && (
              <p className={`text-xs mt-1 ${vinDecodeMsg.ok ? "text-emerald-600" : "text-amber-600"}`}>{vinDecodeMsg.text}</p>
            )}
          </Field>
          </>
          )}
    </>
  );
  const renderListingTitle = () => (
    <>
          {/* Listing title — after the structured fields it defaults from (an
              optional writing task should not be the first thing on the step).
              The ONE free-text field on this step, and the
              reason every other field on it can be structured. Sellers were
              writing "ALPHARD 2.5L" and "CIVIC 2.0L(T) HATCHBACK" into `model`
              to get the extra words a listing needs; that broke spec lookup
              (only the clean "Alphard" resolves) and dropped the car out of the
              buyer's model filter. Give them the headline, keep `model` clean. */}
          <Field
            label={t("carForm.listingTitle")}
            hint={t("carForm.howBuyersSeeThisCar")}
          >
            <div className="space-y-2">
              <input
                name="listing_title"
                value={form.listing_title}
                onChange={handleChange}
                maxLength={120}
                placeholder={t("carForm.eGBmwM4G82")}
                enterKeyHint="next"
                className={inputCls}
              />
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-gray-500 min-w-0 truncate">
                  {form.listing_title?.trim()
                    ? t("carForm.thisIsTheHeadlineBuyers")
                    : t("carForm.leaveBlank", { name: [form.year, form.brand, form.model, form.variant].filter(Boolean).join(" ") || t("carForm.yearBrandModel") })}
                </p>
                <span className={`text-xs tabular-nums flex-shrink-0 ${(form.listing_title?.length || 0) > 105 ? "text-amber-600" : "text-gray-400"}`}>
                  {form.listing_title?.length || 0}/120
                </span>
              </div>
            </div>
          </Field>
    </>
  );
  // Registration date, previous owners, road tax: their own question in the quick flow (owner,
  // 2026-12-03), shown open; the classic layout keeps them folded under "More details".
  const renderPaperwork = () => (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">{t("carForm.paperworkHint")}</p>
      {renderCarMoreFields()}
    </div>
  );
  const renderCarMore = () => <MoreDetails>{renderCarMoreFields()}</MoreDetails>;
  const renderCarMoreFields = () => (
          <>
             <Field label={t("carForm.registrationDate")}>
              <DateField
                type="date"
                name="registrationDate"
                value={form.registrationDate}
                onChange={handleChange}
                className={inputCls}
              />
            </Field>
            <Field label={t("carForm.previousOwners")}>
              <input
                type="number"
                name="previous_owners"
                value={form.previous_owners}
                onChange={handleChange}
                placeholder="e.g. 2"
                min="0"
                max="10"
                className={inputCls}
              />
            </Field>
            <Field label={t("carForm.roadTaxExpiry")}>
              <DateField
                type="date"
                name="road_tax_expiry"
                value={form.road_tax_expiry}
                onChange={handleChange}
                className={inputCls}
              />
            </Field>
          </>
  );

  // Stage building blocks shared by the classic layout (edits, dealer intake)
  // and the quick one-question-per-screen stages (new listings), so uploads,
  // the damage map, services and the document slots exist exactly once.
  const renderDamage = () => {
    return (
      <>
          {/* Condition report — every car, not just recon. Buyers cannot tell a
              clean car from a skipped walkaround unless the dealer says which it
              is, so the map is paired with an explicit declaration. */}
          <Field
            label={t("carForm.conditionReport")}
            hint={t("carForm.markEveryDentScratchRust")}
          >
            <div className="space-y-3">
              <div className="p-4 bg-gray-50 border border-gray-200 rounded-2xl">
                <DamageMap
                  value={form.damageMap}
                  onChange={(v) => set("damageMap", v)}
                  theme={dark ? "dark" : "light"}
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  set("conditionDeclared", !form.conditionDeclared)
                }
                className={`w-full flex items-start gap-3 p-4 rounded-2xl border text-left transition-colors ${form.conditionDeclared ? "bg-emerald-50 border-emerald-300" : "bg-white border-gray-200 hover:border-gray-300"}`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md border ${form.conditionDeclared ? "bg-emerald-600 border-emerald-600" : "border-gray-300 bg-white"}`}
                >
                  {form.conditionDeclared && (
                    <Check size={13} className="text-white" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-gray-900">
                    {t("carForm.iWalkedAroundThisCar")}
                  </span>
                  <span className="block text-xs text-gray-500 mt-0.5">
                    {form.damageMap.length > 0
                      ? t("carForm.areasMarked", { count: form.damageMap.length })
                      : t("carForm.nothingMarkedTheListingWill")}
                  </span>
                </span>
              </button>
            </div>
          </Field>
      </>
    );
  };
  const renderReconTyped = () => {
    return (
      <>
              <Field label={t("carForm.auctionHouse")} hint={t("carForm.eGUssTaaJaa")}>
                <input
                  name="auctionHouse"
                  value={form.auctionHouse}
                  onChange={handleChange}
                  placeholder={t("carForm.eGUssTokyo")}
                  className={inputCls}
                />
              </Field>
              <Field
                label={t("carForm.localRegDate")}
                hint={t("carForm.whenFirstRegisteredInMy")}
              >
                <DateField
                  type="date"
                  name="localRegDate"
                  value={form.localRegDate}
                  onChange={handleChange}
                  className={inputCls}
                />
              </Field>
      </>
    );
  };
  const renderAdvancedSpecs = () => {
    return (
      <>
            <Field label={t("carForm.powerBhp")}>
              <div className="relative">
                <input
                  type="number"
                  name="horsepower"
                  value={form.horsepower}
                  onChange={handleChange}
                  placeholder="e.g. 130"
                  min="0"
                  className={`${inputCls} pr-14`}
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium pointer-events-none">bhp</span>
              </div>
            </Field>
            <Field label={t("carForm.cylinders")}>
              <input
                type="number"
                name="cylinders"
                value={form.cylinders}
                onChange={handleChange}
                placeholder="e.g. 4"
                min="1"
                max="16"
                className={inputCls}
              />
            </Field>
            <Field label={t("carForm.fuelEconomy")}>
              <div className="relative">
                <input
                  type="number"
                  name="fuelEconomyKpl"
                  value={form.fuelEconomyKpl}
                  onChange={handleChange}
                  placeholder="e.g. 15"
                  min="1"
                  step="0.1"
                  className={`${inputCls} pr-14`}
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 text-xs font-medium pointer-events-none">km/L</span>
              </div>
            </Field>
            <Field label={t("carForm.doors")}>
              <input
                type="number"
                name="doors"
                value={form.doors}
                onChange={handleChange}
                placeholder="e.g. 4"
                min="2"
                max="6"
                className={inputCls}
              />
            </Field>
            <Field label={t("carForm.seats")}>
              <input
                type="number"
                name="seats"
                value={form.seats}
                onChange={handleChange}
                placeholder="e.g. 5"
                min="1"
                max="9"
                className={inputCls}
              />
            </Field>
      </>
    );
  };
  const renderCommission = () => {
    return (
      <>
          <Field
            label={t("carForm.salesmanCommissionRm")}
            hint={t("carForm.paidToTheSalesmanWho")}
          >
            <>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-semibold pointer-events-none">
                  RM
                </span>
                <input
                  type="number"
                  name="commissionAmount"
                  value={form.commissionAmount}
                  onChange={handleChange}
                  placeholder="0"
                  min="0"
                  enterKeyHint="next"
                  inputMode="numeric"
                  className={`${inputCls} pl-12`}
                />
              </div>
              {suggestedCommission != null && (
                <p className="text-xs text-gray-500 mt-1.5">
                  {form.commissionAmount === String(suggestedCommission)
                    ? t("carForm.commissionFilled", { rule: describeCommissionRule(commissionConfig) })
                    : t("carForm.commissionRule", { amt: suggestedCommission.toLocaleString(), rule: describeCommissionRule(commissionConfig) })}
                  {form.commissionAmount !== String(suggestedCommission) && (
                    <button
                      type="button"
                      onClick={() => {
                        lastAutoCommission.current = String(suggestedCommission);
                        set("commissionAmount", String(suggestedCommission));
                      }}
                      className="ml-2 text-red-400 underline underline-offset-2"
                    >
                      {t("carForm.useRm")} {suggestedCommission.toLocaleString()}
                    </button>
                  )}
                </p>
              )}
            </>
          </Field>
      </>
    );
  };
  const renderDeposit = () => {
    return (
      <>
            <Field
              label={t("carForm.depositToReserveRm")}
              hint={t("carForm.amountNeededToHoldThis")}
            >
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-semibold pointer-events-none">
                  RM
                </span>
                <input
                  type="number"
                  name="deposit_amount"
                  value={form.deposit_amount}
                  onChange={handleChange}
                  placeholder="0"
                  min="0"
                  className={`${inputCls} pl-12`}
                />
              </div>
            </Field>
      </>
    );
  };
  const renderServices = () => {
    return (
      <>
          <div className="rounded-2xl border border-gray-200 overflow-hidden">
            {/* Header toggle */}
            <button
              type="button"
              onClick={() => setServicesOpen((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <Tag className="w-4 h-4 text-blue-500" />
                <span className="text-sm font-semibold text-gray-900">
                  {t("carForm.includedServicesAddOns")}
                </span>
                {form.included_services.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400 text-xs font-semibold">
                    {form.included_services.length}
                  </span>
                )}
              </div>
              {servicesOpen ? (
                <ChevronUp className="w-4 h-4 text-gray-500" />
              ) : (
                <ChevronDown className="w-4 h-4 text-gray-500" />
              )}
            </button>

            {servicesOpen && (
              <div className="px-4 pb-4 pt-3 space-y-3 bg-white">
                {/* Attached list */}
                {form.included_services.length > 0 && (
                  <div className="space-y-2">
                    {form.included_services.map((svc, idx) => {
                      const cfg = getCategoryCfg(svc.category);
                      const CatIcon = cfg.icon;
                      return (
                        <div
                          key={idx}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-gray-50 border border-gray-200"
                        >
                          <CatIcon
                            className="w-4 h-4 flex-shrink-0"
                            style={{ color: cfg.color }}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">
                              {svc.name}
                            </p>
                            <p className="text-xs text-gray-500">{cfg.label}</p>
                          </div>
                          <span className="text-sm font-semibold text-gray-900 whitespace-nowrap">
                            RM {Number(svc.selling_price || 0).toLocaleString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeService(idx)}
                            className="w-6 h-6 rounded-full flex items-center justify-center text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-colors flex-shrink-0"
                          >
                            <XIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                    {/* Cost summary */}
                    <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-blue-500/5 border border-blue-500/15">
                      <span className="text-xs text-gray-400 font-medium">
                        {t("carForm.totalValueIncluded")}
                      </span>
                      <span className="text-sm font-semibold text-blue-400">
                        RM{" "}
                        {form.included_services
                          .reduce((s, x) => s + Number(x.selling_price || 0), 0)
                          .toLocaleString()}
                      </span>
                    </div>
                  </div>
                )}

                {/* Add Service toggle */}
                {!pickerOpen ? (
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dashed border-gray-300 hover:border-blue-400 text-gray-500 hover:text-blue-600 text-sm transition-colors"
                  >
                    <Tag className="w-4 h-4" />
                    {t("carForm.addAServiceFromCatalogue")}
                  </button>
                ) : (
                  <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
                    {/* Search bar */}
                    <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-200">
                      <Search className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
                      <input
                        type="text"
                        value={serviceSearch}
                        onChange={(e) => setServiceSearch(e.target.value)}
                        placeholder={t("carForm.searchCatalogue")}
                        className="flex-1 bg-transparent text-sm text-gray-900 placeholder-gray-400 outline-none"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setPickerOpen(false);
                          setServiceSearch("");
                        }}
                        className="text-gray-400 hover:text-gray-700"
                      >
                        <XIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {/* Catalogue list */}
                    <div className="max-h-52 overflow-y-auto divide-y divide-gray-100">
                      {serviceCatalogue.length === 0 && (
                        <p className="text-center text-gray-600 text-sm py-6">
                          {catalogueLoaded
                            ? t("carForm.noProductsInCatalogueYet")
                            : t("carForm.loading")}
                        </p>
                      )}
                      {serviceCatalogue
                        .filter(
                          (p) =>
                            !serviceSearch ||
                            p.name
                              .toLowerCase()
                              .includes(serviceSearch.toLowerCase()) ||
                            p.category
                              .toLowerCase()
                              .includes(serviceSearch.toLowerCase()),
                        )
                        .filter((p) => p.is_active !== false)
                        // Dealers that outsource road tax & insurance don't bundle
                        // them as included services — hide those categories.
                        .filter((p) => handlesRti || (p.category !== "road_tax" && p.category !== "insurance"))
                        .map((p) => {
                          const cfg = getCategoryCfg(p.category);
                          const CatIcon = cfg.icon;
                          const alreadyAdded = form.included_services.some(
                            (s) => (s.product_id || s.id) === p.id,
                          );
                          return (
                            <button
                              key={p.id}
                              type="button"
                              disabled={alreadyAdded}
                              onClick={() => addService(p)}
                              className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${alreadyAdded ? "opacity-40 cursor-not-allowed" : "hover:bg-gray-50"}`}
                            >
                              <CatIcon
                                className="w-4 h-4 flex-shrink-0"
                                style={{ color: cfg.color }}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-gray-900 truncate">
                                  {p.name}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {cfg.label}
                                </p>
                              </div>
                              <span className="text-sm font-semibold text-gray-900 whitespace-nowrap">
                                RM{" "}
                                {Number(p.selling_price || 0).toLocaleString()}
                              </span>
                              {alreadyAdded && (
                                <span className="text-xs text-gray-500">
                                  {t("carForm.added")}
                                </span>
                              )}
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
      </>
    );
  };
  const renderAbout = () => {
    return (
      <>
            <Field
              label={t("carForm.aboutThisCar")}
              hint={t("carForm.conditionHistoryWhyItStands")}
            >
              <SmartTextarea
                value={form.specs}
                onValueChange={(v) => set("specs", v)}
                placeholder={t("carForm.eGFullServiceRecord")}
                rows={7}
              />
              {/* Prompts for what only the seller knows. This text is the one
                  part of a car page not built from spec fields, so it is what
                  Google and buyers read to tell two Alphards apart (api/og.js
                  sellerText). Each chip adds a line STARTER the seller finishes
                  — never a pre-filled claim about the car. */}
              <div className="flex flex-wrap gap-2 mt-2.5">
                {ABOUT_PROMPTS.filter((p) => !String(form.specs || "").split("\n").some((l) => l.trim().toLowerCase().startsWith(`${p.toLowerCase()}:`))).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      const cur = String(form.specs || "").replace(/\s+$/, "");
                      set("specs", `${cur ? `${cur}\n` : ""}${p}: `);
                    }}
                    className="px-3 py-1.5 rounded-full text-xs font-medium border border-gray-300 text-gray-700 bg-white hover:border-gray-500"
                  >
                    + {p}
                  </button>
                ))}
              </div>
              {String(form.specs || "").trim().split(/\s+/).filter(Boolean).length < 15 && (
                <p className="text-xs text-gray-500 mt-2">
                  {t("carForm.aFewLinesInYour")}
                </p>
              )}
            </Field>
      </>
    );
  };
  const renderDocuments = () => {
    return (
      <>
            {/* ── Car Documents ─────────────────────────────────────────────
                Named slots for the four documents a buyer can open and check
                for themselves, plus a free-form list for everything else. The
                geran is required to publish: attach it, or pick the reason you
                can't — and that reason is shown to buyers on the listing. */}
            {fieldErrors.geran && <p role="alert" className="mb-2 text-sm font-medium text-red-600">{fieldErrors.geran}</p>}
            <div className="rounded-2xl border border-gray-200 overflow-hidden" data-field="geran"
              style={fieldErrors.geran ? { outline: "2px solid rgba(220,38,38,0.30)", outlineOffset: 4 } : undefined}>
              <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
                <div className="flex items-center gap-2.5">
                  <BadgeCheck className="w-4 h-4 text-gray-400" />
                  <span className="text-sm font-semibold text-gray-900">{t("carForm.carDocuments")}</span>
                  <span
                    className={`ml-auto px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      trustTier.level === 3
                        ? "bg-emerald-100 text-emerald-700"
                        : trustTier.level === 0
                          ? "bg-gray-200 text-gray-600"
                          : "bg-blue-100 text-blue-700"
                    }`}
                  >
                    {trustTier.label}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-1.5" aria-hidden="true">
                  {TRUST_DOCS.map((t) => (
                    <div
                      key={t.key}
                      className={`h-1 flex-1 rounded-full ${docInSlot(t.key) ? "bg-emerald-500" : "bg-gray-200"}`}
                    />
                  ))}
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  {trustTier.nextMissing
                    ? t("carForm.trustAttached", { count: trustTier.count, total: trustTier.total, next: trustTier.nextMissing.short.toLowerCase() })
                    : t("carForm.allFourAttachedBuyersCan")}
                </p>
              </div>

              <div className="bg-white divide-y divide-gray-100">
                {TRUST_DOCS.map((docType) => {
                  const idx = (form.car_documents || []).findIndex((d) => d.type === docType.key);
                  const doc = idx >= 0 ? form.car_documents[idx] : null;
                  const isGeran = docType.key === "registration_card";
                  const declared = isGeran && !doc && !!form.geranReason;
                  return (
                    <div key={docType.key} className="px-4 py-3">
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${
                            doc
                              ? "bg-emerald-100 text-emerald-600"
                              : declared
                                ? "bg-amber-100 text-amber-600"
                                : "bg-gray-100 text-gray-400"
                          }`}
                        >
                          {doc ? (
                            <Check className="w-3 h-3" strokeWidth={3} />
                          ) : declared ? (
                            <AlertTriangle className="w-3 h-3" />
                          ) : (
                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          )}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900">
                            {docType.label}
                            {docType.required && <span className="text-red-500 ml-1">*</span>}
                          </p>
                          {doc ? (
                            <div className="flex items-center gap-3 mt-1 min-w-0">
                              <span className="text-xs text-gray-600 truncate min-w-0">{doc.name}</span>
                              <button
                                type="button"
                                onClick={() => openDoc(supabase, doc)}
                                className="text-xs text-blue-600 hover:text-blue-700 flex-shrink-0"
                              >
                                {t("carForm.view")}
                              </button>
                              <button
                                type="button"
                                onClick={() => removeDocument(idx)}
                                className="text-xs text-gray-400 hover:text-red-500 flex-shrink-0"
                              >
                                {t("carForm.remove")}
                              </button>
                            </div>
                          ) : (
                            <p className="text-xs text-gray-500 mt-0.5">{docType.hint}</p>
                          )}
                        </div>
                        <label
                          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors flex-shrink-0 ${
                            uploadingSlot === docType.key
                              ? "bg-gray-200 text-gray-400 cursor-wait"
                              : doc
                                ? "border border-gray-200 text-gray-700 hover:border-gray-300 cursor-pointer"
                                : "bg-gray-900 hover:bg-gray-800 text-white cursor-pointer"
                          }`}
                        >
                          {uploadingSlot === docType.key ? (
                            <>
                              <div className="w-3 h-3 border-2 border-gray-400/40 border-t-gray-500 rounded-full animate-spin" />
                              {t("carForm.uploading")}
                            </>
                          ) : (
                            <>
                              <Upload className="w-3 h-3" /> {doc ? t("carForm.replace") : t("carForm.upload")}
                            </>
                          )}
                          <input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,.webp"
                            onChange={(e) => handleDocumentFile(e, docType.key)}
                            disabled={!!uploadingSlot}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {isGeran && !doc && !isNewCar && (
                        <div className="mt-3 sm:ml-8 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5">
                          <p className="text-xs font-medium text-gray-700">
                            {t("carForm.canTAttachItPick")}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {GERAN_REASONS.map((r) => (
                              <button
                                key={r.value}
                                type="button"
                                onClick={() =>
                                  set("geranReason", form.geranReason === r.value ? "" : r.value)
                                }
                                className={`px-3 py-1.5 rounded-lg border text-xs font-medium text-left transition-colors ${
                                  form.geranReason === r.value
                                    ? "border-amber-400 bg-amber-50 text-amber-800"
                                    : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
                                }`}
                              >
                                {r.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Everything else — insurance, warranty, AP permits, plus any
                  extra copies of the four named documents above. */}
              <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 space-y-3">
                <p className="text-xs font-semibold text-gray-700">{t("carForm.otherDocuments")}</p>
                {otherDocuments.length > 0 && (
                  <div className="space-y-2">
                    {otherDocuments.map(({ doc, idx }) => {
                      const dt =
                        DOC_TYPES.find((d) => d.key === doc.type) ||
                        DOC_TYPES[DOC_TYPES.length - 1];
                      return (
                        <div
                          key={idx}
                          className="flex items-center gap-3 px-3 py-2 bg-white border border-gray-200 rounded-xl"
                        >
                          <FileText className="w-3.5 h-3.5 flex-shrink-0 text-gray-400" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">{doc.name}</p>
                            <p className="text-xs text-gray-500">{dt.label}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openDoc(supabase, doc)}
                            className="text-xs text-blue-600 hover:text-blue-700 flex-shrink-0"
                          >
                            {t("carForm.view")}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeDocument(idx)}
                            className="w-6 h-6 rounded-full flex items-center justify-center text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors flex-shrink-0"
                          >
                            <XIcon className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <PickerField
                      label={t("carForm.documentType")}
                      value={docTypeInput}
                      onChange={(v) => setDocTypeInput(v)}
                      options={OTHER_DOC_TYPES.map((d) => ({
                        value: d.key,
                        label: d.label,
                        color: d.color,
                      }))}
                      placeholder={t("carForm.selectType")}
                    />
                  </div>
                  <label
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors flex-shrink-0 ${
                      docUploading
                        ? "bg-gray-200 text-gray-400 cursor-wait"
                        : "border border-gray-300 bg-white text-gray-800 hover:border-gray-400 cursor-pointer"
                    }`}
                  >
                    {docUploading ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-gray-400/40 border-t-gray-500 rounded-full animate-spin" />
                        {t("carForm.uploading2")}
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" /> {t("carForm.upload")}
                      </>
                    )}
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp"
                      onChange={handleDocumentFile}
                      disabled={docUploading}
                      className="hidden"
                    />
                  </label>
                </div>
                <p className="text-xs text-gray-500">
                  {t("carForm.pdfJpgOrPngBuyers")}
                </p>
              </div>
            </div>
      </>
    );
  };
  const renderFeatures = () => {
    const selFeatures = parseTags(form.features);
    const isSel = (f) => selFeatures.some((t) => t.toLowerCase() === f.toLowerCase());
    const toggleFeature = (f) => {
      const tags = parseTags(form.features);
      const i = tags.findIndex((t) => t.toLowerCase() === f.toLowerCase());
      if (i >= 0) tags.splice(i, 1);
      else tags.push(f);
      set("features", tags.join(", "));
    };
    // The dealer's own options text (stock sheet import) as tickable chips,
    // minus anything already in the common list above.
    const sheetTags = parseTags(String(form.options || "").replace(/[\/;|]/g, ","))
      .filter((t) => t.length <= 40 && !COMMON_FEATURES.some((c) => c.toLowerCase() === t.toLowerCase()))
      .slice(0, 40);
    return (
      <>
            <Field
              label={t("carForm.featuresOptions")}
              hint={t("carForm.whatBuyersSearchForOn")}
            >
              {/* Chips: max 4 rows tall, flowing into columns that scroll/drag
                  horizontally so the free-text box below stays reachable (mobile-first). */}
              <div className="overflow-x-auto pb-2 mb-2.5" style={{ WebkitOverflowScrolling: "touch" }}>
                <div
                  className="grid grid-flow-col justify-items-start gap-2"
                  style={{ gridTemplateRows: "repeat(4, auto)", gridAutoColumns: "max-content" }}
                >
                  {COMMON_FEATURES.map((f) => {
                    const on = isSel(f);
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => toggleFeature(f)}
                        className={`inline-flex items-center gap-1 whitespace-nowrap px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                          on
                            ? "bg-blue-600 border-blue-600 text-white"
                            : "bg-white border-gray-200 text-gray-700 hover:border-gray-300"
                        }`}
                      >
                        {on && <Check className="w-3.5 h-3.5" />}
                        {f}
                      </button>
                    );
                  })}
                </div>
              </div>
              {sheetTags.length > 0 && (
                <div className="mb-2.5">
                  <p className="text-xs text-gray-500 mb-1.5">{t("carForm.fromYourStockSheetTap")}</p>
                  <div className="flex flex-wrap gap-2">
                    {sheetTags.map((f) => {
                      const on = isSel(f);
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => toggleFeature(f)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                            on ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-gray-200 text-gray-700 hover:border-gray-300"
                          }`}
                        >
                          {on && <Check className="w-3.5 h-3.5" />}
                          {f}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <textarea
                name="features"
                value={form.features}
                onChange={handleChange}
                placeholder={t("carForm.anythingElseEGBucket")}
                className={textareaCls}
                rows={2}
              />
            </Field>
      </>
    );
  };

  const renderQuickExtras = () => (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">{t("carForm.allOptionalTapDoneTo")}</p>
      {renderPlateVin()}
      {renderListingTitle()}
      <Field label={t("carForm.loanEligible")}>
        <PillSelect
          options={["Yes", "No"]}
          value={form.loan_eligible ? "Yes" : "No"}
          onChange={(v) => set("loan_eligible", v === "Yes")}
        />
      </Field>
    </div>
  );


  // ── Quick stages (new listings): one question per screen ────────────────
  // Same `form` fields as the classic layout; QuickSteps owns navigation.
  const carLine = [form.year, form.brand, form.model].filter(Boolean).join(" ");
  const quickStage = (id, screens, summaryRows) => (
    <QuickSteps
      key={`quick-${id}`}
      dark={dark}
      setForm={setForm}
      screens={screens}
      summaryRows={summaryRows}
      // Fast lane: a stage opens on its first required gap, then its summary,
      // never on question one of a screen the seller has nothing to say to.
      landOnSummary={!!visitedStages[id] || fastLane}
      skipSummary={fastLane}
      askOptional={fastLane && !visitedStages[id]}
      contextLine={carLine}
      onExitBack={() => setStep(id - 1)}
      onDone={() => setStep(nextNeededStep(id))}
    />
  );
  const tiles = (options, current, onPick, cols = "grid-cols-2") => (
    <div className={`grid ${cols} gap-2`}>
      {options.map((o) => {
        const { value, label, hint } = typeof o === "object" ? o : { value: o, label: o };
        return (
          <Tile key={String(value)} selected={String(current) === String(value)} onClick={() => onPick(value)} className={hint ? "py-3.5" : ""}>
            <span className="block font-semibold">{label}</span>
            {hint && <span className="block text-xs font-normal text-gray-500 mt-0.5">{hint}</span>}
          </Tile>
        );
      })}
    </div>
  );
  const isClean = form.conditionDeclared && form.damageMap.length === 0;

  const renderQuickTechnical = () => quickStage(3, [
    // A spec the Car stage should have filled but did not (an old draft):
    // asked here so Technical can never be unfinishable.
    { key: "body_fix", title: t("carForm.bodyType"), skip: !!form.bodyType, required: true, answered: !!form.bodyType,
      render: ({ pick }) => tiles(BODY_TYPES, form.bodyType, (v) => pick({ bodyType: v })) },
    { key: "fuel_fix", title: t("carForm.fuelType"), skip: !!form.fuelType, required: true, answered: !!form.fuelType,
      render: ({ pick }) => tiles(FUEL_TYPES, form.fuelType, (v) => pick({ fuelType: v })) },
    { key: "damage", title: t("carForm.anyDentsScratchesOrRust"), skip: isNewCar, filled: form.conditionDeclared || form.damageMap.length > 0, hideContext: false,
      render: ({ pick }) => (
        <div className="space-y-3">
          {tiles([
            { value: "clean", label: t("carForm.noVisibleDamage"), hint: t("carForm.theListingStatesYouFound") },
            { value: "marked", label: t("carForm.yesILlMarkIt"), hint: t("carForm.tapThePanelsOnA") },
          ], isClean ? "clean" : (damageYes || form.damageMap.length > 0) ? "marked" : "", (v) => {
            setDamageYes(v === "marked");
            pick(v === "clean" ? { damageMap: [], conditionDeclared: true } : { conditionDeclared: false });
          }, "grid-cols-1")}
        </div>
      ) },
    { key: "damage_map", title: t("carForm.markEveryDefect"), skip: isNewCar || !(damageYes || form.damageMap.length > 0),
      filled: form.conditionDeclared, primaryLabel: "Continue", render: renderDamage },
    { key: "grade", title: t("carForm.auctionGrade"), skip: !form.isRecon, filled: !!form.auctionGrade,
      render: ({ pick }) => (
        <div className="space-y-3">
          {tiles(["S", "5", "4.5", "4", "3.5", "3", "R", "RA", "2", "1"].map((g) => ({ value: g, label: g === suggestedGrade ? `${g} ★` : g })),
            form.auctionGrade, (v) => pick({ auctionGrade: v }), "grid-cols-5")}
          <p className="text-xs text-gray-500">{t("carForm.suggestedFromMileageAndYear")} {suggestedGrade}</p>
        </div>
      ) },
    { key: "interior", title: t("carForm.interiorGrade"), skip: !form.isRecon, filled: !!form.interiorGrade,
      render: ({ pick }) => tiles(["A", "B", "C", "D"], form.interiorGrade, (v) => pick({ interiorGrade: v }), "grid-cols-4") },
    { key: "country", title: t("carForm.importedFrom"), skip: !form.isRecon, filled: !!form.importCountry,
      render: ({ pick }) => tiles(["Japan", "UK", "Australia", "Other"], form.importCountry, (v) => pick({ importCountry: v })) },
    { key: "chassis", title: t("carForm.chassisStatus"), skip: !form.isRecon, filled: !!form.chassisStatus,
      render: ({ pick }) => tiles([
        { value: "clean", label: t("carForm.clean") }, { value: "repaired", label: t("carForm.repaired") }, { value: "written_off", label: t("carForm.writtenOff") },
      ], form.chassisStatus, (v) => pick({ chassisStatus: v }), "grid-cols-1") },
    { key: "recon_more", title: t("carForm.auctionDetailsOptional"), skip: !form.isRecon, enter: "pass",
      filled: !!(form.auctionHouse || form.localRegDate), render: () => <div className="space-y-4">{renderReconTyped()}</div> },
    { key: "drive", title: t("carForm.drivetrain"), skip: !hasDrive, filled: !!form.drivetrain,
      render: ({ pick }) => tiles(DRIVETRAINS, form.drivetrain, (v) => pick({ drivetrain: v }), "grid-cols-2") },
    { key: "adv", title: t("carForm.moreSpecsOptional"), skip: specsLocked, enter: "pass",
      filled: !!(form.horsepower || form.cylinders || form.fuelEconomyKpl || form.doors || form.seats),
      render: () => <div className="space-y-4">{renderAdvancedSpecs()}</div> },
  ], [
    { key: "damage", label: t("carForm.condition"), value: form.damageMap.length ? `${form.damageMap.length} area${form.damageMap.length > 1 ? "s" : ""} marked` : isClean ? "No visible damage" : "" },
    { key: "grade", label: t("carForm.auctionGrade2"), value: form.auctionGrade },
    { key: "interior", label: t("carForm.interiorGrade2"), value: form.interiorGrade },
    { key: "country", label: t("carForm.importedFrom2"), value: form.importCountry },
    { key: "chassis", label: t("carForm.chassis"), value: { clean: "Clean", repaired: "Repaired", written_off: "Written off" }[form.chassisStatus] || "" },
    { key: "drive", label: t("carForm.drivetrain"), value: form.drivetrain },
    { key: "adv", label: t("carForm.moreSpecs"), value: [form.horsepower && `${form.horsepower} bhp`, form.seats && `${form.seats} seats`].filter(Boolean).join(" · ") },
  ]);

  const margin = form.basePrice && form.sellingPrice ? Number(form.sellingPrice) - Number(form.basePrice) : null;
  const svcEmpty = catalogueLoaded && !serviceCatalogue.some((p) => p.is_active !== false);
  const renderQuickPricing = () => quickStage(4, [
    { key: "price", title: t("carForm.askingPrice"), skip: !!intakeDone, required: true, answered: !!form.sellingPrice, focus: "always",
      render: ({ inputRef }) => (
        <div className="space-y-3">
          <BigNumber inputRef={inputRef} value={form.sellingPrice} onChange={(v) => set("sellingPrice", v)} prefix="RM" placeholder="e.g. 45,000" />
          <p className="text-xs text-gray-500">{t("carForm.whatBuyersSeeOnThe")}</p>
          {canHidePrice && <HidePriceToggle checked={form.hidePrice} onChange={(v) => set("hidePrice", v)} t={t} />}
        </div>
      ) },
    { key: "cost", title: t("carForm.whatDidItCostYou"), skip: !!intakeDone || costHidden, required: !isNewCar && !costOptional, answered: !!form.basePrice, focus: "always",
      render: ({ inputRef }) => (
        <div className="space-y-3">
          <BigNumber inputRef={inputRef} value={form.basePrice} onChange={(v) => set("basePrice", v)} prefix="RM" placeholder="e.g. 38,000" />
          {margin != null && (
            <p className={`text-sm font-medium ${margin >= 0 ? "text-emerald-700" : "text-red-600"}`}>
              {margin >= 0 ? t("carForm.marginOk", { n: fmtNum(margin) }) : t("carForm.marginLoss", { n: fmtNum(-margin) })}
            </p>
          )}
          <p className="text-xs text-gray-500">{t("carForm.yourPurchasePriceUsedTo")}</p>
        </div>
      ) },
    { key: "payment", title: t("carForm.cashOrLoan"), required: true, answered: true,
      render: ({ pick }) => tiles([{ value: "loan", label: t("carForm.loan") }, { value: "cash", label: t("carForm.cash") }], form.payment_type || "loan", (v) => pick({ payment_type: v })) },
    { key: "encumbrance", title: t("carForm.isThereStillALoan"), skip: isNewCar, filled: true,
      render: ({ pick }) => tiles([
        { value: "clear", label: t("carForm.noItSClear") },
        { value: "under_hp", label: t("carForm.yesUnderHirePurchase") },
        { value: "unknown", label: t("carForm.notSure") },
      ], form.encumbranceStatus || "unknown", (v) => pick({ encumbranceStatus: v }), "grid-cols-1") },
    { key: "commission", title: t("carForm.salesmanCommission"), skip: hideCommission || !!intakeDone, filled: !!form.commissionAmount,
      render: () => <div className="space-y-4">{renderCommission()}</div> },
    { key: "warranty", title: t("carForm.anyWarranty"), skip: !!intakeDone, filled: form.warranty_months !== "" && form.warranty_months != null,
      render: ({ pick, otherOpen, setOtherOpen }) => (
        <div className="space-y-4">
          {tiles([
            { value: "0", label: t("carForm.none") }, { value: "3", label: t("carForm.3Months") }, { value: "6", label: t("carForm.6Months") },
            { value: "12", label: t("carForm.1Year") }, { value: "24", label: t("carForm.2Years") }, { value: "36", label: t("carForm.3Years") },
          ], form.warranty_months, (v) => pick({ warranty_months: v }))}
          {otherOpen ? (
            <input autoFocus inputMode="numeric" placeholder={t("carForm.monthsEG18")} value={form.warranty_months}
              onChange={(e) => set("warranty_months", e.target.value.replace(/\D/g, "").slice(0, 3))}
              className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:border-blue-500" />
          ) : (
            <button type="button" onClick={() => setOtherOpen(true)} className="text-sm font-medium text-gray-500 underline underline-offset-2">{t("carForm.otherLength")}</button>
          )}
        </div>
      ) },
    { key: "services", title: t("carForm.anythingIncludedWithTheCar"), skip: svcEmpty || !!intakeDone, filled: form.included_services.length > 0,
      render: () => renderServices() },
    // Required like publish requires it: a profile with no state/city otherwise
    // reaches Review and gets bounced back here by the pre-flight check.
    { key: "pricing_more", title: t("carForm.locationDeposit"), enter: "pass", primaryLabel: "Done",
      required: true, answered: !!form.state && !!form.city, optFilled: !!form.deposit_amount,
      render: () => <div className="space-y-4">{renderLocationRow()}{renderDeposit()}</div> },
  ], [
    { key: "price", label: t("carForm.askingPrice2"), value: form.sellingPrice ? `RM ${fmtNum(form.sellingPrice)}` : "" },
    ...(costHidden ? [] : [{ key: "cost", label: t("carForm.yourCost"), value: form.basePrice ? `RM ${fmtNum(form.basePrice)}` : "" }]),
    { key: "payment", label: t("carForm.payment"), value: form.payment_type === "cash" ? "Cash" : "Loan" },
    { key: "encumbrance", label: t("carForm.loanOnCar"), value: { clear: "Clear", under_hp: "Under hire-purchase", unknown: "Not sure" }[form.encumbranceStatus] || "" },
    { key: "commission", label: t("carForm.commission"), value: form.commissionAmount ? `RM ${fmtNum(form.commissionAmount)}` : "" },
    { key: "warranty", label: t("carForm.warranty"), value: form.warranty_months && Number(form.warranty_months) > 0 ? `${form.warranty_months} months` : form.warranty_months === "0" ? "None" : "" },
    { key: "services", label: t("carForm.included"), value: form.included_services.length ? `${form.included_services.length} item${form.included_services.length > 1 ? "s" : ""}` : "" },
    { key: "pricing_more", label: t("carForm.location"), value: [form.city, form.state].filter(Boolean).join(", ") },
  ]);

  const renderQuickDetails = () => quickStage(5, [
    { key: "about", title: t("carForm.tellBuyersAboutIt"), filled: !!String(form.specs || "").trim(),
      render: () => renderAbout() },
    { key: "features", title: t("carForm.whatDoesItHave"), filled: !!String(form.features || "").trim(), enter: "pass",
      render: () => renderFeatures() },
    { key: "documents", title: t("carForm.documents"), required: !listing, answered: geranSatisfied, filled: (form.car_documents || []).length > 0,
      render: () => renderDocuments() },
  ], [
    { key: "about", label: t("carForm.about"), value: String(form.specs || "").trim().split("\n")[0] },
    { key: "features", label: t("carForm.features"), value: parseTags(form.features).length ? `${parseTags(form.features).length} listed` : "" },
    { key: "documents", label: t("carForm.documents"), value: geranSatisfied ? `${(form.car_documents || []).length} attached${form.geranReason && !docInSlot("registration_card") ? " · geran reason given" : ""}` : "" },
  ]);

  function renderLocationRow() {
    if (form.state && form.city && !locOpen) {
      return (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-gray-200 bg-gray-50">
          <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-gray-500">{t("carForm.carLocation")}</p>
            <p className="text-sm font-medium text-gray-900 truncate">{form.city}, {form.state}</p>
          </div>
          <button
            type="button"
            onClick={() => setLocOpen(true)}
            className="flex-shrink-0 text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors"
          >
            {t("carForm.change")}
          </button>
        </div>
      );
    }
    return (
      <div className="space-y-5">
        <Field fieldKey="state" label={t("carForm.state")} required hint={t("carForm.whereBuyersCanViewThis")}>
          <PickerField
            label={t("carForm.selectState")}
            value={form.state}
            onChange={(v) => setForm((f) => ({ ...f, state: v, city: "" }))}
            options={Object.keys(STATE_CITIES)}
            placeholder={t("carForm.selectState2")}
          />
        </Field>
        <Field fieldKey="city" label={t("carForm.city")} required>
          <PickerField
            label={t("carForm.selectCity")}
            value={form.city}
            onChange={(v) => set("city", v)}
            options={cityOptions}
            placeholder={form.state ? t("carForm.selectCity2") : t("carForm.selectStateFirst")}
            disabled={!form.state}
            allowCustom
          />
        </Field>
      </div>
    );
  }

  function renderSectionContent(id) {
    switch (id) {
      case 1: return (
        <div className="space-y-5" data-field="photos">
          {fieldErrors.photos && <p role="alert" className="text-sm font-medium text-red-600">{fieldErrors.photos}</p>}
          {formHasShoot(form, shotIdOf) ? (
            <button
              type="button"
              onClick={() => openShootEdit()}
              className={`w-full flex items-center gap-3 rounded-2xl p-4 text-left text-white ${dark ? "bg-white/10 hover:bg-white/15" : "bg-gray-900 hover:bg-gray-800"}`}
            >
              <Camera className="w-6 h-6 shrink-0" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{t("shoot.editEntry")}</span>
                <span className="block text-xs text-gray-300 mt-0.5">{t("shoot.editEntryHint")}</span>
              </span>
            </button>
          ) : !listing && (
            <button
              type="button"
              onClick={() => setShootOpen(true)}
              className={`w-full flex items-center gap-3 rounded-2xl p-4 text-left text-white ${dark ? "bg-white/10 hover:bg-white/15" : "bg-gray-900 hover:bg-gray-800"}`}
            >
              <Camera className="w-6 h-6 shrink-0" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{t("shoot.entry")}</span>
                <span className="block text-xs text-gray-300 mt-0.5">{t("shoot.entryHint")}</span>
              </span>
            </button>
          )}
          {shootOpen && (
            <React.Suspense fallback={null}>
              <ShootFlow
                uid={profile?.id}
                defaults={{ brand: form.brand, model: form.model, year: form.year }}
                dbTyres={shootAsksTyres()}
                seed={shootEdit?.seed}
                startAt={shootEdit?.startAt}
                onClose={closeShoot}
                onDone={applyShoot}
                uploadPhoto={(file) => uploadCarPhoto({ supabase, uid: profile?.id, file })}
              />
            </React.Suspense>
          )}
          <input
            ref={photosInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={handleFiles}
            className="hidden"
          />
          {previews.length === 0 ? (
            <label
              onClick={() => photosInputRef.current?.click()}
              className="block border-2 border-dashed border-gray-300 hover:border-red-500 rounded-2xl p-8 text-center cursor-pointer transition-colors group"
            >
              <Camera className="w-10 h-10 text-gray-400 group-hover:text-red-500 mx-auto mb-3 transition-colors" />
              <p className="text-gray-900 font-medium mb-1">{t("carForm.choosePhotos")}</p>
              <p className="text-gray-500 text-sm">{t("carForm.atLeast")} {minPhotos}{t("carForm.upTo30ImagesJpg")}</p>
              <p className="text-blue-400 text-xs mt-2 font-medium">{t("carForm.photosPicked", { count: form.images.length })}</p>
              {canDraft && <p className="text-gray-500 text-xs mt-1">{t("carForm.oneIsEnoughForDraft")}</p>}
            </label>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => photosInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-medium transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
                {t("carForm.addMore")} {form.images.length}/30{!photosOk ? t("carForm.needMore", { n: minPhotos - form.images.length }) : ""}
              </button>
            </div>
          )}
          {imgProgress.filter(p => p.status !== 'done').length > 0 && (
            <div className="space-y-1.5">
              {imgProgress.filter(p => p.status !== 'done').map((p, i) => (
                <div key={i} className="flex items-center gap-2 px-3 py-2 bg-gray-50
                     border border-gray-200 rounded-lg text-xs">
                  {p.status === 'uploading'
                    ? <div className="w-3 h-3 border border-gray-300 border-t-gray-600
                           rounded-full animate-spin flex-shrink-0" />
                    : <span className="text-red-400 flex-shrink-0">✕</span>}
                  <span className="text-gray-600 truncate">{p.name}</span>
                  <span className={p.status === 'error'
                    ? 'text-red-400 ml-auto flex-shrink-0'
                    : 'text-gray-500 ml-auto flex-shrink-0'}>
                    {p.status === 'error' ? t("carForm.failed") : t("carForm.uploading2")}
                  </span>
                </div>
              ))}
            </div>
          )}
          {previews.length > 0 && (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-gray-500">
                  {t("carForm.image1IsTheMain")}
                </p>
                <button
                  type="button"
                  onClick={() => setPhotosFull(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-medium transition-colors flex-shrink-0"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  {t("carForm.manageAll")}
                </button>
              </div>
              {/* Compact single-row strip — scrolls horizontally, mobile-friendly */}
              <div className="flex gap-2 overflow-x-auto pb-1 px-0.5">
                {previews.map((src, i) => (
                  <div key={src + i} className="w-24 sm:w-28 flex-shrink-0">
                    {renderPhotoTile(src, i)}
                  </div>
                ))}
              </div>
            </>
          )}
          {photosFull && createPortal(
            <div
              className="fixed inset-0 bg-black/80 backdrop-blur-sm flex flex-col"
              style={{ zIndex: FORM_POPUP_Z }}
              onClick={() => setPhotosFull(false)}
            >
              <div
                className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10 flex-shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-2 text-white min-w-0">
                  <span className="font-semibold text-sm flex-shrink-0">{t("carForm.managePhotos")}</span>
                  <span className="text-white/50 text-xs truncate">
                    {previews.length}/30 · drag or use arrows to reorder
                  </span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => photosInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5" /> {t("carForm.addMore2")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotosFull(false)}
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
                  >
                    <XIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-4" onClick={(e) => e.stopPropagation()}>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 max-w-5xl mx-auto">
                  {previews.map((src, i) => renderPhotoTile(src, i))}
                </div>
              </div>
            </div>,
            document.body,
          )}
          {/* Walkthrough Video */}
          <div className="space-y-1">
            <label className="text-sm text-gray-600">
              {t("carForm.walkthroughVideo")}{" "}
              <span className="text-gray-400">{t("carForm.optionalTag")}</span>
            </label>
            {/* CAR-VIDEO: an uploaded clip (R2) or a pasted YouTube / TikTok / Instagram link, one field. */}
            {!isDirectVideoUrl(form.video_url) && (
              <input
                type="url"
                placeholder={t("carForm.pasteYoutubeTiktokOrInstagram")}
                value={form.video_url || ""}
                onChange={(e) => set("video_url", e.target.value)}
                className={inputCls}
              />
            )}
            {form.video_url && !isDirectVideoUrl(form.video_url) && <VideoPreview url={form.video_url} />}
            <SectionBoundary name="car-video-upload" silent>
              <CarVideoUpload value={form.video_url || ""} onChange={(url) => set("video_url", url)} />
            </SectionBoundary>
          </div>
        </div>
      );
      case 2: return quickMode ? (
        <QuickCarFlow
          key="quick-2"
          dark={dark}
          form={form}
          setForm={setForm}
          specLock={specLock}
          specsLocked={specsLocked}
          unlockSpecs={unlockSpecs}
          onExitBack={() => setStep(1)}
          onDone={() => setStep(nextNeededStep(2))}
          conditionChosen={!!defaultValues?.condition}
          renderExtras={renderQuickExtras}
          renderPaperwork={renderPaperwork}
          askOptional={fastLane && !visitedStages[2]}
        />
      ) : (
        <div className="space-y-4">
          {intakeDone && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium">
              <Check size={12} />
              {form.year} {form.brand} {form.model} {t("carForm.identityCarriedOverFromCore")}
            </div>
          )}
          {/* Core inputs — one per row */}
          {!intakeDone && (
          <>
          <Field fieldKey="brand" label={t("carForm.brand")} required>
            <PickerField
              label={t("carForm.selectBrand")}
              value={form.brand}
              onChange={(v) => setForm((f) => ({ ...f, brand: v, model: "" }))}
              options={ALL_BRANDS}
              placeholder={t("carForm.selectBrand2")}
              allowCustom
            />
          </Field>
          {offCatalogueBrand && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
              <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" />
              <span>
                "{form.brand}{t("carForm.isNotABrandWe")}
              </span>
            </div>
          )}
         <Field fieldKey="model" label={t("carForm.model")} required>
            <PickerField
              label={t("carForm.selectModel")}
              value={form.model}
              onChange={(v) => set("model", v)}
              options={modelOptions}
              placeholder={form.brand ? t("carForm.selectModel2") : t("carForm.pickBrandFirst")}
              disabled={!form.brand}
              allowCustom
            />
          </Field>
          {offCatalogueModel && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
              <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" />
              <span>
                "{form.model}{t("carForm.isNotAModelWe")} {form.brand}{t("carForm.specsWillNotFillIn")}
              </span>
            </div>
          )}
          <Field label={t("carForm.variant")}>
            <input
              name="variant"
              value={form.variant}
              onChange={handleChange}
              placeholder="e.g. 1.5 G"
              enterKeyHint="next"
              className={inputCls}
            />
          </Field>
          <Field fieldKey="year" label={t("carForm.year")} required>
            <input
              type="number"
              name="year"
              value={form.year}
              onChange={handleChange}
              placeholder="e.g. 2021"
              min="1900"
              max="2030"
              enterKeyHint="next"
              className={inputCls}
            />
          </Field>
          <Field fieldKey="mileage" label={t("carForm.mileageKm")} required>
            <input
              type="number"
              name="mileage"
              value={form.mileage}
              onChange={handleChange}
              placeholder="e.g. 45000"
              min="0"
              enterKeyHint="next"
              className={inputCls}
            />
          </Field>
          <Field fieldKey="colour" label={t("carForm.colour")} required>
            <input
              name="colour"
              value={form.colour}
              onChange={handleChange}
              placeholder={t("carForm.eGPearlWhite")}
              enterKeyHint="next"
              className={inputCls}
            />
          </Field>
          </>
          )}
          {autoFilled && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-green-50 border border-green-200 text-green-700 text-xs font-medium">
              <Check size={12} />
              {t("carForm.specsAutoFilledReviewTechnical")}
            </div>
          )}

          {/* Condition is required — it sits with the other required fields,
              never below the optional extras. */}
          <Field fieldKey="condition" label={t("carForm.condition")} required>
            <PillSelect
              options={CONDITIONS}
              value={form.condition}
              onChange={(v) => {
                set("condition", v);
                if (v === "new" && !form.mileage) set("mileage", "0");
              }}
            />
          </Field>
          <Field label={t("carForm.loanEligible")}>
            <PillSelect
              options={["Yes", "No"]}
              value={form.loan_eligible ? "Yes" : "No"}
              onChange={(v) => set("loan_eligible", v === "Yes")}
            />
          </Field>
          {renderPlateVin()}

          {renderListingTitle()}

          {renderCarMore()}

        </div>
      );
      case 3: return quickMode ? renderQuickTechnical() : (
        <div className="space-y-4">
          {/* Catalogue lock. When the curated table knows this exact car, its
              specs are shown and NOT retypeable — that is the whole point: two
              sellers listing the same 2019 Civic have to produce the same
              engine_cc, or no buyer filter built on it can be trusted. The
              override exists because the catalogue covers a fraction of the
              fleet and a seller with a 3.5 in a car we recorded as a 2.5 must
              not be trapped; it stamps specs_overridden, which is the
              catalogue's error log. */}
          {specsLocked && (
            <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
              <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-gray-100 bg-gray-50">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900 flex items-center gap-1.5">
                    <Check size={13} className="text-emerald-600 flex-shrink-0" />
                    {t("carForm.specsFromOurCatalogue")}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5 truncate">
                    {specLock.make} {specLock.model} · {specLock.yearFrom}
                    {specLock.yearTo >= 2099 ? " onwards" : `-${specLock.yearTo}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={unlockSpecs}
                  className="flex-shrink-0 text-xs font-medium text-gray-500 underline underline-offset-2 hover:text-gray-900"
                >
                  {t("carForm.notMyCar")}
                </button>
              </div>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 px-4 py-3">
                {[
                  ["Engine",       form.engineCc && `${form.engineCc} cc`],
                  ["Cylinders",    form.cylinders],
                  ["Body",         form.bodyType],
                  ["Fuel",         form.fuelType],
                  ["Transmission", form.transmission],
                  ["Power",        form.horsepower && `${form.horsepower} hp`],
                  ["Doors",        form.doors],
                  ["Seats",        form.seats],
                  ["Economy",      form.fuelEconomyKpl && `${form.fuelEconomyKpl} km/L`],
                ].filter(([, v]) => v).map(([k, v]) => (
                  <div key={k} className="min-w-0">
                    <dt className="text-[11px] uppercase tracking-wide text-gray-400">{k}</dt>
                    <dd className="text-sm font-medium text-gray-900 tabular-nums truncate">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {specsUnlocked && specLock && (
            <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
              <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" />
              <span>
                {t("carForm.youAreOverridingOurCatalogue")} {specLock.make} {specLock.model}{t("carForm.buyersSeeTheseAsSeller")}
              </span>
            </div>
          )}
          {intakeDone && !specsLocked && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium">
              <Check size={12} />
              {[form.bodyType, form.fuelType, form.transmission, form.engineCc && `${form.engineCc}cc`].filter(Boolean).join(" · ")} {t("carForm.carriedOverFromCoreDetails")}
            </div>
          )}
          {/* Core input */}
          {!intakeDone && !specsLocked && (
          <Field
            label={t("carForm.engineDisplacementCc")}
            hint={t("carForm.usedForRoadTaxInsurance")}
          >
            <div className="space-y-3">
              <div className="relative">
                <input
                  type="number"
                  name="engineCc"
                  value={form.engineCc}
                  onChange={handleChange}
                  placeholder="e.g. 1500"
                  min="50"
                  max="10000"
                  className={`${inputCls} pr-12`}
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium pointer-events-none">
                  cc
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CC_PRESETS.map((cc) => (
                  <button
                    key={cc}
                    type="button"
                    onClick={() => set("engineCc", String(cc))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${String(form.engineCc) === String(cc) ? "bg-blue-600 border-blue-600 text-white" : "bg-gray-100 border-gray-200 text-gray-600 hover:border-blue-400 hover:text-blue-600"}`}
                  >
                    {cc >= 1000 ? `${cc / 1000}`.replace(/\.0$/, "") + "k" : cc}
                    cc
                  </button>
                ))}
              </div>
            </div>
          </Field>
          )}

          {renderDamage()}

          {/* Recon toggle — mode switch, stays visible */}
          <div className="flex items-center justify-between p-4 bg-gray-50 border border-gray-200 rounded-2xl">
            <div>
              <p className="text-gray-900 font-semibold text-sm">
                {t("carForm.reconGreyImportVehicle")}
              </p>
              <p className="text-gray-500 text-xs mt-0.5">
                {t("carForm.enableIfThisCarWas")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => set("isRecon", !form.isRecon)}
              className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors flex-shrink-0 ${form.isRecon ? "bg-blue-600" : "bg-gray-300"}`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${form.isRecon ? "translate-x-6" : "translate-x-1"}`}
              />
            </button>
          </div>

          {form.isRecon && (
            <div className="space-y-4">
              <Field
                label={t("carForm.auctionGrade3")}
                hint={t("carForm.suggestedGrade", { grade: suggestedGrade })}
              >
                <PickerField
                  label={t("carForm.auctionGrade3")}
                  value={form.auctionGrade}
                  onChange={(v) => set("auctionGrade", v)}
                  options={["S", "5", "4.5", "4", "3.5", "3", "R", "RA", "2", "1"].map((g) => ({
                    value: g,
                    label: g === suggestedGrade ? `${g}  ★ ${t("carForm.suggestedWord")}` : g,
                  }))}
                  placeholder={t("carForm.selectGrade")}
                />
                {!form.auctionGrade && (
                  <button
                    type="button"
                    onClick={() => set("auctionGrade", suggestedGrade)}
                    className="mt-1.5 text-xs text-blue-600 hover:text-blue-700 transition-colors"
                  >
                    {t("carForm.useSuggested")} {suggestedGrade}
                  </button>
                )}
              </Field>
              <Field label={t("carForm.interiorGrade3")}>
                <PickerField
                  label={t("carForm.interiorGrade3")}
                  value={form.interiorGrade}
                  onChange={(v) => set("interiorGrade", v)}
                  options={["A", "B", "C", "D"]}
                  placeholder={t("carForm.select")}
                />
              </Field>
              <Field label={t("carForm.importCountry")}>
                <PickerField
                  label={t("carForm.importCountry")}
                  value={form.importCountry}
                  onChange={(v) => set("importCountry", v)}
                  options={["Japan", "UK", "Australia", "Other"]}
                  placeholder={t("carForm.select")}
                />
              </Field>
              {renderReconTyped()}
              <Field label={t("carForm.chassisStatus2")}>
                <PickerField
                  label={t("carForm.chassisStatus2")}
                  value={form.chassisStatus}
                  onChange={(v) => set("chassisStatus", v)}
                  options={[
                    { value: "clean", label: t("carForm.clean") },
                    { value: "repaired", label: t("carForm.repaired") },
                    { value: "written_off", label: t("carForm.writtenOff2") },
                  ]}
                  placeholder={t("carForm.select")}
                />
              </Field>
            </div>
          )}

          {/* Advanced specs — enthusiast-facing, collapsed by default. A
              salesman's VIN decode fills bhp/cylinders/doors/seats for them.
              Hidden under the catalogue lock: every field in here is already
              shown, and correct, in the block above. */}
          {!specsLocked && (
          <MoreDetails collapsible label={t("carForm.advancedSpecsOptional")}>
            {renderAdvancedSpecs()}
          </MoreDetails>
          )}

          {/* Pills — below everything */}
          {!intakeDone && !specsLocked && (
          <>
          <Field fieldKey="bodyType" label={t("carForm.bodyType2")} required>
            <PillSelect
              options={BODY_TYPES}
              value={form.bodyType}
              onChange={(v) => set("bodyType", v)}
            />
          </Field>
          <Field fieldKey="fuelType" label={t("carForm.fuelType2")} required>
            <PillSelect
              options={FUEL_TYPES}
              value={form.fuelType}
              onChange={(v) => set("fuelType", v)}
            />
          </Field>
          <Field label={t("carForm.transmission")}>
            <PillSelect
              options={["Auto", "Manual"]}
              value={form.transmission}
              onChange={(v) => set("transmission", v)}
            />
          </Field>
          {hasDrive && (
            <Field label={t("carForm.drivetrain")}>
              <PillSelect
                options={DRIVETRAINS}
                value={form.drivetrain}
                onChange={(v) => set("drivetrain", v === form.drivetrain ? "" : v)}
              />
            </Field>
          )}
          </>
          )}
        </div>
      );
      case 4: return quickMode ? renderQuickPricing() : (
        <div className="space-y-5">
          {renderLocationRow()}
          {intakeDone && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-xs font-medium">
              <Check size={12} />
              {t("carForm.askingRm")} {Number(form.sellingPrice || 0).toLocaleString()} {t("carForm.pricingCarriedOverFromCore")}
            </div>
          )}
          <Field label={t("carForm.paymentType")} required>
            <PillSelect
              options={["Loan", "Cash"]}
              value={
                form.payment_type
                  ? form.payment_type.charAt(0).toUpperCase() + form.payment_type.slice(1)
                  : "Loan"
              }
              onChange={(v) => set("payment_type", v.toLowerCase())}
            />
          </Field>

          <Field
            label={t("carForm.encumbranceStatus")}
            hint={t("carForm.isThereStillAnOutstanding")}
          >
            <PillSelect
              options={["Clear", "Under Hire-Purchase", "Unknown"]}
              value={
                form.encumbranceStatus === "clear"
                  ? "Clear"
                  : form.encumbranceStatus === "under_hp"
                    ? "Under Hire-Purchase"
                    : "Unknown"
              }
              onChange={(v) =>
                set("encumbranceStatus", v === "Clear" ? "clear" : v === "Under Hire-Purchase" ? "under_hp" : "unknown")
              }
            />
          </Field>

          {!intakeDone && (
          <>
          {!costHidden && <Field
            fieldKey="basePrice"
            label={t("carForm.basePriceRm")}
            required={!isNewCar}
            hint={isNewCar ? t("carForm.optionalForANewCar") : t("carForm.yourCostPurchasePrice")}
          >
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-semibold pointer-events-none">
                RM
              </span>
              <input
                type="number"
                name="basePrice"
                value={form.basePrice}
                onChange={handleChange}
                placeholder="0"
                min="0"
                enterKeyHint="next"
                inputMode="numeric"
                className={`${inputCls} pl-12`}
              />
            </div>
          </Field>}
          <Field
            fieldKey="sellingPrice"
            label={t("carForm.sellingPriceRm")}
            required
            hint={t("carForm.whatYouReSellingIt")}
          >
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-semibold pointer-events-none">
                RM
              </span>
              <input
                type="number"
                name="sellingPrice"
                value={form.sellingPrice}
                onChange={handleChange}
                placeholder="0"
                min="0"
                enterKeyHint="next"
                inputMode="numeric"
                className={`${inputCls} pl-12`}
              />
            </div>
          </Field>
          {canHidePrice && <HidePriceToggle checked={form.hidePrice} onChange={(v) => set("hidePrice", v)} t={t} />}
          {/* The manual "Original Price" input was removed here. A seller typing
              their own crossed-out "was" price is an anchor they invent, not a
              price the car was ever listed at — a misleading price indication
              under the Trade Descriptions Act 2011, and it made the Hot Deals
              feed meaningless. original_price is still recorded, but only by
              PriceEditModal (DashboardPage.jsx:2654) when a dealer actually
              drops a live listing's price, so a crossed-out price on a card is
              now always a real one. */}
          {!costHidden && form.basePrice && form.sellingPrice && (
            <div
              className={`px-4 py-3 rounded-xl text-sm font-medium border ${parseFloat(form.sellingPrice) >= parseFloat(form.basePrice) ? "bg-green-500/10 text-green-600 border-green-500/20" : "bg-red-500/10 text-red-600 border-red-500/20"}`}
            >
              {parseFloat(form.sellingPrice) >= parseFloat(form.basePrice)
                ? t("carForm.profitOk", { n: (parseFloat(form.sellingPrice) - parseFloat(form.basePrice)).toLocaleString() })
                : t("carForm.profitLoss", { n: (parseFloat(form.basePrice) - parseFloat(form.sellingPrice)).toLocaleString() })}
            </div>
          )}
          {!hideCommission && renderCommission()}
          <Field
            label={t("carForm.warrantyMonths")}
            hint={t("carForm.warrantyOfferedWithThisCar")}
          >
            <input
              type="number"
              name="warranty_months"
              value={form.warranty_months}
              onChange={handleChange}
              placeholder="e.g. 6"
              min="0"
              max="120"
              enterKeyHint="next"
              inputMode="numeric"
              className={inputCls}
            />
          </Field>
          </>
          )}
          <MoreDetails>
            {renderDeposit()}
          </MoreDetails>

          {/* ── Included Services & Add-ons ── */}
          {!intakeDone && renderServices()}
        </div>
      );
      case 5: {
        if (quickMode) return renderQuickDetails();
        return (
          <div className="space-y-5">
            {renderAbout()}
            {renderFeatures()}

            {renderDocuments()}
          </div>
        );
      }
      case 6: {
        const rm = (v) => (v !== "" && v != null && !isNaN(Number(v)) && Number(v) > 0 ? `RM ${Number(v).toLocaleString()}` : null);
        const svcTotal = form.included_services.reduce((s, x) => s + Number(x.selling_price || 0), 0);
        return (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              {t("carForm.lastCheckConfirmEverythingBelow")} {listing ? t("carForm.saveChanges") : t("carForm.publishListing")}{t("carForm.tapEditToFixA")}
            </p>
            <ReviewSection title={t("carForm.photosCount", { n: previews.length })} onEdit={() => setStep(1)}>
              {previews.length > 0 ? (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {previews.slice(0, 8).map((src, i) => (
                    <img key={src + i} src={src} alt={`photo ${i + 1}`} className="w-16 h-12 rounded-lg object-cover border border-gray-200 flex-shrink-0" />
                  ))}
                  {previews.length > 8 && (
                    <div className="w-16 h-12 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center text-xs font-semibold text-gray-500 flex-shrink-0">
                      +{previews.length - 8}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-red-500">{t("carForm.noPhotosYetAtLeast")}</p>
              )}
              {(form.video_url || form.car_documents.length > 0) && (
                <p className="text-xs text-gray-500 mt-2">
                  {[
                    form.video_url && "Walkthrough video attached",
                    form.car_documents.length > 0 && `${form.car_documents.length} document${form.car_documents.length > 1 ? "s" : ""}`,
                  ].filter(Boolean).join(" · ")}
                </p>
              )}
            </ReviewSection>
            <ReviewSection title={t("carForm.car")} onEdit={() => setStep(2)}>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                <ReviewItem label={t("carForm.vehicle")} value={[form.year, form.brand, form.model, form.variant].filter(Boolean).join(" ")} />
                <ReviewItem label={t("carForm.condition")} value={{ used: "Used", recon: "Recon", new: "New" }[form.condition] || form.condition} />
                <ReviewItem label={t("carForm.mileage")} value={form.mileage ? `${Number(form.mileage).toLocaleString()} km` : null} />
                <ReviewItem label={t("carForm.colour")} value={form.colour} />
                <ReviewItem label={t("carForm.plate")} value={form.plate_number} />
                <ReviewItem label={t("carForm.vin")} value={form.vin_number} />
                <ReviewItem label={t("carForm.registered")} value={form.registrationDate} />
                <ReviewItem label={t("carForm.previousOwners2")} value={form.previous_owners} />
                <ReviewItem label={t("carForm.roadTaxExpiry2")} value={form.road_tax_expiry} />
                <ReviewItem label={t("carForm.loanEligible2")} value={form.loan_eligible ? "Yes" : "No"} />
              </div>
            </ReviewSection>
            <ReviewSection title={t("carForm.technical")} onEdit={() => setStep(3)}>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                <ReviewItem label={t("carForm.bodyType3")} value={form.bodyType} />
                <ReviewItem label={t("carForm.fuel")} value={form.fuelType} />
                <ReviewItem label={t("carForm.transmission")} value={form.transmission} />
                {hasDrive && <ReviewItem label={t("carForm.drivetrain")} value={form.drivetrain || null} />}
                <ReviewItem label={t("carForm.engine")} value={form.engineCc ? `${form.engineCc}cc` : null} />
                <ReviewItem label={t("carForm.power")} value={form.horsepower ? `${form.horsepower} bhp` : null} />
                <ReviewItem label={t("carForm.doorsSeats")} value={[form.doors, form.seats].filter(Boolean).join(" / ") || null} />
                {form.isRecon && (
                  <ReviewItem label={t("carForm.recon")} value={[form.auctionGrade && `Grade ${form.auctionGrade}`, form.importCountry].filter(Boolean).join(" · ") || "Yes"} />
                )}
              </div>
            </ReviewSection>
            <ReviewSection title={t("carForm.location")} onEdit={() => { setLocOpen(true); setStep(4); }}>
              {form.state || form.city ? (
                <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                  <ReviewItem label={t("carForm.state")} value={form.state} />
                  <ReviewItem label={t("carForm.city")} value={form.city} />
                </div>
              ) : (
                <p className="text-sm text-red-500">{t("carForm.notSetStateCityAre")}</p>
              )}
            </ReviewSection>
            <ReviewSection title={t("carForm.pricing")} onEdit={() => setStep(4)}>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                <ReviewItem label={t("carForm.payment")} value={(form.payment_type || "loan").charAt(0).toUpperCase() + (form.payment_type || "loan").slice(1)} />
                <ReviewItem label={t("carForm.encumbrance")} value={form.encumbranceStatus === "clear" ? "Clear" : form.encumbranceStatus === "under_hp" ? "Under Hire-Purchase" : "Unknown"} />
                <ReviewItem label={t("carForm.sellingPrice")} value={rm(form.sellingPrice)} />
                {!costHidden && <ReviewItem label={t("carForm.baseCost")} value={rm(form.basePrice)} />}
                {hideCommission ? (
                  <ReviewItem
                    label={t("carForm.yourMargin")}
                    value={(() => {
                      const base = parseFloat(form.basePrice);
                      const sell = parseFloat(form.sellingPrice);
                      return !isNaN(base) && !isNaN(sell) && sell > base ? rm(String(sell - base)) : null;
                    })()}
                  />
                ) : (
                  <ReviewItem label={t("carForm.commission")} value={rm(form.commissionAmount)} />
                )}
                <ReviewItem label={t("carForm.depositToReserve")} value={rm(form.deposit_amount)} />
                <ReviewItem label={t("carForm.warranty")} value={form.warranty_months && Number(form.warranty_months) > 0 ? `${form.warranty_months} months` : null} />
                <ReviewItem label={t("carForm.includedServices")} value={form.included_services.length ? `${form.included_services.length} · RM ${svcTotal.toLocaleString()}` : null} />
              </div>
            </ReviewSection>
            {(form.specs || form.options || form.features) && (
              <ReviewSection title={t("carForm.description")} onEdit={() => setStep(5)}>
                <div className="space-y-2.5">
                  <ReviewItem label={t("carForm.about")} value={form.specs} />
                  <ReviewItem label={t("carForm.options")} value={form.options} />
                  <ReviewItem label={t("carForm.features")} value={form.features} />
                </div>
              </ReviewSection>
            )}
          </div>
        );
      }
      default: return null;
    }
  }

  return (
    <FieldErrorCtx.Provider value={fieldErrors}>
    <div
      ref={formRef}
      onKeyDown={handleKeyDown}
      className="w-full"
      style={{
        fontFamily: "system-ui, sans-serif",
        backgroundImage:
          "radial-gradient(circle, rgba(0,0,0,0.04) 1px, transparent 1px)",
        backgroundSize: "24px 24px",
      }}
    >

      {/* Draft resume banner */}
      {draftBanner && !listing && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16, padding: "10px 14px", borderRadius: 9, background: "rgba(var(--sp-accent-rgb,37,99,235),0.08)", border: "1px solid rgba(var(--sp-accent-rgb,37,99,235),0.25)", fontFamily: "system-ui,sans-serif" }}>
          <p style={{ margin: 0, fontSize: 12, color: "var(--sp-accent-text,#93c5fd)", flex: 1 }}>{t("carForm.youHaveASavedDraft")}</p>
          <button onClick={() => {
            const d = cfLoadDraft(profile?.id);
            if (d) {
              // Drafts saved before the location prefill existed have no state
              // or city — resuming one should not undo the prefill.
              const loc = matchKnownLocation(
                profile?.state || dealerLocation?.state,
                profile?.city || dealerLocation?.city,
              );
              const saved = d.form?.state || d.form?.city ? d.form : { ...d.form, ...loc };
              // Resume MERGES into what is on screen, never replaces it: the banner stays up while the
              // seller works, so photos added in this session (shoot or picker, some still uploading)
              // must survive, and `previews` must stay one-to-one with `form.images` or the strip shows
              // photos the count says are not there (the "0/30 with 7 photos" bug, 2026-12-03).
              const { extra } = cfMergeDraft(saved, form, initialFormRef.current);
              setForm((f) => cfMergeDraft(saved, f, initialFormRef.current).merged);
              setPreviews((p) => [...p, ...extra]);
              if (!form.images.length) setStep(d.v === 2 ? d.step || 1 : DRAFT_STEP_V1_TO_V2[d.step] || 1);
            }
            setDraftBanner(false);
          }} style={{ fontSize: 11, padding: "4px 10px", borderRadius: 6, background: "var(--sp-accent-deep,#2563eb)", border: "none", color: "#fff", cursor: "pointer", fontWeight: 600, fontFamily: "inherit" }}>{t("carForm.resume")}</button>
          <button onClick={() => { cfClearDraft(profile?.id); setDraftBanner(false); }} style={{ fontSize: 11, padding: "4px 10px", borderRadius: 6, background: "transparent", border: "1px solid rgba(255,255,255,0.1)", color: "var(--sp-muted,#6b7280)", cursor: "pointer", fontFamily: "inherit" }}>{t("carForm.discard")}</button>
        </div>
      )}
      {/* Draft auto-save indicator */}
      {!draftBanner && !listing && draftSavedAt && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10, fontFamily: "system-ui,sans-serif" }}>
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#22c55e", flexShrink: 0 }} />
          <span style={{ fontSize: 11, color: "var(--sp-muted,#6b7280)" }}>{t("carForm.draftSaved")}</span>
        </div>
      )}

      {/* Step progress indicator — compact circle strip, optional Back button left */}
      <div style={{ display: "flex", alignItems: "flex-end", gap: 10, marginBottom: 20 }}>
        {onBack && (
          <button type="button" onClick={onBack} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13, fontWeight: 600, color: sd.faint, background: "none", border: "none", cursor: "pointer", padding: 0, flexShrink: 0, marginBottom: 11 }}>
            <ChevronLeft className="w-4 h-4" /> {t("carForm.back")}
          </button>
        )}
        <div style={{ flex: 1, display: "flex", alignItems: "flex-end", overflowX: "auto", minWidth: 0 }}>
          {STEPS.map((s, i) => {
            const complete = isSectionComplete(s.id);
            const isCurrent = step === s.id;
            const isLast = i === STEPS.length - 1;
            return (
              <React.Fragment key={s.id}>
                <button type="button" onClick={() => setStep(s.id)}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, background: "none", border: "none", padding: 0, cursor: "pointer", flexShrink: 0 }}>
                  <div style={{
                    width: 24, height: 24, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                    background: isCurrent ? "var(--sp-accent,#dc2626)" : complete ? "var(--sp-accent,#dc2626)" : sd.dot,
                    border: `2px solid ${isCurrent || complete ? "var(--sp-accent,#dc2626)" : sd.dotLine}`,
                    boxShadow: isCurrent ? "0 0 0 3px rgba(220,38,38,0.15)" : "none",
                  }}>
                    {complete && !isCurrent ? <Check className="w-3 h-3" style={{ color: "#fff" }} /> : <span style={{ fontSize: 9, fontWeight: 800, color: isCurrent ? "#fff" : sd.faint }}>{s.id}</span>}
                  </div>
                  <span style={{ fontSize: 9, fontWeight: 600, whiteSpace: "nowrap", color: isCurrent ? sd.current : complete ? sd.done : sd.faint }}>{t(`carForm.stepName.${s.id}`)}</span>
                </button>
                {!isLast && <div style={{ flex: 1, height: 2, background: complete ? "var(--sp-accent,#dc2626)" : sd.track, margin: "0 3px 11px", minWidth: 6 }} />}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Current step only */}
      <div className="bg-white border border-gray-200 rounded-2xl px-4 sm:px-6 py-5">
        <div className="flex items-center gap-3 mb-5 pb-4 border-b border-gray-100">
          {(() => {
            const sec = STEPS.find((s) => s.id === step);
            const Icon = sec?.icon;
            return (
              <>
                {Icon && <div className="w-9 h-9 rounded-xl bg-red-50 flex items-center justify-center flex-shrink-0"><Icon className="w-4.5 h-4.5 text-red-600" /></div>}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-900">{t("carForm.stepOf", { step, total: STEPS.length })} · {t(`carForm.stepName.${sec?.id}`)}</p>
                  <p className="text-xs text-gray-500">{t(`carForm.stepDesc.${sec?.id}`)}</p>
                </div>
                {listing && (
                  <div className="ml-auto flex items-center gap-2 flex-shrink-0">
                    {/* Copy summary lives on Details (while writing the About copy) and Review */}
                    {step >= STEPS.length - 1 && (
                      <button
                        type="button"
                        onClick={handleCopy}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all border ${copied ? "bg-emerald-50 border-emerald-200 text-emerald-600" : "bg-white border-gray-200 text-gray-500 hover:text-gray-900 hover:border-gray-300"}`}
                      >
                        {copied ? <><ClipboardCheck className="w-3.5 h-3.5" />{t("carForm.copied")}</> : <><Clipboard className="w-3.5 h-3.5" />{t("carForm.copy")}</>}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleSubmit()}
                      disabled={uploading}
                      title={t("carForm.saveChangesAnyStep")}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-700 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {uploading ? <><div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />{t("carForm.saving")}</> : <><Check className="w-3.5 h-3.5" />{t("carForm.save")}</>}
                    </button>
                  </div>
                )}
              </>
            );
          })()}
        </div>

        {renderSectionContent(step)}
      </div>

      {/* Keep it private (PRIVATE-1): new car, standalone seller, last step only */}
      {savingAsDraft && step === STEPS.length && (
        <div className="mt-4 p-3 rounded-xl border border-amber-200 bg-amber-50">
          <p className="text-sm font-semibold text-gray-900">{t("carForm.draftTitle")}</p>
          <p className="text-xs text-gray-600 mt-0.5 leading-relaxed">{t("carForm.draftBody", { count: minPhotos - form.images.length })}</p>
        </div>
      )}
      {!listing && isSalesman && !profile?.dealer_id && !savingAsDraft && step === STEPS.length && (
        <label className="flex items-start gap-3 mt-4 p-3 rounded-xl border border-gray-200 bg-white cursor-pointer">
          <input
            type="checkbox"
            checked={keepPrivate}
            onChange={(e) => { setKeepPrivate(e.target.checked); setCapError(false); }}
            className="mt-0.5 w-4 h-4 accent-red-600 flex-shrink-0"
          />
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-gray-900">{t("carForm.keepItPrivate")}</span>
            <span className="block text-xs text-gray-500 mt-0.5 leading-relaxed">
              {t("carForm.onlyYouSeeItNot")} {PRIVATE_CAR_LIMIT} {t("carForm.privateCarsPublishItAny")}
            </span>
          </span>
        </label>
      )}

      {/* Listing cap warning */}
      {capError && !keepPrivate && !savingAsDraft && step === STEPS.length && (
        <div style={{ background: 'rgba(220,38,38,0.08)', border: '1px solid rgba(220,38,38,0.3)', borderRadius: 10, padding: '14px 16px', marginTop: 16 }}>
          <p style={{ color: 'var(--sp-accent,#dc2626)', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{t("carForm.listingCapReached")}</p>
          <p style={{ color: 'var(--sp-muted,#6b7280)', fontSize: 12, lineHeight: 1.5 }}>
            {t("carForm.yourCurrentPlanAllowsA")}
          </p>
          {/* A host that has an in-app upgrade (Salesman Lite -> its Premium
              section) passes onUpgrade; everyone else keeps the email link. */}
          {onUpgrade ? (
            <button type="button" onClick={onUpgrade} style={{ display: 'inline-block', marginTop: 10, padding: '7px 14px', background: 'var(--sp-accent,#dc2626)', border: 'none', borderRadius: 6, color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
              {t("carForm.seePremium30Listings")}
            </button>
          ) : (
            <a href="mailto:support@drevo.my?subject=Upgrade Plan" style={{ display: 'inline-block', marginTop: 10, padding: '7px 14px', background: 'var(--sp-accent,#dc2626)', borderRadius: 6, color: '#fff', fontSize: 12, fontWeight: 600, textDecoration: 'none' }}>
              {t("carForm.upgradePlan")}
            </a>
          )}
        </div>
      )}

      {/* Wizard navigation — pinned to the bottom of whatever scrolls the form
          (the modal body on Lite / Premium / manager / dealer edit, the page on
          the dealer Add tab), so Continue is always in reach on a long step
          instead of waiting below the fold. */}
      {saveError && (
        <div data-field="save-error" role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-sm font-semibold text-red-700">{saveError.message}</p>
          {saveError.detail && <p className="mt-1 text-xs text-red-600/80 break-words">{saveError.detail}</p>}
        </div>
      )}
      {!(quickMode && step >= 2 && step <= 5) && (
      <div
        className={`sticky bottom-0 z-20 mt-5 -mx-1 px-1 pt-3 flex items-center gap-3 border-t ${dark ? "" : "bg-white border-gray-100"}`}
        // The shadow paints white below the bar: every modal host pads its
        // scroller (p-5), and sticky stops that far above the edge, so without
        // it a strip of form shows through under the buttons.
        style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))", boxShadow: `0 24px 0 0 ${dark ? "var(--sp-card,#111318)" : "#fff"}`, ...(dark ? { background: "var(--sp-card,#111318)", borderColor: "rgba(255,255,255,0.06)" } : {}) }}
      >
        {step > 1 && (
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="flex items-center justify-center gap-2 px-5 py-3 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-medium transition-all hover:border-gray-300"
          >
            <ChevronLeft className="w-4 h-4" />{t("carForm.back")}
          </button>
        )}

        {step < STEPS.length ? (
          <button
            type="button"
            onClick={goNext}
            className="flex-1 flex items-center justify-center gap-2 px-5 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl text-sm font-semibold transition-all"
          >
            {t("carForm.continue")}
            {stepMissing.length > 0 && (
              <span className="font-normal text-white/75 whitespace-nowrap">· {t("carForm.nLeft", { count: stepMissing.length })}</span>
            )}
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={uploading || (capError && !keepPrivate && !savingAsDraft)}
            className="flex-1 flex items-center justify-center gap-2 px-5 py-3 bg-red-600 hover:bg-red-700 text-white rounded-xl text-sm font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {uploading ? (
              <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />{t("carForm.uploading2")}</>
            ) : (
              <><Check className="w-4 h-4" />{listing ? t("carForm.saveChanges") : savingAsDraft ? t("carForm.saveAsDraft") : keepPrivate ? t("carForm.savePrivately") : t("carForm.publishListing")}</>
            )}
          </button>
        )}
      </div>
      )}

      {gapConfirm && createPortal(
        <div className="fixed inset-0 flex items-end sm:items-center sm:justify-center" style={{ zIndex: FORM_POPUP_Z }}>
          <div className="absolute inset-0 bg-black/40" onClick={() => setGapConfirm(null)} />
          <div className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl p-6">
            <div className="flex items-start gap-3 mb-3">
              <div className="w-9 h-9 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-4.5 h-4.5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">{t("carForm.makeSureYourListingIs")}</p>
                <p className="text-xs text-gray-500 mt-1">{t("carForm.buyersWonTSeeThis")} {gapConfirm.join(", ")}{t("carForm.completeListingsSellFasterAnd")}</p>
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                type="button"
                onClick={() => setGapConfirm(null)}
                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
              >
                {t("carForm.goBackFix")}
              </button>
              <button
                type="button"
                onClick={() => { setGapConfirm(null); handleSubmit(true); }}
                className="flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors"
              >
                {t("carForm.postAnyway")}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
    </FieldErrorCtx.Provider>
  );

}
