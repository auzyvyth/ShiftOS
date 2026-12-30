// The buyer's name and phone, edited in a sheet opened from /account (29 Dec 2026).
// Bottom sheet on a phone, centred box on desktop. Back closes it.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { supabase } from '../../supabaseClient';
import { useModalHistory } from '../../hooks/useModalHistory';
import PhoneInput from '../ui/PhoneInput';
import { toPlus60, isValidMyPhone, MY_PHONE_ERROR } from '../../lib/phone';

export default function DetailsSheet({ userId, profile, onSaved, onClose }) {
  const { t } = useTranslation();
  const [name, setName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);
  useModalHistory(true, onClose);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  const save = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (phone && !isValidMyPhone(phone)) { toast.error(MY_PHONE_ERROR); return; }
    setSaving(true);
    const patch = { full_name: name.trim() || null, phone: toPlus60(phone) || null };
    const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
    setSaving(false);
    if (error) { toast.error(t('acct.saveFail')); return; }
    onSaved(patch);
    toast.success(t('acct.saved'));
    onClose();
  };

  return createPortal(
    <div className="ac-sheet-back" onClick={onClose}>
      <form className="ac-sheet" onClick={(e) => e.stopPropagation()} onSubmit={save} role="dialog" aria-label={t('acct.detailsTitle')}>
        <div className="ac-sheet-head">
          <h3>{t('acct.detailsTitle')}</h3>
          <button type="button" className="ac-x" onClick={onClose} aria-label={t('acct.close')}><X size={18} /></button>
        </div>
        <label className="ac-label" htmlFor="ac-name">{t('acct.name')}</label>
        <input id="ac-name" className="ac-input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('acct.namePh')} autoComplete="name" />
        <label className="ac-label">{t('acct.phone')}</label>
        <PhoneInput
          value={phone}
          onChange={setPhone}
          aria-label={t('acct.phone')}
          style={{ width: '100%', boxSizing: 'border-box', border: '1px solid rgba(0,0,0,0.12)', borderRadius: 10, fontSize: 16, color: '#111827', fontFamily: 'inherit' }}
          prefixStyle={{ padding: '0 4px 0 13px', color: '#6b7280' }}
          inputStyle={{ padding: '11px 13px 11px 0' }}
        />
        <p className="ac-muted">{t('acct.detailsNote')}</p>
        <button type="submit" className="ac-btn ac-btn-block xd-crimson-fill" disabled={saving}>
          {saving ? t('acct.saving') : t('acct.save')}
        </button>
      </form>
    </div>,
    document.body,
  );
}
