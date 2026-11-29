// The no-code shot editor: the REAL Remotion shots in a player, knobs beside them. Nothing is saved to
// the repo from here: "Copy settings" gives a short text the owner pastes to Claude, who applies it.
globalThis.__DREVO_ASSETS = new URL('./', location.href).href;
import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Player } from '@remotion/player';
import { StudioBudget, SB_DUR } from '../src/studio/StudioBudget';
import { StudioBrands, SBR_DUR } from '../src/studio/StudioBrands';
import { StudioScene, SSC_DUR } from '../src/studio/StudioScene';

const SHOTS = [
  { id: 'budget', name: 'Budget', comp: StudioBudget, dur: SB_DUR,
    words: { ms: ['Taip bajet.', 'Kereta yang muat keluar.'], en: ['Type a budget.', 'See what fits.'] } },
  { id: 'brands', name: 'Every brand', comp: StudioBrands, dur: SBR_DUR,
    words: { ms: ['Perodua je?', 'Jangan risau, kami ada—'], en: ['Just Perodua?', 'Don’t worry, we got—'] } },
  { id: 'scene', name: 'One tap', comp: StudioScene, dur: SSC_DUR,
    words: { ms: ['Satu tekan.', 'Penonton terus nampak.'], en: ['One tap.', 'Viewers see it.'] } },
];
const KNOBS = [
  ['shake', 'Hand shake', 'How much the camera wobbles', 0, 2.5, 0.05, (v) => (v === 0 ? 'Tripod' : `${Math.round(v * 100)}%`)],
  ['zoom', 'Zoom in', 'How close the camera pushes', 0.4, 1.4, 0.05, (v) => `${Math.round(v * 100)}%`],
  ['speed', 'Camera speed', 'How fast each move lands', 0.5, 1.8, 0.05, (v) => `${Math.round(v * 100)}%`],
  ['blur', 'Motion blur', 'Blur while the camera moves', 0, 2, 0.05, (v) => (v === 0 ? 'Off' : `${Math.round(v * 100)}%`)],
];
const DEF = { shake: 1, zoom: 1, speed: 1, blur: 1 };
const load = () => { try { return JSON.parse(localStorage.getItem('drevo-shot-editor') || '{}'); } catch { return {}; } };

