import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../supabaseClient';
import { useModalHistory } from '../../hooks/useModalHistory';
import { MY_STATES } from '../../utils/locations';
import {
  ASK_NEWS, ASK_STATE_KEY, DASHBOARD_SECONDS, FORCED_SECONDS, LIMITS,
  applicableFields, missingFields, inCooldown, laterRecord, checkAnswer, fieldOf, copyFor,
} from '../../utils/profileFieldsAsk';
import { logNewsStep, patchStarterTasks } from './newsSeen';
import { markPopupShown, popupShownThisVisit } from './visitPopups';
import Select from '../popups/Select';

// PROFILE-ASK (owner, 2026-12-20): after 2 minutes on the Dashboard, ask for the profile fields that
// put a seller on the hub pages and in Google, ONE field per screen. Rules + words:
// src/utils/profileFieldsAsk.js (which fields, "missing", the Later wait, the checks).
//
// Where this connects:
//   Mounted by SalesmanPremium.jsx and SalesmanLite.jsx next to their other news pop-ups. The page
//   passes `blocked` (tours, sheets, the other pop-ups open or waiting) and gets `onOpenChange` (so it
//   holds its intros and other pop-ups back) and `onSaved(patch)` (merged into its profile, so
//   Settings shows the new value and a later Settings save does not write the old one back).
//   Never two pop-ups in one visit: it opens only if no other pop-up showed this visit
//   (visitPopups.js), and once it has shown the page blocks the rest until the next visit.
//   Reads its OWN fresh row (not the panel's saved copy, which can be days old), so a field filled
//   on another device is not asked again.
//   Tracking: starter_tasks.news_log.profile_fields (shown / saved count / finished / later count /
//   skipped = the field it was closed on), read by Console > Pop-ups (newsFunnel.js).
//   "Later" (button, X, tap outside, Back): starter_tasks.profile_ask = { laters, later_until }.
//   `?news=fields` opens it after 5 seconds for the owner to check (asks every field when none is
//   missing) and records nothing but the answers saved.
//
// Look (owner, 2026-12-20): white fills, colour only on borders, no tints, no pills or badges.

const RED = 'var(--sp-accent,#dc2626)';
const INK = '#111827';
const MUTED = 'var(--sp-muted,#6b7280)';
const LINE = 'var(--sp-soft,#e5e7eb)';
const deviceKey = (uid) => `xd_profile_ask_later_${uid}`;

function laterOnDevice(uid) {
  try { return inCooldown({ later_until: localStorage.getItem(deviceKey(uid)) }); } catch { return false; }
}

