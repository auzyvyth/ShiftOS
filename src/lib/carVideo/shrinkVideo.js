// Shrink a car video ON THE PHONE before it uploads (CAR-VIDEO, 2026-12-25).
//
// What it does: a 60 s phone video is often 100 to 400 MB. This re-encodes it to H.264 + AAC MP4 at
// 720p (the long side at most 1280 px), about 2.5 Mbit/s, so 60 s comes to roughly 20 MB, and keeps
// only the first 60 s (VIDEO_MAX_S, supabase/functions/_shared/carVideo.js), because every network
// we post to takes 3 to 60 s. Runs in the browser with WebCodecs through `mediabunny` (already a
// dependency for the motion poster, src/components/poster/MotionPosterSheet.jsx), loaded only when a
// seller picks a video.
//
// Used by: src/components/carVideo/CarVideoUpload.jsx.
// When the phone cannot re-encode (old browser, no WebCodecs), a file that is already an MP4 under
// VIDEO_MAX_BYTES and 60 s or less is used as it is; anything else fails with `cannot_shrink`.
import { VIDEO_MIN_S, VIDEO_MAX_S, VIDEO_MAX_BYTES } from '../../../supabase/functions/_shared/carVideo.js';

const LONG_SIDE = 1280;
const VIDEO_BITRATE = 2_500_000;
const AUDIO_BITRATE = 96_000;

export class VideoError extends Error {
  constructor(code, extra = {}) { super(code); this.code = code; Object.assign(this, extra); }
}

/**
 * @param {File} file
 * @param {{ onProgress?: (pct:number)=>void, signal?: AbortSignal }} [opts]
 * @returns {Promise<{ blob: Blob, seconds: number, trimmed: boolean, width: number, height: number, shrunk: boolean }>}
 */
export async function shrinkVideo(file, { onProgress, signal } = {}) {
  const m = await import('mediabunny');
  const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
  let track;
  let duration;
  try {
    track = await input.getPrimaryVideoTrack();
    duration = await input.computeDuration();
  } catch {
    throw new VideoError('unreadable');
  }
  if (!track) throw new VideoError('unreadable');
  if (!(duration >= VIDEO_MIN_S)) throw new VideoError('too_short', { seconds: duration });
  const trimmed = duration > VIDEO_MAX_S + 0.25;
  const seconds = Math.min(duration, VIDEO_MAX_S);

  const w0 = track.displayWidth;
  const h0 = track.displayHeight;
  const scale = Math.min(1, LONG_SIDE / Math.max(w0, h0));
  // Even numbers: H.264 encoders refuse odd sizes.
  const even = (n) => Math.max(2, Math.round(n / 2) * 2);
  const width = even(w0 * scale);
  const height = even(h0 * scale);

  const output = new m.Output({ format: new m.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new m.BufferTarget() });
  let conversion = null;
  try {
    conversion = await m.Conversion.init({
      input,
      output,
      video: { width, height, fit: 'contain', codec: 'avc', bitrate: VIDEO_BITRATE, forceTranscode: true, frameRate: 30 },
      audio: { codec: 'aac', bitrate: AUDIO_BITRATE },
      trim: trimmed ? { start: 0, end: VIDEO_MAX_S } : undefined,
      showWarnings: false,
    });
  } catch {
    conversion = null;
  }
  // The video must survive; a missing audio track is fine (many car clips are silent).
  const videoLost = conversion?.discardedTracks?.some((d) => d.track?.type === 'video');
  if (!conversion || !conversion.isValid || videoLost) {
    return keepOriginal(file, duration, w0, h0);
  }
  if (signal) signal.addEventListener('abort', () => { conversion.cancel().catch(() => {}); }, { once: true });
  conversion.onProgress = (p) => onProgress?.(Math.round(p * 100));
  try {
    await conversion.execute();
  } catch (e) {
    if (signal?.aborted) throw new VideoError('cancelled');
    return keepOriginal(file, duration, w0, h0, e);
  }
  const buf = output.target.buffer;
  if (!buf || !buf.byteLength) return keepOriginal(file, duration, w0, h0);
  const blob = new Blob([buf], { type: 'video/mp4' });
  // A clip that was already small can come out bigger; keep whichever is smaller if both fit.
  const better = !trimmed && isMp4(file) && file.size < blob.size && file.size <= VIDEO_MAX_BYTES ? file : blob;
  if (better.size > VIDEO_MAX_BYTES) throw new VideoError('too_big', { bytes: better.size });
  return { blob: better, seconds, trimmed, width: better === file ? w0 : width, height: better === file ? h0 : height, shrunk: better !== file };
}

function isMp4(file) {
  return file.type === 'video/mp4' || /\.mp4$/i.test(file.name || '');
}

function keepOriginal(file, duration, w, h, cause) {
  if (isMp4(file) && file.size <= VIDEO_MAX_BYTES && duration <= VIDEO_MAX_S + 0.25) {
    return { blob: new Blob([file], { type: 'video/mp4' }), seconds: duration, trimmed: false, width: w, height: h, shrunk: false };
  }
  if (cause) console.warn('car video shrink failed', cause);
  throw new VideoError('cannot_shrink');
}
