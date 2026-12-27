import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, X, Check, Camera, Delete } from "lucide-react";
import { useModalHistory } from "../../hooks/useModalHistory";
import { CAR_DATA } from "../../data/carData";
import { lookupFullSpec, specYearRange } from "../../utils/carSpecs";
import DamageMap from "../DamageMap";
import ShotGuide, { StandMap, standPoint } from "./ShotGuide";
import { shotFileName } from "../../utils/photoTags";
import { useCamera } from "./useCamera";
import {
  CHAPTERS, SHOTS, planFor, emptyState, shotDone, shotState, requiredLeft, canFinish, chapterProgress, nextShot,
  buildResult, toDraft, cleanPlate, plateOk, plateLooksUsual, vinOk, shotUrls,
} from "../../utils/shotPlan";
import { TYRE_POSITIONS, TYRE_BRANDS, normalizeSize, sizeProblem, parseDot, ageLabel } from "../../utils/tyres";
import Select from '../popups/Select';

// SHOOT-1: the guided photo flow. A full-screen walk round the car: each shot is Required (cannot be
// skipped) or Optional (Skip). A shot that shows a fact (plate, VIN, odometer, tyre) asks for that fact
// on the next screen, so the form is half filled when the photos are done. It owns NO form state: it
// hands the finished result to CarForm through `onDone`. Rules + counts: src/utils/shotPlan.js.
// Words: `shoot.*` in src/i18n/locales/{en,ms}.json.
//
// Photos upload the moment they are taken (`uploadPhoto`), so a dropped signal loses at most the one
// in flight. A plate or VIN photo is read by the seller and discarded: it is never uploaded.
// The draft (URLs + typed facts, never pictures) is kept on the device for DRAFT_TTL.

const DRAFT_TTL = 3 * 86400000;
const draftKey = (uid) => `shoot_draft_${uid}`;
const POPULAR = ["Proton", "Perodua", "Toyota", "Honda", "Mazda", "Nissan", "BMW", "Mercedes-Benz"];
const ALL_BRANDS = Object.keys(CAR_DATA).sort();
const DATA_KINDS = ["plate", "vin", "odo", "tyre"];
const SHOTS_BY_ID = Object.fromEntries(SHOTS.map((x) => [x.id, x]));

const btn = "w-full rounded-xl py-3 text-center font-semibold text-sm transition-colors";
const btnRed = `${btn} bg-red-600 text-white active:bg-red-700`;
const btnOff = `${btn} bg-neutral-800 text-neutral-500`;
const btnGrey = `${btn} bg-neutral-800 text-white active:bg-neutral-700`;
const field = "w-full rounded-xl bg-neutral-800 px-3.5 py-3 text-base text-white placeholder-neutral-500 outline-none focus:ring-2 focus:ring-white/40";
const lbl = "text-[11px] font-semibold uppercase tracking-wider text-neutral-400";

