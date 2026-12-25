// The walkthrough video on a car's public page (CAR-VIDEO, 2026-12-25).
// Used twice in src/pages/CarDetailPage.jsx (both page layouts).
// car_listings.video_url holds either an uploaded MP4 in R2 (played here in a <video>, tall,
// because phone clips are vertical) or a YouTube / TikTok / Instagram link (the old 16:9 embed).
// Rules: supabase/functions/_shared/carVideo.js, src/utils/videoEmbed.js.
import React from 'react';
import { getEmbedUrl } from '../../utils/videoEmbed';
import { isDirectVideoUrl } from '../../../supabase/functions/_shared/carVideo.js';

export const hasWalkthroughVideo = (url) => isDirectVideoUrl(url) || !!getEmbedUrl(url);

export default function CarWalkthroughVideo({ url, title, border }) {
  if (isDirectVideoUrl(url)) {
    return (
      <div style={{ borderRadius: 12, overflow: 'hidden', border, background: '#000', maxWidth: 380 }}>
        <video src={url} controls playsInline preload="metadata" title={title} style={{ display: 'block', width: '100%', maxHeight: '75vh', background: '#000' }} />
      </div>
    );
  }
  const embed = getEmbedUrl(url);
  if (!embed) return null;
  return (
    <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, borderRadius: 12, overflow: 'hidden', border }}>
      <iframe src={embed} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} allowFullScreen title={title} />
    </div>
  );
}
