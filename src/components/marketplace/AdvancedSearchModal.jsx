import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { valLabel } from '../../utils/valLabel';
import { X, Search } from 'lucide-react';
import { BRANDS, BODY_TYPES, TRANSMISSIONS, FINANCING_TYPES, MY_STATES, YEARS, MILEAGE_OPTIONS, CONDITION_OPTIONS } from '../../config/marketplaceConfig';
import { useModalHistory } from '../../hooks/useModalHistory';
import Select from '../popups/Select';

// The URL params this modal owns. Everything else in the URL (colour,
// fuel_type, seller_type, sort, hot_deals, page) belongs to other controls and
// is carried through untouched — "More filters" narrows a search, it does not
// start a new one. It used to build a fresh URLSearchParams from its own
// fields alone, so applying it silently dropped every filter set elsewhere.
const OWN_KEYS = [
  'brand', 'body_type', 'condition', 'state', 'year_from', 'year_to',
  'mileage_max', 'transmission', 'financing', 'model', 'variant',
];

export default function AdvancedSearchModal({ open, onClose, heroQ, onApply, currentParams }) {
  const { t } = useTranslation();
  useModalHistory(!!open, onClose);
  const [advBrand,        setAdvBrand]        = useState('');
  const [advBodyType,     setAdvBodyType]     = useState('');
  const [advCondition,    setAdvCondition]    = useState('');
  const [advState,        setAdvState]        = useState('');
  const [advYearFrom,     setAdvYearFrom]     = useState('');
  const [advYearTo,       setAdvYearTo]       = useState('');
  const [advMileageMax,   setAdvMileageMax]   = useState('');
  const [advTransmission, setAdvTransmission] = useState('');
  const [advFinancing,    setAdvFinancing]    = useState('');
  const [advModel,        setAdvModel]        = useState('');
  const [advVariant,      setAdvVariant]      = useState('');

  // Open showing what is already applied, not a blank form — otherwise the
  // panel says "no filters" while the grid behind it is filtered.
  useEffect(() => {
    if (!open) return;
    const g = (k) => currentParams?.get(k) || '';
    setAdvBrand(g('brand'));               setAdvBodyType(g('body_type'));
    setAdvCondition(g('condition'));       setAdvState(g('state'));
    setAdvYearFrom(g('year_from'));        setAdvYearTo(g('year_to'));
    setAdvMileageMax(g('mileage_max'));    setAdvTransmission(g('transmission'));
    setAdvFinancing(g('financing'));       setAdvModel(g('model'));
    setAdvVariant(g('variant'));
  }, [open, currentParams]);

  // Overlay rule 2: lock the page behind the sheet. Without this the
  // marketplace scrolled away underneath it on mobile.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const clearAll = () => {
    setAdvBrand(''); setAdvBodyType(''); setAdvCondition(''); setAdvState('');
    setAdvYearFrom(''); setAdvYearTo(''); setAdvMileageMax(''); setAdvTransmission('');
    setAdvFinancing(''); setAdvModel(''); setAdvVariant('');
  };

  const handleApply = () => {
    // Start from what is already applied; replace only the keys this panel owns
    // (clearing one here must clear it in the URL, so delete first, then set).
    const p = new URLSearchParams(currentParams || undefined);
    OWN_KEYS.forEach(k => p.delete(k));
    p.delete('page');
    // The hero box and budget select are not synced from the URL, so an empty
    // one means "unchanged", not "cleared".
    const q      = heroQ      || p.get('q')         || '';
    // Was `heroBudget || p.get('max_price')`. The hero's budget <select> is
    // gone, so the applied URL param is now the only source.
    const budget = p.get('max_price') || '';
    q      ? p.set('q', q)               : p.delete('q');
    budget ? p.set('max_price', budget)  : p.delete('max_price');
    if (advBrand)        p.set('brand', advBrand);
    if (advBodyType)     p.set('body_type', advBodyType);
    if (advCondition)    p.set('condition', advCondition);
    if (advState)        p.set('state', advState);
    if (advYearFrom)     p.set('year_from', advYearFrom);
    if (advYearTo)       p.set('year_to', advYearTo);
    if (advMileageMax)   p.set('mileage_max', advMileageMax);
    if (advTransmission) p.set('transmission', advTransmission);
    if (advFinancing)    p.set('financing', advFinancing);
    if (advModel)        p.set('model', advModel);
    if (advVariant)      p.set('variant', advVariant);
    onClose();
    onApply(p);
  };

  // Overlay rule 1: portal to document.body, so no parent stacking context
  // (the hero section sets isolation:isolate) can clip the sheet or its blur.
  return createPortal(
    <>
      <div onClick={onClose} style={{ position:'fixed', inset:0, zIndex:200, background:'rgba(0,0,0,0.75)', backdropFilter:'blur(6px)', WebkitBackdropFilter:'blur(6px)' }}/>
      <div className="mp-adv-modal" style={{ position:'fixed', top:'50%', left:'50%', transform:'translate(-50%,-50%)', zIndex:201, width:'min(500px,92vw)', maxHeight:'min(580px,85vh)', overflowY:'auto', background:'#0c0f16', border:'1px solid rgba(255,255,255,0.1)', borderRadius:'20px', fontFamily:"'Outfit',sans-serif", boxShadow:'0 24px 80px rgba(0,0,0,0.7)' }}>

        {/* Header */}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'16px 20px 14px', borderBottom:'1px solid rgba(255,255,255,0.07)', position:'sticky', top:0, background:'#0c0f16', zIndex:1 }}>
          <div>
            <p style={{ margin:0, fontSize:'14px', fontWeight:'700', color:'#fff', fontFamily:"'Outfit',sans-serif" }}>{t('adv.title')}</p>
            <p style={{ margin:0, fontSize:'11px', color:'rgba(255,255,255,0.32)', marginTop:'1px', fontFamily:"'Outfit',sans-serif" }}>{t('adv.sub')}</p>
          </div>
          <button onClick={onClose} style={{ background:'rgba(255,255,255,0.07)', border:'none', color:'rgba(255,255,255,0.55)', width:'30px', height:'30px', borderRadius:'8px', display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
            <X size={13}/>
          </button>
        </div>

        {/* Body */}
        <div style={{ padding:'16px 20px' }}>
          {[
            { key:'condition',    label:t('adv.condition'),   options: CONDITION_OPTIONS.map(c => ({ val:c.value, label:c.value === 'recon' ? t('lst.chip.recon') : t('lst.chip.used') })), get: advCondition,    set: setAdvCondition },
            { key:'transmission', label:t('adv.transmission'), options: TRANSMISSIONS.map(g => ({ val:g, label:valLabel('trans', g) })),                 get: advTransmission, set: setAdvTransmission },
            { key:'financing',    label:t('adv.payment'),      options: FINANCING_TYPES.map(f => ({ val:f.value, label:f.value === 'cash' ? t('lst.chip.cash') : t('lst.chip.loan') })),   get: advFinancing,    set: setAdvFinancing },
          ].map(row => (
            <div key={row.key} style={{ display:'grid', gridTemplateColumns:'90px minmax(0,1fr)', alignItems:'center', gap:'10px', marginBottom:'10px', minHeight:'32px' }}>
              <span style={{ fontSize:'10px', fontWeight:'700', color:'rgba(255,255,255,0.3)', textTransform:'uppercase', letterSpacing:'0.08em', overflowWrap:'anywhere' }}>{row.label}</span>
              <div style={{ display:'flex', gap:'5px', flexWrap:'wrap' }}>
                {row.options.map(o => (
                  <button key={o.val} type="button" onClick={() => row.set(row.get === o.val ? '' : o.val)}
                    style={{ padding:'5px 11px', borderRadius:'6px', border:`1px solid ${row.get===o.val?'#ffffff':'rgba(255,255,255,0.12)'}`, background: row.get===o.val?'#ffffff':'transparent', color: row.get===o.val?'#0f1115':'rgba(255,255,255,0.6)', fontSize:'11px', fontWeight:'600', cursor:'pointer', fontFamily:"'Outfit',sans-serif", transition:'background-color 120ms var(--xd-ease-out), border-color 120ms var(--xd-ease-out), color 120ms var(--xd-ease-out), box-shadow 120ms var(--xd-ease-out), transform 120ms var(--xd-ease-out), opacity 120ms var(--xd-ease-out)' }}>
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div style={{ borderTop:'1px solid rgba(255,255,255,0.06)', margin:'8px 0 14px' }}/>

          <div style={{ display:'grid', gridTemplateColumns:'repeat(2,minmax(0,1fr))', gap:'10px' }}>
            {/* Brand */}
            <div>
              <p style={{ margin:'0 0 5px', fontSize:'9px', fontWeight:'700', color:'rgba(255,255,255,0.28)', textTransform:'uppercase', letterSpacing:'0.08em', fontFamily:"'Outfit',sans-serif", overflowWrap:'anywhere' }}>{t('adv.brand')}</p>
              <div style={{ position:'relative' }}>
                <Select value={advBrand} onChange={e=>{ setAdvBrand(e.target.value); setAdvModel(''); }}
                  style={{ width:'100%', background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.09)', borderRadius:'9px', padding:'9px 26px 9px 11px', color: advBrand?'#fff':'rgba(255,255,255,0.38)', fontSize:'12px', appearance:'none', cursor:'pointer', outline:'none', fontFamily:"'Outfit',sans-serif" }}>
                  <option value="" style={{ background:'#0d1117' }}>{t('adv.allBrands')}</option>
                  {BRANDS.map(b => <option key={b} value={b} style={{ background:'#0d1117' }}>{b}</option>)}
                </Select>
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="2.5" strokeLinecap="round" style={{ position:'absolute', right:8, top:'50%', transform:'translateY(-50%)', pointerEvents:'none' }}><path d="M6 9l6 6 6-6"/></svg>
              </div>
            </div>
            {/* Model */}
            <div>
              <p style={{ margin:'0 0 5px', fontSize:'9px', fontWeight:'700', color:'rgba(255,255,255,0.28)', textTransform:'uppercase', letterSpacing:'0.08em', fontFamily:"'Outfit',sans-serif", overflowWrap:'anywhere' }}>{t('adv.model')}</p>
              <div style={{ position:'relative' }}>
                <input value={advModel} onChange={e=>setAdvModel(e.target.value)} disabled={!advBrand}
                  placeholder={advBrand ? t('adv.modelPh') : t('adv.brandFirst')}
                  style={{ width:'100%', background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.09)', borderRadius:'9px', padding:'9px 11px', color: advModel?'#fff':'rgba(255,255,255,0.38)', fontSize:'12px', outline:'none', fontFamily:"'Outfit',sans-serif", cursor: advBrand?'text':'not-allowed', opacity: advBrand?1:0.4 }} />
              </div>
            </div>
            {[
              { label:t('adv.bodyType'),  val:advBodyType,   set:setAdvBodyType,   opts:BODY_TYPES.map(b=>({v:b,l:valLabel('body', b)})),            placeholder:t('adv.allTypes') },
              { label:t('adv.state'),      val:advState,      set:setAdvState,      opts:MY_STATES.map(s=>({v:s,l:s})),             placeholder:t('adv.allStates') },
              { label:t('adv.maxMileage'),val:advMileageMax, set:setAdvMileageMax, opts:MILEAGE_OPTIONS.map(o=>({v:o.value,l:t('lst.chip.underKm', { n: Number(o.value).toLocaleString('en-MY') })})), placeholder:t('adv.anyKm') },
              { label:t('adv.yearFrom'),  val:advYearFrom,   set:setAdvYearFrom,   opts:YEARS.map(y=>({v:y,l:y})),                 placeholder:t('adv.from') },
              { label:t('adv.yearTo'),    val:advYearTo,     set:setAdvYearTo,     opts:YEARS.map(y=>({v:y,l:y})),                 placeholder:t('adv.to') },
            ].map(({ label, val, set, opts, placeholder }) => (
              <div key={label}>
                <p style={{ margin:'0 0 5px', fontSize:'9px', fontWeight:'700', color:'rgba(255,255,255,0.28)', textTransform:'uppercase', letterSpacing:'0.08em', fontFamily:"'Outfit',sans-serif", overflowWrap:'anywhere' }}>{label}</p>
                <div style={{ position:'relative' }}>
                  <Select value={val} onChange={e=>set(e.target.value)}
                    style={{ width:'100%', background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.09)', borderRadius:'9px', padding:'9px 26px 9px 11px', color: val?'#fff':'rgba(255,255,255,0.38)', fontSize:'12px', appearance:'none', cursor:'pointer', outline:'none', fontFamily:"'Outfit',sans-serif" }}>
                    <option value="" style={{ background:'#0d1117' }}>{placeholder}</option>
                    {opts.map(o => <option key={o.v} value={o.v} style={{ background:'#0d1117' }}>{o.l}</option>)}
                  </Select>
                  <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="2.5" strokeLinecap="round" style={{ position:'absolute', right:8, top:'50%', transform:'translateY(-50%)', pointerEvents:'none' }}><path d="M6 9l6 6 6-6"/></svg>
                </div>
              </div>
            ))}
          </div>

          {advModel && (
            <div style={{ marginTop:'10px' }}>
              <p style={{ margin:'0 0 5px', fontSize:'9px', fontWeight:'700', color:'rgba(255,255,255,0.28)', textTransform:'uppercase', letterSpacing:'0.08em', fontFamily:"'Outfit',sans-serif" }}>{t('adv.variant')}</p>
              <input type="text" value={advVariant} onChange={e=>setAdvVariant(e.target.value)} placeholder={t('adv.variantPh')}
                style={{ width:'100%', background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.09)', borderRadius:'9px', padding:'9px 11px', color:'#fff', fontSize:'12px', outline:'none', fontFamily:"'Outfit',sans-serif", boxSizing:'border-box' }}/>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding:'12px 20px', borderTop:'1px solid rgba(255,255,255,0.07)', display:'flex', gap:'8px', position:'sticky', bottom:0, background:'#0c0f16' }}>
          <button type="button" onClick={clearAll}
            style={{ flex:1, background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.09)', color:'rgba(255,255,255,0.5)', fontSize:'12px', fontWeight:'600', borderRadius:'10px', padding:'10px', cursor:'pointer', fontFamily:"'Outfit',sans-serif" }}>
            {t('adv.clearAll')}
          </button>
          <button type="button" onClick={handleApply}
            style={{ flex:2, background:'#dc2626', border:'none', color:'white', fontSize:'12px', fontWeight:'700', borderRadius:'10px', padding:'10px', cursor:'pointer', fontFamily:"'Outfit',sans-serif", display:'flex', alignItems:'center', justifyContent:'center', gap:'6px' }}>
            <Search size={12}/> {t('adv.search')}
          </button>
        </div>
      </div>
    </>,
    document.body,
  );
}
