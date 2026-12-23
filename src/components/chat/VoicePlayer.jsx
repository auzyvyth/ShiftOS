// CHAT-VOICE: the ONE player for a voice message: play button, sound bars, time.
// Used by: ChatThread.jsx (Bubble) for both kinds of chat, buyer and seller side:
//   - a Drevo chat's recording: `path` in the private bucket (lib/chatPhotos.js signedUrls);
//   - a Facebook / Instagram chat: `url`, Meta's own link.
// `blob` is the sender's own recording while it is still going up.
// Real bars need the sound itself. A Drevo recording and your own fresh one can be read; Meta's
// links cannot (not in our CSP), so those draw stand-in bars (voiceWave.js seedPeaks) and still play.
// Colours are solid: white on my bubble, the accent on theirs. No tints.
import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { signedUrls } from '../../lib/chatPhotos';
import { peaksFrom, seedPeaks, clock } from './voiceWave';

const BARS = 34;
const ACCENT = 'var(--sp-accent,#dc2626)';
const readable = (link) => /^https:\/\/[^/]+\.supabase\.co\//.test(link);

// Recordings already on this device, so one is never downloaded twice.
const kept = new Map();
function keep(path, blob) {
  kept.set(path, blob);
  if (kept.size > 30) kept.delete(kept.keys().next().value);
}

// Only one voice message sounds at a time, and recording a new one stops it.
let current = null;
export function stopVoicePlayback() { current?.pause(); }

async function readWave(blob) {
  const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const sound = await new Ctx(1, 1, 44100).decodeAudioData(await blob.arrayBuffer());
  return { peaks: peaksFrom(sound.getChannelData(0), BARS), seconds: sound.duration };
}

