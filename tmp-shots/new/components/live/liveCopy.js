// Live presenter wording, English and Malay. The presenter has its OWN
// language switch, separate from the app's: the seller reads their dashboard
// in one language and may present to the live audience in the other.
// Numbers and maths never change with the language, only the words.
import { eirToFlat } from '../../utils/financing.js';
const en = {
    liveSyncFailed: 'Your page is not showing you as Live. Sign in again after this live.',
    cars: 'Cars',
    budget: 'Budget',
    docs: 'Docs',
    colour: 'Colour',
    colourAny: 'Pick any colour',
    docsTitle: 'Documents for the loan',
    docsEmployee: 'Employee',
    docsSelf: 'Own business',
    docsList: {
        employee: ['MyKad (IC), front and back', 'Driving licence, front and back', 'Latest 3 months payslips', 'Latest EPF statement', 'Latest 3 months bank statements'],
        self: ['MyKad (IC), front and back', 'Driving licence, front and back', 'SSM business registration', 'Latest 6 months bank statements', 'Latest Borang B + tax receipt'],
    },
    docsAnyCar: 'Same list for new, used and recon cars.',
    docsNote: 'Each bank sets its own list and may ask for more.',
    docsPrivacy: 'Never post your IC or payslip in the comments.',
    liveEnded: 'Live ended',
    // Lite's basic presenter (LIVE-BASIC): what Premium adds, said once in
    // Settings and once on the report. Never on the stage itself.
    basicNote: 'Drive adds Budget, Viewer, Docs, rebates for every car in one list, your own colour and comment line.',
    basicReport: 'Drive turns this into the full Live: Budget and Viewer for "what fits my salary?", Docs, totals and the salary guide.',
    basicReportCta: 'See Drive',
    fullLiveOn: 'Full Live is on: Budget and Viewer are open until this Live ends.',
    fullLiveAdjust: (m) => `This Live is your free full Live for this month. Budget and Viewer stay open until it ends. If it ends under ${m} minutes, it is not counted.`,
    fullTasteShort: (m) => `This Live ended under ${m} minutes, so your free full Live for this month is still there for your next Live.`,
    fullTasteReport: 'This was your free full Live for this month: Budget and Viewer stayed open until the Live ended. Drive opens both on every Live, with Docs and the salary guide.',
    langLabel: 'Presenter language',
    showContact: 'Show contact',
    fullScreen: 'Full screen',
    exitFullScreen: 'Exit full screen',
    hideContact: 'Hide contact',
    contactMe: 'Contact me',
    // LIVE-QR (owner 2026-12-22): the QR to the seller's own page, and its pop-up.
    showQr: 'Show my page QR code',
    hideQr: 'Hide my page QR code',
    qrAlt: 'QR code to my Drevo page',
    scanMe: 'SCAN ME!',
    // Used instead when there is an offer or rebate to scan for (liveQrHasOffer).
    // Three short lines (the \n), so the box stays about as narrow as "SCAN ME!" and off the car.
    scanOffer: 'SCAN FOR OFFER\n& REBATE\nDETAILS',
    variant: 'Variant',
    adjust: 'Adjust financing',
    exit: 'Exit live presentation',
    rateQuoted: 'How the rate is quoted',
    customDeposit: 'Deposit in RM',
    other: 'Other',
    adjFin: 'Financing',
    adjRebates: 'Offers',
    giftsHead: ['Free', 'gifts'],
    giftsH: 'Free gifts',
    giftsAbout: 'About free gifts',
    giftsHint: 'Tick what comes free with this car. Viewers see it under the car. Up to 8. Saved on this device.',
    giftsOther: 'Other (shown on every car)',
    giftsAll: 'Use for every variant',
    giftsAllDone: 'Used for every variant',
    offBrand: 'Brand',
    offModel: 'Model',
    offAbout: 'About offers',
    offGifts: (n) => (n ? `Free gifts · ${n}` : 'Free gifts'),
    giftsOtherPh: 'e.g. Proton merchandise',
    adjLook: 'Look',
    rateLabel: 'Interest rate',
    rateLocal: 'New Proton & Perodua',
    rateOther: 'Other cars',
    carRateNote: (n, r) => `${n} is worked at ${r}. Tap the Rate line to give one car its own rate.`,
    rateEdit: 'Set the rate for this car',
    closeAdjust: 'Close settings',
    endTitle: 'End the live?',
    endBody: 'The presentation closes and your live report shows.',
    endYes: 'End live',
    endKeep: 'Keep presenting',
    rebateEdit: 'Set the rebate for this car',
    rebatesTitle: 'Rebate and gifts',
    rebatesHint: 'Pick a car, then type the rebate for each variant. Saved on this device until you change it.',
    rebatesHintDemo: 'Pick a car, then type the rebate for each variant.',
    rebateOne: 'Rebate',
    rebateLoading: 'Loading variants...',
    clear: 'Clear',
    rebateModelNote: 'Each variant of a new-car model has its own rebate. Viewers see it as a line under the price.',
    allVariants: 'New · every variant',
    used: 'Used',
    recon: 'Recon',
    rebate: 'Rebate',
    flatHint: (list) => `Type the bank's flat rate as quoted. Flat rates were abolished for new loans on 1 June 2026, so it is worked out as EIR: ${list}.`,
    yrsShort: (y) => `${y} yrs`,
    noPhoto: 'No photo',
    extrasOver: (v) => `Over ${v}`,
    extrasTop: 'Highlights',
    seatsN: (n) => `${n} seats`,
    newTag: 'New',
    newPriceNote: 'Official price, on the road without insurance.',
    prevPhoto: 'Previous photo',
    nextPhoto: 'Next photo',
    jumpTitle: 'Jump to a car',
    jumpOnlyYou: 'Only you see this',
    jumpSearch: '#7 or a name',
    jumpNone: 'No car matches',
    jumpKeys: 'Keyboard: type a number, then Enter.',
    jumpGo: (n) => `Enter opens #${n}`,
    jumpNoCar: (n) => `There is no #${n}`,
    brandUp: (b) => `Move ${b} up`,
    carUp: 'Move up',
    carDown: 'Move down',
    arrange: 'Arrange',
    arrangeTitle: 'Arrange your cars',
    arrangeHint: 'The arrows change the #numbers, here and on your page. The eye hides a brand from this screen only.',
    brandHide: (b) => `Hide ${b}`,
    brandShow: (b) => `Show ${b}`,
    focusShowing: (x) => `Showing ${x}`,
    showAll: 'Show all',
    foldList: 'Hide this list',
    unfoldList: 'Show the car list',
    orderSaved: 'New numbers saved. Your page shows them too.',
    orderFailed: 'Could not save the new numbers. They are back as they were.',
    brandDown: (b) => `Move ${b} down`,
    fullPhoto: 'Full view',
    closePhoto: 'Close photo',
    price: 'Price',
    onRequest: 'On request',
    deposit: 'Deposit',
    none: 'None',
    noDeposit: 'No deposit',
    loan: 'Loan',
    rate: 'Rate',
    rateInfoLabel: 'What is this rate?',
    rateInfo: (r, flat) => (flat
        ? `${r}% flat, as the bank quoted it. It is worked out as EIR for each tenure, so the monthly matches what the bank charges.`
        : `${r}% EIR: the effective rate, charged on what you still owe. Since 1 June 2026 banks quote EIR, not flat. A 3.5% flat rate over 7 years is about 6.4% EIR, the same monthly. Bank gave you a flat rate? Switch to Flat with the sliders button at the top.`),
    flat: 'flat',
    tenure: 'Tenure',
    years: (y) => `${y} years`,
    salary: (y) => `${y} years: take-home pay needed `,
    about: (rm) => `about ${rm}`,
    salaryRule: (pct) => `. Instalment at ${pct}% of take-home pay. The bank decides.`,
    reducing: 'Reducing balance',
    flatAsEir: (y, r) => `, flat rate worked out as EIR (${y} yrs ${r}%)`,
    highValue: 'Above RM300k banks decide case by case, often with a bigger deposit or shorter tenure, so treat this as a rough guide.',
    subjectBank: 'Subject to bank approval.',
    depositCovers: 'The deposit covers the price: no loan needed.',
    rebateCovers: 'The rebate covers the whole price: no loan needed. Check the rebate.',
    rebateAskTitle: 'Keep this rebate?',
    rebateAskBody: (rebate, price, pct) => `RM ${rebate} off a RM ${price} car is ${pct}% of the price.`,
    rebateAskAll: 'That takes the price to RM 0, so there is no monthly to show.',
    rebateAskKeep: 'Yes, keep it',
    rebateAskChange: 'Change it',
    carColourPick: 'Pick a colour',
    carColourStd: 'standard colour',
    carColourPlus: (n) => `+ RM ${n}`,
    carColourRow: (name) => `Colour: ${name}`,
    adjColours: 'Colours',
    coloursHint: 'The extra each colour costs. Leave a box empty to use our price. Kept on this device.',
    coloursNone: 'No colours listed for this car.',
    coloursOurs: (x) => `Ours: ${x}`,
    rateAskTitle: (r) => `Is ${r}% a flat rate?`,
    rateAskBody: (r, e, y) => `${r}% is too low for an EIR, and brochure rates like this are usually flat. As a flat rate it is about ${e}% EIR over ${y} years, so the monthly goes up.`,
    flatNoticeTitle: 'Interest has been changed to flat to prevent confusion',
    flatNoticeBody: 'Type your flat rate below. It applies to every model.',
    flatNoticeField: 'Flat rate (% per year)',
    flatNoticeApply: 'Apply to all models',
    flatNoticeKeep: 'Keep for now',
    rateAskFlat: 'Yes, it is flat',
    rateAskEir: 'No, it is EIR',
    tenureCap: (y, age) => `Banks usually finance a used car until it is ${age} years old, so up to ${y} years here.`,
    tooOld: (age) => `Banks rarely give a car loan once a car is near ${age} years old.`,
    looksFlat: 'This looks like a flat (brochure) rate.',
    switchFlat: 'Switch to flat',
    aboveCap: (cap) => `Above the legal cap of ${cap}% EIR for this tenure.`,
    totalPay: 'Total you pay',
    totalPayHow: (m) => `deposit + ${m} months`,
    interest: 'Interest',
    interestHow: (r) => `at ${r}% EIR`,
    topUp: (rm) => `+${rm} deposit and it fits`,
    targetMonthly: 'Monthly budget (RM)',
    targetHint: 'Fills in the deposit this monthly needs.',
    cta: (n) => `Comment #${n}, your deposit & tenure`,
    ctaLabel: 'Comment line',
    bioLine: 'All my cars: link in bio',
    // LIVE-CLASSIC-2 (owner's mockup, 2026-12-24)
    bioShort: 'Link in bio',
    scanOfferShort: 'Scan for offer\n& rebate details',
    scanMeShort: 'Scan me',
    monthlyEst: 'Estimated monthly',
    forYears: (y) => `for ${y} years`,
    carPrice: 'Car price',
    depositFirst: 'Deposit (paid first)',
    salaryShort: (amt, pct) => `Take-home ~${amt} (instalment ${pct}%)`,
    noteInfo: 'How this is worked out',
    bankDecides: 'The bank decides',
    bankDecidesLong: 'The bank decides the rate and the approval.',
    classicTheme: 'Background',
    classicDark: 'Dark',
    classicLight: 'Light',
    bioLabel: 'Link in bio line',
    bioOff: 'Off',
    bioOn: 'On',
    bioHint: 'Under the comment line. Viewers reach your page through the link in your TikTok bio.',
    lookLabel: 'Stage style',
    lookClassic: 'Classic',
    lookDark: 'Drevo Live',
    lookHint: 'Drevo Live = the new layout: a big car screen for viewers and a controller beside it (on a phone: Control, then Stage). Same figures.',
    insurance: 'Insurance',
    insuranceEst: 'Insurance (est.)',
    insuranceBeforeNcd: 'Insurance before NCD',
    insuranceEdit: 'Set the insurance for this car',
    ncd: 'NCD',
    offer: 'Offer',
    offerLabel: 'Your offer (free extras)',
    offerHint: 'Shown on every car. Leave empty to hide.',
    ctaHint: '# becomes the car number. Empty = the standard line.',
    budgetIs: 'Budget is',
    budgetTitle: 'What fits your budget',
    budgetCta: 'Comment your budget',
    monthlyBudget: 'Monthly budget',
    takeHome: 'Take-home pay',
    takeHomeAria: 'Take-home pay a month',
    yearsAria: 'Years',
    upTo: 'up to ',
    perMonth: '/month',
    depositAmt: (rm) => `${rm} deposit`,
    yearsAt: (y, r) => `${y} years at ${r}`,
    budgetEmpty: 'Type the monthly amount a viewer can pay, or their take-home pay, and the cars that fit show here.',
    justAbove: 'Just above',
    budgetSetTitle: 'Budget settings',
    brandsLbl: 'Brands',
    allBrands: 'All brands',
    brandOnly: (b) => `${b} only`,
    brandsOf: (n, t) => `${n} of ${t} brands`,
    morePage: 'Show more cars',
    moreN: (n) => `+${n} more`,
    stFit: 'Fits',
    stNear: 'Close',
    stOver: 'Over budget',
    budgetNote: 'RM per month, reducing balance. Subject to bank approval.',
    budgetHigh: ' Above RM300k banks decide case by case, so treat those as a rough guide.',
    // DSR (Budget, take-home pay mode): commitments come off the same 35% rule.
    commitments: 'Monthly commitments',
    commitWord: 'commitments',
    commitShort: 'Commitments',
    comfortMonthly: 'Comfortable instalment',
    dsrSt: { fit: 'Comfortable', near: 'Tight', over: 'Heavy' },
    dsrLine: (pct) => `Commitments ${pct}% of pay`,
    fitIfYears: (y, pay) => (pay ? `Comfortable at ${y} years` : `Fits at ${y} years`),
    topUpComfort: (rm) => `+${rm} deposit to be comfortable`,
    dsrRule: (pct) => `Comfortable = all monthly commitments at ${pct}% of take-home pay or less. Most banks set their limit around 60-70%; each bank decides for itself.`,
    noRoom: (pct) => `Commitments already use the comfortable ${pct}%. Every car here is tight or heavy.`,
    // Budget > Viewer view (REVEAL-1): one viewer, one answer, never worded as approval.
    budgetViewAria: 'Budget view',
    viewList: 'List',
    viewReveal: 'Viewer',
    viewerAria: 'Viewer name, from the comments',
    viewerPh: '@name',
    nextViewer: 'Next',
    queueAria: 'Add a name from the comments to the queue',
    queuePh: 'Name from the comments',
    queueAdd: '+ Queue',
    queueLabel: 'Queue',
    queueEmpty: 'empty',
    revealHead: (who, pay) => `${who ? `${who}, ` : ''}take-home RM ${pay}: best fit`,
    revealNone: 'Nothing comfortable yet',
    revealEmpty: (who) => `Type ${who || 'the viewer'}'s take-home pay`,
    revealNear: 'Almost',
    ladderAria: 'Cars by price',
    changeSet: 'Change',
    yearsMax: (y) => `Up to ${y} years`,
    adding: 'Adding up your live...',
    yourLive: (m) => `Your live, ${m} min`,
    openedPage: 'opened your page',
    fromBio: 'of them came from TikTok or Instagram (your bio link).',
    noBioTitle: 'Nobody came from TikTok this live',
    noBioBody: 'Viewers reach your cars through the link in your TikTok bio. Copy it and paste it into Website on your profile.',
    bioCopy: 'Copy my page link',
    bioCopied: 'Copied',
    inviteTitle: 'Know a seller friend who goes live?',
    inviteBody: 'Share your link. Once they have paid for Drive twice, you get 1 month of Drive free.',
    inviteBtn: 'Share my link',
    carTaps: 'car taps',
    waTaps: 'WhatsApp taps',
    newLeads: 'new leads in your pipeline',
    // LIVE-LEADS (owner, 2026-12-20): save a viewer as a lead, then the after-Live list.
    saveLead: 'Save lead',
    saveLeadAria: 'Save a viewer as a lead',
    saveTitle: 'Save viewer as a lead',
    saveField: "Viewer's TikTok name",
    saveWhat: (line) => `Saved with: ${line}`,
    saveNoPhone: 'No phone number on Live. Add it in Leads when they message.',
    saveBtn: 'Save',
    saveCancel: 'Cancel',
    savedToast: (h) => `${h} saved to Leads`,
    saveFailed: "Couldn't save. Try again.",
    savedLine: (m, y) => `RM ${m} a month, ${y} years`,
    savedNoLoan: 'No loan needed',
    savedTitle: (n) => `${n} ${n === 1 ? 'viewer' : 'viewers'} saved as leads`,
    savedHidden: 'Names stay hidden until you tap, in case the screen is still on stream.',
    savedShow: 'Show names',
    savedNext: 'Send each one their quote link in a TikTok DM or on WhatsApp. When they send a number, add it in Leads and send the loan check.',
    savedQuote: 'Copy quote link',
    savedQuoteBusy: 'Making the link...',
    savedQuoteCopied: 'Copied. Paste it in their DM',
    savedQuoteManual: 'Copy this message:',
    savedQuoteFail: "Couldn't make the link. Try again.",
    savedOpen: 'Open lead',
    mostTapped: 'Most tapped',
    mostShown: 'Most shown in this live',
    shownFacts: (f) => [`${f.minutes} min on screen`, f.variantPicks ? `${f.variantPicks} variant ${f.variantPicks === 1 ? 'pick' : 'picks'}` : '', f.colourPicks ? `${f.colourPicks} colour ${f.colourPicks === 1 ? 'pick' : 'picks'}` : ''].filter(Boolean).join(' · '),
    shownBuyers: (p, w) => [p ? `${p} ${p === 1 ? 'tap' : 'taps'} on your page` : '', w ? `${w} WhatsApp ${w === 1 ? 'tap' : 'taps'}` : ''].filter(Boolean).join(', ') + ' for this car.',
    shownNoTaps: 'No taps on this car from your page yet.',
    shownPoster: 'Your viewers saw this car the most. Make its loan poster and post it to your socials.',
    shownPosterBtn: 'Make its loan poster',
    shownShare: 'Your viewers saw this car the most. Post it to your socials while they still remember it.',
    shownShareBtn: 'Copy the car\'s link',
    topTaps: (n) => `${n} taps. Lead with it next live.`,
    reportNote: 'Counted from the moment you opened the presentation. Page opens are everyone who opened your page in that time, not only your viewers, and visitors who turned analytics off are not counted, so the real number can be higher. Your new leads are waiting in your pipeline.',
    done: 'Done',
};
const ms = {
    liveSyncFailed: 'Halaman anda tidak menunjukkan anda sedang Live. Log masuk semula selepas live ini.',
    cars: 'Kereta',
    budget: 'Bajet',
    docs: 'Dokumen',
    colour: 'Warna',
    colourAny: 'Pilih warna sendiri',
    docsTitle: 'Dokumen untuk pinjaman',
    docsEmployee: 'Makan gaji',
    docsSelf: 'Bisnes sendiri',
    docsList: {
        employee: ['MyKad depan dan belakang', 'Lesen memandu depan dan belakang', 'Slip gaji 3 bulan terkini', 'Penyata KWSP terkini', 'Penyata bank 3 bulan terkini'],
        self: ['MyKad depan dan belakang', 'Lesen memandu depan dan belakang', 'Pendaftaran perniagaan SSM', 'Penyata bank 6 bulan terkini', 'Borang B terkini dan resit cukai'],
    },
    docsAnyCar: 'Senarai sama untuk kereta baru, terpakai dan rekon.',
    docsNote: 'Setiap bank ada senarai sendiri dan mungkin minta lebih.',
    docsPrivacy: 'Jangan kongsi IC atau slip gaji di ruang komen.',
    liveEnded: 'Live tamat',
    basicNote: 'Drive tambah Bajet, Penonton, Dokumen, rebat semua kereta dalam satu senarai, warna dan ayat komen sendiri.',
    basicReport: 'Drive jadikan ini Live penuh: Bajet dan Penonton untuk "gaji saya dapat kereta apa?", Dokumen, jumlah bayaran dan panduan gaji.',
    basicReportCta: 'Lihat Drive',
    fullLiveOn: 'Live penuh dihidupkan: Bajet dan Penonton dibuka sehingga Live ini tamat.',
    fullLiveAdjust: (m) => `Live ini ialah Live penuh percuma anda untuk bulan ini. Bajet dan Penonton dibuka sehingga Live tamat. Jika Live tamat sebelum ${m} minit, ia tidak dikira.`,
    fullTasteShort: (m) => `Live ini tamat sebelum ${m} minit, jadi Live penuh percuma bulan ini masih boleh digunakan pada Live seterusnya.`,
    fullTasteReport: 'Live ini ialah Live penuh percuma anda untuk bulan ini: Bajet dan Penonton dibuka sehingga Live tamat. Drive membuka kedua-duanya pada setiap Live, berserta Dokumen dan panduan gaji.',
    langLabel: 'Bahasa paparan',
    showContact: 'Tunjuk hubungan',
    fullScreen: 'Skrin penuh',
    exitFullScreen: 'Keluar skrin penuh',
    hideContact: 'Sorok hubungan',
    contactMe: 'Hubungi saya',
    showQr: 'Tunjuk kod QR halaman saya',
    hideQr: 'Sorok kod QR halaman saya',
    qrAlt: 'Kod QR ke halaman Drevo saya',
    scanMe: 'IMBAS SAYA!',
    scanOffer: 'IMBAS UNTUK\nBUTIRAN TAWARAN\n& REBAT',
    variant: 'Varian',
    adjust: 'Ubah pembiayaan',
    exit: 'Keluar dari paparan live',
    rateQuoted: 'Cara kadar disebut',
    customDeposit: 'Deposit dalam RM',
    other: 'Lain',
    adjFin: 'Pembiayaan',
    adjRebates: 'Tawaran',
    giftsHead: ['Hadiah', 'percuma'],
    giftsH: 'Hadiah percuma',
    giftsAbout: 'Tentang hadiah percuma',
    giftsHint: 'Tandakan hadiah untuk kereta ini. Penonton nampak di bawah kereta. Maksimum 8. Disimpan pada peranti ini.',
    giftsOther: 'Lain-lain (pada semua kereta)',
    giftsAll: 'Guna untuk semua varian',
    giftsAllDone: 'Sudah guna untuk semua varian',
    offBrand: 'Jenama',
    offModel: 'Model',
    offAbout: 'Tentang tawaran',
    offGifts: (n) => (n ? `Hadiah percuma · ${n}` : 'Hadiah percuma'),
    giftsOtherPh: 'cth. cenderamata Proton',
    adjLook: 'Rupa',
    rateLabel: 'Kadar faedah',
    rateLocal: 'Proton & Perodua baru',
    rateOther: 'Kereta lain',
    carRateNote: (n, r) => `${n} dikira pada ${r}. Tap baris Kadar untuk kadar khas satu kereta.`,
    rateEdit: 'Tetapkan kadar kereta ini',
    closeAdjust: 'Tutup tetapan',
    endTitle: 'Tamatkan live?',
    endBody: 'Paparan ditutup dan laporan live anda dipaparkan.',
    endYes: 'Tamat live',
    endKeep: 'Teruskan',
    rebateEdit: 'Tetapkan rebat kereta ini',
    rebatesTitle: 'Rebat & hadiah',
    rebatesHint: 'Pilih kereta, kemudian taip rebat setiap varian. Disimpan pada peranti ini sehingga anda ubah.',
    rebatesHintDemo: 'Pilih kereta, kemudian taip rebat setiap varian.',
    rebateOne: 'Rebat',
    rebateLoading: 'Memuatkan varian...',
    clear: 'Padam',
    rebateModelNote: 'Setiap varian kereta baru ada rebat sendiri. Penonton nampak sebagai satu baris di bawah harga.',
    allVariants: 'Baru · semua varian',
    used: 'Terpakai',
    recon: 'Rekon',
    rebate: 'Rebat',
    flatHint: (list) => `Taip kadar flat seperti yang bank sebut. Kadar flat dimansuhkan untuk pinjaman baharu mulai 1 Jun 2026, jadi ia dikira sebagai EIR: ${list}.`,
    yrsShort: (y) => `${y} thn`,
    noPhoto: 'Tiada gambar',
    extrasOver: (v) => `Berbanding ${v}`,
    extrasTop: 'Ciri utama',
    seatsN: (n) => `${n} tempat duduk`,
    newTag: 'Baru',
    newPriceNote: 'Harga rasmi, atas jalan tanpa insurans.',
    prevPhoto: 'Gambar sebelum',
    nextPhoto: 'Gambar seterusnya',
    jumpTitle: 'Lompat ke kereta',
    jumpOnlyYou: 'Hanya anda nampak',
    jumpSearch: '#7 atau nama',
    jumpNone: 'Tiada kereta sepadan',
    jumpKeys: 'Papan kekunci: taip nombor, kemudian Enter.',
    jumpGo: (n) => `Enter buka #${n}`,
    jumpNoCar: (n) => `Tiada #${n}`,
    brandUp: (b) => `Naikkan ${b}`,
    carUp: 'Naikkan',
    carDown: 'Turunkan',
    arrange: 'Susun',
    arrangeTitle: 'Susun kereta anda',
    arrangeHint: 'Anak panah tukar #nombor, di sini dan di page anda. Ikon mata sorokkan jenama dari skrin ini sahaja.',
    brandHide: (b) => `Sorok ${b}`,
    brandShow: (b) => `Tunjuk ${b}`,
    focusShowing: (x) => `Tunjuk ${x}`,
    showAll: 'Tunjuk semua',
    foldList: 'Sorok senarai ini',
    unfoldList: 'Tunjuk senarai kereta',
    orderSaved: 'Nombor baru disimpan. Page anda pun ikut.',
    orderFailed: 'Nombor baru tak dapat disimpan. Kembali seperti asal.',
    brandDown: (b) => `Turunkan ${b}`,
    fullPhoto: 'Paparan penuh',
    closePhoto: 'Tutup gambar',
    price: 'Harga',
    onRequest: 'Hubungi kami',
    deposit: 'Deposit',
    none: 'Tiada',
    noDeposit: 'Tanpa deposit',
    loan: 'Pinjaman',
    rate: 'Kadar',
    rateInfoLabel: 'Apa kadar ini?',
    rateInfo: (r, flat) => (flat
        ? `${r}% flat, seperti yang bank sebut. Ia dikira sebagai EIR untuk setiap tempoh, jadi bayaran bulanan sama dengan caj bank.`
        : `${r}% EIR: kadar efektif, dikenakan atas baki yang masih dihutang. Sejak 1 Jun 2026 bank menyebut EIR, bukan flat. Kadar flat 3.5% selama 7 tahun lebih kurang 6.4% EIR, bayaran bulanan yang sama. Bank beri kadar flat? Tukar ke Flat melalui butang pelaras di atas.`),
    flat: 'flat',
    tenure: 'Tempoh',
    years: (y) => `${y} tahun`,
    salary: (y) => `${y} tahun: gaji bersih diperlukan `,
    about: (rm) => `sekitar ${rm}`,
    salaryRule: (pct) => `. Ansuran ${pct}% daripada gaji bersih. Keputusan di tangan bank.`,
    reducing: 'Baki berkurangan',
    flatAsEir: (y, r) => `, kadar flat dikira sebagai EIR (${y} thn ${r}%)`,
    highValue: 'Melebihi RM300k, bank menilai setiap kes, selalunya dengan deposit lebih besar atau tempoh lebih pendek, jadi ini anggaran kasar sahaja.',
    subjectBank: 'Tertakluk kepada kelulusan bank.',
    depositCovers: 'Deposit menampung harga: tiada pinjaman diperlukan.',
    rebateCovers: 'Rebat menampung seluruh harga: tiada pinjaman diperlukan. Semak rebat.',
    rebateAskTitle: 'Kekalkan rebat ini?',
    rebateAskBody: (rebate, price, pct) => `Rebat RM ${rebate} untuk kereta RM ${price} ialah ${pct}% daripada harga.`,
    rebateAskAll: 'Harga jadi RM 0, jadi tiada bayaran bulanan untuk dipaparkan.',
    rebateAskKeep: 'Ya, kekalkan',
    rebateAskChange: 'Tukar',
    carColourPick: 'Pilih warna',
    carColourStd: 'warna standard',
    carColourPlus: (n) => `+ RM ${n}`,
    carColourRow: (name) => `Warna: ${name}`,
    adjColours: 'Warna',
    coloursHint: 'Harga tambahan setiap warna. Kosongkan untuk guna harga kami. Disimpan pada peranti ini.',
    coloursNone: 'Tiada warna disenaraikan untuk kereta ini.',
    coloursOurs: (x) => `Kami: ${x}`,
    rateAskTitle: (r) => `Adakah ${r}% kadar flat?`,
    rateAskBody: (r, e, y) => `${r}% terlalu rendah untuk EIR, dan kadar brosur begini biasanya flat. Sebagai kadar flat, ia kira-kira ${e}% EIR untuk ${y} tahun, jadi bulanan akan naik.`,
    flatNoticeTitle: 'Faedah telah ditukar kepada flat untuk elak kekeliruan',
    flatNoticeBody: 'Taip kadar flat anda di bawah. Ia terpakai untuk semua model.',
    flatNoticeField: 'Kadar flat (% setahun)',
    flatNoticeApply: 'Guna untuk semua model',
    flatNoticeKeep: 'Kekalkan dahulu',
    rateAskFlat: 'Ya, flat',
    rateAskEir: 'Tidak, EIR',
    tenureCap: (y, age) => `Bank biasanya membiayai kereta terpakai sehingga umurnya ${age} tahun, jadi maksimum ${y} tahun di sini.`,
    tooOld: (age) => `Bank jarang memberi pinjaman kereta yang hampir berumur ${age} tahun.`,
    looksFlat: 'Kadar ini nampak seperti kadar flat (brosur).',
    switchFlat: 'Tukar ke flat',
    aboveCap: (cap) => `Melebihi had undang-undang ${cap}% EIR untuk tempoh ini.`,
    totalPay: 'Jumlah anda bayar',
    totalPayHow: (m) => `deposit + ${m} bulan`,
    interest: 'Faedah',
    interestHow: (r) => `pada ${r}% EIR`,
    topUp: (rm) => `+${rm} deposit, terus muat`,
    targetMonthly: 'Bajet bulanan (RM)',
    targetHint: 'Isi deposit yang diperlukan untuk bayaran bulanan ini.',
    cta: (n) => `Komen #${n}, deposit & tempoh anda`,
    ctaLabel: 'Ayat komen',
    bioLine: 'Semua kereta saya: link di bio',
    // LIVE-CLASSIC-2 (owner's mockup, 2026-12-24)
    bioShort: 'Link di bio',
    scanOfferShort: 'Imbas untuk butiran\ntawaran & rebat',
    scanMeShort: 'Imbas saya',
    monthlyEst: 'Anggaran sebulan',
    forYears: (y) => `selama ${y} tahun`,
    carPrice: 'Harga kereta',
    depositFirst: 'Deposit (bayar dulu)',
    salaryShort: (amt, pct) => `Gaji bersih ~${amt} (ansuran ${pct}%)`,
    noteInfo: 'Cara kiraan ini',
    bankDecides: 'Bank yang tentukan',
    bankDecidesLong: 'Bank yang tentukan kadar dan kelulusan.',
    classicTheme: 'Latar',
    classicDark: 'Gelap',
    classicLight: 'Cerah',
    bioLabel: 'Ayat link di bio',
    bioOff: 'Tidak',
    bioOn: 'Ya',
    bioHint: 'Di bawah ayat komen. Penonton sampai ke page anda melalui link di bio TikTok anda.',
    lookLabel: 'Gaya skrin',
    lookClassic: 'Klasik',
    lookDark: 'Drevo Live',
    lookHint: 'Drevo Live = susunan baru: skrin kereta besar untuk penonton dan kawalan di sebelah (di telefon: Kawalan, kemudian Pentas). Angka sama.',
    insurance: 'Insurans',
    insuranceEst: 'Insurans (anggaran)',
    insuranceBeforeNcd: 'Insurans sebelum NCD',
    insuranceEdit: 'Tetapkan insurans kereta ini',
    ncd: 'NCD',
    offer: 'Tawaran',
    offerLabel: 'Tawaran anda (hadiah percuma)',
    offerHint: 'Ditunjuk pada setiap kereta. Biarkan kosong untuk sorok.',
    ctaHint: '# jadi nombor kereta. Kosong = ayat biasa.',
    budgetIs: 'Bajet ialah',
    budgetTitle: 'Kereta ikut bajet anda',
    budgetCta: 'Komen bajet anda',
    monthlyBudget: 'Bajet bulanan',
    takeHome: 'Gaji bersih',
    takeHomeAria: 'Gaji bersih sebulan',
    yearsAria: 'Tahun',
    upTo: 'sehingga ',
    perMonth: '/bulan',
    depositAmt: (rm) => `Deposit ${rm}`,
    yearsAt: (y, r) => `${y} tahun pada ${r}`,
    budgetEmpty: 'Taip jumlah bulanan yang penonton mampu, atau gaji bersih mereka, dan kereta yang sesuai akan tersenarai di sini.',
    justAbove: 'Sedikit melebihi',
    budgetSetTitle: 'Tetapan bajet',
    brandsLbl: 'Jenama',
    allBrands: 'Semua jenama',
    brandOnly: (b) => `${b} sahaja`,
    brandsOf: (n, t) => `${n} daripada ${t} jenama`,
    morePage: 'Tunjuk kereta lain',
    moreN: (n) => `+${n} lagi`,
    stFit: 'Sesuai',
    stNear: 'Hampir',
    stOver: 'Lebih bajet',
    budgetNote: 'RM sebulan, baki berkurangan. Tertakluk kepada kelulusan bank.',
    budgetHigh: ' Melebihi RM300k, bank menilai setiap kes, jadi itu anggaran kasar sahaja.',
    commitments: 'Komitmen bulanan',
    commitWord: 'komitmen',
    commitShort: 'Komitmen',
    comfortMonthly: 'Ansuran selesa',
    dsrSt: { fit: 'Selesa', near: 'Ketat', over: 'Membebankan' },
    dsrLine: (pct) => `Komitmen ${pct}% gaji`,
    fitIfYears: (y, pay) => (pay ? `Selesa jika pilih ${y} tahun` : `Sesuai jika pilih ${y} tahun`),
    topUpComfort: (rm) => `+Deposit ${rm} untuk selesa`,
    dsrRule: (pct) => `Selesa = jumlah komitmen bulanan ${pct}% gaji bersih atau kurang. Kebanyakan bank letak had sekitar 60-70%; setiap bank menentukan sendiri.`,
    noRoom: (pct) => `Komitmen sudah guna ${pct}% yang selesa. Semua kereta di sini ketat atau membebankan.`,
    budgetViewAria: 'Paparan bajet',
    viewList: 'Senarai',
    viewReveal: 'Penonton',
    viewerAria: 'Nama penonton, dari komen',
    viewerPh: '@nama',
    nextViewer: 'Seterusnya',
    queueAria: 'Tambah nama dari komen ke giliran',
    queuePh: 'Nama dari komen',
    queueAdd: '+ Giliran',
    queueLabel: 'Giliran',
    queueEmpty: 'kosong',
    revealHead: (who, pay) => `${who ? `${who}, ` : ''}gaji RM ${pay}: paling muat bajet`,
    revealNone: 'Belum ada yang selesa',
    revealEmpty: (who) => `Taip gaji bersih ${who || 'penonton'}`,
    revealNear: 'Hampir',
    ladderAria: 'Kereta ikut harga',
    changeSet: 'Ubah',
    yearsMax: (y) => `Maksimum ${y} tahun`,
    adding: 'Mengira live anda...',
    yourLive: (m) => `Live anda, ${m} minit`,
    openedPage: 'buka page anda',
    fromBio: 'daripadanya datang dari TikTok atau Instagram (link di bio anda).',
    noBioTitle: 'Tiada yang datang dari TikTok dalam live ini',
    noBioBody: 'Penonton sampai ke kereta anda melalui link di bio TikTok. Salin dan tampal di Website profil anda.',
    bioCopy: 'Salin link page saya',
    bioCopied: 'Disalin',
    inviteTitle: 'Ada kawan SA yang buat live?',
    inviteBody: 'Share link anda. Bila dia dah bayar Drive 2 kali, anda dapat 1 bulan Drive free.',
    inviteBtn: 'Share link saya',
    carTaps: 'tekan kereta',
    waTaps: 'tekan WhatsApp',
    newLeads: 'lead baharu dalam pipeline',
    // LIVE-LEADS: bahasa Melayu standard, tanpa singkatan santai (owner, 2026-12-16).
    saveLead: 'Simpan lead',
    saveLeadAria: 'Simpan penonton sebagai lead',
    saveTitle: 'Simpan penonton sebagai lead',
    saveField: 'Nama TikTok penonton',
    saveWhat: (line) => `Disimpan bersama: ${line}`,
    saveNoPhone: 'Nombor telefon tidak dimasukkan semasa Live. Tambah di Leads apabila penonton menghantar mesej.',
    saveBtn: 'Simpan',
    saveCancel: 'Batal',
    savedToast: (h) => `${h} disimpan dalam Leads`,
    saveFailed: 'Gagal disimpan. Cuba sekali lagi.',
    savedLine: (m, y) => `RM ${m} sebulan, ${y} tahun`,
    savedNoLoan: 'Tiada pinjaman diperlukan',
    savedTitle: (n) => `${n} penonton disimpan sebagai lead`,
    savedHidden: 'Nama penonton disembunyikan sehingga butang ditekan, kerana skrin mungkin masih disiarkan.',
    savedShow: 'Tunjuk nama',
    savedNext: 'Hantar pautan sebut harga kepada setiap penonton melalui DM TikTok atau WhatsApp. Apabila penonton memberi nombor telefon, tambah di Leads dan hantar semakan loan.',
    savedQuote: 'Salin pautan sebut harga',
    savedQuoteBusy: 'Pautan sedang dibuat...',
    savedQuoteCopied: 'Disalin. Tampal dalam DM penonton',
    savedQuoteManual: 'Salin mesej ini:',
    savedQuoteFail: 'Pautan gagal dibuat. Cuba sekali lagi.',
    savedOpen: 'Buka lead',
    mostTapped: 'Paling banyak ditekan',
    mostShown: 'Paling lama di skrin live ni',
    shownFacts: (f) => [`${f.minutes} minit di skrin`, f.variantPicks ? `${f.variantPicks} kali tukar varian` : '', f.colourPicks ? `${f.colourPicks} kali tukar warna` : ''].filter(Boolean).join(' · '),
    shownBuyers: (p, w) => [p ? `${p} tekan di page` : '', w ? `${w} tekan WhatsApp` : ''].filter(Boolean).join(', ') + ' untuk kereta ni.',
    shownNoTaps: 'Belum ada yang tekan kereta ni di page.',
    shownPoster: 'Kereta ni yang paling lama penonton tengok. Buat poster loan dia dan post ke media sosial.',
    shownPosterBtn: 'Buat poster loan',
    shownShare: 'Kereta ni yang paling lama penonton tengok. Post ke media sosial sementara penonton masih ingat.',
    shownShareBtn: 'Salin link kereta',
    topTaps: (n) => `${n} tekanan. Mulakan dengan kereta ini live akan datang.`,
    reportNote: 'Dikira sejak anda buka paparan ini. Buka page ialah semua orang yang buka page anda dalam masa itu, bukan penonton anda sahaja, dan pelawat yang mematikan analitik tidak dikira, jadi jumlah sebenar mungkin lebih tinggi. Lead baharu anda menunggu dalam pipeline.',
    done: 'Selesai',
};
export const LIVE_COPY = { en, ms };
export const LIVE_LANG_KEY = 'xd_live_lang';
// Start in the presenter's last-used language, else the app's.
export function initialLiveLang(appLang) {
    try {
        const saved = window.localStorage.getItem(LIVE_LANG_KEY);
        if (saved === 'en' || saved === 'ms')
            return saved;
    }
    catch { /* storage blocked */ }
    return String(appLang || '').startsWith('ms') ? 'ms' : 'en';
}
export function saveLiveLang(lang) {
    try {
        window.localStorage.setItem(LIVE_LANG_KEY, lang);
    }
    catch { /* storage blocked */ }
}
// The comment line under each car: the seller's own wording, remembered per
// device (owner, 2026-10-13). A lone "#" becomes this car's "#N", so one line
// works for every car. Empty = the default line in the presenter's language.
export const LIVE_CTA_KEY = 'xd_live_cta';
export const CTA_MAX = 80;
export function initialLiveCta() {
    try {
        return (window.localStorage.getItem(LIVE_CTA_KEY) || '').slice(0, CTA_MAX);
    }
    catch {
        return '';
    }
}
export function saveLiveCta(text) {
    try {
        if (text.trim())
            window.localStorage.setItem(LIVE_CTA_KEY, text);
        else
            window.localStorage.removeItem(LIVE_CTA_KEY);
    }
    catch { /* storage blocked */ }
}
// The seller's own offer (free tint, dashcam, merchandise), remembered per
// device like the comment line (owner, 2026-10-17). Their standing extras, so
// it stays between lives; empty hides it.
export const LIVE_OFFER_KEY = 'xd_live_offer';
export const OFFER_MAX = 120;
export function initialLiveOffer() {
    try {
        return (window.localStorage.getItem(LIVE_OFFER_KEY) || '').slice(0, OFFER_MAX);
    }
    catch {
        return '';
    }
}
export function saveLiveOffer(text) {
    try {
        if (text.trim())
            window.localStorage.setItem(LIVE_OFFER_KEY, text);
        else
            window.localStorage.removeItem(LIVE_OFFER_KEY);
    }
    catch { /* storage blocked */ }
}
// Rebates, every car (owner, 2026-10-22; it was new-car model cards only),
// remembered per device until the seller changes them (liveMaths.savedRebates;
// owner, 2026-11-11, it used to clear at month end): typed once in Adjust >
// Rebates or on the sheet's Rebate line, not every live. A new-car model card
// keeps one per variant. Never saved to the listing, and never to the server.
export const LIVE_REBATES_KEY = 'xd_live_rebates';
export function initialLiveRebates(savedRebates) {
    try {
        return savedRebates(JSON.parse(window.localStorage.getItem(LIVE_REBATES_KEY) || 'null'));
    }
    catch {
        return {};
    }
}
export function saveLiveRebates(rebates) {
    try {
        if (Object.keys(rebates).length)
            window.localStorage.setItem(LIVE_REBATES_KEY, JSON.stringify({ rebates }));
        else
            window.localStorage.removeItem(LIVE_REBATES_KEY);
    }
    catch { /* storage blocked */ }
}
// Insurance in the loan: on or off, remembered per device (owner, 2026-10-18).
// Some sellers always quote with it (Proton advisors), most used-car sellers
// never do, so it starts off and the seller's choice sticks between lives.
// "Link in bio" under the comment line (BIOLINK-1, 2026-10-23): ON unless the
// seller switched it off on this device. It names TikTok's own bio feature,
// never a URL or our name: TikTok LIVE rules bar QR codes and third-party
// links on screen, so the bio link is the one safe way from a live to the page.
export const LIVE_BIO_KEY = 'xd_live_bio';
export function initialLiveBio() {
    try {
        return window.localStorage.getItem(LIVE_BIO_KEY) !== '0';
    }
    catch {
        return true;
    }
}
export function saveLiveBio(on) {
    try {
        if (on)
            window.localStorage.removeItem(LIVE_BIO_KEY);
        else
            window.localStorage.setItem(LIVE_BIO_KEY, '0');
    }
    catch { /* storage blocked */ }
}
// Stage style (LIVE-DARK, owner 2026-11-29): the seller can switch the whole stage to the
// dark look. Classic stays the default, so nothing changes until a seller picks it. Kept on
// this device only; Premium only (the switch sits in Adjust > Look).
export const LIVE_DARK_KEY = 'xd_live_dark';
// LIVE-CLASSIC-2: the Classic stage's background, dark (default) or light, per device.
export const LIVE_CLASSIC_THEME_KEY = 'xd_live_classic_theme';
// One dark / light switch for BOTH looks (owner, 2026-12-31: it did nothing on Drevo Live). Drevo Live
// used to keep its own (xd_live_studio_light): read it once if this one was never set.
export function initialClassicTheme() {
    try {
        const v = window.localStorage.getItem(LIVE_CLASSIC_THEME_KEY);
        if (v)
            return v === 'light' ? 'light' : 'dark';
        return window.localStorage.getItem('xd_live_studio_light') === '1' ? 'light' : 'dark';
    }
    catch {
        return 'dark';
    }
}
export function saveClassicTheme(v) {
    try {
        window.localStorage.setItem(LIVE_CLASSIC_THEME_KEY, v === 'light' ? 'light' : 'dark');
    }
    catch { /* storage blocked */ }
}
export function initialLiveDark() {
    try {
        return window.localStorage.getItem(LIVE_DARK_KEY) === '1';
    }
    catch {
        return false;
    }
}
export function saveLiveDark(on) {
    try {
        if (on)
            window.localStorage.setItem(LIVE_DARK_KEY, '1');
        else
            window.localStorage.removeItem(LIVE_DARK_KEY);
    }
    catch { /* storage blocked */ }
}
// Insurance FIGURES the seller typed, per car (a model card per variant),
// remembered on this device until the seller changes them (owner, 2026-10-24:
// a Proton advisor quotes his insurer's number for every model and would not
// retype it each live). No month end, unlike rebates: a premium only moves at
// renewal-rate changes. Never saved to the listing or the server.
export const LIVE_INS_FIG_KEY = 'xd_live_insfig';
export function initialLiveInsFigures() {
    try {
        const m = JSON.parse(window.localStorage.getItem(LIVE_INS_FIG_KEY) || 'null');
        return m && typeof m === 'object' && !Array.isArray(m) ? m : {};
    }
    catch {
        return {};
    }
}
export function saveLiveInsFigures(figures) {
    try {
        if (Object.keys(figures).length)
            window.localStorage.setItem(LIVE_INS_FIG_KEY, JSON.stringify(figures));
        else
            window.localStorage.removeItem(LIVE_INS_FIG_KEY);
    }
    catch { /* storage blocked */ }
}
// A rate typed for ONE car on the Rate line (owner, 2026-10-24: brands run a
// different promo rate per model), remembered on this device until changed.
// { [listingId]: { r: '2.3', b: 'eir' | 'flat' } }; a car without one uses
// its group's rate from Adjust. Never saved to the listing or the server.
export const LIVE_CAR_RATE_KEY = 'xd_live_carrate';
export function initialLiveCarRates() {
    try {
        const m = JSON.parse(window.localStorage.getItem(LIVE_CAR_RATE_KEY) || 'null');
        if (!(m && typeof m === 'object' && !Array.isArray(m)))
            return {};
        if (!flatNoticeDue())
            return m;
        // One-off: a car rate typed as EIR becomes the same rate as flat.
        return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v?.b === 'flat' || !(Number(v?.r) > 0) ? v
                : { ...v, r: Math.round(eirToFlat(Number(v.r), 84) * 100) / 100, b: 'flat' }]));
    }
    catch {
        return {};
    }
}
export function saveLiveCarRates(rates) {
    try {
        if (Object.keys(rates).length)
            window.localStorage.setItem(LIVE_CAR_RATE_KEY, JSON.stringify(rates));
        else
            window.localStorage.removeItem(LIVE_CAR_RATE_KEY);
    }
    catch { /* storage blocked */ }
}
// The rate and how it was quoted (EIR | flat), remembered per device (owner,
// 2026-10-22). One rate covers every car; the seller sets it once and it is
// still there next live. Changing it in Adjust saves the new number.
// New Proton/Perodua keep their own rate (liveMaths isLocalNew), under its own key.
export const LIVE_RATE_KEY = 'xd_live_rate';
export const LIVE_RATE_LOCAL_KEY = 'xd_live_rate_local';
// Nothing saved yet = FLAT first (owner, 2026-12-05): brochures and bank sheets
// quote a flat rate, so a seller types the number they were given, and an advisor
// who knows it is an EIR switches it. The first number is the flat equal of the
// default EIR over 7 years, so the first monthly is the same as before. A saved
// rate keeps whatever basis the seller chose.
const flatSeed = (eirFallback) => ({
    eir: String(Math.round(eirToFlat(eirFallback, 84) * 100) / 100), basis: 'flat',
});
// FLAT-ONCE (owner, 2026-12-05): every device switches to flat once and is told so in a pop-up
// (which also lets the seller type their own flat rate for every model). Until that pop-up is
// closed, a saved EIR rate is read as its flat equivalent (same monthly).
export const LIVE_FLAT_SEEN_KEY = 'xd_live_flat_v1';
export function flatNoticeDue() {
    try {
        return !window.localStorage.getItem(LIVE_FLAT_SEEN_KEY);
    }
    catch {
        return false;
    }
}
export function markFlatNoticeSeen() {
    try {
        window.localStorage.setItem(LIVE_FLAT_SEEN_KEY, '1');
    }
    catch { /* storage blocked */ }
}
export function initialLiveRate(fallback, max, key = LIVE_RATE_KEY) {
    try {
        const v = JSON.parse(window.localStorage.getItem(key) || 'null');
        const n = Number(v?.eir);
        if (!(n > 0 && n <= max))
            return flatSeed(fallback);
        if (v.basis !== 'flat' && flatNoticeDue())
            return flatSeed(n);
        return { eir: String(n), basis: v.basis === 'flat' ? 'flat' : 'eir' };
    }
    catch {
        return flatSeed(fallback);
    }
}
export function saveLiveRate(eir, basis, key = LIVE_RATE_KEY) {
    // An empty or zero box is mid-typing, not a rate: keep the last good one.
    if (!(Number(eir) > 0))
        return;
    try {
        window.localStorage.setItem(key, JSON.stringify({ eir: String(eir), basis }));
    }
    catch { /* storage blocked */ }
}
export function ctaLine(custom, n, fallback) {
    const text = String(custom || '').trim();
    if (!text)
        return fallback;
    return text.replace(/#(?!\d)/g, `#${n}`);
}
// Drevo Live studio (LIVE-STUDIO, owner 2026-11-29): the words of the dark "Drevo Live" layout
// (LiveStudio.jsx), the owner's mockup built for real. Both languages, like every presenter word.
export const STUDIO_COPY = {
    en: {
        title: 'Drevo Live', live: 'LIVE', connected: 'Connected',
        control: 'Control', budget: 'Budget', scenes: 'Scenes', stage: 'Stage', carTab: 'Car', docsTab: 'Docs', close: 'Close', carList: 'Cars', budgetSet: 'Budget settings', rebateWord: 'REBATE', onScreen: 'Show on screen', prevVehicle: 'Back', controller: 'Controller', fullStage: 'Full stage',
        selectVehicle: 'Select Vehicle', tapVariant: 'tap to change variant', newCar: 'New', usedCar: 'Used', reconCar: 'Recon',
        loanTenure: 'Loan Tenure', deposit: 'Deposit', typeDeposit: 'Or type a deposit', variantH: 'Variant', colourH: 'Colour',
        rebatePromo: 'Rebate / Promotion', nextVehicle: 'Switch to Next Vehicle',
        showSpecs: 'Show Specifications', hideSpecs: 'Hide Specifications', showPromo: 'Show Promotion', hidePromo: 'Hide Promotion',
        quickScenes: 'Quick Scenes',
        sc: { showcase: ['Vehicle Showcase', 'The big price screen'], budget: ['Budget', 'What fits a budget or a salary'], compare: ['Payment Comparison', 'Monthly by deposit'], variants: ['Compare Variants', 'Side by side'], specs: ['Specifications', 'What the car has'], promo: ['Promotion', "This month's offer"], docs: ['Loan Documents', 'What the bank asks for'] },
        showContact: 'Show my contact', fullScreen: 'Full screen',
        commitment: (y) => `MONTHLY COMMITMENT • ${y} YEARS`, yearsUp: (y) => `${y} YEARS`, years: (y) => `${y} Years`,
        selected: 'SELECTED', rateH: 'Interest rate', insH: 'Insurance (this car)', wk: { price: 'Price', ins: 'Insurance (est.)', insTyped: 'Insurance', interest: 'Interest', total: 'Total you pay' }, estDeposit: 'ESTIMATED DEPOSIT', none: 'None', perMonth: '/ month',
        rebateIn: (x) => `REBATE -RM ${x} INCLUDED`,
        specsH: 'SPECIFICATIONS', promoH: 'PROMOTION', promoTitle: 'This month', compareH: 'PAYMENT COMPARISON', compareTitle: 'Monthly by deposit',
        depCol: (d) => (d ? `${d}% DEPOSIT` : 'NO DEPOSIT'), compareNote: 'RM per month, reducing balance. The bank decides the final rate.',
        rebateGift: 'Rebate, already in the price', offerGift: 'Free with this car', promoEmpty: 'No promotion set. Type the rebate in the controller, or tick free gifts.',
        specRows: { year: 'Year', mileage: 'Mileage', gearbox: 'Gearbox', fuel: 'Fuel', body: 'Body', colour: 'Colour', condition: 'Condition', adds: 'This variant adds' },
        docsH: 'LOAN DOCUMENTS',
        whatFits: 'WHAT FITS YOUR BUDGET', monthlyBudget: 'MONTHLY BUDGET', takeHome: 'TAKE-HOME PAY',
        comfortUpTo: (x, c) => ['Comfortable up to ', `RM ${x}`, ` a month${c ? ` after RM ${c} commitments` : ''}`],
        carsUpTo: (x) => `Cars up to RM ${x} a month`,
        counts: (f, n, o) => `${f} fit · ${n} almost · ${o} heavy`,
        fitsHead: (pay) => (pay ? 'Comfortable' : 'Fits your budget'), almost: 'Almost', heavy: 'Heavy',
        ofPay: (p) => `${p}% of pay`, fits: 'Fits', over: 'Over budget', fitAt: (y) => `Fits at ${y} years`, topUp: (x) => `+RM ${x} deposit fits`,
        budgetEmpty: 'Type the monthly amount a viewer can pay, or their take-home pay, and the cars that fit show here.',
        nothingFits: 'Nothing fits yet. Try a bigger deposit or a longer tenure.', noRoom: 'Commitments already use the comfortable 35%. Every car here is tight or heavy.',
        bestFitH: 'BEST FIT', almostH: 'ALMOST', ladderH: 'ALL CARS BY PRICE', nothingComfy: 'Nothing comfortable yet', noTight: 'No tight car in this stock',
        viewerHead: (who, pay) => `${who ? `${who}, ` : ''}take-home RM ${pay}: best fit`, typeWho: (who) => `Type ${who || 'the viewer'}'s take-home pay`,
        monthlyBudgetBtn: 'Monthly budget', takeHomeBtn: 'Take-home pay', takeHomeMonth: 'Take-home pay a month',
        commitLbl: 'Monthly commitments (PTPTN, loans, cards)', loanYears: 'Loan years', list: 'List', viewer: 'Viewer', viewerPh: '@viewer', nextViewer: 'Next viewer',
        typeAmount: 'Type an amount', fitAlmost: (f, n) => `${f} fit · ${n} almost`,
        feet: [['Audience Screen', 'Large & Clear Display'], ['Salesman Controller', 'Control Everything'], ['Seamless Live', 'Engage Your Audience']], tagline: 'Drive Your Sales Further', themeLight: 'Switch to light', themeDark: 'Switch to dark',
        fig: { ins: 'Insurance', rate: 'Interest', reb: 'Rebate', gift: 'Free gifts', picked: (n) => `${n} picked` }, none: 'None', otherDep: 'Other',
        gearbox: 'gearbox', engine: 'engine', drive: 'drive',
    },
    ms: {
        title: 'Drevo Live', live: 'LIVE', connected: 'Bersambung',
        control: 'Kawalan', budget: 'Bajet', scenes: 'Babak', stage: 'Pentas', carTab: 'Kereta', docsTab: 'Dokumen', close: 'Tutup', carList: 'Senarai', budgetSet: 'Tetapan bajet', rebateWord: 'REBAT', onScreen: 'Tunjuk di skrin', prevVehicle: 'Kembali', controller: 'Kawalan', fullStage: 'Skrin penuh',
        selectVehicle: 'Pilih Kereta', tapVariant: 'tekan untuk tukar varian', newCar: 'Baru', usedCar: 'Terpakai', reconCar: 'Recon',
        loanTenure: 'Tempoh Pinjaman', deposit: 'Deposit', typeDeposit: 'Atau taip deposit', variantH: 'Varian', colourH: 'Warna',
        rebatePromo: 'Rebat / Promosi', nextVehicle: 'Tukar ke Kereta Seterusnya',
        showSpecs: 'Tunjuk Spesifikasi', hideSpecs: 'Tutup Spesifikasi', showPromo: 'Tunjuk Promosi', hidePromo: 'Tutup Promosi',
        quickScenes: 'Babak Pantas',
        sc: { showcase: ['Paparan Kereta', 'Skrin harga besar'], budget: ['Bajet', 'Apa yang muat bajet atau gaji'], compare: ['Perbandingan Bayaran', 'Bulanan ikut deposit'], variants: ['Banding Varian', 'Sebelah-menyebelah'], specs: ['Spesifikasi', 'Apa yang kereta ada'], promo: ['Promosi', 'Tawaran bulan ini'], docs: ['Dokumen Pinjaman', 'Apa yang bank minta'] },
        showContact: 'Tunjuk contact saya', fullScreen: 'Skrin penuh',
        commitment: (y) => `KOMITMEN BULANAN • ${y} TAHUN`, yearsUp: (y) => `${y} TAHUN`, years: (y) => `${y} Tahun`,
        selected: 'PILIHAN', rateH: 'Kadar faedah', insH: 'Insurans (kereta ini)', wk: { price: 'Harga', ins: 'Insurans (angg.)', insTyped: 'Insurans', interest: 'Faedah', total: 'Jumlah bayar' }, estDeposit: 'ANGGARAN DEPOSIT', none: 'Tiada', perMonth: '/ bulan',
        fig: { ins: 'Insurans', rate: 'Faedah', reb: 'Rebat', gift: 'Hadiah percuma', picked: (n) => `${n} dipilih` }, none: 'Tiada', otherDep: 'Lain',
        rebateIn: (x) => `REBAT -RM ${x} TERMASUK`,
        specsH: 'SPESIFIKASI', promoH: 'PROMOSI', promoTitle: 'Bulan ini', compareH: 'PERBANDINGAN BAYARAN', compareTitle: 'Bulanan ikut deposit',
        depCol: (d) => (d ? `DEPOSIT ${d}%` : 'TIADA DEPOSIT'), compareNote: 'RM sebulan, baki berkurangan. Bank yang tentukan kadar akhir.',
        rebateGift: 'Rebat, sudah dalam harga', offerGift: 'Percuma dengan kereta ini', promoEmpty: 'Tiada promosi. Taip rebat di kawalan, atau tandakan hadiah percuma.',
        specRows: { year: 'Tahun', mileage: 'Mileage', gearbox: 'Gearbox', fuel: 'Bahan api', body: 'Jenis', colour: 'Warna', condition: 'Keadaan', adds: 'Varian ini tambah' },
        docsH: 'DOKUMEN PINJAMAN',
        whatFits: 'APA YANG MUAT BAJET ANDA', monthlyBudget: 'BAJET BULANAN', takeHome: 'GAJI BERSIH',
        comfortUpTo: (x, c) => ['Selesa sehingga ', `RM ${x}`, ` sebulan${c ? ` selepas komitmen RM ${c}` : ''}`],
        carsUpTo: (x) => `Kereta sehingga RM ${x} sebulan`,
        counts: (f, n, o) => `${f} muat · ${n} hampir · ${o} berat`,
        fitsHead: (pay) => (pay ? 'Selesa' : 'Muat bajet'), almost: 'Hampir', heavy: 'Berat',
        ofPay: (p) => `${p}% gaji`, fits: 'Muat', over: 'Lebih bajet', fitAt: (y) => `Muat pada ${y} tahun`, topUp: (x) => `+RM ${x} deposit, muat`,
        budgetEmpty: 'Taip bajet bulanan penonton, atau gaji bersih mereka, dan kereta yang muat keluar di sini.',
        nothingFits: 'Belum ada yang muat. Cuba deposit lebih besar atau tempoh lebih panjang.', noRoom: 'Komitmen sudah guna 35% yang selesa. Semua kereta di sini ketat atau berat.',
        bestFitH: 'PALING MUAT', almostH: 'HAMPIR', ladderH: 'SEMUA KERETA IKUT HARGA', nothingComfy: 'Belum ada yang selesa', noTight: 'Tiada kereta ketat dalam stok ini',
        viewerHead: (who, pay) => `${who ? `${who}, ` : ''}gaji bersih RM ${pay}: paling muat`, typeWho: (who) => `Taip gaji bersih ${who || 'penonton'}`,
        monthlyBudgetBtn: 'Bajet bulanan', takeHomeBtn: 'Gaji bersih', takeHomeMonth: 'Gaji bersih sebulan',
        commitLbl: 'Komitmen bulanan (PTPTN, pinjaman, kad)', loanYears: 'Tahun pinjaman', list: 'Senarai', viewer: 'Penonton', viewerPh: '@penonton', nextViewer: 'Seterusnya',
        typeAmount: 'Taip jumlah', fitAlmost: (f, n) => `${f} muat · ${n} hampir`,
        feet: [['Skrin Penonton', 'Besar & Jelas'], ['Kawalan Jurujual', 'Kawal Semua'], ['Live Lancar', 'Tarik Penonton']], tagline: 'Pacu Jualan Anda', themeLight: 'Tukar ke cerah', themeDark: 'Tukar ke gelap',
        gearbox: 'gearbox', engine: 'enjin', drive: 'pacuan',
    },
};
// "Try the new look" intro (LIVE-LOOK-INTRO, owner 2026-12-04): shown once when Live presentation opens.
export const LOOK_INTRO = {
    en: {
        eyebrow: 'New look', askHead: 'Try Drevo Live',
        askBody: 'A big car screen for viewers and a controller for you. Same figures. Takes two taps, and you can switch back.',
        show: 'Show me', skip: 'Not now', gotIt: 'Got it',
        deskStep: ['Tap Drevo Live', 'This button changes the look.'],
        phoneStep1: ['Tap the sliders', 'Then pick Drevo Live at the top.'],
        phoneStep2: ['Tap Drevo Live', 'The look changes at once.'],
        doneHead: 'You are on Drevo Live',
        doneDesk: 'Switch back any time with the Classic button, top right of the big screen.',
        donePhone: 'Switch back any time: tap the gear at the top right, then Classic.',
    },
    ms: {
        eyebrow: 'Rupa baru', askHead: 'Cuba Drevo Live',
        askBody: 'Skrin kereta besar untuk penonton dan kawalan untuk anda. Angka sama. Dua ketikan sahaja, dan boleh tukar balik.',
        show: 'Tunjuk', skip: 'Nanti dulu', gotIt: 'Faham',
        deskStep: ['Tekan Drevo Live', 'Butang ini menukar rupa.'],
        phoneStep1: ['Tekan butang gelangsar', 'Kemudian pilih Drevo Live di atas.'],
        phoneStep2: ['Tekan Drevo Live', 'Rupa bertukar serta-merta.'],
        doneHead: 'Anda kini di Drevo Live',
        doneDesk: 'Tukar balik bila-bila masa dengan butang Klasik, penjuru kanan atas skrin besar.',
        donePhone: 'Tukar balik bila-bila masa: tekan ikon gear di penjuru kanan atas, kemudian Klasik.',
    },
};
// Variant comparison (LiveCompare.jsx). Row names live with the data (data/protonEquipment.js).
export const COMPARE_COPY = {
    en: {
        open: 'Compare variants', close: 'Close', toLight: 'White screen', toDark: 'Dark screen',
        features: 'Features', engine: 'Engine', battery: 'Battery and motor', sameHead: 'Same on all',
        group: { Engine: 'Engine', Battery: 'Battery and motor', Exterior: 'Exterior', Interior: 'Interior', Infotainment: 'Screen and sound', Safety: 'Safety' },
        has: 'Has it', hasNot: 'Does not have it',
        perMonth: '/mth', from: (a, b) => `${a} to ${b}:`, perMonthMore: (x) => `RM ${x} more a month`, more: (x) => `RM ${x} more`,
        rebate: (x) => `rebate RM ${x}`,
        showSame: (n) => `Show what is the same (${n})`, hideSame: 'Hide what is the same',
        deposit: (x) => `${x} deposit`, noDeposit: 'no deposit',
        sourceLabel: 'Where this comes from',
        source: (y) => `From Proton's official ${y} brochure. Check it before promising anything.`,
        basis: (y, dep) => `Monthly estimate: ${y} years, ${dep}.`,
        unconfirmed: (names) => `Confirm the price of: ${names}.`,
        missing: (names) => `Not in the brochure, so not shown: ${names}.`,
    },
    ms: {
        open: 'Banding varian', close: 'Tutup', toLight: 'Skrin putih', toDark: 'Skrin gelap',
        features: 'Ciri', engine: 'Enjin', battery: 'Bateri dan motor', sameHead: 'Sama untuk semua',
        group: { Engine: 'Enjin', Battery: 'Bateri dan motor', Exterior: 'Luaran', Interior: 'Dalaman', Infotainment: 'Hiburan', Safety: 'Keselamatan' },
        has: 'Ada', hasNot: 'Tiada',
        perMonth: '/bln', from: (a, b) => `${a} ke ${b}:`, perMonthMore: (x) => `tambah RM ${x} sebulan`, more: (x) => `RM ${x} lebih mahal`,
        rebate: (x) => `rebat RM ${x}`,
        showSame: (n) => `Lihat yang sama (${n})`, hideSame: 'Sembunyikan yang sama',
        deposit: (x) => `deposit ${x}`, noDeposit: 'tanpa deposit',
        sourceLabel: 'Sumber maklumat',
        source: (y) => `Daripada brosur rasmi Proton ${y}. Semak brosur sebelum membuat janji.`,
        basis: (y, dep) => `Anggaran bulanan: ${y} tahun, ${dep}.`,
        unconfirmed: (names) => `Sahkan harga: ${names}.`,
        missing: (names) => `Tiada dalam brosur, jadi tidak dipaparkan: ${names}.`,
    },
};
