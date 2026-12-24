// Voice messages in chat (OMNICHAT + CHAT-VOICE): the mic button and the strip while it records.
// The player of a sent or received recording is VoicePlayer.jsx.
// Used by: ChatThread.jsx. A Facebook / Instagram chat sends through useSocialThread.sendFile ->
// zernio-seller inbox_media; a Drevo chat through useChatThread.sendVoice -> the private bucket
// (lib/chatPhotos.js uploadVoice) + chat_messages.audio_path (migration 20270103a).
// The phone records in its own format; it is turned into WAV here, which Instagram, Messenger and
// every browser play.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Send, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { stopVoicePlayback } from './VoicePlayer';
import { clock } from './voiceWave';

const MAX_SECONDS = 60;
const RATE = 16000;
const LIVE_BARS = 32;

// How loud the microphone is right now (0 to 1), for the bars while recording. The bars are only a
// picture: if the browser will not give them, recording still works.
function meter(stream) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    ctx.resume?.().catch?.(() => {});
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    return {
      level: () => {
        analyser.getByteTimeDomainData(data);
        let top = 0;
        for (const v of data) top = Math.max(top, Math.abs(v - 128));
        return Math.min(1, (top / 128) * 2);
      },
      close: () => { ctx.close?.().catch?.(() => {}); },
    };
  } catch {
    return { level: () => 0, close: () => {} };
  }
}

export async function toWav(blob) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  try {
    const source = await ctx.decodeAudioData(await blob.arrayBuffer());
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(Math.min(source.duration, MAX_SECONDS) * RATE)), RATE);
    const node = off.createBufferSource();
    node.buffer = source;
    node.connect(off.destination);
    node.start();
    const samples = (await off.startRendering()).getChannelData(0);
    const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
    const text = (at, s) => { for (let i = 0; i < s.length; i += 1) view.setUint8(at + i, s.charCodeAt(i)); };
    text(0, 'RIFF'); view.setUint32(4, 36 + samples.length * 2, true); text(8, 'WAVE');
    text(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, RATE, true); view.setUint32(28, RATE * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    text(36, 'data'); view.setUint32(40, samples.length * 2, true);
    samples.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 0x7fff, true));
    return new Blob([view], { type: 'audio/wav' });
  } finally {
    ctx.close?.();
  }
}

// onSend(blob) -> { ok, notice }. onNotice(text) shows a line in the chat.
export function useVoiceNote({ threadId, onSend, onNotice }) {
  const { t } = useTranslation();
  const [seconds, setSeconds] = useState(null); // null = not recording
  const rec = useRef(null); // { recorder, stream, timer, keep, meter }
  const starting = useRef(false);

  const finish = useCallback((keep) => {
    const r = rec.current;
    if (!r) return;
    r.keep = keep;
    if (r.recorder.state !== 'inactive') r.recorder.stop();
  }, []);

  // Leaving the chat drops the recording and turns the microphone off.
  useEffect(() => () => finish(false), [threadId, finish]);

  const start = useCallback(async () => {
    if (rec.current || starting.current) return;
    starting.current = true;
    stopVoicePlayback();
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      const r = { recorder, stream, keep: false, timer: 0, meter: meter(stream) };
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = async () => {
        window.clearInterval(r.timer);
        r.meter.close();
        stream.getTracks().forEach((track) => track.stop());
        rec.current = null;
        setSeconds(null);
        if (!r.keep || !chunks.length) return;
        let wav;
        try { wav = await toWav(new Blob(chunks, { type: recorder.mimeType })); } catch { onNotice(t('socialChat.voice.failed')); return; }
        // HARDEN: a send that throws (signal lost mid-way) says so instead of vanishing.
        try {
          const res = await onSend(wav);
          if (!res.ok) onNotice(res.notice);
        } catch { onNotice(t('socialChat.voice.failed')); }
      };
      rec.current = r;
      recorder.start();
      setSeconds(0);
      let n = 0;
      r.timer = window.setInterval(() => { n += 1; setSeconds(n); if (n >= MAX_SECONDS) finish(true); }, 1000);
    } catch (e) {
      stream?.getTracks().forEach((track) => track.stop());
      onNotice(t(e?.name === 'NotAllowedError' ? 'socialChat.voice.denied' : 'socialChat.voice.failed'));
    } finally {
      starting.current = false;
    }
  }, [finish, onSend, onNotice, t]);

  const level = useCallback(() => rec.current?.meter.level() || 0, []);

  return { seconds, start, level, send: () => finish(true), cancel: () => finish(false) };
}

export function VoiceButton({ voice, t }) {
  const { t: tr } = useTranslation();
  return (
    <button type="button" onClick={voice.start} aria-label={tr('socialChat.voice.record')} title={tr('socialChat.voice.record')}
      style={{ flexShrink: 0, width: 38, height: 38, marginBottom: 2, borderRadius: 10, border: 'none', background: 'transparent', color: t.sub, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Mic size={18} />
    </button>
  );
}

// Takes the message box's place while recording: delete, time, the sound so far, send.
export function VoiceBar({ voice, t, centre }) {
  const { t: tr } = useTranslation();
  const [levels, setLevels] = useState(() => Array(LIVE_BARS).fill(0));
  const { level } = voice;
  // Read here, not in the chat above, so ten reads a second redraw only this strip.
  useEffect(() => {
    const id = window.setInterval(() => setLevels((l) => [...l.slice(1), level()]), 100);
    return () => window.clearInterval(id);
  }, [level]);
  const accent = 'var(--sp-accent,#dc2626)';
  const square = { flexShrink: 0, width: 38, height: 38, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' };
  return (
    <div style={{ padding: '8px 12px 12px', flexShrink: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: t.inputBg, border: `1.5px solid ${accent}`, borderRadius: 14, padding: 6, ...centre }}>
        <button type="button" onClick={voice.cancel} aria-label={tr('socialChat.voice.cancel')} style={{ ...square, border: 'none', background: 'transparent', color: t.sub }}>
          <Trash2 size={17} />
        </button>
        <span aria-hidden className="animate-pulse" style={{ flexShrink: 0, width: 9, height: 9, borderRadius: '50%', background: accent }} />
        <span role="status" aria-label={tr('socialChat.voice.recording')} style={{ flexShrink: 0, fontSize: 13.5, fontVariantNumeric: 'tabular-nums', color: t.text }}>{clock(voice.seconds)}</span>
        <span aria-hidden style={{ flex: 1, minWidth: 0, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 2, overflow: 'hidden' }}>
          {levels.map((v, i) => (
            <span key={i} style={{ flex: 1, height: 3 + Math.round(v * 25), borderRadius: 1, background: accent }} />
          ))}
        </span>
        <button type="button" onClick={voice.send} aria-label={tr('socialChat.voice.send')} style={{ ...square, border: 'none', background: accent, color: '#fff' }}>
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}