export default function VoicePlayer({ path = null, url = null, blob = null, seed, mine, t, bubble }) {
  const { t: tr } = useTranslation();
  const root = useRef(null);
  const audio = useRef(null);
  const retried = useRef(false);
  const [firstUrl] = useState(url); // a re-read may hand over a new link mid-play
  const latestUrl = useRef(url);
  latestUrl.current = url;
  const [seen, setSeen] = useState(!!blob);
  const [src, setSrc] = useState(null);
  const [wave, setWave] = useState(null);
  const [meta, setMeta] = useState(0); // the length, from the audio element when the bars are stand-ins
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [gone, setGone] = useState(false);

  // Nothing is downloaded until the message is on screen.
  useEffect(() => {
    if (seen) return undefined;
    if (typeof IntersectionObserver === 'undefined' || !root.current) { setSeen(true); return undefined; }
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) setSeen(true); }, { rootMargin: '200px' });
    io.observe(root.current);
    return () => io.disconnect();
  }, [seen]);

  useEffect(() => {
    if (!seen) return undefined;
    let dead = false;
    let made = null;
    (async () => {
      let data = blob || (path && kept.get(path));
      if (!data) {
        const link = path ? (await signedUrls([path]).catch(() => [null]))[0] : firstUrl;
        if (dead) return;
        if (!link) { setGone(true); return; }
        if (!path && !readable(link)) { setSrc(link); return; }
        try {
          const res = await fetch(link);
          if (!res.ok) throw new Error(String(res.status));
          data = await res.blob();
        } catch {
          if (!dead) setSrc(link); // cannot be read here: let the audio element try the link itself
          return;
        }
      }
      if (path) keep(path, data);
      if (dead) return;
      made = URL.createObjectURL(data);
      setSrc(made);
      readWave(data).then((w) => { if (!dead) setWave(w); }, () => {});
    })();
    return () => { dead = true; if (made) URL.revokeObjectURL(made); };
  }, [seen, path, blob, firstUrl]);

  // Move the bars smoothly while it plays (timeupdate alone only fires a few times a second).
  useEffect(() => {
    if (!playing) return undefined;
    let frame = 0;
    const tick = () => { setPos(audio.current?.currentTime || 0); frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const total = wave?.seconds || meta;
  const progress = total ? Math.min(1, pos / total) : 0;
  const peaks = wave?.peaks || seedPeaks(seed, BARS);

  const toggle = () => {
    const el = audio.current;
    if (!el || !src) return;
    if (!el.paused) { el.pause(); return; }
    if (current && current !== el) current.pause();
    current = el;
    el.play().catch(() => {});
  };
  const seekTo = (seconds) => {
    if (!audio.current || !total) return;
    const at = Math.max(0, Math.min(total, seconds));
    audio.current.currentTime = at;
    setPos(at);
  };
  const seekPointer = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    seekTo(((e.clientX - box.left) / box.width) * total);
  };
  const onError = () => {
    if (!src || src.startsWith('blob:')) return;
    if (retried.current) { setGone(true); return; }
    retried.current = true;
    if (path) signedUrls([path]).then(([u]) => (u ? setSrc(u) : setGone(true)), () => setGone(true));
    else if (latestUrl.current && latestUrl.current !== src) setSrc(latestUrl.current);
    else setGone(true);
  };

  // My bubble is solid accent: white for what has played, a darker shade of the accent for the rest.
  const done = mine ? t.mineText : ACCENT;
  const rest = mine ? `color-mix(in srgb, ${t.mine} 55%, #000)` : t.sub;

  if (gone) return <span ref={root} style={{ fontSize: 11.5, color: t.sub }}>{tr('socialChat.voice.gone')}</span>;

  return (
    <div ref={root} style={{ ...bubble, display: 'flex', alignItems: 'center', gap: 10, width: 252, maxWidth: '100%', boxSizing: 'border-box', padding: '8px 14px 6px 8px', whiteSpace: 'normal' }}>
      <audio ref={audio} src={src || undefined} preload="metadata"
        onLoadedMetadata={(e) => { retried.current = false; if (Number.isFinite(e.currentTarget.duration)) setMeta(e.currentTarget.duration); }}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={onError}
        onEnded={(e) => { e.currentTarget.currentTime = 0; setPos(0); setPlaying(false); }} />
      <button type="button" onClick={toggle} disabled={!src} aria-label={tr(playing ? 'socialChat.voice.pause' : 'socialChat.voice.play')}
        style={{ flexShrink: 0, width: 38, height: 38, borderRadius: 10, border: 'none', padding: 0, background: mine ? t.mineText : ACCENT, color: mine ? ACCENT : '#fff', cursor: src ? 'pointer' : 'wait', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {playing ? <Pause size={17} fill="currentColor" strokeWidth={0} /> : <Play size={17} fill="currentColor" strokeWidth={0} style={{ marginLeft: 2 }} />}
      </button>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div role="slider" tabIndex={0} aria-label={tr('socialChat.voice.seek')} aria-valuemin={0} aria-valuemax={Math.round(total || 0)} aria-valuenow={Math.round(pos)} aria-valuetext={clock(pos)}
          onClick={seekPointer}
          onPointerMove={(e) => { if (e.buttons === 1) seekPointer(e); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') { e.preventDefault(); seekTo(pos + 5); }
            if (e.key === 'ArrowLeft') { e.preventDefault(); seekTo(pos - 5); }
          }}
          style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 2, height: 30, cursor: 'pointer', touchAction: 'pan-y' }}>
          {peaks.map((v, i) => (
            <span key={i} style={{ flex: 1, height: 4 + Math.round(v * 22), borderRadius: 1, background: (i + 0.5) / BARS <= progress ? done : rest }} />
          ))}
          <span aria-hidden style={{ position: 'absolute', top: '50%', left: `${progress * 100}%`, width: 11, height: 11, marginTop: -5.5, marginLeft: -5.5, borderRadius: '50%', background: done, boxShadow: '0 0 0 1.5px rgba(0,0,0,0.25)' }} />
        </div>
        <span style={{ display: 'block', fontSize: 10.5, lineHeight: 1.3, fontVariantNumeric: 'tabular-nums', color: mine ? t.mineText : t.sub }}>
          {total ? clock(pos > 0 || playing ? pos : total) : ' '}
        </span>
      </div>
    </div>
  );
}
