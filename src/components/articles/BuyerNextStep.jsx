import React from 'react';
import { Link } from 'react-router-dom';

// SEO-GUIDE (2026-12-26): the way on from a buyer guide that does not use ArticleKit: the cars
// listed, or name the car on Find Me. Crawlers get the same two links from api/og.js.
export default function BuyerNextStep() {
  return (
    <aside aria-label="Langkah seterusnya" style={{ maxWidth: 760, margin: '0 auto', padding: '24px 20px 48px', fontFamily: 'Outfit, sans-serif', color: '#111827' }}>
      <div style={{ borderTop: '1px solid rgba(0,0,0,0.12)', paddingTop: 24 }}>
        <p style={{ fontSize: 15, lineHeight: 1.6, margin: '0 0 8px' }}>Dah tahu kereta yang anda mahu? Namakan kereta itu, dan penjual yang ada unitnya boleh menjawab. Percuma untuk pembeli.</p>
        <p style={{ margin: 0, display: 'flex', flexWrap: 'wrap', columnGap: 20, fontSize: 14, fontWeight: 600 }}>
          <Link to="/find-me" style={{ color: '#111827', padding: '12px 0' }}>Namakan kereta anda</Link>
          <Link to="/showroom" style={{ color: '#111827', padding: '12px 0' }}>Lihat kereta dijual</Link>
        </p>
      </div>
    </aside>
  );
}
