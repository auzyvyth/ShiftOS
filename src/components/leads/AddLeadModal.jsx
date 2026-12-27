import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useModalHistory } from '../../hooks/useModalHistory';
import { toast } from 'sonner';
import { X, UserPlus, Search } from 'lucide-react';
import { supabase } from '../../supabaseClient';
import PhoneInput from '../ui/PhoneInput';
import { isValidMyPhone, MY_PHONE_ERROR } from '../../lib/phone';
import { useProfile, getDealerIdFromProfile } from '../../hooks/useProfile';
import { INCOME_OPTIONS, EMPLOYMENT_OPTIONS, SOURCE_CONFIG, LEAD_SOURCE_DB_VALUES, STAGE_ORDER, STAGE_CONFIG } from '../../lib/leadsHelpers';
import { useTranslation } from 'react-i18next';
import DateField from '../popups/DateField';
import Select from '../popups/Select';

const inp = "w-full bg-white border border-gray-200 rounded-lg px-3.5 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-red-400 transition-all";
const sel = inp + " appearance-none";

const EMPTY = {
  buyer_name:     '',
  phone:          '',
  buyer_ic:       '',
  buyer_email:    '',
  buyer_address:  '',
  lead_source:    '',
  car_listing_id: '',
  employment_type:'',
  income_bracket: '',
  notes:          '',
  assigned_to:    '',
  stage:          'new',
  follow_up_at: '',
};

