// The documents a bank application ticks off, and which of them each kind of buyer needs.
// TICKS ONLY: Drevo never stores an IC or payslip file, just whether the seller has it.
// Used by the Loan desk (components/loans/LoanDesk.jsx) and the concierge assistant
// (components/assistant/assistantLoan.js), so the two never disagree on what is missing.
// Column-backed so a tick survives a reload. doc_ssm / doc_tax_form were added
// with this rebuild; the rest already existed in the table and had no UI at all.
export const DOCS = {
  ic_front:          { col: "doc_ic_front",          label: "IC — front" },
  ic_back:           { col: "doc_ic_back",           label: "IC — back" },
  payslip_1:         { col: "doc_payslip_1",         label: "Payslip — latest month" },
  payslip_2:         { col: "doc_payslip_2",         label: "Payslip — 2 months ago" },
  payslip_3:         { col: "doc_payslip_3",         label: "Payslip — 3 months ago" },
  epf:               { col: "doc_epf",               label: "EPF / KWSP statement" },
  bank_statement:    { col: "doc_bank_statement",    label: "Bank statement — 3 to 6 months" },
  employment_letter: { col: "doc_employment_letter", label: "Employment confirmation letter" },
  ssm:               { col: "doc_ssm",               label: "SSM / business registration" },
  tax_form:          { col: "doc_tax_form",          label: "Form B + LHDN tax receipt" },
  ccris_ctos:        { col: "doc_ccris_ctos",        label: "CCRIS / CTOS check" },
};

export const DOC_SETS = {
  "Salaried": {
    required: ["ic_front", "ic_back", "payslip_1", "payslip_2", "payslip_3", "epf", "bank_statement"],
    optional: ["employment_letter", "ccris_ctos"],
  },
  "Self-employed": {
    required: ["ic_front", "ic_back", "ssm", "bank_statement", "tax_form"],
    optional: ["ccris_ctos"],
  },
  "Commission": {
    required: ["ic_front", "ic_back", "payslip_1", "payslip_2", "payslip_3", "bank_statement", "epf"],
    optional: ["ccris_ctos"],
  },
};
export const docSetFor = (employment) => DOC_SETS[employment] || DOC_SETS.Salaried;