function App() {
  const [shotId, setShot] = useState(() => load().shot || 'budget');
  const [lang, setLang] = useState(() => load().lang || 'ms');
  const [all, setAll] = useState(() => load().all || {});
  const [copied, setCopied] = useState(false);
  const shot = SHOTS.find((s) => s.id === shotId) || SHOTS[0];
  const cur = { ...DEF, ...(all[shot.id] || {}) };
  const w = { line1: cur[`${lang}1`] ?? shot.words[lang][0], line2: cur[`${lang}2`] ?? shot.words[lang][1] };
  const set = (k, v) => setAll((a) => ({ ...a, [shot.id]: { ...(a[shot.id] || {}), [k]: v } }));
  const reset = () => setAll((a) => ({ ...a, [shot.id]: {} }));
  useEffect(() => { try { localStorage.setItem('drevo-shot-editor', JSON.stringify({ shot: shotId, lang, all })); } catch { /* private mode */ } }, [shotId, lang, all]);
  const props = useMemo(() => ({ lang, shake: cur.shake, zoom: cur.zoom, speed: cur.speed, blur: cur.blur, line1: w.line1, line2: w.line2 }), [lang, cur.shake, cur.zoom, cur.speed, cur.blur, w.line1, w.line2]);

  const summary = () => {
    const out = [];
    for (const s of SHOTS) {
      const c = all[s.id] || {};
      const bits = KNOBS.filter(([k]) => c[k] != null && c[k] !== DEF[k]).map(([k, label, , , , , fmt]) => `${label} ${fmt(c[k])}`);
      for (const l of ['ms', 'en']) for (const n of [1, 2]) if (c[`${l}${n}`] != null && c[`${l}${n}`] !== s.words[l][n - 1]) bits.push(`${l.toUpperCase()} line ${n}: "${c[`${l}${n}`]}"`);
      if (bits.length) out.push(`${s.name}: ${bits.join(', ')}`);
    }
    return out.length ? `Shot editor settings:\n${out.join('\n')}` : 'Shot editor settings: no changes, keep the shots as they are.';
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(summary()); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied('fail'); }
  };

  const pill = (on) => ({ height: 44, padding: '0 18px', borderRadius: 22, border: 0, cursor: 'pointer', fontWeight: 700,
    background: on ? '#0b0c0f' : 'var(--card)', color: on ? '#fff' : 'var(--ink)', boxShadow: on ? 'none' : 'inset 0 0 0 1px var(--line)' });
  return (
    <div style={{ maxWidth: 1180, margin: '0 auto', padding: 'clamp(16px,3vw,36px)' }}>
      <h1 style={{ margin: '0 0 4px', fontSize: 'clamp(28px,4vw,40px)', lineHeight: 1.05, letterSpacing: -1 }}>Drevo Live ad: shot editor</h1>
      <p style={{ margin: '0 0 20px', color: 'var(--mut)' }}>Pick a shot, move the sliders, watch it change. When you like it, press <b>Copy settings</b> and paste it to Claude.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        {SHOTS.map((s) => <button key={s.id} style={pill(s.id === shotId)} onClick={() => setShot(s.id)}>{s.name}</button>)}
        <span style={{ flex: 1 }} />
        {['ms', 'en'].map((l) => <button key={l} style={pill(l === lang)} onClick={() => setLang(l)}>{l === 'ms' ? 'BM' : 'EN'}</button>)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 24, alignItems: 'start' }}>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div style={{ width: 'min(100%, 380px)', borderRadius: 22, overflow: 'hidden', boxShadow: '0 30px 60px rgba(11,12,15,.18)', background: '#fff' }}>
            <Player key={shot.id} component={shot.comp} inputProps={props} durationInFrames={Math.round(shot.dur * 30)} fps={30}
              compositionWidth={1080} compositionHeight={1920} style={{ width: '100%', aspectRatio: '9 / 16' }}
              controls loop autoPlay clickToPlay />
          </div>
        </div>
        <div style={{ background: 'var(--card)', borderRadius: 20, padding: 22, boxShadow: '0 1px 0 var(--line), 0 12px 30px rgba(11,12,15,.06)' }}>
          {KNOBS.map(([k, label, hint, min, max, step, fmt]) => (
            <label key={k} style={{ display: 'block', marginBottom: 18 }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}><span>{label}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{fmt(cur[k])}</span></span>
              <span style={{ display: 'block', fontSize: 14, color: 'var(--mut)', marginBottom: 6 }}>{hint}</span>
              <input type="range" min={min} max={max} step={step} value={cur[k]} onChange={(e) => set(k, +e.target.value)}
                style={{ width: '100%', height: 32, accentColor: '#dc2626' }} />
            </label>
          ))}
          <div style={{ borderTop: '1px solid var(--line)', margin: '8px 0 16px' }} />
          {[1, 2].map((n) => (
            <label key={n} style={{ display: 'block', marginBottom: 14 }}>
              <span style={{ fontWeight: 700 }}>{n === 1 ? 'Headline, black line' : 'Headline, red line'} ({lang === 'ms' ? 'BM' : 'EN'})</span>
              <input type="text" value={n === 1 ? w.line1 : w.line2} onChange={(e) => set(`${lang}${n}`, e.target.value)}
                style={{ display: 'block', width: '100%', height: 46, marginTop: 6, padding: '0 14px', fontSize: 16, borderRadius: 12, border: '1px solid var(--line)', background: 'var(--bg)', color: n === 2 ? '#dc2626' : 'var(--ink)', fontWeight: 700 }} />
            </label>
          ))}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
            <button onClick={copy} style={{ ...pill(false), background: '#dc2626', color: '#fff', boxShadow: '0 8px 18px rgba(220,38,38,.3)' }}>
              {copied === true ? 'Copied. Paste it to Claude' : 'Copy settings'}
            </button>
            <button onClick={reset} style={pill(false)}>Reset this shot</button>
          </div>
          {copied === 'fail' && <pre style={{ whiteSpace: 'pre-wrap', fontSize: 14, background: 'var(--bg)', padding: 12, borderRadius: 12 }}>{summary()}</pre>}
          <p style={{ fontSize: 14, color: 'var(--mut)', margin: '16px 0 0' }}>Sliders change the camera only. Cars, prices and taps are the real app and stay as recorded. Your changes are kept in this browser.</p>
        </div>
      </div>
    </div>
  );
}
createRoot(document.getElementById('root')).render(<App />);
