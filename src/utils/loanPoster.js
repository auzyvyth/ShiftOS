// Loan poster (POSTER-1, 2026-10-16) — the numbers and words on the "Kiraan
// Loan" poster a seller sends to buyers. The loan maths itself stays in
// financing.js; this file only decides what goes on the poster.
//
// Pure: no React, no canvas, no Supabase (tests/loanPoster.test.mjs).
//
// Rules:
// - One rate, three tenures (9/7/5). A FLAT rate is converted per tenure with
//   eirForTenure, never fed straight into the reducing-balance formula.
// - A missing or impossible number means NO poster (error), never a guess.
// - No "full loan" line: banks lend up to ~90%, and a no-deposit figure on a
//   poster is how prices get inflated on paper. The seller types the deposit
//   they actually mean.
// - Rebate and insurance are OPTIONAL (owner, 2026-12-09: new-car advisors quote
//   both). Same rule as the Live presenter: loan = price - rebate + insurance -
//   deposit. Each prints as ITS OWN line ("- RM x rebate", "insurance RM x in the
//   loan"), never a crossed-out price and never inside the deposit. Blank = 0 =
//   the poster is exactly what it was before.
// - Above HIGH_VALUE_THRESHOLD the table still prints, with the "bank decides
//   case by case" line (same call as the live presenter).

import { HIGH_VALUE_THRESHOLD, monthlyPayment } from './financing.js';
import { eirForTenure } from './liveMaths.js';

export const POSTER_TENURES = [9, 7, 5];
export const LITE_POSTERS_PER_MONTH = 4; // must match claim_loan_poster()

const num = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

// Deposit default: 10% of the price, rounded to the nearest RM100.
export function defaultDeposit(price) {
  const p = num(price);
  return p > 0 ? Math.round((p * 0.1) / 100) * 100 : 0;
}

// { ok, error?, price, rebate, insurance, deposit, loan, rate, basis, highValue, rows[] }
// rows: [{ years, monthly }] in POSTER_TENURES order, monthly rounded to RM.
export function loanPosterNumbers({ price, deposit, rate, basis = 'eir', rebate = 0, insurance = 0 }) {
  const p = num(price);
  const d = num(deposit);
  const r = num(rate);
  const rb = num(rebate);
  const ins = num(insurance);
  const b = basis === 'flat' ? 'flat' : 'eir';
  const financed = p - rb + ins; // what is left to pay before the deposit
  const base = { price: p, rebate: rb, insurance: ins, deposit: d, loan: Math.max(0, financed - d), rate: r, basis: b, rows: [] };
  if (p <= 0) return { ...base, ok: false, error: 'price' };
  if (rb >= p) return { ...base, ok: false, error: 'rebate' };
  if (ins > p * 0.2) return { ...base, ok: false, error: 'insurance' };
  if (d >= financed) return { ...base, ok: false, error: 'deposit' };
  if (r <= 0 || r > (b === 'flat' ? 10 : 20)) return { ...base, ok: false, error: 'rate' };
  const loan = financed - d;
  const rows = POSTER_TENURES.map((years) => ({
    years,
    monthly: Math.round(monthlyPayment(loan, eirForTenure(r, b, years), years * 12)),
  }));
  return { ...base, ok: true, loan, rows, highValue: p > HIGH_VALUE_THRESHOLD };
}

export const fmtRM = (n) => Math.round(Number(n) || 0).toLocaleString('en-MY');

export const fmtPct = (n) => {
  const v = Number(n) || 0;
  return `${v.toFixed(2)}%`;
};

