import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { publicClient } from '../../supabaseClient';
import { withTimeout } from '../../config/marketplaceConfig';
import { HUB_LIVE, HUB_ROW_COLS, HUB_BASE, buildHubs } from '../../utils/modelHubs';

// Real <a> links from the home page and /showroom to the model hubs
// (/used-cars/:brand/:model). The quick-filter pills are buttons that change the
// URL on click, so Google never follows them; without these links the hubs
// were reachable only from the footer's "/used-cars" and from car-page
// breadcrumbs. Models come from the same live rows and the same grouping
// (buildHubs) as the hubs themselves, so a link never points at an empty hub.
let cache = null;

function topModels(rows, limit) {
  return buildHubs(rows)
    .flatMap((b) => b.models.map((m) => ({ ...m, brand: b.brand })))
    .filter((m) => m.count >= 2)
    .sort((a, b) => b.count - a.count || a.model.localeCompare(b.model))
    .slice(0, limit);
}

export default function PopularModels({ limit = 8 }) {
  const { t } = useTranslation();
  const [models, setModels] = useState(cache);

  useEffect(() => {
    if (cache) return undefined;
    let alive = true;
    withTimeout(
      publicClient
        .from('public_car_listings')
        .select(HUB_ROW_COLS)
        .in('status', HUB_LIVE)
        .eq('is_model_card', false)
        .limit(5000),
    ).then(({ data, error }) => {
      if (!alive || error) return;
      cache = topModels(data || [], limit);
      setModels(cache);
    }).catch(() => {});
    return () => { alive = false; };
  }, [limit]);

  if (!models || models.length === 0) return null;

  return (
    <nav aria-label={t('mkt.popular.title')} style={{ display: 'flex', alignItems: 'center', gap: 8, overflowX: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none', marginTop: 12, paddingBottom: 2 }}>
      <span style={{ fontSize: 10, fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.08em', fontFamily: "'Outfit',sans-serif", whiteSpace: 'nowrap', flexShrink: 0 }}>
        {t('mkt.popular.title')}
      </span>
      {models.map((m) => (
        <Link key={m.path} to={m.path} className="mp-seg-btn" style={{ textDecoration: 'none', background: '#fff', border: '1px solid rgba(0,0,0,0.08)', borderRadius: 8, flexShrink: 0 }}>
          {m.brand} {m.model} <span style={{ opacity: 0.55 }}>({m.count})</span>
        </Link>
      ))}
      <Link to={HUB_BASE} style={{ fontSize: 12, fontWeight: 600, color: '#111827', fontFamily: "'Outfit',sans-serif", whiteSpace: 'nowrap', flexShrink: 0 }}>
        {t('mkt.popular.all')} →
      </Link>
    </nav>
  );
}
