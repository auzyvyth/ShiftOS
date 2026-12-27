import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { BODY_TYPES, FUEL_TYPES, TRANSMISSIONS, CONDITIONS, CONDITION_COPY, CONDITION_GRADES, DB_LISTING_RULES } from "../utils/carFormOptions";
import {
  Car, Banknote, ClipboardCheck, Camera, ArrowRight, ArrowLeft, Check,
  X, Upload, AlertTriangle, Globe, Lock, Plus, Trash2, Info,
} from "lucide-react";
import { supabase } from "../supabaseClient";
import { useProfile, getDealerIdFromProfile } from "../hooks/useProfile";
import { estimateRoadTax } from "../utils/roadTax";
import { holdingPerDay } from "../utils/carPnl";
import { suggestCommission, describeCommissionRule } from "../utils/commission";
import { lookupCarSpec } from "../utils/carSpecs";
import { decodeVin, isLikelyVin } from "../utils/vinDecode";
import { isChassisDupError, chassisDupMessage } from "../utils/chassisDup";
import { decodeChassis, isChassisCode, isMalaysianVin } from "../utils/chassisDecode";
import { color } from "../theme/tokens";
import AppraisalChecklist, { summarizeAppraisal } from "./AppraisalChecklist";
import { compressListingPhoto } from "../utils/compressImage";
import { scrollToField, friendlySaveError } from "../utils/formFocus";
import DateField from './popups/DateField';
import Select from './popups/Select';

// Official Malaysian transfer baseline (government rates, before runner markup)
const JPJ_GOVT_FEE = 100;
const PUSPAKOM_B5 = 30;

// Draft persistence — 7-day TTL, keyed by dealer id so multi-user machines don't bleed
const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const acfDraftKey   = (did) => `addcarform_draft_${did}`;
export const acfLoadDraft  = (did) => {
  try {
    const raw = localStorage.getItem(acfDraftKey(did));
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (Date.now() - d.savedAt > DRAFT_TTL_MS) { localStorage.removeItem(acfDraftKey(did)); return null; }
    return d;
  } catch (_) { return null; }
};
// The previous owner's contact and the loan balance are other people's / sensitive data: a half-finished form
// never keeps them on the device (FORM-ERR-1). Everything else resumes as before.
const acfSaveDraft  = (did, form, step, mode) => { try { const { seller_contact, loan_settlement_amount, ...safe } = form; localStorage.setItem(acfDraftKey(did), JSON.stringify({ form: safe, step, mode, savedAt: Date.now() })); } catch (_) {} };
const acfClearDraft = (did) => { try { localStorage.removeItem(acfDraftKey(did)); } catch (_) {} };

const MAKES = [
  "Perodua", "Proton", "Honda", "Toyota", "Nissan", "Mazda", "Mitsubishi",
  "Hyundai", "Kia", "BMW", "Mercedes-Benz", "Audi", "Volkswagen", "Lexus",
  "Subaru", "Suzuki", "Ford", "Volvo", "Other",
];
const SOURCES = ["Auction", "Direct Owner", "Trade-in", "Consignment", "Repossession", "Import", "Other"];
// LISTING-RULES (2026-12-14): the same fixed words as CarForm. "Wagon" / "Other" body types and the
// "Good" grade written into `condition` made dealer cars vanish from the buyer filters.
const CONDITION_CHOICES = CONDITIONS.map((v) => ({ value: v, label: CONDITION_COPY[v]?.label || v }));

const STEPS = [
  { id: 1, label: "Identity", Icon: Car },
  { id: 2, label: "Procurement", Icon: Banknote },
  { id: 3, label: "Pricing", Icon: ClipboardCheck },
  { id: 4, label: "Publish", Icon: Camera },
];

const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const RM = (n) => `RM ${Math.round(n).toLocaleString()}`;

const blankForm = {
  // Identity
  plate_number: "", vin_number: "", brand: "", model: "", variant: "",
  year: "", engine_cc: "", transmission: "Auto", fuel_type: "Petrol",
  colour: "", mileage: "", body_type: "Sedan", condition: "used",
  // Procurement
  purchase_price: "", purchase_date: new Date().toISOString().slice(0, 10),
  purchase_source: "Auction", encumbrance_status: "unknown",
  loan_settlement_amount: "", seller_contact: "",
  // Condition & pricing
  recon_cost: "", condition_grade: "Good", condition_notes: "", appraisal: null,
  b5_done: false, puspakom_b5_date: "",
  asking_price: "", min_price: "", commission_amount: "",
  warranty_months: "",
  // Publish
  images: [], publish: false,
  included_services: [],
};

