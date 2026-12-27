// CHAT-SEND: the buyer's forms on the + sheet, plus the viewing form both sides use ("Cadang masa lain" opens it
// for the seller too). Each ends with onSend({ kind, payload, body }). Free text is cleaned of anything that looks
// like a phone or IC number before it is sent (cleanText), the same rule the database applies.
//
// Codes match the Find me form (migration 20261221b): pay 'cash' | 'loan', when 'this_month' | '3_months' | 'looking'.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cardSummary, cleanText, myTimeToIso } from './chatKinds';
import { Field, Choices, SendButton, ErrorLine, Intro, fieldStyle, digits } from './formUi';
import DateField from '../../popups/DateField';
import Select from '../../popups/Select';

const THIS_YEAR = new Date().getFullYear();
const todayMy = () => new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
const plusDaysMy = (n) => new Date(Date.now() + (8 * 3600 + n * 86400) * 1000).toISOString().slice(0, 10);
// Half-hour slots, 9:00 am to 9:00 pm, Malaysia time.
const SLOTS = Array.from({ length: 25 }, (_, i) => `${String(9 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

function useSend(onSend) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async (kind, payload) => {
    if (busy) return;
    setBusy(true); setErr('');
    const ok = await onSend({ kind, payload, body: cardSummary(kind, payload) });
    setBusy(false);
    if (!ok) setErr(t('chatSend.failed'));
  };
  return { busy, err, go };
}

// ---- Kereta trade-in saya ----------------------------------------------------------------------------------------
export function TradeInForm({ onSend }) {
  const { t } = useTranslation();
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [mileage, setMileage] = useState('');
  const [gearbox, setGearbox] = useState(null);
  const [condition, setCondition] = useState(null);
  const { busy, err, go } = useSend(onSend);
  const y = Number(year);
  const ready = cleanText(model, 60).length >= 2 && y >= 1980 && y <= THIS_YEAR + 1;
  return (
    <div>
      <Intro text={t('chatSend.tradeForm.intro')} />
      <Field label={t('chatSend.tradeForm.model')}>
        <input value={model} onChange={(e) => setModel(e.target.value.slice(0, 60))} placeholder={t('chatSend.tradeForm.modelHint')} style={fieldStyle} />
      </Field>
      <div style={{ display: 'flex', gap: 10 }}>
        <div style={{ flex: 1 }}><Field label={t('chatSend.tradeForm.year')}><input inputMode="numeric" value={year} onChange={(e) => setYear(digits(e.target.value, 4))} style={fieldStyle} /></Field></div>
        <div style={{ flex: 1 }}><Field label={t('chatSend.tradeForm.mileage')}><input inputMode="numeric" value={mileage} onChange={(e) => setMileage(digits(e.target.value, 6))} style={fieldStyle} /></Field></div>
      </div>
      <Choices label={t('chatSend.tradeForm.gearbox')} value={gearbox} onChange={setGearbox}
        options={[['auto', t('chatSend.gearbox.auto')], ['manual', t('chatSend.gearbox.manual')]]} />
      <Choices label={t('chatSend.tradeForm.condition')} value={condition} onChange={setCondition}
        options={['excellent', 'good', 'fair', 'needs_work'].map((k) => [k, t(`chatSend.condition.${k}`)])} />
      <ErrorLine text={err} />
      <SendButton busy={busy} disabled={!ready} onClick={() => go('trade_in', {
        model: cleanText(model, 60), year: y, ...(Number(mileage) > 0 ? { mileage: Number(mileage) } : null),
        ...(gearbox ? { gearbox } : null), ...(condition ? { condition } : null),
      })}>{t('chatSend.tradeForm.send')}</SendButton>
    </div>
  );
}

// ---- Cadangkan masa melihat kereta (both sides) ------------------------------------------------------------------
export function ViewingForm({ onSend, intro, ctx }) {
  // CHAT-FIXES: a trade-in inspection uses the same time picker; the card then says "Pemeriksaan trade-in".
  const purpose = ctx?.prefill?.purpose === 'inspection' ? 'inspection' : null;
  const { t } = useTranslation();
  const [date, setDate] = useState(plusDaysMy(1));
  const [time, setTime] = useState('11:00');
  const [place, setPlace] = useState('showroom');
  const { busy, err, go } = useSend(onSend);
  const at = myTimeToIso(date, time);
  const ready = !!at && Date.parse(at) > Date.now();
  return (
    <div>
      <Intro text={intro || t('chatSend.viewingForm.intro')} />
      <div style={{ display: 'flex', gap: 10 }}>
        <div style={{ flex: 1 }}><Field label={t('chatSend.viewingForm.date')}>
          <DateField type="date" value={date} min={todayMy()} max={plusDaysMy(90)} onChange={(e) => setDate(e.target.value)} style={fieldStyle} />
        </Field></div>
        <div style={{ flex: 1 }}><Field label={t('chatSend.viewingForm.time')}>
          <Select value={time} onChange={(e) => setTime(e.target.value)} style={fieldStyle}>
            {SLOTS.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </Field></div>
      </div>
      <Choices label={t('chatSend.viewingForm.place')} value={place} onChange={(v) => setPlace(v || 'showroom')}
        options={[['showroom', t('chatSend.place.showroom')], ['other', t('chatSend.place.other')]]} />
      <ErrorLine text={err || (at && !ready ? t('chatSend.viewingForm.past') : '')} />
      <SendButton busy={busy} disabled={!ready} onClick={() => go('viewing', purpose ? { at, place, purpose } : { at, place })}>{t('chatSend.viewingForm.send')}</SendButton>
    </div>
  );
}

// ---- Minta sebut harga -------------------------------------------------------------------------------------------
export function QuoteRequestForm({ onSend }) {
  const { t } = useTranslation();
  const [note, setNote] = useState('');
  const { busy, err, go } = useSend(onSend);
  return (
    <div>
      <Intro text={t('chatSend.askQuoteForm.intro')} />
      <Field label={t('chatSend.askQuoteForm.note')} hint={t('chatSend.askQuoteForm.noteHint')}>
        <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 120))} style={fieldStyle} />
      </Field>
      <ErrorLine text={err} />
      <SendButton busy={busy} onClick={() => go('quote_request', cleanText(note) ? { note: cleanText(note) } : {})}>{t('chatSend.askQuoteForm.send')}</SendButton>
    </div>
  );
}

// ---- Kemas kini permintaan ---------------------------------------------------------------------------------------
export function RequestUpdateForm({ onSend }) {
  const { t } = useTranslation();
  const [budget, setBudget] = useState('');
  const [monthly, setMonthly] = useState('');
  const [pay, setPay] = useState(null);
  const [when, setWhen] = useState(null);
  const { busy, err, go } = useSend(onSend);
  const ready = Number(budget) > 0 || Number(monthly) > 0 || !!pay || !!when;
  return (
    <div>
      <Intro text={t('chatSend.updateForm.intro')} />
      <div style={{ display: 'flex', gap: 10 }}>
        <div style={{ flex: 1 }}><Field label={t('chatSend.updateCard.budget')}><input inputMode="numeric" value={budget} onChange={(e) => setBudget(digits(e.target.value, 7))} placeholder="RM" style={fieldStyle} /></Field></div>
        <div style={{ flex: 1 }}><Field label={t('chatSend.updateCard.monthly')}><input inputMode="numeric" value={monthly} onChange={(e) => setMonthly(digits(e.target.value, 5))} placeholder="RM" style={fieldStyle} /></Field></div>
      </div>
      <Choices label={t('chatSend.updateCard.pay')} value={pay} onChange={setPay}
        options={[['loan', t('chatSend.pay.loan')], ['cash', t('chatSend.pay.cash')]]} />
      <Choices label={t('chatSend.updateCard.when')} value={when} onChange={setWhen}
        options={['this_month', '3_months', 'looking'].map((k) => [k, t(`chatSend.when.${k}`)])} />
      <ErrorLine text={err} />
      <SendButton busy={busy} disabled={!ready} onClick={() => go('request_update', {
        ...(Number(budget) > 0 ? { budget: Number(budget) } : null), ...(Number(monthly) > 0 ? { monthly: Number(monthly) } : null),
        ...(pay ? { pay } : null), ...(when ? { when } : null),
      })}>{t('chatSend.updateForm.send')}</SendButton>
    </div>
  );
}

