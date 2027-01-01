// What the concierge says about a lead's loan: which banks it is at, and which documents are still
// missing. Pure: no React, no network. Tested by `npm run test:assistant`.
//
// Reads only what the panel already loaded:
//   loan_applications rows (banks jsonb, doc_* ticks) - the bank file, once it exists
//   loan_checks rows (docs / docs_received)           - before there is a bank file
// Ticks only. Nothing here reads or stores an IC or payslip file.
import { DOCS, docSetFor } from '../../utils/loanDocSets.js';
import { docsMissing } from '../../utils/loanLinkState.js';

// Names used inside a Malay sentence (lower case except acronyms).
const MS = {
  ic_front: 'salinan IC bahagian depan', ic_back: 'salinan IC bahagian belakang',
  payslip_1: 'slip gaji terkini', payslip_2: 'slip gaji 2 bulan lepas', payslip_3: 'slip gaji 3 bulan lepas',
  epf: 'penyata KWSP', bank_statement: 'penyata bank', employment_letter: 'surat pengesahan majikan',
  ssm: 'pendaftaran SSM', tax_form: 'Borang B beserta resit LHDN', ccris_ctos: 'laporan CCRIS',
  // loan_checks keys (utils/loanReadiness.js docsFor)
  ic: 'salinan IC (depan dan belakang)', payslips: 'slip gaji 3 bulan terkini', formB: 'Borang B beserta resit LHDN',
  gigStatement: 'penyata pendapatan daripada platform', bank3: 'penyata bank 3 bulan terkini', bank6: 'penyata bank 6 bulan terkini',
  offerLetter: 'surat tawaran pekerjaan', guarantor: 'IC dan slip gaji penjamin', ccrisReport: 'laporan CCRIS',
};
// Short names for the seller's screen, by panel language.
const SHORT = {
  en: {
    ic_front: 'IC front', ic_back: 'IC back', payslip_1: 'Latest payslip', payslip_2: 'Payslip 2', payslip_3: 'Payslip 3',
    epf: 'EPF', bank_statement: 'Bank statement', employment_letter: 'Employer letter', ssm: 'SSM', tax_form: 'Form B', ccris_ctos: 'CCRIS',
    ic: 'IC', payslips: 'Payslips', formB: 'Form B', gigStatement: 'Earnings statement', bank3: 'Bank statements',
    bank6: 'Bank statements', offerLetter: 'Offer letter', guarantor: 'Guarantor', ccrisReport: 'CCRIS',
  },
  ms: {
    ic_front: 'IC depan', ic_back: 'IC belakang', payslip_1: 'Slip gaji terkini', payslip_2: 'Slip gaji 2', payslip_3: 'Slip gaji 3',
    epf: 'KWSP', bank_statement: 'Penyata bank', employment_letter: 'Surat majikan', ssm: 'SSM', tax_form: 'Borang B', ccris_ctos: 'CCRIS',
    ic: 'IC', payslips: 'Slip gaji', formB: 'Borang B', gigStatement: 'Penyata pendapatan', bank3: 'Penyata bank',
    bank6: 'Penyata bank', offerLetter: 'Surat tawaran', guarantor: 'Penjamin', ccrisReport: 'CCRIS',
  },
};

const CLOSED = ['Approved', 'Declined'];

// The newest bank application of this lead.
const newestFor = (leadId, applications) => (applications || [])
  .filter((a) => a && a.lead_id === leadId)
  .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))[0] || null;

// -> null, or { banks: [{name, status}], have, total, missing: [keys], open }
export function loanInfo(leadId, { applications = [], checks = [] } = {}) {
  if (!leadId) return null;
  const app = newestFor(leadId, applications);
  if (app) {
    const required = docSetFor(app.buyer_employment_type).required;
    const missing = required.filter((k) => !app[DOCS[k].col]);
    const banks = (Array.isArray(app.banks) ? app.banks : []).filter((b) => b?.name).map((b) => ({ name: b.name, status: b.status || 'Submitted' }));
    return { banks, have: required.length - missing.length, total: required.length, missing, open: !CLOSED.includes(app.status) };
  }
  const check = (checks || []).find((c) => c && c.lead_id === leadId && Array.isArray(c.docs) && c.docs.length && c.outcome);
  if (!check) return null;
  const missing = docsMissing(check.docs, check.docs_received || []);
  return { banks: [], have: check.docs.length - missing.length, total: check.docs.length, missing, open: false };
}

export const docNamesMs = (keys = []) => keys.map((k) => MS[k] || k);
export const docNamesShort = (keys = [], lang) => keys.map((k) => SHORT[String(lang || '').startsWith('ms') ? 'ms' : 'en'][k] || k);