// Module-level style constants and helper components.
// These MUST live outside AddCarForm — defining components inside a render
// function gives them a new identity every render, causing React to remount
// them on every keystroke (focus lost, one-char-at-a-time bug).
const INP = { width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #EAECF0", fontSize: 14, color: color.ink, background: "#fff", outline: "none", fontFamily: "inherit" };
const LBL = { fontSize: 12, fontWeight: 600, color: color.ink, marginBottom: 6, display: "block" };

const FormCtx = React.createContext(null);

const YEAR_MIN = 1960;
const YEAR_MAX = new Date().getFullYear() + 1;
const MILEAGE_MAX = 2000000;
const CC_MAX = 10000;

// FORM-ERR-1: a flagged field shows WHY under itself in red and carries data-field so the page can slide to it.
// `errors` only holds problems that still exist, so the message goes away the moment the field is fixed.
const BAD_INP = { border: "1px solid #DC2626", boxShadow: "0 0 0 3px rgba(220,38,38,0.15)" };
function Field({ label, required, children, hint, fieldKey }) {
  const { errors } = React.useContext(FormCtx);
  const err = fieldKey ? errors[fieldKey] : null;
  return (
    <div data-field={fieldKey || undefined}>
      <label style={LBL}>{label}{required && <span style={{ color: color.accent }}> *</span>}</label>
      {children}
      {hint && !err && <p style={{ fontSize: 11, color: color.textMuted, marginTop: 4 }}>{hint}</p>}
      {err && <p role="alert" style={{ fontSize: 12, fontWeight: 600, color: "#DC2626", marginTop: 4 }}>{err}</p>}
    </div>
  );
}
function FText({ k, ph, type = "text" }) {
  const { form, setVal, errors } = React.useContext(FormCtx);
  return <DateField style={errors[k] ? { ...INP, ...BAD_INP } : INP} type={type} value={form[k]} placeholder={ph} aria-invalid={errors[k] ? true : undefined} onChange={(e) => setVal(k, e.target.value)} />;
}
function FSelect({ k, options }) {
  const { form, setVal, errors } = React.useContext(FormCtx);
  return <Select style={errors[k] ? { ...INP, ...BAD_INP } : INP} value={form[k]} aria-invalid={errors[k] ? true : undefined} onChange={(e) => setVal(k, e.target.value)}>{options.map((o) => { const { value, label } = typeof o === "object" ? o : { value: o, label: o }; return <option key={value} value={value}>{label}</option>; })}</Select>;
}

// mode: 'marketplace' | 'internal' | undefined
// When provided, the publish choice is locked and the chooser in step 4 is hidden.
// onBack: optional callback — renders a "← Back" button to the left of the progress circles.
// onContinueToCarForm: called with the newly-created listing when mode='marketplace'.
//   Caller should then open CarForm in edit mode on that listing to complete the full listing.
export default function AddCarForm({ onPublished, onStocked, mode, onBack, onContinueToCarForm }) {
  const { profile } = useProfile();
  const dealerId = getDealerIdFromProfile(profile);

  const [form, setForm] = useState(() => ({ ...blankForm, publish: mode === 'marketplace' }));
  const [step, setStep] = useState(1);
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // FORM-ERR-1: fields the person has been told about, a field to slide to after a step change, a problem only
  // the server could see (duplicate plate...), and a "yes, add it anyway" for a plate already in stock.
  const [flagged, setFlagged] = useState({});
  const [serverProblem, setServerProblem] = useState(null); // { key, msg, value }
  const pendingScrollRef = useRef(null);
  const savedListingRef = useRef(null); // the car row a failed save already made, so a retry never makes a second one
  const plateAckRef = useRef("");
  const [uploading, setUploading] = useState(false);
  const [decoded, setDecoded] = useState(false);
  const [decodingVin, setDecodingVin] = useState(false);
  // "hit" | "chassis" | "local" | "unknownChassis" | "miss" | "invalid" | null
  const [vinResult, setVinResult] = useState(null);
  // Decode accepts a full VIN OR a Japanese chassis code. Gating on the VIN
  // alone is what left the button dead for every recon unit.
  const canDecode = isLikelyVin(form.vin_number) || isChassisCode(form.vin_number);
  const [draftBanner, setDraftBanner] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState(null);
  const photosRef = useRef(null);
  const rootRef = useRef(null);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const setVal = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // ── Keyboard: Enter advances to the next field; on the last field of a step
  // it moves to the next step (or submits on the final step). Shift+Enter and
  // textareas keep their default newline behaviour.
  const handleKeyDown = (e) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    const t = e.target;
    if (!t || t.tagName === "TEXTAREA" || t.tagName === "BUTTON") return;
    if (t.tagName !== "INPUT" && t.tagName !== "SELECT") return;
    e.preventDefault();
    const container = rootRef.current;
    if (!container) return;
    const focusables = Array.from(
      container.querySelectorAll("input:not([type=file]):not([data-proxy]), [data-select], [data-datefield], textarea"),
    ).filter((el) => !el.disabled && el.offsetParent !== null);
    const idx = focusables.indexOf(t);
    if (idx > -1 && idx < focusables.length - 1) {
      focusables[idx + 1].focus();
    } else if (step < 4) {
      goNext();
    } else if (!saving) {
      submit();
    }
  };

  // ── VIN / chassis decode ───────────────────────────────────────────────────
  // Three paths, same button (see utils/chassisDecode.js for the full why):
  //   - a Japanese chassis code (FL5-1234567) decodes from the local table, no
  //     network. A recon unit has no 17-char VIN, so gating on isLikelyVin()
  //     alone left this button dead for every one of them.
  //   - a Malaysian-built VIN (Perodua, Proton) skips NHTSA, which is a US
  //     catalogue and has never heard of either.
  //   - anything else 17 characters goes to NHTSA, unchanged.
  // Setting brand + model is enough on its own: the lookupCarSpec effect below
  // fires on that change and fills CC and body type from the local table.
  const handleDecodeVin = async () => {
    setVinResult(null); setError("");
    const raw = String(form.vin_number || "").trim().toUpperCase();

    const chassis = isLikelyVin(raw) ? null : decodeChassis(raw);
    if (chassis) {
      const makeMatch = MAKES.find((m) => m.toLowerCase() === chassis.brand.toLowerCase()) || "Other";
      setForm((f) => ({
        ...f,
        brand: f.brand || makeMatch,
        model: f.model || chassis.model,
      }));
      setVinResult("chassis");
      return;
    }
    if (!isLikelyVin(raw)) { setVinResult(isChassisCode(raw) ? "unknownChassis" : "invalid"); return; }
    if (isMalaysianVin(raw)) { setVinResult("local"); return; }

    setDecodingVin(true);
    const r = await decodeVin(raw);
    setDecodingVin(false);
    if (!r) { setVinResult("miss"); return; }
    const makeMatch = MAKES.find((m) => m.toLowerCase() === (r.make || "").toLowerCase()) || "Other";
    setForm((f) => ({
      ...f,
      brand: f.brand || makeMatch,
      model: f.model || r.model || "",
      year: f.year || (r.year || ""),
      engine_cc: String(f.engine_cc).trim() || (r.cc ? String(r.cc) : ""),
      body_type: r.body && BODY_TYPES.includes(r.body) ? r.body : f.body_type,
    }));
    setVinResult("hit");
  };

  // Local-model spec auto-fill: when make + model are both set, fill engine CC
  // and body type IF the dealer hasn't already typed them.
  useEffect(() => {
    const spec = lookupCarSpec(form.brand, form.model);
    if (!spec) { setDecoded(false); return; }
    setForm((f) => {
      const next = { ...f };
      let changed = false;
      if (!String(f.engine_cc).trim()) { next.engine_cc = String(spec.cc); changed = true; }
      if (BODY_TYPES.includes(spec.body) && f.body_type === "Sedan" && spec.body !== "Sedan") { next.body_type = spec.body; changed = true; }
      return changed ? next : f;
    });
    setDecoded(true);
  }, [form.brand, form.model]); // eslint-disable-line

  // ── Load dealer cost settings (silent auto-applied costs) ──────────────────
  useEffect(() => {
    if (!dealerId) return;
    supabase
      .from("dealer_cost_settings")
      .select("*")
      .eq("dealer_id", dealerId)
      .maybeSingle()
      .then(({ data }) => setSettings(data || {}));
  }, [dealerId]);

  // ── Draft: restore on mount ────────────────────────────────────────────────
  // Only restore when the saved mode matches the current mode (or no mode set),
  // so a 'marketplace' draft never bleeds into an 'internal' session.
  useEffect(() => {
    if (!dealerId) return;
    const d = acfLoadDraft(dealerId);
    if (!d) return;
    if (mode && d.mode && d.mode !== mode) return;
    setForm({ ...blankForm, publish: mode === 'marketplace', ...d.form, publish: mode ? mode === 'marketplace' : d.form.publish });
    setStep(d.step || 1);
    setDraftSavedAt(d.savedAt);
    setDraftBanner(true);
  }, [dealerId]); // eslint-disable-line

  // ── Draft: auto-save on every form/step change ────────────────────────────
  // Guard: don't overwrite a just-loaded draft before the user decides to resume/discard.
  useEffect(() => {
    if (!dealerId || draftBanner) return;
    // Don't persist an untouched blank form
    if (!form.brand && !form.model && !form.plate_number && !form.purchase_price) return;
    acfSaveDraft(dealerId, form, step, mode);
  }, [form, step, dealerId, draftBanner, mode]); // eslint-disable-line

  // Commission fills itself from the DEALER's rule (a manager's own profile has
  // none) and follows the prices until someone types their own figure — any
  // value that isn't the last one written here counts as theirs, so a restored
  // draft keeps it. Same helper as CarForm and the Mark Sold popup.
  const [commissionConfig, setCommissionConfig] = useState(null);
  useEffect(() => {
    if (!dealerId) return;
    supabase.from("profiles").select("commission_config").eq("id", dealerId).maybeSingle()
      .then(({ data }) => setCommissionConfig(data?.commission_config || null));
  }, [dealerId]);
  const suggestedCommission = suggestCommission(commissionConfig, { sell: form.asking_price, cost: form.purchase_price });
  const lastAutoCommission = useRef(null);
  useEffect(() => {
    if (suggestedCommission == null) return;
    const cur = form.commission_amount;
    if (cur !== "" && cur !== lastAutoCommission.current) return;
    const next = String(suggestedCommission);
    lastAutoCommission.current = next;
    if (cur !== next) setVal("commission_amount", next);
  }, [suggestedCommission]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Live cost floor ────────────────────────────────────────────────────────
  const floor = useMemo(() => {
    const s = settings || {};
    const purchase = num(form.purchase_price);
    const recon = num(form.recon_cost);
    const roadTax = estimateRoadTax(form.engine_cc) || 0;
    const runner = num(s.runner_fee);
    const admin = num(s.admin_fee);
    const commission = num(form.commission_amount);
    const transfer = JPJ_GOVT_FEE + PUSPAKOM_B5 + runner;

    // daily holding cost: the same rule as the car's P&L (src/utils/carPnl.js), interest + overhead.
    const dailyHold = holdingPerDay(purchase, s).total;

    const asking = num(form.asking_price);
    const warrantyReserve = num(form.warranty_months) > 0
      ? asking * num(s.warranty_reserve_pct) / 100 : 0;

    const lines = [
      { label: "Purchase price", val: purchase },
      { label: "Recon estimate", val: recon },
      { label: "Transfer (JPJ + B5 + runner)", val: transfer, hint: runner > 0 ? "incl. runner fee from settings" : "govt rate only — set runner fee in settings" },
      { label: "Road tax (est. by CC)", val: roadTax, hint: roadTax ? null : "enter engine CC" },
      { label: "Admin / docs", val: admin, hint: admin > 0 ? "from settings" : null },
      { label: "Commission", val: commission },
    ];
    if (warrantyReserve > 0) lines.push({ label: "Warranty reserve", val: warrantyReserve, hint: "from settings" });

    const total = lines.reduce((a, l) => a + l.val, 0);
    const estGross = asking - total; // holding not yet accrued at intake
    return { lines, total, dailyHold, estGross, asking };
  }, [form, settings]);

  // ── Image upload (reuse car-images bucket) ─────────────────────────────────
  const handlePhotos = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const room = 30 - form.images.length;
    const accepted = files.slice(0, room);
    setUploading(true);
    try {
      const urls = [];
      for (const raw of accepted) {
        // Was uploading the raw camera file; same preset as every car photo.
        const file = await compressListingPhoto(raw);
        const path = `stock/${dealerId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const { error: upErr } = await supabase.storage.from("car-images").upload(path, file, { contentType: file.type || "image/jpeg", cacheControl: '31536000' });
        if (upErr) throw upErr;
        urls.push(supabase.storage.from("car-images").getPublicUrl(path).data.publicUrl);
      }
      setForm((f) => ({ ...f, images: [...f.images, ...urls] }));
    } catch (err) {
      showError("A photo did not upload. " + friendlySaveError(err).message);
    }
    setUploading(false);
    if (photosRef.current) photosRef.current.value = "";
  };
  const removePhoto = (i) => setForm((f) => ({ ...f, images: f.images.filter((_, j) => j !== i) }));

  // ── Included services (buyer-facing) ───────────────────────────────────────
  const addService = () => setForm((f) => ({ ...f, included_services: [...f.included_services, { name: "", category: "service", cost_price: "", selling_price: "" }] }));
  const updService = (i, k, v) => setForm((f) => { const a = [...f.included_services]; a[i] = { ...a[i], [k]: v }; return { ...f, included_services: a }; });
  const rmService = (i) => setForm((f) => ({ ...f, included_services: f.included_services.filter((_, j) => j !== i) }));
  const servicesCost = useMemo(() => form.included_services.reduce((a, s) => a + num(s.cost_price), 0), [form.included_services]);

  // ── Step validation ────────────────────────────────────────────────────────
  // Sane ranges: a typo like year 20200 or mileage -5 was saved as typed.
  const yearBad = form.year !== "" && !(num(form.year) >= YEAR_MIN && num(form.year) <= YEAR_MAX);
  const mileageBad = form.mileage !== "" && !(num(form.mileage) >= 0 && num(form.mileage) <= MILEAGE_MAX);
  const ccBad = form.engine_cc !== "" && !(num(form.engine_cc) >= 0 && num(form.engine_cc) <= CC_MAX);

  // ONE list of what is wrong on a step, each with the words to show. The Continue / Save buttons, the red
  // text under a field and the smooth scroll all read it, so they cannot disagree (FORM-ERR-1).
  const problemsFor = (st) => {
    const out = [];
    const bad = (key, msg) => out.push({ key, step: st, msg });
    const empty = (v) => v === "" || v == null;
    if (st === 1) {
      if (!form.brand) bad("brand", "Choose the make.");
      if (!form.model) bad("model", "Enter the model, for example Civic.");
      if (empty(form.year)) bad("year", "Enter the year.");
      else if (yearBad) bad("year", `The year must be between ${YEAR_MIN} and ${YEAR_MAX}.`);
      if (empty(form.mileage)) bad("mileage", "Enter the mileage in km (0 if it is new).");
      else if (mileageBad) bad("mileage", `Mileage must be between 0 and ${MILEAGE_MAX.toLocaleString()} km.`);
      if (empty(form.engine_cc)) bad("engine_cc", "Enter the engine size in cc (0 for an electric car).");
      else if (ccBad) bad("engine_cc", `Engine size must be between 0 and ${CC_MAX.toLocaleString()} cc.`);
    }
    if (st === 2) {
      if (empty(form.purchase_price)) bad("purchase_price", "Enter what you paid for the car.");
      else if (num(form.purchase_price) < 0) bad("purchase_price", "The purchase price cannot be negative.");
      else if (!(num(form.purchase_price) > 0)) bad("purchase_price", "The purchase price must be more than RM 0.");
      if (!form.purchase_date) bad("purchase_date", "Choose the purchase date.");
      if (!form.purchase_source) bad("purchase_source", "Choose where the car came from.");
      if (!empty(form.loan_settlement_amount) && num(form.loan_settlement_amount) < 0) bad("loan_settlement_amount", "The loan amount cannot be negative.");
    }
    if (st === 3) {
      if (!empty(form.recon_cost) && num(form.recon_cost) < 0) bad("recon_cost", "The recon cost cannot be negative.");
      if (empty(form.asking_price)) bad("asking_price", "Enter the asking price buyers will see.");
      else if (!(num(form.asking_price) > 0)) bad("asking_price", "The asking price must be more than RM 0.");
      if (!empty(form.min_price) && num(form.min_price) < 0) bad("min_price", "The minimum price cannot be negative.");
      else if (num(form.min_price) > 0 && num(form.asking_price) > 0 && num(form.min_price) > num(form.asking_price)) bad("min_price", "The minimum you accept is higher than the asking price.");
      if (!empty(form.commission_amount) && num(form.commission_amount) < 0) bad("commission_amount", "Commission cannot be negative.");
      if (!empty(form.warranty_months) && !(num(form.warranty_months) >= 0 && num(form.warranty_months) <= 120)) bad("warranty_months", "Warranty must be between 0 and 120 months.");
    }
    if (st === 4 && form.publish && form.images.length === 0) {
      bad("photos", "Add at least one photo to publish this car, or choose Your stock only.");
    }
    return out;
  };
  const stepValid = useCallback((st) => problemsFor(st).length === 0, [form]); // eslint-disable-line react-hooks/exhaustive-deps
  const canSubmit = stepValid(1) && stepValid(2) && stepValid(3) && stepValid(4);

  // What shows under each flagged field: only problems that still exist.
  const errors = {};
  if (Object.keys(flagged).length) {
    for (const st of [1, 2, 3, 4]) for (const pr of problemsFor(st)) if (flagged[pr.key]) errors[pr.key] = pr.msg;
  }
  if (serverProblem && String(form[serverProblem.key] ?? "") === serverProblem.value) errors[serverProblem.key] = serverProblem.msg;

  // Words that stay on screen above the buttons (the person is looking at the last button, not the top of the
  // form), then a smooth slide to them.
  const showError = (msg) => { setError(msg); scrollToField(rootRef.current, "form-error", { focus: false }); };
  const STEP_NAME = { 1: "Identity", 2: "Procurement", 3: "Pricing", 4: "Publish" };
  // Mark the problems, move to the first one's step, slide to that field.
  const flagProblems = (list, lead) => {
    if (!list.length) return;
    setFlagged((prev) => { const n = { ...prev }; list.forEach((pr) => { n[pr.key] = true; }); return n; });
    const first = list[0];
    const where = first.step !== step ? ` (step ${first.step}, ${STEP_NAME[first.step]})` : "";
    setError(lead ? `${lead} ${first.msg}${where}` : `${first.msg}${where}`);
    if (first.step !== step) { pendingScrollRef.current = first.key; setStep(first.step); }
    else scrollToField(rootRef.current, first.key);
  };
  useEffect(() => {
    const pending = pendingScrollRef.current;
    if (!pending) return undefined;
    pendingScrollRef.current = null;
    return scrollToField(rootRef.current, pending);
  }, [step]);

  // Continue: say exactly what is wrong on this step, mark the fields, slide to the first one.
  const goNext = () => {
    const probs = problemsFor(step);
    if (probs.length) {
      flagProblems(probs, probs.length > 1 ? `${probs.length} things need fixing before you continue. First:` : "");
      return;
    }
    setError("");
    setStep((st) => st + 1);
  };

  // ── Submit ──────────────────────────────────────────────────────────────────
  // The last button never sits dead any more: pressed with something wrong, it names the problem(s), goes to the
  // first one and marks it. Pressed with a server-side problem (duplicate, no signal...) it says so above itself.
  const submit = async () => {
    if (saving) return;
    if (!dealerId) { showError("Your dealership profile has not loaded yet. Reload the page and try again."); return; }
    const all = [1, 2, 3, 4].flatMap(problemsFor);
    if (all.length) {
      flagProblems(all, all.length > 1 ? `${all.length} things need fixing before this car can be saved. First:` : "");
      return;
    }
    setSaving(true); setError(""); setServerProblem(null);

    // The same car twice: a chassis number already in stock is refused by the database (explained below); a
    // plate already in stock gets ONE warning, and pressing the button again adds it anyway (plates are re-used
    // after a sale or a re-registration, so a hard block would trap a real car).
    try {
      const plate = String(form.plate_number || "").trim().toUpperCase();
      if (plate && plateAckRef.current !== plate && !savedListingRef.current) {
        const { data: rows } = await supabase.from("car_listings").select("brand, model, year")
          .eq("dealer_id", dealerId).eq("plate_number", plate).neq("status", "archived").limit(1);
        const hit = rows?.[0];
        if (hit) {
          plateAckRef.current = plate;
          const msg = `A car with plate ${plate} is already in your stock (${[hit.brand, hit.model, hit.year].filter(Boolean).join(" ")}). If this is a different car, press the button again to add it anyway.`;
          setServerProblem({ key: "plate_number", msg, value: String(form.plate_number ?? "") });
          setSaving(false);
          if (step !== 1) { pendingScrollRef.current = "plate_number"; setStep(1); } else scrollToField(rootRef.current, "plate_number");
          setError(msg);
          return;
        }
      }
    } catch (_) { /* the check is a courtesy; the save below is still safe */ }

    // The seller's name / contact and the loan balance have no column of their own, so they ride in the stock
    // unit's private notes (stock_units is readable by the dealer, accountant and manager only, never salesmen).
    const noteLines = [
      form.condition_notes && String(form.condition_notes).trim(),
      form.seller_contact && String(form.seller_contact).trim() && `Bought from: ${String(form.seller_contact).trim()}`,
      num(form.loan_settlement_amount) > 0 && `Loan to settle before transfer: RM ${Math.round(num(form.loan_settlement_amount)).toLocaleString()}`,
    ].filter(Boolean);
    const stockCostFields = {
      purchase_price: num(form.purchase_price),
      recon_cost: num(form.recon_cost),
      purchase_date: form.purchase_date || null,
      purchase_source: form.purchase_source,
      encumbrance_status: form.encumbrance_status,
      puspakom_b5_date: form.b5_done && form.puspakom_b5_date ? form.puspakom_b5_date : null,
      notes: noteLines.length ? noteLines.join("\n") : null,
      appraisal: form.appraisal
        ? { ...form.appraisal, appraised_at: new Date().toISOString(), appraised_by: dealerId }
        : null,
    };

    try {
      // Listing-first for BOTH paths: insert a car_listings row → trigger
      // auto-creates the linked stock_unit → patch costs. Marketplace cars use
      // status 'available'; internal-only cars use 'unpublished' (kept private by
      // the public_car_listings view, excluded from the listing cap + Telegram).
      // This way internal stock is still visible/manageable in the Listings tab
      // and can be published later with a single status flip.
      const listingRow = {
        brand: form.brand, model: form.model, variant: form.variant || null,
        year: num(form.year), engine_cc: num(form.engine_cc) || null,
        transmission: form.transmission, fuel_type: form.fuel_type,
        body_type: form.body_type, colour: form.colour || null,
        mileage: num(form.mileage), plate_number: form.plate_number || null,
        vin_number: form.vin_number || null, is_recon: form.condition === "recon",
        condition: form.condition,
        ...(DB_LISTING_RULES ? { condition_grade: form.condition_grade } : {}),
        selling_price: num(form.asking_price) > 0 ? num(form.asking_price) : null,
        base_price: num(form.purchase_price),
        purchase_price: num(form.purchase_price),
        recon_cost: num(form.recon_cost),
        commission_amount: num(form.commission_amount),
        warranty_months: num(form.warranty_months) || null,
        included_services: form.included_services,
        included_services_cost: servicesCost,
        images: form.images,
        // marketplace path always starts as unpublished; CarForm continuation publishes it
        status: mode === 'marketplace' ? "unpublished" : (form.publish ? "available" : "unpublished"),
      };
      // A retry after a failed second step UPDATES the car the first press already made. Inserting again made a
      // second copy of the same car every time the costs failed to save.
      let listing;
      if (savedListingRef.current) {
        const { data, error: uErr } = await supabase.from("car_listings").update(listingRow)
          .eq("id", savedListingRef.current.id).select().single();
        if (uErr) throw uErr;
        listing = data;
      } else {
        const { data, error: lErr } = await supabase.from("car_listings")
          .insert({ dealer_id: dealerId, ...listingRow }).select().single();
        if (lErr) throw lErr;
        listing = data;
        savedListingRef.current = { id: listing.id };
      }

      // Patch the auto-created stock unit with management/cost fields
      const { data: patched, error: sErr } = await supabase
        .from("stock_units")
        .update(stockCostFields)
        .eq("listing_id", listing.id)
        .select("id");
      if (sErr) throw sErr;
      // RLS refuses as "0 rows, no error": the car exists but its costs were not saved. Say so.
      if (!patched || patched.length === 0) {
        throw new Error("The car was added but its costs were not saved (no stock record found). Press the button again to retry.");
      }

      savedListingRef.current = null;
      plateAckRef.current = "";
      acfClearDraft(dealerId);
      if (mode === 'marketplace') onContinueToCarForm?.(listing);
      else if (form.publish) onPublished?.(listing);
      else onStocked?.();
    } catch (err) {
      let msg;
      if (isChassisDupError(err)) {
        msg = chassisDupMessage(err);
        setServerProblem({ key: "vin_number", msg, value: String(form.vin_number ?? "") });
        if (step !== 1) { pendingScrollRef.current = "vin_number"; setStep(1); } else scrollToField(rootRef.current, "vin_number");
        setError(msg);
      } else {
        const f = friendlySaveError(err);
        msg = f.detail && /costs were not saved/.test(f.detail) ? f.detail : f.message + (f.detail ? ` (${f.detail})` : "");
        if (/costs were not saved/.test(String(err?.message))) msg = String(err.message);
        else if (savedListingRef.current) msg += " The car itself was saved. Pressing the button again finishes it without making a second copy.";
        if (f.fieldKey && form[f.fieldKey] !== undefined) {
          setServerProblem({ key: f.fieldKey, msg: f.message, value: String(form[f.fieldKey] ?? "") });
        }
        showError(msg);
      }
      setSaving(false);
    }
  };

  return (
    <FormCtx.Provider value={{ form, setVal, errors }}>
    <div ref={rootRef} onKeyDown={handleKeyDown} style={{ fontFamily: "system-ui,sans-serif" }}>
      {/* Header: Back button (left) + circle progress strip (right) */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 24 }}>
        {onBack && (
          <button onClick={onBack} style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13, fontWeight: 600, color: "#6b7280", background: "none", border: "none", cursor: "pointer", padding: 0, flexShrink: 0 }}>
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
        )}
        <div style={{ flex: 1, display: "flex", alignItems: "flex-end" }}>
          {STEPS.map((s, i) => {
            const done = s.id < step;
            const active = s.id === step;
            return (
              <React.Fragment key={s.id}>
                {i > 0 && <div style={{ flex: 1, height: 2, background: done ? color.accent : "#e5e7eb", margin: "0 3px 11px", minWidth: 6 }} />}
                <button onClick={() => done && setStep(s.id)}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, background: "none", border: "none", padding: 0, cursor: done ? "pointer" : "default" }}>
                  <div style={{
                    width: 24, height: 24, borderRadius: "50%", flexShrink: 0, display: "flex",
                    alignItems: "center", justifyContent: "center",
                    background: active ? color.accent : done ? color.accent : "#fff",
                    border: `2px solid ${active || done ? color.accent : "#d1d5db"}`,
                  }}>
                    {done ? <Check className="w-3 h-3" style={{ color: "#fff" }} /> : <span style={{ fontSize: 9, fontWeight: 800, color: active ? "#fff" : "#9ca3af" }}>{s.id}</span>}
                  </div>
                  <span style={{ fontSize: 9, fontWeight: 600, color: active ? color.accent : done ? "#374151" : "#9ca3af", whiteSpace: "nowrap" }}>{s.label}</span>
                </button>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {draftBanner && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 10, background: "#fffbeb", border: "1px solid #fde68a", marginBottom: 16, flexWrap: "wrap" }}>
          <Info className="w-4 h-4" style={{ color: "#d97706", flexShrink: 0 }} />
          <span style={{ fontSize: 13, color: "#92400e", flex: 1 }}>
            Draft saved {draftSavedAt ? new Date(draftSavedAt).toLocaleString('en-MY', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''} — resume where you left off?
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => setDraftBanner(false)}
              style={{ padding: "5px 12px", borderRadius: 6, border: "none", background: "#d97706", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
              Resume
            </button>
            <button onClick={() => { acfClearDraft(dealerId); setForm({ ...blankForm, publish: mode === 'marketplace' }); setStep(1); setDraftBanner(false); setFlagged({}); setServerProblem(null); setError(''); savedListingRef.current = null; plateAckRef.current = ''; }}
              style={{ padding: "5px 12px", borderRadius: 6, border: "1px solid #fde68a", background: "#fff", color: "#92400e", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
              Start fresh
            </button>
          </div>
        </div>
      )}


      {/* ── Step 1: Identity ── */}
      {step === 1 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 16 }}>
          <Field fieldKey="plate_number" label="Plate number" hint="Primary identifier"><FText k="plate_number" ph="WXY 1234" /></Field>
          <div style={{ gridColumn: "1 / -1" }} data-field="vin_number">
            <label style={LBL}>VIN / chassis</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input style={{ ...INP, ...(errors.vin_number ? BAD_INP : null), flex: 1, textTransform: "uppercase" }} value={form.vin_number}
                placeholder="17-char VIN or Japanese chassis code (FL5-1234567)"
                onChange={(e) => { setVal("vin_number", e.target.value); setVinResult(null); }} />
              <button type="button" onClick={handleDecodeVin}
                disabled={decodingVin || !canDecode}
                style={{ padding: "0 16px", borderRadius: 8, border: "none", whiteSpace: "nowrap",
                  background: canDecode && !decodingVin ? color.accent : "#FCA5A5",
                  color: "#fff", fontSize: 13, fontWeight: 700, cursor: canDecode && !decodingVin ? "pointer" : "default" }}>
                {decodingVin ? "Decoding…" : "Decode"}
              </button>
            </div>
            {vinResult === "hit" && <p style={{ fontSize: 11, color: "#059669", marginTop: 4, display: "flex", alignItems: "center", gap: 4 }}><Check className="w-3 h-3" /> Decoded — review the fields below and edit if needed.</p>}
            {vinResult === "chassis" && <p style={{ fontSize: 11, color: "#059669", marginTop: 4, display: "flex", alignItems: "center", gap: 4 }}><Check className="w-3 h-3" /> Japanese chassis code recognised — make and model set, CC filled below. Check the year.</p>}
            {vinResult === "local" && <p style={{ fontSize: 11, color: "#B45309", marginTop: 4 }}>Malaysian-built VIN. Pick make + model below — we will auto-fill CC from our own spec table.</p>}
            {vinResult === "unknownChassis" && <p style={{ fontSize: 11, color: "#B45309", marginTop: 4 }}>That chassis code is not in our table yet. Pick make + model below — we will auto-fill CC.</p>}
            {vinResult === "miss" && <p style={{ fontSize: 11, color: "#B45309", marginTop: 4 }}>No match (NHTSA only covers US-market cars). Pick make + model below — we will auto-fill CC.</p>}
            {vinResult === "invalid" && <p style={{ fontSize: 11, color: color.textMuted, marginTop: 4 }}>Enter a 17-character VIN or a Japanese chassis code. Leave blank if unknown.</p>}
            {errors.vin_number && <p role="alert" style={{ fontSize: 12, fontWeight: 600, color: "#DC2626", marginTop: 4 }}>{errors.vin_number}</p>}
          </div>
          <Field fieldKey="brand" label="Make" required><FSelect k="brand" options={["", ...MAKES]} /></Field>
          <Field fieldKey="model" label="Model" required><FText k="model" ph="Civic" /></Field>
          <Field label="Variant"><FText k="variant" ph="1.5 TC-P" /></Field>
          <Field fieldKey="year" label="Year" required hint={yearBad ? `Between ${YEAR_MIN} and ${YEAR_MAX}` : null}><FText k="year" ph="2020" type="number" /></Field>
          <Field fieldKey="engine_cc" label="Engine CC" required hint={ccBad ? `0 to ${CC_MAX.toLocaleString()} cc` : decoded ? "Auto-filled from model — edit if needed" : "Used to estimate road tax"}><FText k="engine_cc" ph="1498" type="number" /></Field>
          <Field label="Transmission"><FSelect k="transmission" options={TRANSMISSIONS} /></Field>
          <Field label="Fuel"><FSelect k="fuel_type" options={FUEL_TYPES} /></Field>
          <Field label="Colour"><FText k="colour" ph="White" /></Field>
          <Field fieldKey="mileage" label="Mileage (km)" required hint={mileageBad ? `0 to ${MILEAGE_MAX.toLocaleString()} km` : null}><FText k="mileage" ph="45000" type="number" /></Field>
          <Field label="Body type"><FSelect k="body_type" options={BODY_TYPES} /></Field>
          <Field label="Used, recon or new"><FSelect k="condition" options={CONDITION_CHOICES} /></Field>
        </div>
      )}

      {/* ── Step 2: Procurement ── */}
      {step === 2 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 16 }}>
          <Field fieldKey="purchase_price" label="Purchase price (RM)" required hint="Your acquisition cost"><FText k="purchase_price" ph="45000" type="number" /></Field>
          <Field fieldKey="purchase_date" label="Purchase date" required><FText k="purchase_date" type="date" /></Field>
          <Field fieldKey="purchase_source" label="Source" required><FSelect k="purchase_source" options={SOURCES} /></Field>
          <Field label="Encumbrance" required hint="Gates the handover workflow">
            <Select style={INP} value={form.encumbrance_status} onChange={(e) => setVal("encumbrance_status", e.target.value)}>
              <option value="clear">Clear — no loan</option>
              <option value="under_hp">Under HP — loan outstanding</option>
              <option value="unknown">Unknown — to verify</option>
            </Select>
          </Field>
          {form.encumbrance_status === "under_hp" && (
            <Field fieldKey="loan_settlement_amount" label="Loan settlement amount (RM)" hint="Outstanding to settle before transfer. Saved in the private stock notes"><FText k="loan_settlement_amount" ph="32000" type="number" /></Field>
          )}
          <Field fieldKey="seller_contact" label="Seller name / contact" hint="Saved in the private stock notes (your team only, never shown to buyers)"><FText k="seller_contact" ph="optional reference" /></Field>
        </div>
      )}

      {/* ── Step 3: Condition & Pricing ── */}
      {step === 3 && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, alignItems: "start" }} className="addcar-pricing">
          <div style={{ display: "grid", gap: 16 }}>
            <Field fieldKey="recon_cost" label="Recon estimate (RM)" required hint={form.appraisal ? `Appraisal: ${summarizeAppraisal(form.appraisal)} — set recon accordingly` : "Refine later via recon job cards"}><FText k="recon_cost" ph="2500" type="number" /></Field>
            {DB_LISTING_RULES && <Field label="Condition grade"><FSelect k="condition_grade" options={CONDITION_GRADES} /></Field>}
            <Field label="Condition notes">
              <textarea style={{ ...INP, minHeight: 64, resize: "vertical" }} value={form.condition_notes}
                placeholder="Front bumper scratch, needs respray…" onChange={(e) => setVal("condition_notes", e.target.value)} />
            </Field>
            <AppraisalChecklist value={form.appraisal} onChange={(v) => setVal("appraisal", v)} />
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" id="b5done" checked={form.b5_done} onChange={(e) => setVal("b5_done", e.target.checked)} />
              <label htmlFor="b5done" style={{ fontSize: 13, color: color.ink }}>Puspakom B5 already done</label>
            </div>
            {form.b5_done && <Field label="B5 date"><FText k="puspakom_b5_date" type="date" /></Field>}
            <Field fieldKey="asking_price" label="Asking price (RM)" required><FText k="asking_price" ph="55000" type="number" /></Field>
            <Field fieldKey="min_price" label="Min acceptable (RM)" hint="Private floor — never shown to buyers"><FText k="min_price" ph="52000" type="number" /></Field>
            <Field fieldKey="commission_amount" label="Commission (RM)" hint={suggestedCommission == null
              ? "Filled from your commission rule once the prices are in. Editable."
              : form.commission_amount === String(suggestedCommission)
                ? `Filled from your rule (${describeCommissionRule(commissionConfig)}). Editable.`
                : `Your rule gives RM ${suggestedCommission.toLocaleString()} (${describeCommissionRule(commissionConfig)}).`}><FText k="commission_amount" ph="0" type="number" /></Field>
            <Field fieldKey="warranty_months" label="Warranty offered (months)" hint="Triggers warranty reserve if set in settings"><FText k="warranty_months" ph="6" type="number" /></Field>
          </div>

          {/* Live cost floor */}
          <div style={{ background: "#F7F8FA", border: "1px solid #EAECF0", borderRadius: 12, padding: 18, position: "sticky", top: 12 }}>
            <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: color.textMuted, marginBottom: 14 }}>Live cost floor</p>
            {floor.lines.map((l) => (
              <div key={l.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <span style={{ fontSize: 12, color: color.ink }}>{l.label}</span>
                  {l.hint && <span style={{ display: "block", fontSize: 10, color: color.textMuted }}>{l.hint}</span>}
                </div>
                <span style={{ fontSize: 12, fontWeight: 600, color: color.ink, whiteSpace: "nowrap", marginLeft: 8 }}>{RM(l.val)}</span>
              </div>
            ))}
            <div style={{ borderTop: "1px solid #EAECF0", margin: "10px 0", paddingTop: 10, display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: color.ink }}>Cost floor</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: color.ink }}>{RM(floor.total)}</span>
            </div>
            {floor.dailyHold > 0 && (
              <p style={{ fontSize: 11, color: color.textMuted, marginBottom: 10, display: "flex", alignItems: "center", gap: 4 }}>
                <Info className="w-3 h-3" /> Holding: {RM(floor.dailyHold)}/day accrues from today
              </p>
            )}
            <div style={{ background: "#fff", borderRadius: 8, padding: "12px 14px", border: `1px solid ${floor.estGross < 0 ? "#FECACA" : floor.estGross < floor.total * 0.08 ? "#FDE68A" : "#BBF7D0"}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span style={{ fontSize: 12, color: color.textMuted }}>Asking</span>
                <span style={{ fontSize: 12, fontWeight: 600, color: color.ink }}>{RM(floor.asking)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: color.ink }}>Est. gross</span>
                <span style={{ fontSize: 15, fontWeight: 800, color: floor.estGross < 0 ? color.accent : floor.estGross < floor.total * 0.08 ? "#B45309" : "#059669" }}>{RM(floor.estGross)}</span>
              </div>
            </div>
            {num(form.min_price) > 0 && num(form.min_price) < floor.total && (
              <p style={{ fontSize: 11, color: color.accent, marginTop: 8, display: "flex", alignItems: "center", gap: 4 }}>
                <AlertTriangle className="w-3 h-3" /> Min price is below cost floor — you would lose money at floor.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── Step 4: Photos & Publish ── */}
      {step === 4 && (
        <div style={{ display: "grid", gap: 20 }}>
          {!mode && (
          <div>
            <label style={LBL}>Where should this car go?</label>
            <div className="addcar-publish" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {/* Left — internal only */}
              <button type="button" onClick={() => setVal("publish", false)}
                style={{
                  textAlign: "left", display: "flex", flexDirection: "column", gap: 6, cursor: "pointer",
                  padding: 16, borderRadius: 12,
                  border: `2px solid ${!form.publish ? color.ink : "#EAECF0"}`,
                  background: !form.publish ? "#F7F8FA" : "#fff",
                }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Lock className="w-5 h-5" style={{ color: !form.publish ? color.ink : color.textMuted, flexShrink: 0 }} />
                  <span style={{ fontSize: 14, fontWeight: 700, color: color.ink }}>System only</span>
                  {!form.publish && <Check className="w-4 h-4" style={{ marginLeft: "auto", color: color.ink, flexShrink: 0 }} />}
                </div>
                <p style={{ fontSize: 12, color: color.textMuted, lineHeight: 1.5 }}>Goes to your stock only. Visible to your team, tracked in P&L. You can publish it anytime later.</p>
              </button>
              {/* Right — marketplace */}
              <button type="button" onClick={() => setVal("publish", true)}
                style={{
                  textAlign: "left", display: "flex", flexDirection: "column", gap: 6, cursor: "pointer",
                  padding: 16, borderRadius: 12,
                  border: `2px solid ${form.publish ? color.accent : "#EAECF0"}`,
                  background: form.publish ? "#FEF2F2" : "#fff",
                }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Globe className="w-5 h-5" style={{ color: form.publish ? color.accent : color.textMuted, flexShrink: 0 }} />
                  <span style={{ fontSize: 14, fontWeight: 700, color: color.ink }}>Marketplace</span>
                  {form.publish && <Check className="w-4 h-4" style={{ marginLeft: "auto", color: color.accent, flexShrink: 0 }} />}
                </div>
                <p style={{ fontSize: 12, color: color.textMuted, lineHeight: 1.5 }}>Goes live on your storefront + drevo.my for buyers, and is also kept in your stock. Photos required.</p>
              </button>
            </div>
          </div>
          )}

          <div data-field="photos">
            <label style={LBL}>Photos {form.publish && <span style={{ color: color.accent }}>* (min 1 to publish)</span>}</label>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {form.images.map((url, i) => (
                <div key={i} style={{ position: "relative", width: 92, height: 70, borderRadius: 8, overflow: "hidden", border: "1px solid #EAECF0" }}>
                  <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  <button onClick={() => removePhoto(i)} style={{ position: "absolute", top: 2, right: 2, width: 18, height: 18, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.6)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><X className="w-3 h-3" /></button>
                </div>
              ))}
              <button onClick={() => photosRef.current?.click()} disabled={uploading}
                style={{ width: 92, height: 70, borderRadius: 8, border: "1px dashed #D1D5DB", background: "#F7F8FA", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, color: color.textMuted }}>
                <Upload className="w-4 h-4" />
                <span style={{ fontSize: 10 }}>{uploading ? "Uploading…" : "Add"}</span>
              </button>
              <input ref={photosRef} type="file" accept="image/*" multiple hidden onChange={handlePhotos} />
            </div>
            {errors.photos && <p role="alert" style={{ fontSize: 12, fontWeight: 600, color: "#DC2626", marginTop: 6 }}>{errors.photos}</p>}
          </div>

          {/* "Original / was price" removed — see CarForm.jsx. A seller-typed
              anchor price is not a price the car was ever listed at. It is now
              recorded only when a dealer really drops a price
              (PriceEditModal, DashboardPage.jsx:2654). */}

          {/* Included services */}
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <label style={LBL}>Included services (buyer-facing)</label>
              <button onClick={addService} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 600, color: color.accent, background: "none", border: "none", cursor: "pointer" }}><Plus className="w-3 h-3" /> Add</button>
            </div>
            {form.included_services.map((s, i) => (
              <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 110px 110px 30px", gap: 8, marginBottom: 8, alignItems: "center" }}>
                <input style={INP} placeholder="e.g. Tint, PPF, 1yr warranty" value={s.name} onChange={(e) => updService(i, "name", e.target.value)} />
                <input style={INP} type="number" placeholder="cost" value={s.cost_price} onChange={(e) => updService(i, "cost_price", e.target.value)} />
                <input style={INP} type="number" placeholder="price" value={s.selling_price} onChange={(e) => updService(i, "selling_price", e.target.value)} />
                <button onClick={() => rmService(i)} style={{ border: "none", background: "none", cursor: "pointer", color: color.textMuted }}><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* The message sits right above the buttons: that is where the person is looking when it fails. */}
      {error && (
        <div data-field="form-error" role="alert" style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "10px 12px", borderRadius: 8, background: "#FEF2F2", border: "1px solid #FECACA", marginTop: 24 }}>
          <AlertTriangle className="w-4 h-4" style={{ color: color.accent, flexShrink: 0, marginTop: 2 }} />
          <span style={{ fontSize: 13, color: "#991B1B", lineHeight: 1.45 }}>{error}</span>
        </div>
      )}
      {/* ── Nav buttons ── */}
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: error ? 12 : 28, gap: 12 }}>
        <button onClick={() => setStep((s) => Math.max(1, s - 1))} disabled={step === 1}
          style={{ display: "flex", alignItems: "center", gap: 6, padding: "11px 18px", borderRadius: 8, border: "1px solid #EAECF0", background: "#fff", color: step === 1 ? "#D1D5DB" : color.ink, fontSize: 14, fontWeight: 600, cursor: step === 1 ? "default" : "pointer" }}>
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        {step < 4 ? (
          <button onClick={goNext}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "11px 22px", borderRadius: 8, border: "none", background: stepValid(step) ? color.accent : "#F87171", color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
            Continue <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button onClick={submit} disabled={saving}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "11px 24px", borderRadius: 8, border: "none", background: saving ? "#FCA5A5" : canSubmit ? color.accent : "#F87171", color: "#fff", fontSize: 14, fontWeight: 700, cursor: saving ? "default" : "pointer" }}>
            {saving ? "Saving…" : mode === 'marketplace' ? "Save & Continue →" : form.publish ? "Add & Publish" : "Add to Inventory"} {!saving && mode !== 'marketplace' && <Check className="w-4 h-4" />}
          </button>
        )}
      </div>

      <style>{`@media(max-width:760px){.addcar-pricing{grid-template-columns:1fr!important;}}@media(max-width:520px){.addcar-publish{grid-template-columns:1fr!important;}}`}</style>
    </div>
    </FormCtx.Provider>
  );
}
