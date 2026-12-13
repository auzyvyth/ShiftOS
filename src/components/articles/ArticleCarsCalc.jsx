// "Sedang dijual di Drevo" strip + monthly calculator for the buying-guide articles.
// Real cars only (useLiveCars); fewer than 2 = the whole block hides, never a made-up car.
// Maths: financing.js only (EIR on the reducing balance, the car's starting rate: defaultEir, RATE-ONE). Always an estimate:
// the bank decides. No rebate, promo or approval wording.
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import useLiveCars from './useLiveCars';
import { useKit } from './ArticleKit';
import { loanTotals, defaultEir } from '../../utils/financing';
import { cdnImg } from '../../utils/img';

const DEPOSITS = [0, 10, 20, 30];
const YEARS = [5, 7, 9];
const rm = (n) => `RM ${Math.round(n).toLocaleString('en-MY')}`;

export default function ArticleCarsCalc({ condition = 'recon', eyebrow = 'Sedang dijual di Drevo', title = 'Harga sebenar, kira bulanan' }) {
  const { cars } = useLiveCars(condition);
  const { setCalc, markCalc } = useKit();
  const [pick, setPick] = useState(0);
  const [dep, setDep] = useState(10);
  const [yrs, setYrs] = useState(7);
  const show = cars.length >= 2;
  const car = cars[Math.min(pick, cars.length - 1)];
  // Every car here has the block's condition (useLiveCars filters on it), so a "new" block of Protons starts at 4.8%.
  const rate = defaultEir(car ? { brand: car.brand, condition } : null);

  const out = useMemo(() => {
    if (!car) return null;
    const loan = car.price * (1 - dep / 100);
    return { loan, ...loanTotals(loan, rate, yrs * 12) };
  }, [car, dep, yrs, rate]);

  useEffect(() => { markCalc(show); return () => markCalc(false); }, [show, markCalc]);
  useEffect(() => {
    if (!show || !car || !out) { setCalc(null); return; }
    setCalc({ name: `${car.year ? `${car.year} ` : ''}${car.brand} ${car.model}`, monthlyFmt: Math.round(out.monthly).toLocaleString('en-MY'), note: `${dep}% deposit, ${yrs} tahun, ${rate}% EIR` });
  }, [show, car, out, dep, yrs, rate, setCalc]);

  if (!show) return null;
  return (
    <div id="kira" className="ak-sec">
      <div className="ak-eyebrow" style={{ marginBottom: 6 }}>{eyebrow}</div>
      <h3 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 14px' }}>{title}</h3>
      <div style={{ display: 'flex', gap: 12, overflowX: 'auto', padding: '2px 2px 8px' }}>
        {cars.map((c, i) => (
          <button key={c.id} type="button" aria-pressed={pick === i} onClick={() => setPick(i)} className="ak-lift"
            style={{ flex: 'none', width: 190, textAlign: 'left', cursor: 'pointer', borderRadius: 14, padding: 12, font: "inherit",
              border: pick === i ? '1px solid #0f1115' : '1px solid rgba(0,0,0,.06)', background: pick === i ? '#0f1115' : '#fff', color: pick === i ? '#fff' : '#111827' }}>
            <img src={cdnImg(c.photo, 300, 65)} alt={`${c.brand} ${c.model}`} loading="lazy" width="166" height="96"
              style={{ width: '100%', height: 96, objectFit: 'cover', borderRadius: 10, marginBottom: 8, display: 'block' }} />
            <div style={{ fontSize: 12, opacity: .7 }}>{c.year || ''}</div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{c.brand} {c.model}</div>
            <div style={{ fontSize: 15, fontWeight: 800, marginTop: 4 }}>{rm(c.price)}</div>
          </button>
        ))}
      </div>
      <div className="ak-card" style={{ padding: 22, marginTop: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'baseline' }}>
          <div style={{ fontSize: 16, fontWeight: 700 }}>{car.year ? `${car.year} ` : ''}{car.brand} {car.model}, {rm(car.price)}</div>
          <Link to={`/showroom/${car.slug}`} style={{ fontSize: 14, fontWeight: 600, color: '#dc2626' }}>Buka iklan</Link>
        </div>
        <div className="ak-eyebrow" style={{ margin: '16px 0 8px' }}>Deposit</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {DEPOSITS.map((d) => (<button key={d} type="button" className="ak-chip" aria-pressed={dep === d} onClick={() => setDep(d)}>{d === 0 ? 'Tiada' : `${d}%`}</button>))}
        </div>
        <div className="ak-eyebrow" style={{ margin: '16px 0 8px' }}>Tempoh</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {YEARS.map((y) => (<button key={y} type="button" className="ak-chip" aria-pressed={yrs === y} onClick={() => setYrs(y)}>{y} tahun</button>))}
        </div>
        <div style={{ fontSize: 12, color: '#4b5563', marginTop: 18 }}>Anggaran bayaran bulanan</div>
        <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 'clamp(46px,9vw,64px)', lineHeight: 1, color: '#dc2626' }}>{rm(out.monthly)}</div>
        <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', fontSize: 14, color: '#374151', marginTop: 10 }}>
          <span>Pinjaman {rm(out.loan)}</span><span>Jumlah faedah {rm(out.totalInterest)}</span>
        </div>
        <div style={{ fontSize: 12, lineHeight: 1.5, color: '#6b7280', marginTop: 12 }}>
          Contoh pada kadar {rate}% EIR, baki berkurangan. Anggaran sahaja, bank yang menentukan kadar dan kelulusan.
        </div>
      </div>
    </div>
  );
}
