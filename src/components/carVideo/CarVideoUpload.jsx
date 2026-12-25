// "Upload a video" for one car (CAR-VIDEO, 2026-12-25). Shown in the car form's Photos step, under
// the walkthrough-link box (src/components/CarForm.jsx), for Lite, Premium and dealer listings alike.
//
// Flow: pick a video on the phone -> shrink it on the phone (src/lib/carVideo/shrinkVideo.js) ->
// put it in R2 with a signed link (src/lib/carVideo/videoStorage.js -> edge function
// `car-video-upload`) -> the public address goes into the form's `video_url`, saved with the car.
// Nothing touches the database until the seller saves the car.
// Before R2 is set up, the store answers `preview`: the seller watches the shrunk clip and is told it
// cannot be saved yet. The form value is not changed then.
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Film, X as XIcon } from 'lucide-react';
import { shrinkVideo } from '../../lib/carVideo/shrinkVideo';
import { getVideoStore } from '../../lib/carVideo/videoStorage';
import { isDirectVideoUrl, VIDEO_MAX_S } from '../../../supabase/functions/_shared/carVideo.js';

const mb = (n) => (n / (1024 * 1024)).toFixed(n < 10 * 1024 * 1024 ? 1 : 0);

export default function CarVideoUpload({ value, onChange }) {
  const { t } = useTranslation();
  const fileRef = useRef(null);
  const abortRef = useRef(null);
  const [phase, setPhase] = useState('idle'); // idle | shrink | upload | preview | error
  const [pct, setPct] = useState(0);
  const [info, setInfo] = useState(null); // { before, after, trimmed }
  const [previewUrl, setPreviewUrl] = useState('');
  const [err, setErr] = useState('');

  // Stop any shrink / upload when the form closes; free the preview clip when it changes.
  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const pick = async (file) => {
    if (!file) return;
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setErr(''); setInfo(null); setPct(0); setPhase('shrink'); setPreviewUrl('');
    try {
      const out = await shrinkVideo(file, { onProgress: setPct, signal: ac.signal });
      if (ac.signal.aborted) return;
      setInfo({ before: file.size, after: out.blob.size, trimmed: out.trimmed });
      setPct(0); setPhase('upload');
      const res = await getVideoStore().upload(out.blob, { onProgress: setPct, signal: ac.signal });
      if (ac.signal.aborted) return;
      if (res.preview) {
        setPreviewUrl(URL.createObjectURL(out.blob));
        setPhase('preview');
        return;
      }
      onChange(res.url);
      setPhase('idle');
    } catch (e) {
      if (ac.signal.aborted || e?.code === 'cancelled') { setPhase('idle'); return; }
      setErr(t(`carVideo.err.${e?.code || 'generic'}`, { defaultValue: t('carVideo.err.generic'), max: VIDEO_MAX_S }));
      setPhase('error');
    }
  };

  const cancel = () => { abortRef.current?.abort(); setPhase('idle'); };
  const busy = phase === 'shrink' || phase === 'upload';
  const saved = isDirectVideoUrl(value);

  return (
    <div className="mt-2 space-y-2">
      {saved && !busy && (
        <div className="space-y-2">
          <video src={value} controls playsInline preload="metadata" className="w-full max-w-[240px] bg-black border border-gray-200" style={{ maxHeight: 420 }} />
          <div className="flex gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} className="px-3 py-2 text-sm border border-gray-300 text-gray-700">{t('carVideo.replace')}</button>
            <button type="button" onClick={() => onChange('')} className="px-3 py-2 text-sm border border-gray-300 text-red-600">{t('carVideo.remove')}</button>
          </div>
        </div>
      )}

      {!saved && !busy && (
        <button type="button" onClick={() => fileRef.current?.click()} className="w-full flex items-center justify-center gap-2 px-4 py-3 border border-dashed border-gray-300 text-sm text-gray-700 hover:border-gray-400">
          <Film className="w-4 h-4" /> {t('carVideo.upload')}
        </button>
      )}
      {!saved && phase === 'idle' && <p className="text-xs text-gray-400">{t('carVideo.hint', { max: VIDEO_MAX_S })}</p>}

      {busy && (
        <div className="border border-gray-200 p-3 space-y-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <div className="flex justify-between text-xs text-gray-600">
            <span>{t(phase === 'shrink' ? 'carVideo.shrinking' : 'carVideo.uploading')}</span>
            <span className="tabular-nums">{pct}%</span>
          </div>
          <div className="h-1.5 bg-gray-100"><div className="h-1.5 bg-red-600 transition-all" style={{ width: `${pct}%` }} /></div>
          {phase === 'shrink' && <p className="text-xs text-gray-400">{t('carVideo.keepOpen')}</p>}
          <button type="button" onClick={cancel} className="inline-flex items-center gap-1 text-xs text-gray-500"><XIcon className="w-3 h-3" /> {t('carVideo.cancel')}</button>
        </div>
      )}

      {info && phase !== 'shrink' && (
        <p className="text-xs text-gray-500">
          {t('carVideo.sizes', { before: mb(info.before), after: mb(info.after) })}
          {info.trimmed ? ` ${t('carVideo.trimmed', { max: VIDEO_MAX_S })}` : ''}
        </p>
      )}

      {phase === 'preview' && previewUrl && (
        <div className="space-y-2">
          <video src={previewUrl} controls playsInline className="w-full max-w-[240px] bg-black border border-gray-200" style={{ maxHeight: 420 }} />
          <p className="text-xs text-amber-700">{t('carVideo.previewOnly')}</p>
        </div>
      )}

      {phase === 'error' && <p className="text-xs text-red-600">{err}</p>}

      <input
        ref={fileRef}
        type="file"
        accept="video/mp4,video/quicktime,video/*"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; pick(f); }}
      />
    </div>
  );
}
