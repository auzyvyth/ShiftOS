// /calculator search title + description + crawler words, shared by the SPA
// (CalculatorPage) and the crawler render (api/og.js). Malay first (I18N-7), English under it.
// The calculator works on an EIR over the reducing balance (src/utils/financing.js), which is
// what the Hire-Purchase (Amendment) Act 2026 requires for agreements from 1 June 2026, so the
// page says so in the words people search for.
export const CALC_META = {
  ms: {
    title: "Kalkulator Loan Kereta EIR 2026 Malaysia | Drevo",
    description:
      "Kira ansuran bulanan kereta ikut kadar faedah efektif (EIR) atas baki berkurangan, cara yang diwajibkan Akta Sewa Beli (Pindaan) 2026 bagi perjanjian baharu. Masukkan harga, deposit, kadar dan tempoh.",
    h1: "Kalkulator loan kereta (EIR)",
    intro: "Anggar ansuran bulanan pinjaman kereta anda ikut harga, deposit, kadar faedah (EIR) dan tempoh sebelum anda beli kereta terpakai. Bank yang menentukan kadar dan kelulusan.",
    article: "Akta Sewa Beli 2026: apa berubah untuk pinjaman kereta",
    browse: "Layari kereta terpakai",
  },
  en: {
    title: "Car Loan Calculator Malaysia (EIR) 2026 | Drevo",
    description:
      "Work out your monthly car instalment on the effective interest rate (EIR) over the reducing balance, as the Hire-Purchase (Amendment) Act 2026 requires for new agreements. Enter price, deposit, rate and tenure.",
    h1: "Car loan calculator Malaysia (EIR)",
    intro: "Estimate your monthly car loan instalment by price, down payment, interest rate (EIR) and tenure before you buy a used car. The bank sets the rate and approval.",
  },
};
export const calcMeta = (lng) => (String(lng || "").toLowerCase().startsWith("en") ? CALC_META.en : CALC_META.ms);
