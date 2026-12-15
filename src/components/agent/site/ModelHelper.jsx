import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { helperModels, monthlyBands, buildQuestions, recommend, pickFacts, modelRm as rm } from '../../../utils/modelPick';

// "Not sure which model?" (PAGE-SITE 2): a few questions, then ONE model to look at
// first. The questions are built from THIS advisor's lineup (buildQuestions): the
// shapes they really sell, the fuel types they really have, a budget band cut from
// their own prices; a question the data cannot answer is not asked. The pick shows
// from the first answer and refines as the buyer answers more. Rules are in
// modelPick.js: shape, fuel and people are rules, the budget is a rule on the monthly
// estimate, "what matters most" only orders what is left, and every line under the
// pick quotes the model's own facts. Never "best", never an approval.


export default function ModelHelper({ cars, infos, firstName, hasWa, waUrlFor, onWhatsApp, onShow }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'ms';
  const models = useMemo(() => helperModels(cars, infos), [cars, infos]);
  const bands = useMemo(() => monthlyBands(models, lang), [models, lang]);
  const questions = useMemo(() => buildQuestions(models, bands, lang), [models, bands, lang]);
  const [a, setA] = useState({});
  const [step, setStep] = useState(0);   // phone: one question at a time; wide screens show all
  const answered = questions.filter((q) => a[q.id]).length;
  const res = useMemo(() => (answered ? recommend(models, a, bands) : null), [answered, models, a, bands]);
  if (models.length < 3 || questions.length < 2) return null;
  // Tapping the chosen answer again clears it.
  const set = (id) => (v) => {
    const picked = a[id] !== v;
    setA((x) => ({ ...x, [id]: x[id] === v ? undefined : v }));
    // a new answer moves a phone on to the next question
    if (picked) setTimeout(() => setStep((i) => Math.min(i + 1, questions.length - 1)), 220);
  };
  const cur = Math.min(step, questions.length - 1);
  const said = questions.filter((q) => a[q.id]).map((q) => `${q.q.replace(/\?$/, '')}: ${q.options.find((o) => o.id === a[q.id])?.label}`);
  return (
    <div className="ps-card ps-help gl-rim" id="ap-model-help">
      <div className="ps-help-l">
      <div className="ps-help-h">
        <p className="ps-lbl">{t('aph.notSure')}</p>
        <h3>{t('aph.answer')}</h3>
        <p>{t('aph.point', { name: firstName })}</p>
      </div>
      <div className="ps-steps">
        <span>{t('aph.qN', { n: cur + 1, total: questions.length })}</span>
        <span>
          <button type="button" disabled={cur === 0} onClick={() => setStep(cur - 1)}>{t('aph.back')}</button>
          <button type="button" disabled={cur >= questions.length - 1} onClick={() => setStep(cur + 1)}>{a[questions[cur].id] ? t('aph.next') : t('aph.skip')}</button>
        </span>
      </div>
      {questions.map((q, qi) => (
        <div className={`ps-q${qi === cur ? ' on' : ''}`} key={q.id}>
          <p className="ps-q-l">{q.label}</p>
          <div>
            <p className="ps-q-t">{q.q}</p>
            <div className="ps-q-o" role="radiogroup" aria-label={q.q}>
              {q.options.map((o) => (
                <button key={o.id} type="button" role="radio" aria-checked={a[q.id] === o.id} onClick={() => set(q.id)(o.id)}>{o.label}</button>
              ))}
            </div>
          </div>
        </div>
      ))}
      </div>
      <div className="ps-help-r" aria-live="polite">
        {!res && <p className="ps-fine" style={{ margin: 0 }}>{t('aph.tap')}</p>}
        {res?.none && (
          <p style={{ margin: 0, fontSize: 14, color: '#374151', lineHeight: 1.5 }}>
            {t('aph.none', { name: firstName })}
            {res.fixes?.length > 0 && <> {t('aph.tryChange', { what: res.fixes.map((k) => t(`aph.l_${k}`)).join(t('aph.or')) })}</>}
            {' '}{t('aph.askElse', { name: firstName })}
          </p>
        )}
        {res?.pick && (
          <>
            <p className="ps-lbl">{answered < questions.length ? t('aph.startFrom', { count: answered }) : t('aph.start')}</p>
            <p className="ps-help-pick">{res.pick.name}</p>
            <p className="ps-help-facts">{pickFacts(res.pick, lang).join(' · ')}</p>
            <p className="ps-help-price">{t('aph.from', { rm: rm(res.pick.from) })}{res.pick.monthly ? <small> · {t('aph.est', { rm: rm(res.pick.monthly) })}</small> : null}</p>
            {res.pick.electric && <p className="ps-fine" style={{ marginTop: 6 }}>{t('aph.ev', { name: firstName })}</p>}
            {res.relaxed && <p className="ps-fine" style={{ marginTop: 6 }}>{t('aph.relaxed')}</p>}
            <div className="ps-btns" style={{ marginTop: 12 }}>
              <button type="button" className="ps-ghost" onClick={() => onShow(res.pick.id)}>{t('aph.see')}</button>
              {hasWa && (
                <a className="ps-wa" href={waUrlFor(said.length ? `${t('aph.myAnswers')}: ${said.join('; ').toLowerCase()}.` : '', cars.find((c) => c.id === res.pick.id), { ask: 'helper', variant: '' })}
                  target="_blank" rel="noopener noreferrer" onClick={() => onWhatsApp?.('model_helper', cars.find((c) => c.id === res.pick.id))}>
                  {t('aph.askAbout', { name: firstName })}
                </a>
              )}
            </div>
            {res.others.length > 0 && (
              <p className="ps-fine" style={{ marginTop: 12 }}>{t('aph.also')}: {res.others.map((m, i) => (
                <React.Fragment key={m.id}>{i ? ', ' : ''}<button type="button" className="ps-ask" onClick={() => onShow(m.id)}>{m.name}</button></React.Fragment>
              ))}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
