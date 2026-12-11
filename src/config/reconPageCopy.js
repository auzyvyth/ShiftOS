// RECON-PAGE (owner 2026-12-04): the words a recon seller's mini page prints, English + Bahasa Malaysia.
// P0 uses the defaults only. P1 lets the seller overwrite each line (docs/RECON_PAGE_PLAN.md) and will
// read this same file, so the defaults live in ONE place. The claim line is NOT a setting: it is the
// page's protection (Consumer Protection Act 1999, false representation) and never comes from the seller.

export const RECON_COPY = {
  en: {
    stockEyebrow: 'Recon stock',
    stockTitle: 'Straight from the auction sheet',
    stockEyebrowUsed: 'Used stock',
    stockEyebrowMixed: 'Recon & used stock',
    stockTitleUsed: 'Every car, the facts first',
    stockSub: '',
    colGrade: 'Grade',
    colMileage: 'Mileage',
    colOrigin: 'Origin',
    interior: 'Interior',
    notStated: 'Not stated',
    notApplicable: '-',
    available: 'Available',
    reserved: 'Reserved',
    ctaLine: 'Ask about a car',
    ctaButton: 'WhatsApp the seller',
    featured: 'Featured',
    heroClaim: (name) => `Car details are as stated by ${name}. Drevo has not checked them.`,
    claim: (name) => `As stated by ${name}. Drevo has not checked it.`,
  },
  ms: {
    stockEyebrow: 'Stok recon',
    stockTitle: 'Terus dari lembaran lelongan',
    stockEyebrowUsed: 'Stok terpakai',
    stockEyebrowMixed: 'Stok recon & terpakai',
    stockTitleUsed: 'Setiap kereta, fakta dulu',
    stockSub: '',
    colGrade: 'Gred',
    colMileage: 'Jarak',
    colOrigin: 'Asal',
    interior: 'Dalaman',
    notStated: 'Tiada maklumat',
    notApplicable: '-',
    available: 'Ada stok',
    reserved: 'Ditempah',
    ctaLine: 'Tanya tentang kereta',
    ctaButton: 'WhatsApp penjual',
    featured: 'Pilihan',
    heroClaim: (name) => `Butiran kereta seperti dinyatakan oleh ${name}. Drevo tidak menyemaknya.`,
    claim: (name) => `Seperti dinyatakan oleh ${name}. Drevo tidak menyemaknya.`,
  },
};

export const reconCopy = (lang) => RECON_COPY[lang === 'ms' ? 'ms' : 'en'];