// Every word printed on the poster, both languages. A new string goes in BOTH.
export const POSTER_COPY = {
  ms: {
    kicker: 'ANGGARAN ANSURAN',
    year: 'TAHUN',
    cond: { recon: 'RECOND', used: 'TERPAKAI', new: 'BARU' },
    mileage: 'Mileage',
    grade: 'Gred',
    interior: 'Interior',
    price: 'Harga kereta',
    deposit: 'Deposit',
    loan: 'Jumlah loan',
    rate: (basis) => `Kadar faedah (${basis === 'flat' ? 'flat' : 'EIR'})`,
    tenure: 'TAHUN',
    perMonth: '/bln',
    contact: 'HUBUNGI SAYA',
    advisor: 'Penasihat jualan',
    noPhoto: 'Tiada gambar',
    disclaimer: 'Anggaran sahaja. Kelulusan, kadar dan jumlah loan ditentukan oleh bank.',
    highValue: 'Kereta melebihi RM300k: bank menilai setiap kes. Anggaran sahaja.',
    preview: 'PRATONTON',
    cash: 'Tunai',
    fromMonth: 'Dari / bulan',
    forSale: 'Dijual',
    auctionGrade: 'GRED LELONG',
    warranty: (m) => `Waranti ${m} bulan`,
    terms: (deposit, years, rate, basis) => `Deposit RM ${deposit} · ${years} tahun · ${rate} ${basis === 'flat' ? 'flat' : 'EIR'}`,
    rebate: 'rebat',
    insurance: (rm) => `Insurans RM ${rm} dalam loan`,
    // combo poster (POSTER-7)
    monthly: 'Bulanan',
    comboVariants: (n) => `${n} VARIAN`,
    comboCars: (n) => `${n} PILIHAN`,
    comboTitle: 'PILIHAN KERETA',
    depositAmt: (rm) => `Deposit RM ${rm}`,
    comboTerms: (pct, years, rate, basis) => `Deposit ${pct}% · ${years} tahun · ${rate} ${basis === 'flat' ? 'flat' : 'EIR'}`,
  },
  en: {
    kicker: 'INSTALMENT ESTIMATE',
    year: 'YEAR',
    cond: { recon: 'RECOND', used: 'USED', new: 'NEW' },
    mileage: 'Mileage',
    grade: 'Grade',
    interior: 'Interior',
    price: 'Car price',
    deposit: 'Deposit',
    loan: 'Loan amount',
    rate: (basis) => `Interest rate (${basis === 'flat' ? 'flat' : 'EIR'})`,
    tenure: 'YEARS',
    perMonth: '/mo',
    contact: 'CONTACT ME',
    advisor: 'Sales advisor',
    noPhoto: 'No photo',
    disclaimer: 'Estimate only. Approval, rate and loan amount are decided by the bank.',
    highValue: 'Cars above RM300k: banks decide case by case. Estimate only.',
    preview: 'PREVIEW',
    cash: 'Cash',
    fromMonth: 'From / month',
    forSale: 'For sale',
    auctionGrade: 'AUCTION GRADE',
    warranty: (m) => `${m}-month warranty`,
    terms: (deposit, years, rate, basis) => `Deposit RM ${deposit} · ${years} years · ${rate} ${basis === 'flat' ? 'flat' : 'EIR'}`,
    rebate: 'rebate',
    insurance: (rm) => `Insurance RM ${rm} in the loan`,
    // combo poster (POSTER-7)
    monthly: 'Monthly',
    comboVariants: (n) => `${n} VARIANTS`,
    comboCars: (n) => `${n} CHOICES`,
    comboTitle: 'PICK YOUR CAR',
    depositAmt: (rm) => `Deposit RM ${rm}`,
    comboTerms: (pct, years, rate, basis) => `Deposit ${pct}% · ${years} years · ${rate} ${basis === 'flat' ? 'flat' : 'EIR'}`,
  },
};

// The spec chips under the photo. Only facts the listing holds; empty ones drop.
// The optional rebate + insurance words, for the fine print of every design.
// Empty when neither was typed.
export function extrasLine(numbers, lang = 'ms') {
  const c = POSTER_COPY[lang] || POSTER_COPY.ms;
  const out = [];
  if (numbers?.rebate > 0) out.push(`- RM ${fmtRM(numbers.rebate)} ${c.rebate}`);
  if (numbers?.insurance > 0) out.push(c.insurance(fmtRM(numbers.insurance)));
  return out.join(' · ');
}

export function posterChips(car, lang = 'ms') {
  const c = POSTER_COPY[lang] || POSTER_COPY.ms;
  const out = [];
  const km = num(car?.mileage);
  if (km > 0) out.push(`${c.mileage} ${fmtRM(km)} km`);
  if (car?.auction_grade) out.push(`${c.grade} ${String(car.auction_grade).trim()}`);
  if (car?.interior_grade) out.push(`${c.interior} ${String(car.interior_grade).trim()}`);
  return out;
}

export function posterTitle(car) {
  return [car?.brand, car?.model, car?.variant].filter(Boolean).join(' ').trim().toUpperCase() || 'CAR';
}

export function posterSubtitle(car, lang = 'ms') {
  const c = POSTER_COPY[lang] || POSTER_COPY.ms;
  const parts = [];
  if (car?.year) parts.push(`${c.year} ${car.year}`);
  const cond = String(car?.condition || '').toLowerCase();
  if (c.cond[cond]) parts.push(c.cond[cond]);
  return parts.join(' · ');
}

// What the sheet tells the seller when the poster cannot be made.
export const POSTER_ERRORS = {
  price: 'Enter the car price.',
  deposit: 'The deposit must be less than the price (after the rebate, with the insurance).',
  rebate: 'The rebate must be less than the price.',
  insurance: 'That insurance looks too high. Check the figure (it is usually 2-4% of the price).',
  rate: 'Enter an interest rate (EIR up to 20%, flat up to 10%).',
};