function Chip({ on, onClick, children }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-lg px-3 py-2 text-sm font-medium ${on ? "bg-white text-black" : "bg-neutral-800 text-white"}`}>
      {children}
    </button>
  );
}

function Badge({ required, tr }) {
  return required
    ? <span className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-red-600 text-white">{tr("required")}</span>
    : <span className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-neutral-700 text-neutral-200">{tr("optional")}</span>;
}

function Keypad({ value, onChange }) {
  const press = (k) => {
    const d = String(value || "").replace(/\D/g, "");
    if (k === "back") return onChange(d.slice(0, -1));
    onChange((d + k).slice(0, 6));
  };
  return (
    <div className="grid grid-cols-3 gap-2">
      {["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "back"].map((k) => (
        <button key={k} type="button" onClick={() => press(k)} aria-label={k === "back" ? "Delete" : k}
          className="rounded-xl bg-neutral-800 py-3.5 text-xl font-medium text-white active:bg-neutral-700 flex items-center justify-center">
          {k === "back" ? <Delete size={22} /> : k}
        </button>
      ))}
    </div>
  );
}

function Pick({ label, value, onPick, popular, all, moreLabel }) {
  const shown = popular.filter((p) => all.includes(p));
  return (
    <div className="space-y-2">
      <div className={lbl}>{label}</div>
      <div className="flex flex-wrap gap-2">
        {shown.map((b) => <Chip key={b} on={value === b} onClick={() => onPick(b)}>{b}</Chip>)}
      </div>
      <Select value={shown.includes(value) ? "" : value} onChange={(e) => e.target.value && onPick(e.target.value)} className={field} aria-label={label}>
        <option value="">{moreLabel}</option>
        {all.filter((b) => !shown.includes(b)).map((b) => <option key={b} value={b}>{b}</option>)}
      </Select>
    </div>
  );
}

// EDIT MODE (SHOOT-EDIT, owner 2026-12-03): `seed` = a state built from the form (shotPlan.js
// seedFromForm). It opens on the list (or straight on `startAt`), a tap on a shot retakes it, a tap on a
// plate / mileage / tyre fixes what was typed, and Save hands back `{ edit: true, shotUrls, newFlaws }`
// for CarForm to swap in place. No draft is read or written, and missing required shots never block a
// save: the form has its own photo minimum.
export default function ShootFlow({ uid, defaults, onClose, onDone, uploadPhoto, dbTyres, seed, startAt }) {
  const editing = !!seed;
  const { t } = useTranslation();
  const tr = (k, o) => t(`shoot.${k}`, o);
  useModalHistory(true, onClose);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const [st, setSt] = useState(() => seed || emptyState("quick", defaults?.brand || "", defaults?.model || "", defaults?.year || ""));
  const stRef = useRef(st);
  const commit = (fn) => { const n = fn(stRef.current); stRef.current = n; setSt(n); return n; };
  // Edit mode opens on the list, or on the shot the seller tapped "Retake" on in the form.
  const startShot = editing && startAt ? SHOTS_BY_ID[startAt] : null;
  const [screen, setScreen] = useState(() => {
    if (!editing) return "start";
    if (!startShot) return "plan";
    const r = seed.shots[startShot.id] || {};
    return DATA_KINDS.includes(startShot.kind) && (r.taken || r.factOnly) ? "fact" : "shot";
  }); // start | plan | shot | fact | flaw | flawmark | review
  const [curId, setCurId] = useState(startShot?.id || null);
  const [up, setUp] = useState({}); // upload state per key: "up" | "err"
  const [flash, setFlash] = useState(false);
  const [flawDraft, setFlawDraft] = useState(null); // { id, thumb }
  const blobs = useRef({});
  const thumbs = useRef({});
  const tokens = useRef({});
  const fileRef = useRef(null);

  const plan = useMemo(() => planFor(st.tier, { tyres: dbTyres }), [st.tier, dbTyres]);
  const cur = plan.find((x) => x.id === curId) || null;
  // Stays on from the plan to the last shot (data screens included) so a tyre or plate does not restart it.
  const cam = useCamera(["plan", "shot", "fact", "flaw", "flawmark"].includes(screen));

  // ---- draft ------------------------------------------------------------
  const [draft, setDraft] = useState(() => {
    if (editing) return null;
    try {
      const d = JSON.parse(localStorage.getItem(draftKey(uid)) || "null");
      if (d && d.state && Date.now() - d.savedAt < DRAFT_TTL && Object.keys(d.state.shots || {}).length) return d;
    } catch (_) { /* no storage: no draft */ }
    return null;
  });
  useEffect(() => {
    if (editing || (screen === "start" && !Object.keys(st.shots).length)) return;
    try { localStorage.setItem(draftKey(uid), JSON.stringify(toDraft(st))); } catch (_) { /* full or blocked */ }
  }, [st, screen, uid]);
  useEffect(() => () => Object.values(thumbs.current).forEach((u) => URL.revokeObjectURL(u)), []);

  // ---- state helpers ----------------------------------------------------
  const patchShot = (id, p) => commit((s) => ({ ...s, shots: { ...s.shots, [id]: { ...s.shots[id], ...p } } }));
  const patchF = (p) => commit((s) => ({ ...s, f: { ...s.f, ...p } }));
  const patchTyre = (pos, p) => commit((s) => ({ ...s, f: { ...s.f, tyres: { ...s.f.tyres, [pos]: { ...(s.f.tyres?.[pos] || {}), ...p } } } }));

  const startUpload = (key, file, onUrl) => {
    const token = (tokens.current[key] = (tokens.current[key] || 0) + 1);
    setUp((u) => ({ ...u, [key]: "up" }));
    // The shot id rides in the file name (photoTags.js), so the car page can group the gallery.
    const named = new File([file], shotFileName(key), { type: file.type || "image/jpeg" });
    uploadPhoto(named).then((url) => {
      if (tokens.current[key] !== token) return; // a retake replaced it
      onUrl(url);
      setUp((u) => { const n = { ...u }; delete n[key]; return n; });
    }).catch(() => {
      if (tokens.current[key] === token) setUp((u) => ({ ...u, [key]: "err" }));
    });
  };

  const openShot = (id) => {
    const shot = plan.find((x) => x.id === id);
    if (!shot) return;
    const r = stRef.current.shots[id] || {};
    setCurId(id);
    setScreen(DATA_KINDS.includes(shot.kind) && (r.taken || r.factOnly) ? "fact" : "shot");
  };
  const goNext = (fromId) => {
    if (editing) { setScreen("plan"); return; } // a fix is one shot: back to the list, never a walk
    const nx = nextShot(plan, stRef.current, fromId);
    if (nx) openShot(nx.id); else setScreen("review");
  };

  const onCaptured = (file) => {
    if (!file) return;
    if (screen === "flaw") {
      const id = `flaw_${Date.now()}`;
      blobs.current[id] = file;
      thumbs.current[id] = URL.createObjectURL(file);
      commit((s) => ({ ...s, flaws: [...s.flaws, { id, url: "" }] }));
      startUpload(id, file, (url) => commit((s) => ({ ...s, flaws: s.flaws.map((f) => (f.id === id ? { ...f, url } : f)) })));
      setFlawDraft({ id });
      setScreen("flawmark");
      return;
    }
    if (!cur) return;
    if (thumbs.current[cur.id]) URL.revokeObjectURL(thumbs.current[cur.id]);
    blobs.current[cur.id] = file;
    thumbs.current[cur.id] = URL.createObjectURL(file);
    patchShot(cur.id, { taken: true, skipped: false, url: cur.public ? "" : undefined });
    // A plate or VIN photo is read and discarded: only public photos are ever uploaded.
    if (cur.public) startUpload(cur.id, file, (url) => patchShot(cur.id, { url }));
    if (cur.kind === "photo") {
      setFlash(true);
      setTimeout(() => setFlash(false), 700);
      goNext(cur.id);
    } else {
      setScreen("fact");
    }
  };
  // One tap = one photo: a second tap while the first is still being grabbed is ignored, or it would
  // land on the NEXT angle before the seller has moved.
  const busy = useRef(false);
  const [snapping, setSnapping] = useState(false);
  const [notReady, setNotReady] = useState(false);
  const shutter = async () => {
    if (busy.current) return;
    if (cam.err) { fileRef.current?.click(); return; }
    busy.current = true;
    setSnapping(true);
    try {
      const f = await cam.capture(true);
      if (!f) { setNotReady(true); setTimeout(() => setNotReady(false), 2500); }
      onCaptured(f);
    } finally {
      setSnapping(false);
      setTimeout(() => { busy.current = false; }, 150);
    }
  };
  const onNativeFile = (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onCaptured(f); };
  const skip = () => { patchShot(cur.id, { skipped: true }); goNext(cur.id); };
  // Editing keeps the old photo until the new one is taken, so backing out of the camera loses nothing.
  const retake = () => { if (editing) { setScreen("shot"); return; } patchShot(cur.id, { taken: false, url: undefined, factOnly: false }); setScreen("shot"); };

  const inflight = Object.values(up).filter((v) => v === "up").length;
  const failed = Object.entries(up).filter(([, v]) => v === "err").map(([k]) => k);
  const retryUploads = () => failed.forEach((key) => {
    const file = blobs.current[key];
    if (!file) return;
    if (key.startsWith("flaw_")) startUpload(key, file, (url) => commit((s) => ({ ...s, flaws: s.flaws.map((f) => (f.id === key ? { ...f, url } : f)) })));
    else startUpload(key, file, (url) => patchShot(key, { url }));
  });
  const left = requiredLeft(plan, st);
  const finish = () => {
    if (inflight || failed.length) return;
    if (editing) {
      onDone({ ...buildResult(plan, stRef.current), edit: true, shotUrls: shotUrls(plan, stRef.current), newFlaws: stRef.current.flaws.map((f) => f.url).filter(Boolean) });
      return;
    }
    if (!canFinish(plan, stRef.current)) return;
    const res = buildResult(plan, stRef.current);
    try { localStorage.removeItem(draftKey(uid)); } catch (_) { /* ignore */ }
    onDone(res);
  };

  // ---- pieces -----------------------------------------------------------
  const label = (id) => tr(`shots.${id}`);
  // The photo to show for a shot: the one just taken on this phone, else the uploaded one (edit mode).
  const thumbOf = (id) => thumbs.current[id] || st.shots[id]?.url || null;
  const prog = chapterProgress(plan, st);
  const chapterBar = (curChapter) => (
    <div className="grid grid-cols-4 gap-1 px-4">
      {prog.map((p) => (
        <div key={p.chapter} className={`text-center text-[10px] ${p.chapter === curChapter ? "text-white font-semibold" : "text-neutral-400"}`}>
          <div className="mb-1 h-[3px] rounded bg-neutral-700 overflow-hidden">
            <div className={`h-full ${p.finished && p.total ? "bg-emerald-400" : "bg-red-600"}`} style={{ width: `${p.total ? Math.round((p.done / p.total) * 100) : 0}%` }} />
          </div>
          {tr(`chapter.${p.chapter}`)}
        </div>
      ))}
    </div>
  );
  const root = "fixed inset-0 z-[12500] bg-black text-white flex flex-col";
  const rootStyle = { height: "100dvh" };
  const header = (title, onBack, right) => (
    <div className="flex items-center justify-between gap-3 px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2">
      <button type="button" onClick={onBack} aria-label="Back" className="h-9 w-9 rounded-full bg-neutral-800 flex items-center justify-center"><ArrowLeft size={18} /></button>
      <div className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</div>
      <div className="text-xs text-neutral-400 whitespace-nowrap">{right}</div>
    </div>
  );

  let body = null;

  // ---- START ------------------------------------------------------------
  if (screen === "start") {
    const q = planFor("quick", { tyres: dbTyres }).length;
    const f = planFor("full", { tyres: dbTyres }).length;
    const models = CAR_DATA[st.brand] || [];
    // Year is asked here because the spec table is per generation: brand + model + year is what
    // fills engine, gearbox, fuel, body and seats in the form (CarForm's spec effect, carSpecs.js).
    const range = st.brand && st.model ? specYearRange(st.brand, st.model) : null;
    const yTo = Math.min(range?.to || 9999, new Date().getFullYear());
    const yFrom = range?.from || 1990;
    const years = [];
    for (let y = yTo; y >= yFrom; y--) years.push(String(y));
    const spec = st.year ? lookupFullSpec(st.brand, st.model, parseInt(st.year, 10)) : null;
    const ready = !!st.brand && !!st.model && !!st.year;
    body = (
      <div className={root} style={rootStyle}>
        <div className="flex items-center justify-between px-4 pt-[max(12px,env(safe-area-inset-top))] pb-2">
          <div className="text-base font-semibold">{tr("title")}</div>
          <button type="button" onClick={onClose} aria-label="Close" className="h-9 w-9 rounded-full bg-neutral-800 flex items-center justify-center"><X size={18} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-5">
          {draft && (
            <div className="rounded-xl bg-neutral-900 p-3 space-y-2">
              <div className="text-sm font-semibold">{tr("resume", { n: Object.values(draft.state.shots).filter((s) => s.taken).length })}</div>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className={btnRed} onClick={() => { commit(() => draft.state); setScreen("plan"); }}>{tr("resumeGo")}</button>
                <button type="button" className={btnGrey} onClick={() => { try { localStorage.removeItem(draftKey(uid)); } catch (_) { /* */ } setDraft(null); }}>{tr("startOver")}</button>
              </div>
            </div>
          )}
          <Pick label={tr("brand")} value={st.brand} onPick={(b) => commit((s) => ({ ...s, brand: b, model: "" }))} popular={POPULAR} all={ALL_BRANDS} moreLabel={tr("more")} />
          {st.brand && <Pick label={tr("model")} value={st.model} onPick={(m) => commit((s) => ({ ...s, model: m, year: "" }))} popular={models.slice(0, 6)} all={models} moreLabel={tr("more")} />}
          {st.brand && st.model && <Pick label={tr("year")} value={st.year} onPick={(y) => commit((s) => ({ ...s, year: y }))} popular={years.slice(0, 6)} all={years} moreLabel={tr("olderYear")} />}
          {st.year && (
            <div className="rounded-xl bg-neutral-900 px-3 py-2.5 text-[13px]">
              {spec ? (
                <>
                  <div className="font-semibold text-white">{tr("specFound")}</div>
                  <div className="text-neutral-400 mt-0.5">{[spec.engine_cc && `${spec.engine_cc}cc`, spec.transmission, spec.fuel_type, spec.body_type, spec.seats && tr("seats", { n: spec.seats })].filter(Boolean).join(" · ")}</div>
                </>
              ) : (
                <div className="text-neutral-400">{tr("specLookup")}</div>
              )}
            </div>
          )}
          <div className="space-y-2">
            <div className={lbl}>{tr("howMuch")}</div>
            {[["quick", q, tr("quickBody", { n: q })], ["full", f, tr("fullBody", { req: q, opt: f - q, n: f })]].map(([k, , body2]) => (
              <button key={k} type="button" onClick={() => commit((s) => ({ ...s, tier: k }))}
                className={`w-full text-left rounded-xl bg-neutral-900 p-3 border-2 ${st.tier === k ? "border-white" : "border-transparent"}`}>
                <div className="text-[15px] font-semibold">{tr(k)}</div>
                <div className="text-[13px] text-neutral-400 mt-0.5">{body2}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-2">
          <button type="button" disabled={!ready} className={ready ? btnRed : btnOff} onClick={() => setScreen("plan")}>{tr("seePlan")}</button>
          <p className="mt-2 text-center text-xs text-neutral-500">{tr("draftKept")}</p>
        </div>
      </div>
    );
  }

  // ---- PLAN -------------------------------------------------------------
  if (screen === "plan") {
    const nx = nextShot(plan, st);
    const reqTotal = plan.filter((x) => x.required).length;
    body = (
      <div className={root} style={rootStyle}>
        {editing
          ? header(tr("editTitle"), onClose, "")
          : header(tr("planTitle"), () => setScreen("start"), tr("requiredOf", { done: reqTotal - left.length, total: reqTotal }))}
        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-1.5">
          {editing && <p className="pt-1 text-[13px] text-neutral-400">{tr("editHint")}</p>}
          {CHAPTERS.map((c) => {
            const rows = plan.filter((x) => x.chapter === c);
            const p = prog.find((x) => x.chapter === c);
            return (
              <div key={c} className="pt-3">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="text-sm font-semibold">{tr(`chapter.${c}`)}</div>
                  <div className="text-[11px] text-neutral-400">{c === "flaws" ? tr("optional") : tr("chapterReq", { done: p.requiredDone, total: p.required })}</div>
                </div>
                <div className="space-y-1.5">
                  {rows.map((x) => {
                    const s = shotState(x, st);
                    return (
                      <button key={x.id} type="button" onClick={() => openShot(x.id)} className={`w-full flex items-center justify-between gap-2 rounded-lg bg-neutral-900 px-3 py-2.5 text-left text-[13.5px] ${!editing && nx?.id === x.id ? "ring-2 ring-white" : ""}`}>
                        <span className="flex items-center gap-2 min-w-0">
                          {editing && thumbOf(x.id) && <img src={thumbOf(x.id)} alt="" className="h-8 w-11 shrink-0 rounded object-cover" />}
                          <span className={`h-2 w-2 rounded-full shrink-0 ${s === "done" ? "bg-emerald-400" : s === "skipped" ? "bg-neutral-500" : "bg-neutral-700"}`} />
                          <span className="truncate">{label(x.id)}</span>
                        </span>
                        {s === "skipped" ? <span className="text-[10px] font-bold uppercase text-neutral-400">{tr("skipped")}</span> : <Badge required={x.required} tr={tr} />}
                      </button>
                    );
                  })}
                  {c === "flaws" && (
                    <button type="button" onClick={() => { setCurId(null); setScreen("flaw"); }} className="w-full flex items-center justify-between rounded-lg bg-neutral-900 px-3 py-2.5 text-left text-[13.5px]">
                      <span>{tr("addFlaw")}{st.flaws.length ? ` · ${tr("flawCount", { n: st.flaws.length })}` : ""}</span>
                      <Badge required={false} tr={tr} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-2 space-y-2">
          {editing ? (() => {
            const why = inflight ? tr("uploading", { n: inflight }) : failed.length ? tr("uploadFailed", { n: failed.length }) : "";
            return (<>
              {failed.length > 0 && <button type="button" className={btnGrey} onClick={retryUploads}>{tr("retry")}</button>}
              <button type="button" disabled={!!why} className={why ? btnOff : btnRed} onClick={finish}>{why || tr("saveChanges")}</button>
            </>);
          })() : nx
            ? <button type="button" className={btnRed} onClick={() => openShot(nx.id)}>{tr("continueWith", { shot: label(nx.id) })}</button>
            : <button type="button" className={btnRed} onClick={() => setScreen("review")}>{tr("review")}</button>}
          {!editing && nx && <button type="button" className={btnGrey} onClick={() => setScreen("review")}>{tr("review")}</button>}
        </div>
      </div>
    );
  }

  // ---- CAMERA (a shot, or a flaw close-up) --------------------------------
  // The viewfinder shows the outline ONLY (owner, 2026-12-03: "do not cover the camera view"). The name,
  // Required tag, where-to-stand map and tip live in the empty space beside it. The saved photo is exactly
  // the 4:3 box the seller sees, whichever way the phone is held, so the phone can stay upright.
  if (screen === "shot" || screen === "flaw") {
    const isFlaw = screen === "flaw";
    const idx = cur ? plan.findIndex((x) => x.id === cur.id) + 1 : 0;
    const land = cam.landscape;
    const title = isFlaw ? tr("addFlaw") : label(cur?.id);
    const count = isFlaw ? "" : `${idx} / ${plan.length}`;
    const shutterBtn = (
      <button type="button" onClick={shutter} disabled={!cam.ready && !cam.err} aria-label={tr("shutter")}
        className={`h-[76px] w-[76px] shrink-0 rounded-full border-[4px] border-white bg-red-600 transition-transform active:scale-95 disabled:opacity-40 ${snapping ? "scale-90 opacity-70" : ""}`} style={{ boxShadow: "inset 0 0 0 4px #000" }} />
    );
    const skipBtn = !isFlaw && cur && !cur.required
      ? <button type="button" onClick={skip} className="rounded-xl bg-neutral-800 px-4 py-2.5 text-sm font-semibold">{tr("skip")}</button>
      : null;
    const status = notReady
      ? <div className="w-fit rounded-full bg-neutral-800 px-3 py-1.5 text-xs font-semibold">{tr("camStarting")}</div>
      : flash ? <div className="w-fit rounded-full bg-neutral-800 px-3 py-1.5 text-xs font-semibold"><Check size={12} className="inline mr-1" />{tr("saved")}</div> : null;
    const guideInfo = !cam.err && (
      <div className="flex items-center gap-3">
        {!isFlaw && cur && standPoint(cur.id) && <div className="h-[80px] w-[68px] shrink-0 rounded-xl bg-neutral-900 p-1.5"><StandMap shotId={cur.id} /></div>}
        <div className="min-w-0 space-y-1.5">
          {!isFlaw && cur && <Badge required={cur.required} tr={tr} />}
          <p className="text-[14px] font-semibold leading-snug">{tr(`where.${isFlaw ? "flaw" : cur?.id}`)}</p>
        </div>
      </div>
    );
    const viewfinder = (
      <div className={`relative overflow-hidden bg-neutral-900 ${land ? "h-full" : "w-full rounded-xl"}`} style={{ aspectRatio: "4 / 3", maxWidth: "100%", maxHeight: "100%" }}>
        <video ref={cam.videoRef} autoPlay playsInline muted className="absolute inset-0 h-full w-full object-cover" />
        <ShotGuide guide={isFlaw ? null : cur?.guide} flip={!!cur?.flip} />
        {cam.err && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-y-auto bg-black/90 p-5 text-center">
            <p className="text-base font-semibold">{cam.err === "denied" ? tr("cameraDenied") : tr("cameraOff")}</p>
            {cam.err === "denied" && <p className="max-w-[320px] text-sm text-neutral-300">{tr("cameraSteps")}</p>}
            <button type="button" className="rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold" onClick={cam.retry}>{tr("cameraRetry")}</button>
            <button type="button" className="text-xs text-neutral-400 underline" onClick={() => fileRef.current?.click()}>{tr("openCameraApp")}</button>
          </div>
        )}
      </div>
    );
    const fileInput = <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onNativeFile} />;
    body = land ? (
      <div className="fixed inset-0 z-[12500] flex flex-row bg-black text-white" style={rootStyle}>
        <div className="flex min-w-0 flex-1 flex-col gap-3 overflow-y-auto py-3 pl-[max(12px,env(safe-area-inset-left))] pr-3">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setScreen("plan")} aria-label="Back" className="h-9 w-9 shrink-0 rounded-full bg-neutral-800 flex items-center justify-center"><ArrowLeft size={18} /></button>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{title}</div>
              <div className="text-[11px] text-neutral-400">{count}</div>
            </div>
          </div>
          {guideInfo}
          {status}
        </div>
        <div className="flex h-full shrink-0 items-center">{viewfinder}</div>
        {fileInput}
        <div className="flex w-[108px] shrink-0 flex-col items-center justify-center gap-5 pr-[env(safe-area-inset-right)]">
          {shutterBtn}
          <div className="h-10">{skipBtn}</div>
        </div>
      </div>
    ) : (
      <div className="fixed inset-0 z-[12500] flex flex-col bg-black text-white" style={rootStyle}>
        {header(title, () => setScreen("plan"), count)}
        {chapterBar(isFlaw ? "flaws" : cur?.chapter)}
        <div className="flex min-h-0 flex-1 flex-col justify-end px-4 pb-3 pt-3">{guideInfo}</div>
        <div className="px-2">{viewfinder}</div>
        {fileInput}
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
          <div className="min-h-[30px]">{status}</div>
          <div className="relative flex w-full items-center justify-center">
            {cur?.required && !isFlaw && <span className="absolute left-0 max-w-[90px] text-[11px] leading-tight text-neutral-400">{tr("takeToContinue")}</span>}
            {shutterBtn}
            {skipBtn && <div className="absolute right-0">{skipBtn}</div>}
          </div>
        </div>
      </div>
    );
  }

  // ---- FACT (what the photo shows, typed once) -----------------------------
  if (screen === "fact" && cur) {
    const thumb = thumbOf(cur.id);
    const fileLbl = (
      <div className="flex items-center gap-3 rounded-xl bg-neutral-900 p-2.5">
        {thumb ? <img src={thumb} alt="" className="h-14 w-[74px] rounded-lg object-cover" /> : <div className="h-14 w-[74px] rounded-lg bg-neutral-800 flex items-center justify-center"><Camera size={18} className="text-neutral-500" /></div>}
        <div className="min-w-0 flex-1"><Badge required={cur.required} tr={tr} /></div>
        <button type="button" onClick={retake} className="rounded-lg bg-neutral-800 px-3 py-2 text-xs font-semibold">{tr("retake")}</button>
      </div>
    );
    const done = shotDone(cur, st);
    let inner = null;
    if (cur.kind === "plate") {
      inner = (<>
        <div className={lbl}>{tr("plateLbl")}</div>
        <input autoFocus value={st.f.plate} onChange={(e) => patchF({ plate: cleanPlate(e.target.value) })} className={`${field} text-2xl tracking-wider`} placeholder="WXY 1234" autoCapitalize="characters" aria-label={tr("plateLbl")} />
        <p className={`text-xs ${plateOk(st.f.plate) && !plateLooksUsual(st.f.plate) ? "text-amber-300" : "text-neutral-400"}`}>{plateOk(st.f.plate) ? (plateLooksUsual(st.f.plate) ? tr("plateUsual") : tr("plateUnusual")) : ""}</p>
        <p className="text-xs text-neutral-500">{tr("plateHint")}</p>
      </>);
    } else if (cur.kind === "vin") {
      const v = String(st.f.vin || "");
      inner = (<>
        <div className={lbl}>{tr("vinLbl")}</div>
        <input autoFocus value={v} onChange={(e) => patchF({ vin: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 24) })} className={`${field} text-lg tracking-wide`} autoCapitalize="characters" aria-label={tr("vinLbl")} />
        <p className={`text-xs ${vinOk(v) ? "text-emerald-300" : "text-neutral-400"}`}>{vinOk(v) ? tr("vinOk") : tr("vinCount", { n: v.length })}</p>
        <p className="text-xs text-neutral-500">{tr("vinHint")}</p>
      </>);
    } else if (cur.kind === "odo") {
      const n = parseInt(String(st.f.mileage || "").replace(/\D/g, ""), 10);
      inner = (<>
        <div className={lbl}>{tr("mileageLbl")}</div>
        <div className="text-5xl font-semibold tracking-wide tabular-nums">{Number.isFinite(n) ? n.toLocaleString("en-US") : "—"} <span className="text-lg text-neutral-400">km</span></div>
        <Keypad value={st.f.mileage} onChange={(v) => patchF({ mileage: v })} />
      </>);
    } else if (cur.kind === "tyre") {
      const ty = st.f.tyres?.[cur.pos] || {};
      const size = normalizeSize(ty.size);
      const dot = parseDot(ty.dot);
      const common = TYRE_BRANDS.slice(0, 5);
      const other = !!ty.brandOther || (!!ty.brand && !common.includes(ty.brand));
      // Tyres usually come as a set: from the second tyre on, ONE tap copies the last filled tyre
      // (brand, size, DOT) and moves on. The seller can still type over it.
      const prevPos = TYRE_POSITIONS.slice(0, TYRE_POSITIONS.indexOf(cur.pos)).reverse()
        .find((p) => { const t = st.f.tyres?.[p]; return t && t.brand && (normalizeSize(t.size) || parseDot(t.dot).ok); });
      const prev = prevPos ? st.f.tyres[prevPos] : null;
      const prevDot = prev ? parseDot(prev.dot) : null;
      const copyPrev = () => {
        patchTyre(cur.pos, { brand: prev.brand, brandOther: !!prev.brandOther, size: prev.size || "", dot: prev.dot || "", dotUnreadable: !!prev.dotUnreadable });
        goNext(cur.id);
      };
      inner = (<>
        {prev && (
          <button type="button" onClick={copyPrev} className="w-full rounded-xl bg-white text-black px-4 py-3 text-left">
            <div className="text-[15px] font-semibold">{tr("sameAsTyre", { pos: tr(`pos.${prevPos}`) })}</div>
            <div className="text-[13px] text-neutral-600 mt-0.5">{[prev.brand, normalizeSize(prev.size), prevDot?.ok ? ageLabel(prevDot.ageMonths) : null].filter(Boolean).join(" · ")}</div>
          </button>
        )}
        <div className={lbl}>{tr("tyreBrand")}</div>
        <div className="flex flex-wrap gap-2">
          {common.map((b) => <Chip key={b} on={!other && ty.brand === b} onClick={() => patchTyre(cur.pos, { brand: b, brandOther: false })}>{b}</Chip>)}
          <Chip on={other} onClick={() => patchTyre(cur.pos, { brandOther: true, brand: common.includes(ty.brand) ? "" : ty.brand })}>{tr("otherBrand")}</Chip>
        </div>
        {other && <input autoFocus value={ty.brand || ""} onChange={(e) => patchTyre(cur.pos, { brand: e.target.value.slice(0, 40), brandOther: true })} className={field} aria-label={tr("tyreBrand")} />}
        <div className={lbl}>{tr("tyreSize")}</div>
        <div className="relative">
          <input value={ty.size || ""} onChange={(e) => patchTyre(cur.pos, { size: e.target.value.toUpperCase().slice(0, 14) })} className={field} placeholder="205/55R16" aria-label={tr("tyreSize")} />
          {size && <span className="absolute right-3 top-3.5 text-xs text-emerald-300"><Check size={14} className="inline" /> {size}</span>}
        </div>
        {/* Say WHAT is wrong once it is long enough to judge (6+ characters), never a silent grey Next. */}
        {!size && sizeProblem(ty.size) && String(ty.size || "").replace(/\s/g, "").length >= 6 && (
          <p className="text-[13px] text-red-400">{tr(`sizeBad.${sizeProblem(ty.size)}`)}</p>
        )}
        <div className={lbl}>{tr("tyreDot")}</div>
        <div className="relative">
          <input value={ty.dot || ""} inputMode="numeric" maxLength={4} onChange={(e) => patchTyre(cur.pos, { dot: e.target.value.replace(/\D/g, "").slice(0, 4), dotUnreadable: false })} className={field} placeholder="2424" aria-label={tr("tyreDot")} />
          <span className={`absolute right-3 top-3.5 text-xs ${dot.ok ? "text-emerald-300" : "text-neutral-500"}`}>
            {dot.ok ? tr("dotRead", { week: dot.week, year: dot.year, age: ageLabel(dot.ageMonths) }) : (String(ty.dot || "").length === 4 ? tr("dotBad") : tr("dotHelp"))}
          </span>
        </div>
        <button type="button" onClick={() => patchTyre(cur.pos, { dotUnreadable: !ty.dotUnreadable, dot: "" })} className={`text-sm underline-offset-2 ${ty.dotUnreadable ? "text-white underline" : "text-neutral-400 underline"}`}>
          {ty.dotUnreadable ? <><Check size={14} className="inline mr-1" />{tr("dotCant")}</> : tr("dotCant")}
        </button>
      </>);
    }
    body = (
      <div className={root} style={rootStyle}>
        {header(label(cur.id), () => setScreen("plan"), "")}
        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3">{fileLbl}{inner}</div>
        <div className="px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-2">
          <button type="button" disabled={!done} className={done ? btnRed : btnOff} onClick={() => goNext(cur.id)}>{editing ? tr("done") : tr("next")}</button>
        </div>
      </div>
    );
  }

  // ---- FLAW: mark where ----------------------------------------------------
  if (screen === "flawmark") {
    body = (
      <div className={root} style={rootStyle}>
        {header(tr("addFlaw"), () => setScreen("plan"), "")}
        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-3">
          {flawDraft && thumbs.current[flawDraft.id] && <img src={thumbs.current[flawDraft.id]} alt="" className="w-full rounded-xl" />}
          <div className={lbl}>{tr("flawWhere")}</div>
          <div className="rounded-2xl bg-neutral-900 p-3"><DamageMap value={st.damageMap} onChange={(v) => commit((s) => ({ ...s, damageMap: v }))} theme="dark" /></div>
        </div>
        <div className="px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-2">
          <button type="button" className={btnRed} onClick={() => { setFlawDraft(null); setScreen("plan"); }}>{tr("flawSave")}</button>
        </div>
      </div>
    );
  }

  // ---- REVIEW --------------------------------------------------------------
  if (screen === "review") {
    const reqRows = plan.filter((x) => x.required);
    const opt = plan.filter((x) => !x.required);
    const blockedBy = left.length ? tr("finishLeft", { n: left.length }) : inflight ? tr("uploading", { n: inflight }) : failed.length ? tr("uploadFailed", { n: failed.length }) : "";
    body = (
      <div className={root} style={rootStyle}>
        {header(tr("reviewTitle"), () => setScreen("plan"), "")}
        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-1.5">
          <div className="flex items-center justify-between pt-1 pb-1"><div className="text-sm font-semibold">{tr("required")}</div><div className={`text-[11px] ${left.length ? "text-red-400" : "text-emerald-300"}`}>{left.length ? tr("missingN", { n: left.length }) : tr("allDone")}</div></div>
          {reqRows.map((x) => {
            const d = shotDone(x, st);
            return (
              <button key={x.id} type="button" onClick={() => openShot(x.id)} className={`w-full flex items-center justify-between rounded-lg bg-neutral-900 px-3 py-2.5 text-left text-[13.5px] ${d ? "" : "ring-2 ring-red-500"}`}>
                <span className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${d ? "bg-emerald-400" : "bg-red-500"}`} />{label(x.id)}</span>
                <span className={`text-[11px] font-bold uppercase ${d ? "text-emerald-300" : "text-red-400"}`}>{d ? tr("done") : tr("takeIt")}</span>
              </button>
            );
          })}
          {opt.length > 0 && <div className="pt-3 text-sm font-semibold">{tr("optional")} <span className="text-[11px] font-normal text-neutral-400">{tr("optionalCount", { done: opt.filter((x) => shotDone(x, st)).length, total: opt.length })}</span></div>}
          {st.flaws.length > 0 && <div className="text-xs text-neutral-400">{tr("flawCount", { n: st.flaws.length })}</div>}
          {failed.length > 0 && <button type="button" className={`${btnGrey} mt-2`} onClick={retryUploads}>{tr("retry")}</button>}
        </div>
        <div className="px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-2 space-y-2">
          <button type="button" disabled={!!blockedBy} className={blockedBy ? btnOff : btnRed} onClick={finish}>{blockedBy || tr("finish")}</button>
          <button type="button" className={btnGrey} onClick={() => setScreen("plan")}>{tr("backToPlan")}</button>
        </div>
      </div>
    );
  }

  return createPortal(body, document.body);
}
