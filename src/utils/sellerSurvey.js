// SURVEY-1 (owner 2026-11-29, IDEA-51): the owner fires a short survey pop-up from the console to sole
// salesmen (Lite and/or Premium). ONE rules file: the console editor, the pop-up and the tests read it,
// and the SQL (`_survey_questions_ok`, `_survey_answers_clean` in migration 20261129c) repeats the same
// limits. Change a limit here and there together.
//
// A question = { id: 'q1'..'q8', type, text, text_ms?, options? }. Types:
//   stars  1-5          yesno  'yes' | 'no'
//   choice one of 2-8 options the owner typed          text  free words, up to 1000 characters
// Every question is optional for the seller (a forced answer gets a junk answer), but at least one
// must be answered.

export const MAX_QUESTIONS = 8;
export const TEXT_MIN = 3;
export const TEXT_MAX = 200;
export const OPTION_MAX = 60;
export const OPTIONS_MIN = 2;
export const OPTIONS_MAX = 8;
export const ANSWER_MAX = 1000;
export const TITLE_MIN = 3;
export const TITLE_MAX = 80;
export const AUDIENCES = ['all', 'lite', 'premium'];
export const TYPES = ['stars', 'yesno', 'choice', 'text'];

export const TYPE_LABEL = { stars: 'Stars 1-5', yesno: 'Yes / No', choice: 'Pick one', text: 'Own words' };
export const AUDIENCE_LABEL = { all: 'All sole salesmen', lite: 'Lite only', premium: 'Premium only' };

// Questions typed in advance. Adding one copies it into the survey, where every word stays editable.
// `options` on a choice preset is only a starting point.
export const PRESETS = [
  { key: 'experience', type: 'stars', text: 'How has your experience with Drevo been so far?',
    text_ms: 'Bagaimana pengalaman anda dengan Drevo setakat ini?' },
  { key: 'easy', type: 'stars', text: 'How easy is Drevo to use?',
    text_ms: 'Seberapa mudah Drevo digunakan?' },
  { key: 'recommend', type: 'yesno', text: 'Would you tell another seller to use Drevo?',
    text_ms: 'Adakah anda akan cadangkan Drevo kepada penjual lain?' },
  { key: 'wish', type: 'text', text: 'What one feature do you wish Drevo had?',
    text_ms: 'Apakah satu ciri yang anda harap Drevo ada?' },
  { key: 'problems', type: 'text', text: 'Did anything not work or confuse you?',
    text_ms: 'Adakah apa-apa yang tidak berfungsi atau mengelirukan?' },
  { key: 'mostuse', type: 'choice', text: 'What do you use Drevo for the most?',
    text_ms: 'Apa yang paling anda gunakan Drevo untuk?',
    options: ['My page and listings', 'Leads and follow-up', 'Live presentation', 'Loan check or poster', 'Studio photos'] },
  { key: 'build', type: 'choice', text: 'Which should we build first?',
    text_ms: 'Yang mana patut kami bina dahulu?',
    options: ['', '', ''] }, // blank on purpose: the owner must write the choices before it can be saved
  { key: 'lite2premium', type: 'text', text: 'What would make you switch to Premium?',
    text_ms: 'Apa yang akan membuat anda beralih ke Premium?' },
];

// A new question with the next free id. `from` is a preset or { type }; an empty custom one has no words.
export function newQuestion(existing, from) {
  const used = new Set((existing || []).map((q) => q.id));
  let id = null;
  for (let i = 1; i <= MAX_QUESTIONS; i += 1) if (!used.has(`q${i}`)) { id = `q${i}`; break; }
  if (!id) return null;
  const type = from?.type || 'text';
  const q = { id, type, text: from?.text || '' };
  if (from?.text_ms) q.text_ms = from.text_ms;
  if (type === 'choice') q.options = [...(from?.options || ['', ''])];
  return q;
}