export default function ProfileFieldsAsk({ userId, isPremium, activeTab, blocked, onOpenChange, onSaved }) {
  const { i18n } = useTranslation();
  const c = copyFor(i18n?.language);
  const forced = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('news') === 'fields';
  const premium = !!isPremium;

  const [row, setRow] = useState(null); // the five columns + starter_tasks, read fresh
  const [due, setDue] = useState(false); // enough time on the Dashboard
  const [open, setOpen] = useState(false);
  const [doneVisit, setDoneVisit] = useState(false); // closed or finished: not again this visit
  const [queue, setQueue] = useState([]); // field keys, fixed when it opens
  const [step, setStep] = useState(0);
  const [value, setValue] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);
  const secs = useRef(0);

  useEffect(() => {
    if (!userId) return undefined;
    let alive = true;
    supabase.from('profiles').select('state, city, areas_covered, bio, job_title, starter_tasks').eq('id', userId).maybeSingle()
      .then(({ data, error }) => { if (alive && !error && data) setRow(data); });
    return () => { alive = false; };
  }, [userId]);

  const missing = row ? missingFields(row, { premium }) : [];
  const toAsk = forced && !missing.length ? applicableFields({ premium }).map((f) => f.key) : missing;
  const wanted = !!row && toAsk.length > 0 && !doneVisit
    && (forced || (!inCooldown(row.starter_tasks?.[ASK_STATE_KEY]) && !laterOnDevice(userId)));

  // Count seconds on the Dashboard, app in front. Leaving the tab pauses the count, it does not reset it.
  useEffect(() => {
    if (!wanted || due) return undefined;
    const need = forced ? FORCED_SECONDS : DASHBOARD_SECONDS;
    const id = setInterval(() => {
      if (activeTab !== 'dashboard' || document.visibilityState !== 'visible') return;
      secs.current += 1;
      if (secs.current >= need) setDue(true);
    }, 1000);
    return () => clearInterval(id);
  }, [wanted, due, activeTab, forced]);

  // Time is up: open at the first moment the screen is clear (nothing else open or locked).
  useEffect(() => {
    if (!due || !wanted || open || blocked || activeTab !== 'dashboard') return undefined;
    const tryOpen = () => {
      if (document.body.style.overflow === 'hidden') return; // another sheet or pop-up is on screen
      if (!forced && popupShownThisVisit()) { setDoneVisit(true); return; } // one pop-up per visit
      markPopupShown('profile_fields');
      setQueue(toAsk);
      setStep(0);
      setValue(prefill(row, toAsk[0]));
      setErr('');
      setOpen(true);
      if (!forced) logNewsStep(userId, ASK_NEWS, 'shown');
    };
    tryOpen();
    const id = setInterval(tryOpen, 2000);
    return () => clearInterval(id);
  }, [due, wanted, open, blocked, activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { onOpenChange?.(open); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return undefined;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  // Any close before the last answer is a "Later": wait 3, then 7, then 14 days.
  const close = () => {
    if (!open) return;
    setOpen(false);
    setDoneVisit(true);
    if (finished || forced) return;
    const rec = laterRecord(row?.starter_tasks?.[ASK_STATE_KEY]);
    try { localStorage.setItem(deviceKey(userId), rec.later_until); } catch { /* storage blocked */ }
    patchStarterTasks(userId, (t) => ({ ...t, [ASK_STATE_KEY]: rec }));
    logNewsStep(userId, ASK_NEWS, 'later', { count: true });
    logNewsStep(userId, ASK_NEWS, 'skipped', { value: queue[step] });
  };
  useModalHistory(open, close);

  // After the thank-you, close by itself.
  useEffect(() => {
    if (!finished || !open) return undefined;
    const id = setTimeout(() => { setOpen(false); setDoneVisit(true); }, 2600);
    return () => clearTimeout(id);
  }, [finished, open]);

  const save = async () => {
    const key = queue[step];
    const f = fieldOf(key);
    const chk = checkAnswer(key, value);
    if (chk.error) { setErr(c.err[chk.error] || c.err.unknown); return; }
    setBusy(true);
    const { error } = await supabase.from('profiles').update({ [f.column]: chk.value }).eq('id', userId);
    setBusy(false);
    if (error) { console.error('ProfileFieldsAsk save:', error); setErr(c.saveFailed); return; }
    const nextRow = { ...row, [f.column]: chk.value };
    setRow(nextRow);
    onSaved?.({ [f.column]: chk.value });
    if (!forced) logNewsStep(userId, ASK_NEWS, 'saved', { count: true });
    if (step + 1 < queue.length) {
      setStep(step + 1);
      setValue(prefill(nextRow, queue[step + 1]));
      setErr('');
      return;
    }
    if (!forced && missingFields(nextRow, { premium }).length === 0) logNewsStep(userId, ASK_NEWS, 'finished');
    setFinished(true);
  };

  if (!open) return null;
  const key = queue[step];
  const fc = c.fields[key] || {};
  const last = step + 1 >= queue.length;
  const input = {
    width: '100%', boxSizing: 'border-box', minHeight: 48, padding: '12px 14px', borderRadius: 12, fontFamily: 'inherit',
    fontSize: 16, color: INK, background: '#fff', border: `1.5px solid ${err ? RED : '#d1d5db'}`, outline: 'none',
  };
  const btn = { width: '100%', minHeight: 48, borderRadius: 12, fontFamily: 'inherit', fontSize: 15, fontWeight: 700, cursor: 'pointer', background: '#fff' };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="pfa-title" onClick={busy ? undefined : close}
      style={{ position: 'fixed', inset: 0, zIndex: 10050, background: 'rgba(var(--sp-canvas-rgb,5,6,8),.6)', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ position: 'relative', width: 'min(420px, 100%)', maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto', boxSizing: 'border-box',
          background: '#fff', color: INK, borderRadius: 18, border: `1.5px solid ${RED}`, padding: '20px 20px 18px', boxShadow: '0 24px 60px rgba(0,0,0,.35)' }}>
        <button type="button" onClick={close} aria-label={c.close} disabled={busy}
          style={{ position: 'absolute', top: 10, right: 10, width: 36, height: 36, borderRadius: 10, border: `1px solid ${LINE}`, background: '#fff', color: MUTED,
            display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
          <X size={18} />
        </button>

        {finished ? (
          <div style={{ padding: '6px 0 2px' }}>
            <h2 id="pfa-title" style={{ margin: '0 44px 8px 0', fontSize: 20, fontWeight: 800 }}>{c.doneTitle}</h2>
            <p style={{ margin: '0 0 16px', fontSize: 14.5, lineHeight: 1.55, color: MUTED }}>{c.doneBody}</p>
            <button type="button" onClick={() => { setOpen(false); setDoneVisit(true); }} style={{ ...btn, border: `1.5px solid ${LINE}`, color: INK }}>{c.close}</button>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); if (!busy) save(); }}>
            <p style={{ margin: '0 44px 2px 0', fontSize: 12.5, fontWeight: 700, color: RED }}>{c.eyebrow}</p>
            {queue.length > 1 && <p style={{ margin: 0, fontSize: 12.5, color: MUTED }}>{c.step(step + 1, queue.length)}</p>}
            <h2 id="pfa-title" style={{ margin: '10px 0 6px', fontSize: 20, lineHeight: 1.25, fontWeight: 800 }}>{fc.title}</h2>
            <p style={{ margin: '0 0 14px', fontSize: 14, lineHeight: 1.55, color: MUTED }}>{fc.why}</p>

            {key === 'state' ? (
              <Select autoFocus value={value} onChange={(e) => { setValue(e.target.value); setErr(''); }} style={{ ...input, appearance: 'none' }}>
                <option value="">{c.pickState}</option>
                {MY_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
            ) : key === 'bio' ? (
              <textarea autoFocus value={value} onChange={(e) => { setValue(e.target.value); setErr(''); }} rows={5} maxLength={LIMITS.bio}
                placeholder={fc.placeholder} style={{ ...input, resize: 'vertical', lineHeight: 1.5 }} />
            ) : (
              <input autoFocus value={value} onChange={(e) => { setValue(e.target.value); setErr(''); }} placeholder={fc.placeholder}
                maxLength={LIMITS[key] || 120} enterKeyHint={last ? 'done' : 'next'} style={input} />
            )}
            {err && <p role="alert" style={{ margin: '8px 0 0', fontSize: 13, color: RED }}>{err}</p>}

            <button type="submit" disabled={busy} style={{ ...btn, marginTop: 16, border: `1.5px solid ${RED}`, color: RED, opacity: busy ? 0.6 : 1 }}>
              {busy ? c.saving : last ? c.save : c.saveNext}
            </button>
            <button type="button" onClick={close} disabled={busy}
              style={{ ...btn, marginTop: 8, minHeight: 40, border: 'none', color: MUTED, fontWeight: 600, fontSize: 14 }}>{c.later}</button>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}

// What the box starts with: the seller's own value, except a state the list cannot show.
function prefill(row, key) {
  const f = fieldOf(key);
  if (!f || !row) return '';
  const v = String(row[f.column] ?? '');
  if (key === 'state') return MY_STATES.find((s) => s.toLowerCase() === v.trim().toLowerCase()) || '';
  return v;
}