export default function AddLeadModal({ onClose, onAdd, teamMembers = [] }) {
  const { t } = useTranslation();
  const { profile } = useProfile();
  const [form, setForm]       = useState(EMPTY);
  const [cars, setCars]       = useState([]);
  const [carSearch, setCarSearch] = useState('');
  const [saving, setSaving]   = useState(false);
  const [errors, setErrors]   = useState({});
  // Overlay rules (CLAUDE.md, DASH-TEST 11): Back closes it (and asks first once something
  // is typed), the page behind does not scroll, and it is portalled out of the Leads tab.
  useModalHistory(true, onClose, { isDirty: () => JSON.stringify(form) !== JSON.stringify(EMPTY) });
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  useEffect(() => {
    async function load() {
      const dealerId = getDealerIdFromProfile(profile);
      if (!dealerId) return;
      const { data } = await supabase
        .from('car_listings')
        .select('id, brand, model, year, variant, selling_price')
        .eq('dealer_id', dealerId)
        .neq('status', 'sold')
        .order('brand');
      setCars(data || []);
    }
    load();
  }, [profile]);

  const filtered = cars.filter(c => {
    const q = carSearch.toLowerCase();
    return !q || [c.brand, c.model, c.year?.toString(), c.variant].join(' ').toLowerCase().includes(q);
  });

  function set(k, v) {
    setForm(p => ({ ...p, [k]: v }));
    if (errors[k]) setErrors(p => ({ ...p, [k]: '' }));
  }

  function validate() {
    const e = {};
    if (!form.buyer_name.trim()) e.buyer_name  = 'Required';
    if (!form.phone.trim())      e.phone        = 'Required';
    else if (!isValidMyPhone(form.phone)) e.phone = MY_PHONE_ERROR;
    if (!form.lead_source)       e.lead_source  = 'Required';
    return e;
  }

  async function handleSubmit(e) {
    e?.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setSaving(true);
    try {
      const payload = {
        buyer_name:     form.buyer_name.trim(),
        phone:          form.phone.trim(),
        buyer_ic:       form.buyer_ic.trim()      || null,
        buyer_email:    form.buyer_email.trim()   || null,
        buyer_address:  form.buyer_address.trim() || null,
        lead_source:    form.lead_source,
        stage:          form.stage || 'new',
        car_listing_id: form.car_listing_id || null,
        employment_type:form.employment_type || null,
        income_bracket: form.income_bracket  || null,
        // Both columns: the salesman's own panel reads salesman_id, so a lead
        // saved with only assigned_to never showed up for the rep it was given to.
        assigned_to:    form.assigned_to     || null,
        salesman_id:    form.assigned_to     || null,
        notes:          form.notes.trim()    || null,
        follow_up_at:   form.follow_up_at    || null,
      };
      await onAdd(payload);
      onClose();
    } catch (err) {
      console.error(err);
      toast.error(err?.message || 'Failed to add lead — please try again');
      setSaving(false);
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div
        className="relative w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-xl overflow-hidden"
        style={{ background: '#fff', border: '1px solid #e5e7eb', boxShadow: '0 20px 60px rgba(0,0,0,0.15)', fontFamily: "system-ui, sans-serif" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 flex-shrink-0" style={{ borderBottom: '1px solid #f3f4f6' }}>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#f5f6f8', border: 'none' }}>
              <UserPlus className="w-4 h-4 text-red-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 text-sm">{t("addLead.addLead")}</h3>
              <p className="text-xs text-gray-500">{t("addLead.newBuyerEnquiry")}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700 p-1 transition-colors rounded-lg hover:bg-gray-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 px-5 py-4 space-y-4">

          {/* Buyer name */}
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">{t("addLead.buyerName")} <span className="text-red-500">*</span></label>
            <input
              value={form.buyer_name}
              onChange={e => set('buyer_name', e.target.value)}
              className={`${inp} ${errors.buyer_name ? 'border-red-400 bg-gray-100' : ''}`}
              placeholder={t("addLead.eGAhmadFaiz")}
            />
            {errors.buyer_name && <p className="text-xs text-red-500 mt-1">{errors.buyer_name}</p>}
          </div>

          {/* Phone */}
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">{t("addLead.phoneNumber")} <span className="text-red-500">*</span></label>
            <PhoneInput
              value={form.phone}
              onChange={v => set('phone', v)}
              className={`border rounded-lg ${errors.phone ? 'border-red-400' : 'border-gray-200'} bg-white`}
              prefixClassName="px-3 py-2.5 text-gray-500 text-sm whitespace-nowrap border-r border-gray-200 bg-gray-50 flex-shrink-0"
              inputClassName="flex-1 min-w-0 bg-transparent border-none outline-none text-gray-900 text-sm px-3 py-2.5"
            />
            {errors.phone && <p className="text-xs text-red-500 mt-1">{errors.phone}</p>}
          </div>

          {/* IC + Email — for HP / loan applications */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">{t("addLead.icNumber")}</label>
              <input
                value={form.buyer_ic}
                onChange={e => set('buyer_ic', e.target.value)}
                className={inp}
                placeholder="e.g. 900101-14-5566"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">{t("addLead.email")}</label>
              <input
                value={form.buyer_email}
                onChange={e => set('buyer_email', e.target.value)}
                className={inp}
                type="email"
                placeholder="buyer@email.com"
              />
            </div>
          </div>

          {/* Address */}
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">{t("addLead.address")}</label>
            <input
              value={form.buyer_address}
              onChange={e => set('buyer_address', e.target.value)}
              className={inp}
              placeholder={t("addLead.mailingResidentialAddress")}
            />
          </div>

          {/* Source + Stage */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">{t("addLead.leadSource")} <span className="text-red-500">*</span></label>
              <Select
                value={form.lead_source}
                onChange={e => set('lead_source', e.target.value)}
                className={`${sel} ${errors.lead_source ? 'border-red-400 bg-gray-100' : ''}`}
              >
                <option value="" disabled>{t("addLead.select")}</option>
                {LEAD_SOURCE_DB_VALUES.map(k => (
                  <option key={k} value={k}>{SOURCE_CONFIG[k]?.label || k}</option>
                ))}
              </Select>
              {errors.lead_source && <p className="text-xs text-red-500 mt-1">{errors.lead_source}</p>}
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">{t("addLead.initialStage")}</label>
              <Select value={form.stage} onChange={e => set('stage', e.target.value)} className={sel}>
                {STAGE_ORDER.map(s => (
                  <option key={s} value={s}>{STAGE_CONFIG[s]?.label || s}</option>
                ))}
              </Select>
            </div>
          </div>

          {/* Car of interest */}
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">{t("addLead.carOfInterest")}</label>
            <div className="relative mb-1.5">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
              <input
                value={carSearch}
                onChange={e => setCarSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm text-gray-900 placeholder-gray-400 rounded-lg bg-white border border-gray-200 focus:outline-none focus:border-red-400"
                placeholder={t("addLead.searchBrandModel")}
              />
            </div>
            <Select
              value={form.car_listing_id}
              onChange={e => set('car_listing_id', e.target.value)}
              className={sel}
              size={filtered.length > 0 ? Math.min(filtered.length + 1, 5) : 2}
            >
              <option value="">{t("addLead.noSpecificCar")}</option>
              {filtered.map(c => (
                <option key={c.id} value={c.id}>
                  {c.year} {c.brand} {c.model}{c.variant ? ` ${c.variant}` : ''}{c.selling_price ? ` · RM ${c.selling_price.toLocaleString()}` : ''}
                </option>
              ))}
            </Select>
          </div>

          {/* Follow-up date */}
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">{t("addLead.followUpDateOptional")}</label>
            <DateField
              type="datetime-local"
              value={form.follow_up_at}
              onChange={e => set('follow_up_at', e.target.value)}
              className={inp}
            />
          </div>

          {/* Employment + Income */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">{t("addLead.employment")}</label>
              <Select value={form.employment_type} onChange={e => set('employment_type', e.target.value)} className={sel}>
                <option value="">—</option>
                {EMPLOYMENT_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">{t("addLead.monthlyIncome")}</label>
              <Select value={form.income_bracket} onChange={e => set('income_bracket', e.target.value)} className={sel}>
                <option value="">—</option>
                {INCOME_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
              </Select>
            </div>
          </div>

          {/* Assign to */}
          {teamMembers.length > 0 && (
            <div>
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">{t("addLead.assignTo")}</label>
              <Select value={form.assigned_to} onChange={e => set('assigned_to', e.target.value)} className={sel}>
                <option value="">{t("addLead.unassigned")}</option>
                {teamMembers.map(m => <option key={m.id} value={m.id}>{m.full_name}</option>)}
              </Select>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-1.5">{t("addLead.notesOptional")}</label>
            <textarea
              value={form.notes}
              onChange={e => set('notes', e.target.value)}
              rows={3}
              placeholder={t("addLead.anyAdditionalContext")}
              className={inp + " resize-none"}
            />
          </div>
        </form>

        {/* Footer */}
        <div className="px-5 py-4 flex gap-3 flex-shrink-0" style={{ borderTop: '1px solid #f3f4f6' }}>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-4 py-2.5 rounded-lg text-sm text-gray-600 hover:text-gray-900 transition-all border border-gray-200 hover:bg-gray-50"
          >
            {t("addLead.cancel")}
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving}
            className="flex-1 px-4 py-2.5 rounded-lg text-sm text-white font-semibold disabled:opacity-50 transition-all"
            style={{ background: 'linear-gradient(135deg,#dc2626,#b91c1c)', boxShadow: '0 2px 10px rgba(220,38,38,0.28)' }}
          >
            {saving ? t("addLead.adding") : t("addLead.addLead")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