export function questionProblem(q) {
  if (!q || typeof q !== 'object') return 'Bad question.';
  if (!/^q[1-8]$/.test(q.id || '')) return 'Bad question id.';
  if (!TYPES.includes(q.type)) return 'Pick a type.';
  const t = (q.text || '').trim();
  if (t.length < TEXT_MIN) return 'Write the question.';
  if (t.length > TEXT_MAX) return `A question is at most ${TEXT_MAX} characters.`;
  if (q.text_ms != null && String(q.text_ms).length > TEXT_MAX) return `The BM wording is at most ${TEXT_MAX} characters.`;
  if (q.type === 'choice') {
    const o = (q.options || []).map((x) => String(x).trim());
    if (o.length < OPTIONS_MIN || o.length > OPTIONS_MAX) return `A pick-one needs ${OPTIONS_MIN}-${OPTIONS_MAX} choices.`;
    if (o.some((x) => !x || x.length > OPTION_MAX)) return `Every choice needs words (at most ${OPTION_MAX} characters).`;
    if (new Set(o.map((x) => x.toLowerCase())).size !== o.length) return 'Two choices are the same.';
  }
  return null;
}

export function surveyProblem({ title, audience, questions }) {
  const t = (title || '').trim();
  if (t.length < TITLE_MIN || t.length > TITLE_MAX) return `The title is ${TITLE_MIN}-${TITLE_MAX} characters.`;
  if (!AUDIENCES.includes(audience)) return 'Pick who gets it.';
  if (!Array.isArray(questions) || questions.length < 1) return 'Add at least one question.';
  if (questions.length > MAX_QUESTIONS) return `At most ${MAX_QUESTIONS} questions.`;
  const ids = new Set();
  for (let i = 0; i < questions.length; i += 1) {
    if (ids.has(questions[i].id)) return 'Two questions share an id.';
    ids.add(questions[i].id);
    const p = questionProblem(questions[i]);
    if (p) return `Question ${i + 1}: ${p}`;
  }
  return null;
}

// What goes to the database: trimmed words, no empty BM line, options only on a pick-one.
export function cleanQuestions(questions) {
  return (questions || []).map((q) => {
    const out = { id: q.id, type: q.type, text: String(q.text || '').trim() };
    const ms = String(q.text_ms || '').trim();
    if (ms) out.text_ms = ms;
    if (q.type === 'choice') out.options = (q.options || []).map((x) => String(x).trim());
    return out;
  });
}

// The seller's raw answers -> only valid ones, keyed by question id. A skipped question is absent.
export function cleanAnswers(questions, raw) {
  const out = {};
  for (const q of questions || []) {
    const v = raw?.[q.id];
    if (v == null || v === '') continue;
    if (q.type === 'stars') {
      const n = Number(v);
      if (Number.isInteger(n) && n >= 1 && n <= 5) out[q.id] = n;
    } else if (q.type === 'yesno') {
      if (v === 'yes' || v === 'no') out[q.id] = v;
    } else if (q.type === 'choice') {
      if ((q.options || []).includes(v)) out[q.id] = v;
    } else if (q.type === 'text') {
      const s = String(v).trim().slice(0, ANSWER_MAX);
      if (s) out[q.id] = s;
    }
  }
  return out;
}

export const hasAnyAnswer = (answers) => Object.keys(answers || {}).length > 0;

// Question wording in the seller's language, falling back to the English line.
export const questionText = (q, lang) => (lang === 'ms' && q.text_ms ? q.text_ms : q.text);

// Results: per question, what to show. stars -> average + spread, yesno -> counts, choice -> counts,
// text -> the list. Under 5 answers the average is withheld (same rule as every score on Drevo).
export function summarise(questions, rows) {
  return (questions || []).map((q) => {
    const vals = (rows || []).map((r) => r.answers?.[q.id]).filter((v) => v != null);
    const base = { q, n: vals.length };
    if (q.type === 'stars') {
      const spread = [1, 2, 3, 4, 5].map((s) => vals.filter((v) => v === s).length);
      return { ...base, spread, avg: vals.length >= 5 ? vals.reduce((a, b) => a + b, 0) / vals.length : null };
    }
    if (q.type === 'yesno') return { ...base, yes: vals.filter((v) => v === 'yes').length, no: vals.filter((v) => v === 'no').length };
    if (q.type === 'choice') return { ...base, counts: (q.options || []).map((o) => ({ option: o, n: vals.filter((v) => v === o).length })) };
    return { ...base, texts: vals };
  });
}
