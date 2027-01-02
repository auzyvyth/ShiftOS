import React, { useEffect, useState } from 'react';
import { coverFor, FALLBACK_COVER } from '../../config/articleCovers';

// An article's picture. A broken link (a deleted upload or catalogue photo) falls back to the site art.
export default function ArticleCover({ slug, uploads, eager = false }) {
  const { src, fit, zoom } = coverFor(slug, uploads);
  const [broken, setBroken] = useState(false);
  useEffect(() => { setBroken(false); }, [src]);
  return (
    <img
      className={`ar-img ${!broken && fit === 'cover' ? 'is-photo' : 'is-cut'}`}
      src={broken ? FALLBACK_COVER : src}
      alt=""
      loading={eager ? 'eager' : 'lazy'}
      style={{ '--zoom': broken ? 0.9 : zoom }}
      onError={() => setBroken(true)}
    />
  );
}
