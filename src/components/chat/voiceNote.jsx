// Voice messages in chat (OMNICHAT + CHAT-VOICE): the mic button, the strip while it records, and
// the player for a Drevo chat's recording.
// Used by: ChatThread.jsx. A Facebook / Instagram chat sends through useSocialThread.sendFile ->
// zernio-seller inbox_media; a Drevo chat through useChatThread.sendVoice -> the private bucket
// (lib/chatPhotos.js uploadVoice) + chat_messages.audio_path (migration 20270103a).
// The phone records in its own format; it is turned into WAV here, which Instagram, Messenger and
// every browser play.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, Send, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { signedUrls } from '../../lib/chatPhotos';

const MAX_SECONDS = 60;
const RATE = 16000;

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
  const rec = useRef(null); // { recorder, stream, timer, keep }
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
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      const r = { recorder, stream, keep: false, timer: 0 };
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = async () => {
        window.clearInterval(r.timer);
        stream.getTracks().forEach((track) => track.stop());
        rec.current = null;
        setSeconds(null);
        if (!r.keep || !chunks.length) return;
        let wav;
        try { wav = await toWav(new Blob(chunks, { type: recorder.mimeType })); } catch { onNotice(t('socialChat.voice.failed')); return; }
        const res = await onSend(wav);
        if (!res.ok) onNotice(res.notice);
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

  return { seconds, start, send: () => finish(true), cancel: () => finish(false) };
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

// Takes the message box's place while recording.
export function VoiceBar({ voice, t, centre }) {
  const { t: tr } = useTranslation();
  const clock = `0:${String(voice.seconds).padStart(2, '0')}`.replace('0:60', '1:00');
  const round = { flexShrink: 0, width: 38, height: 38, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' };
  return (
    <div style={{ padding: '8px 12px 12px', flexShrink: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: t.inputBg, border: `1px solid ${t.border}`, borderRadius: 14, padding: 6, ...centre }}>
        <button type="button" onClick={voice.cancel} aria-label={tr('socialChat.voice.cancel')} style={{ ...round, border: 'none', background: 'transparent', color: t.sub }}>
          <Trash2 size={17} />
        </button>
        <span role="status" style={{ flex: 1, fontSize: 13.5, color: t.text }}>{tr('socialChat.voice.recording')} {clock}</span>
        <button type="button" onClick={voice.send} aria-label={tr('socialChat.voice.send')} style={{ ...round, border: 'none', background: 'var(--sp-accent,#dc2626)', color: '#fff' }}>
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}

// One recording inside a message. `local` = the sender's own copy while it is still going up.
// The bucket is private: the link lasts 10 minutes and is asked for again if it has run out.
export function VoiceMessage({ path, local = null, t }) {
  const { t: tr } = useTranslation();
  const [url, setUrl] = useState(local);
  const [gone, setGone] = useState(false);
  const retried = useRef(false);
  const sign = useCallback(() => {
    signedUrls([path]).then(([u]) => (u ? setUrl(u) : setGone(true)), () => setGone(true));
  }, [path]);
  useEffect(() => { if (!local) sign(); }, [local, sign]);
  if (gone) return <span style={{ fontSize: 11.5, color: t.sub }}>{tr('socialChat.voice.gone')}</span>;
  return (
    <audio controls preload="metadata" src={url || undefined} style={{ width: 240, maxWidth: '100%' }}
      onLoadedData={() => { retried.current = false; }}
      onError={() => { if (!url || local) return; if (retried.current) { setGone(true); return; } retried.current = true; sign(); }} />
  );
}
