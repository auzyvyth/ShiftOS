// Single source of truth for ShiftOS / Drevo legal copy.
// Section 3A (Apex) promises the 7-day disconnect in supabase/functions/_shared/apexEnd.js:
// change both together.
// Rendered by src/pages/TermsPage.jsx, src/pages/PrivacyPage.jsx (Privacy + DPA),
// and src/components/onboarding/LegalContent.jsx — so a policy edit happens ONCE here
// and never drifts between the public pages and the onboarding consent wall.
//
// NOTE: this is draft legal copy maintained by the product team. It is NOT legal
// advice and must be reviewed by a qualified professional before any material change
// is relied upon. Company identity kept as the sole-proprietor form by decision.

export const LEGAL_META = {
  operator: "ShiftOS (operated by Airy, sole proprietor)",
  brand: "ShiftOS / drevo.my",
  website: "https://drevo.my",
  email: "legal@drevo.my",
  effectiveDate: "2 January 2027",
  // Privacy Policy last changed (saved-car sold emails, SAVED-SOLD).
  privacyUpdated: "1 January 2027",
};

// Each section: { h: heading, p: [paragraph, ...] }
export const TERMS = {
  intro:
    "These Terms govern your access to and use of the ShiftOS platform, including the Drevo dealer dashboard and the drevo.my marketplace. By creating an account or using the Platform, you agree to be bound by these Terms.",
  sections: [
    { h: "1. DEFINITIONS", p: [
      '"ShiftOS" / "we" / "us" refers to the Platform operated by ShiftOS (operated by Airy, sole proprietor). "Dealer" refers to a subscribed business user. "Salesman" refers to a sub-user account linked to a Dealer. "User" refers to any person accessing the Platform. "Content" refers to vehicle listings, images, descriptions, and other data uploaded. "Customer Data" refers to buyer information, leads, enquiries and other data uploaded by Dealers.',
    ] },
    { h: "2. ACCOUNT REGISTRATION", p: [
      "To access the dealer dashboard you must register and provide accurate, complete information. You agree to: provide truthful registration information including your name, IC number, and business details; maintain the security of your login credentials and not share them with unauthorised persons; notify us immediately of any unauthorised access; ensure your use complies with all applicable Malaysian laws and regulations. We reserve the right to suspend or terminate accounts that provide false information or violate these Terms.",
    ] },
    { h: "3. SUBSCRIPTION PLANS AND PAYMENT", p: [
      "Drevo Spark: Free (limited features, subject to fair use). Drevo Drive: RM 35/month. Drevo Apex: RM 129/month (section 3A). Dealer Starter: RM 299/month. Dealer Growth: RM 599/month. Dealer Pro: RM 1,199/month. Dealer Group: RM 2,999/month. All prices are in MYR and exclusive of applicable taxes. There is no free trial for dealer plans. A new dealer account starts once we receive a deposit of 50% of the monthly fee of the chosen plan, which is taken off the first month's fee. Subscriptions are billed monthly in advance. You may cancel at any time by contacting legal@drevo.my. Cancellation takes effect at the end of the current billing period. No refunds for partial months. If you pay twice or pay by mistake, we refund the extra payment in full: email legal@drevo.my within 30 days of paying. Data remains accessible for 30 days after cancellation before deletion.",
    ] },
    { h: "3A. DREVO APEX (SOCIAL MEDIA POSTING)", p: [
      "What you get. Drevo Apex is a plan for individual sellers at RM 129 a month. It includes everything in Drevo Drive and up to 3 of your own social accounts: one Facebook Page, one Instagram business or creator account and one TikTok account. Dealership accounts cannot buy it.",
      "Payment. You pay in advance, one or more months at a time, as arranged with us on WhatsApp. Apex does not renew or charge you by itself. We switch it on within 1 day of receiving payment. Prices are in MYR and exclude applicable taxes. There are no refunds for part of a month. If you pay twice or by mistake, we refund the extra payment in full: email legal@drevo.my within 30 days of paying.",
      "What Apex does. Each feature runs only when you switch it on. It posts your own live cars and price drops to your Facebook Page and Instagram; lets you post a car by hand, including to TikTok, where you approve every post; sends one direct message with the car's link to a person who comments a word such as harga, loan, minat or info; and adds comments and messages that ask about buying to your leads. With auto-posting on, it takes down the Facebook posts of your own cars when you mark them sold; you remove Instagram and TikTok posts yourself. You can send up to 10 posts a day, and the same car once a day on each network.",
      "Other companies' platforms. Apex works through Facebook, Instagram, TikTok and Zernio, a posting service. They may refuse, delay, limit or remove a post, restrict an account or change their rules, and Apex features may change as a result. You must follow their rules. We do not guarantee views, enquiries or sales.",
      "Your responsibility. Connect only accounts that you own or are allowed to manage. Posts and replies go out in your name, so check your car details, prices and photos, and use only photos you have the right to use.",
      "When Apex ends. Posting, comment replies and buyer questions stop. Your social accounts stay connected for 7 days so that you can start Apex again. After that we disconnect them. You can disconnect them yourself at any time, and deleting your Drevo account also disconnects them. Posts already on your accounts stay until you delete them. Drive time that came with your Apex payments is not taken back.",
      "Your data. Our Privacy Policy explains what is shared with Zernio, Meta and TikTok. Questions: legal@drevo.my.",
    ] },
    { h: "4. ACCEPTABLE USE", p: [
      "You agree not to: upload fraudulent, stolen, or non-existent vehicle listings; misrepresent vehicle condition, mileage, ownership history, or specifications; collect or process customer data without appropriate consent; violate any applicable Malaysian law including the Road Transport Act 1987, Consumer Protection Act 1999, or PDPA 2010; attempt to circumvent, reverse engineer, or compromise the Platform's security; use the Platform to harass, defraud, or deceive any person; upload defamatory, obscene, or intellectual-property-infringing content. Violation may result in immediate account suspension without refund.",
    ] },
    { h: "5. YOUR CONTENT AND DATA", p: [
      'You retain ownership of all Content and Customer Data you upload. By uploading Content, you grant ShiftOS a non-exclusive, royalty-free licence to store, display, and process that Content solely for providing the Platform services. You are the data controller for your customers\' personal data and are responsible for: obtaining valid consent from customers before uploading their personal data; ensuring compliance with PDPA 2010; responding to customer data access and correction requests. ShiftOS acts as a data processor on your behalf. Vehicle listings marked "available" will be publicly visible on drevo.my.',
      "Featuring on Drevo's own pages: when you submit a vehicle listing we ask whether Drevo may also feature it on its own Facebook Page and TikTok account. Only if you answer yes, you grant ShiftOS a non-exclusive, royalty-free licence to publish that listing's photos, price and vehicle details on those pages, credited to you by name and linked to your Drevo page, and only after we have approved the listing. We never publish your phone number. You confirm that you own the photos or have the right to let us use them. You can withdraw this permission at any time by contacting us; we will take down the Facebook post, and for a TikTok post we can only remove it inside TikTok itself, so we will do that promptly. Saying no, or not answering, has no effect on your listing or your account.",

    ] },
    { h: "6. PLATFORM AVAILABILITY", p: [
      "We aim to maintain 99% uptime, excluding scheduled maintenance. We will provide advance notice of planned maintenance where possible. We are not liable for downtime caused by third-party infrastructure providers, force majeure events, or circumstances beyond our reasonable control.",
    ] },
    { h: "7. INTELLECTUAL PROPERTY", p: [
      "ShiftOS, Drevo, drevo.my and associated branding are the intellectual property of the Platform operator. You may not use our trademarks, logos or branding without prior written consent. The Platform software, design, and underlying technology remain our exclusive property.",
    ] },
    { h: "8. LIMITATION OF LIABILITY", p: [
      "ShiftOS is a software tool. We are not a party to any vehicle sale transaction between a dealer and a buyer. We are not liable for any loss arising from vehicle transactions facilitated by the Platform. Our total aggregate liability for any claim shall not exceed the total subscription fees paid by you in the three months preceding the claim. We exclude liability for indirect, consequential, special or punitive damages of any kind.",
    ] },
    { h: "9. INDEMNIFICATION", p: [
      "You agree to indemnify and hold harmless ShiftOS and its operators from any claims, damages, losses or expenses (including legal fees) arising from: (a) your use of the Platform in violation of these Terms; (b) your vehicle listings or customer data; (c) your violation of any applicable law; or (d) any dispute between you and a buyer or third party.",
    ] },
    { h: "10. TERMINATION", p: [
      "We may suspend or terminate your account immediately if you: breach any provision of these Terms; fail to pay subscription fees within 14 days of the due date; engage in fraudulent, illegal, or abusive conduct. Upon termination, access ceases and data is retained for 30 days during which you may request an export, after which it will be permanently deleted.",
    ] },
    { h: "11. GOVERNING LAW", p: [
      "These Terms are governed by the laws of Malaysia. Any dispute shall be subject to the exclusive jurisdiction of the courts of Malaysia.",
    ] },
    { h: "12. CHANGES TO THESE TERMS", p: [
      "We may update these Terms from time to time with at least 14 days notice of material changes via in-app notification or email. Continued use after the effective date constitutes acceptance.",
    ] },
    { h: "13. CONTACT", p: [
      "For questions regarding these Terms: Email: legal@drevo.my · Website: https://drevo.my",
    ] },
  ],
};

// Updated 11 Oct 2026: the old copy named 3 service providers (we use ~12), said
// we use no analytics storage (the consent banner exists because we do), kept
// account data "12 months" while the delete flow purges in 30 days, and said
// nothing about buyer chat, email alerts or Find me posts. PRIVACY_MS below is
// the Bahasa Malaysia version PDPA s.7(3) asks for: change both together.
export const PRIVACY = {
  intro:
    "This Privacy Policy explains how ShiftOS collects, uses, stores and protects personal data on the ShiftOS platform and the drevo.my marketplace, under the Personal Data Protection Act 2010 (PDPA) of Malaysia. A Bahasa Malaysia version is on the same page.",
  sections: [
    { h: "1. WHO WE ARE", p: [
      "ShiftOS (operated by Airy, sole proprietor) runs the ShiftOS seller platform and the drevo.my car marketplace in Malaysia. For any privacy question, or to use your rights below, email legal@drevo.my.",
    ] },
    { h: "2. DATA WE COLLECT", p: [
      "Dealer and salesman accounts: full name, email address, phone number, IC (MyKad) number and IC photos for identity checks, dealership name, business registration number where you have one, business address, profile photo, subdomain, payment records, and platform usage data.",
      "Buyers: when you enquire, book a viewing or contact a seller, we collect your name, phone number and state to pass your request to that seller. If you chat with a seller on drevo.my, we keep your messages, including photos and voice messages, and pass them to that seller. If you add an email address in a chat, we use it only to tell you a seller replied. If you post a Find me request, sellers see the car you want and your state; your name reaches a seller only when you reply to them. If you create an account, we also keep your saved cars and price alerts. If a car you saved is sold, we may email you about it and show similar cars for sale. Each of those emails has a link to turn them off. If you post photos, they appear on your public page with the name you choose, your profile photo and your captions. Anyone on the internet can see them without logging in, and can copy or share them. You can delete a post or photo at any time, but we cannot remove copies other people have already saved. Signed-in users can report a post; we keep the report, and the Drevo team may delete the post.",
      "Loan eligibility check: when a seller sends you a loan check link and you complete it, we collect your answers (income, monthly commitments, employment and credit history answers, down payment and tenure). We do not collect your IC number or payslips through it. Your answers and the result go to that seller only, to prepare your car loan application. We record when you gave consent and whether you agreed to be contacted about other cars. The answers are deleted 12 months after you complete the check.",
      "Data a seller adds: where a dealer or salesman adds further customer data (lead, appointment or loan details, including IC numbers), we process it on their behalf. They are the data controller and are responsible for getting appropriate consent.",
      "Automatic data: pages viewed and buttons tapped (see section 10), browser and device type, IP address (used for rate limiting and security, not kept with your profile), and error reports.",
    ] },
    { h: "3. HOW WE USE YOUR DATA", p: [
      "To run and improve the platform; to log you in and protect your account; to check that sellers are real people; to send buyer enquiries, bookings and messages to the right seller; to show vehicle listings on drevo.my; to send notifications by app, push, email or Telegram; to produce reports and performance figures for sellers; to stop fraud and abuse; to meet legal obligations; and to send service, billing and security messages. We do not sell your data or use it for advertising.",
    ] },
    { h: "4. LEGAL BASIS FOR PROCESSING (PDPA 2010)", p: [
      "Contract: to provide the service you signed up for. Legitimate interests: to improve the platform and prevent fraud. Consent: for enquiries, bookings, chats and optional features such as email alerts, push notifications and Telegram. Legal obligation: where Malaysian law requires it.",
    ] },
    { h: "5. WHO WE SHARE DATA WITH", p: [
      "We do not sell, rent or trade personal data. We share it with: the seller you contact; and the service providers we use to run Drevo: Supabase (database, login and file storage, USA); Vercel (hosting and cookie-free visit statistics, USA); Sentry (error reports, and on seller dashboards screen recordings with all text and inputs hidden, USA); Resend (email, USA); Anthropic (AI drafting tools for sellers, which only see chat text with phone, IC and email numbers removed, USA); Cloudflare (bot checks on forms); Upstash (rate limiting); wsrv.nl (photo resizing); Google Fonts; Google and Apple (push notifications, only if you turn them on); Telegram (seller alerts, only if turned on); and, only for listings whose seller agreed to be featured, Zernio (the tool that publishes our own social posts, USA), Facebook (Meta, USA) and TikTok, where Drevo's own pages are. Those posts show the car's photos, price and details and the seller's name, and never a phone number. A seller who connects their own Facebook Page, Instagram or TikTok in Drevo also uses Zernio (USA) to publish the cars they choose to those accounts; they sign in on the platform's own page, Drevo never sees their password, and they can disconnect at any time. Where the seller allows comment replies, Zernio also reads comments on those posts and sends the person who asks a direct message with the car's link; this needs the seller's permission for comments and messages on that account, and the seller can switch replies off. Where a seller turns on buyer questions from social media, Zernio passes us the comments and direct messages sent to that Facebook Page and Instagram account. We keep only those with buying words such as price or loan, with the sender's name or username, show them only to that seller, and delete them when the seller deletes the lead, or after 90 days if it was never answered. Once someone is a lead, we also note when they write again, without keeping the words, and the seller can read that conversation and reply to it inside Drevo. The conversation is fetched from Zernio when it is opened and we do not store it. A photo or voice message the seller sends there passes through Zernio's temporary file storage, behind a link that is not listed anywhere and that expires after 7 days, on its way to Meta. To have yours removed sooner, email legal@drevo.my. We also share data with Malaysian authorities where the law or a court requires it.",
      "Some of these providers store data outside Malaysia. We choose providers that protect personal data to a standard comparable to the PDPA.",
    ] },
    { h: "6. HOW LONG WE KEEP DATA", p: [
      "Account data: while your account is open. If you delete your account or your subscription ends, we keep it for 30 days so you can change your mind or export it, then delete it. Backups are cleared within 90 days after that. Buyer enquiries and leads: for as long as the seller who received them keeps their account. Analytics: 24 months. Error logs: 90 days. Payment records may be kept longer where tax law requires.",
    ] },
    { h: "7. DATA SECURITY", p: [
      "We use row-level security on every database table so each seller sees only their own data, encrypted connections (HTTPS/TLS), role-based access, an append-only log of sensitive actions, rate limits, and regular security reviews. No system is 100% secure. Keep your password to yourself.",
    ] },
    { h: "8. DATA BREACH", p: [
      "If a breach of personal data is likely to cause significant harm, we will tell the people affected and the Personal Data Protection Commissioner without undue delay, as the PDPA (as amended) requires. If the data was added by a seller, we will tell that seller too so they can meet their own obligations.",
    ] },
    { h: "9. YOUR RIGHTS", p: [
      "You can: see the personal data we hold about you; correct it; take a copy in a common file format to another service (data portability); withdraw consent where consent is the basis; ask us to delete it, subject to legal obligations; and object to uses beyond what we told you. Dealers, independent salesmen and signed-in buyers can delete their account themselves in Settings. Anyone else can email legal@drevo.my. We reply within 21 days.",
    ] },
    { h: "10. COOKIES AND DEVICE STORAGE", p: [
      "We do not use advertising cookies. We store a few things on your device: your login session, your cookie choice, your language, cars you saved, and, if you ask us to, your name and phone for your next enquiry. Seller dashboards keep a copy of their data on the device so they open quickly; it is cleared when you log out. Our own page-view and button counts run only if you allow \"Analytics\" in Cookie settings (link in the site footer). Vercel's visit counter does not use cookies or identify you.",
      "Sellers: if you said yes when we asked to count which features you use, we also count which dashboard pages you open and which buttons you tap, per day, on your account. Only the Drevo team sees it, as totals. We do not record what you typed, and you can ask us to stop at any time.",
    ] },
    { h: "11. CHILDREN", p: [
      "Drevo is for adults. Buyer accounts require you to confirm you are 18 or older, and seller accounts require an IC. We do not knowingly collect data from anyone under 18; if you think we have, email legal@drevo.my and we will delete it.",
    ] },
    { h: "12. CHANGES TO THIS POLICY", p: [
      "We will tell registered sellers about material changes by in-app notice or email at least 14 days before they take effect. The date at the top shows the latest version.",
    ] },
    { h: "13. CONTACT", p: [
      "Questions, requests or complaints: legal@drevo.my · https://drevo.my",
    ] },
  ],
};

// Bahasa Malaysia version (PDPA s.7(3)). Same sections, same order as PRIVACY.
export const PRIVACY_MS = {
  intro:
    "Polisi Privasi ini menerangkan cara ShiftOS mengumpul, menggunakan, menyimpan dan melindungi data peribadi di platform ShiftOS dan pasaran drevo.my, di bawah Akta Perlindungan Data Peribadi 2010 (PDPA) Malaysia. Versi Bahasa Inggeris ada di halaman yang sama.",
  sections: [
    { h: "1. SIAPA KAMI", p: [
      "ShiftOS (dikendalikan oleh Airy, pemilik tunggal) mengendalikan platform penjual ShiftOS dan pasaran kereta drevo.my di Malaysia. Untuk sebarang soalan privasi, atau untuk menggunakan hak anda di bawah, e-mel legal@drevo.my.",
    ] },
    { h: "2. DATA YANG KAMI KUMPUL", p: [
      "Akaun pengedar dan jurujual: nama penuh, alamat e-mel, nombor telefon, nombor IC (MyKad) dan gambar IC untuk semakan identiti, nama syarikat, nombor pendaftaran perniagaan jika ada, alamat perniagaan, gambar profil, subdomain, rekod bayaran, dan data penggunaan platform.",
      "Pembeli: apabila anda membuat pertanyaan, menempah tinjauan atau menghubungi penjual, kami mengumpul nama, nombor telefon dan negeri anda untuk menghantar permintaan anda kepada penjual itu. Jika anda berbual dengan penjual di drevo.my, kami menyimpan mesej anda, termasuk gambar dan mesej suara, dan menghantarnya kepada penjual itu. Jika anda menambah alamat e-mel dalam perbualan, kami menggunakannya hanya untuk memberitahu anda bahawa penjual telah membalas. Jika anda membuat permintaan Find me, penjual nampak kereta yang anda cari dan negeri anda; nama anda sampai kepada penjual hanya apabila anda membalas mereka. Jika anda membuka akaun, kami juga menyimpan kereta yang anda simpan dan amaran harga anda. Jika kereta yang disimpan telah dijual, kami mungkin menghantar e-mel untuk memaklumkannya serta menunjukkan kereta serupa yang masih dijual. Setiap e-mel tersebut mempunyai pautan untuk memberhentikannya. Jika anda memuat naik gambar, gambar itu dipaparkan di halaman awam anda bersama nama pilihan anda, gambar profil dan kapsyen anda. Sesiapa sahaja di internet boleh melihatnya tanpa log masuk, dan boleh menyalin atau berkongsinya. Anda boleh memadam hantaran atau gambar pada bila-bila masa, tetapi kami tidak boleh memadam salinan yang sudah disimpan oleh orang lain. Pengguna yang log masuk boleh melaporkan hantaran; kami menyimpan laporan itu, dan pasukan Drevo boleh memadam hantaran tersebut.",
      "Data yang ditambah oleh penjual: jika pengedar atau jurujual menambah data pelanggan lain (butiran prospek, temujanji atau pinjaman, termasuk nombor IC), kami memprosesnya bagi pihak mereka. Mereka ialah pengawal data dan bertanggungjawab mendapatkan persetujuan yang sewajarnya.",
      "Data automatik: halaman yang dilihat dan butang yang ditekan (lihat seksyen 10), jenis pelayar dan peranti, alamat IP (digunakan untuk had kadar dan keselamatan, tidak disimpan bersama profil anda), dan laporan ralat.",
    ] },
    { h: "3. CARA KAMI MENGGUNAKAN DATA ANDA", p: [
      "Untuk menjalankan dan menambah baik platform; untuk log masuk dan melindungi akaun anda; untuk memastikan penjual ialah orang sebenar; untuk menghantar pertanyaan, tempahan dan mesej pembeli kepada penjual yang betul; untuk memaparkan iklan kereta di drevo.my; untuk menghantar notifikasi melalui aplikasi, push, e-mel atau Telegram; untuk menghasilkan laporan dan prestasi untuk penjual; untuk menghalang penipuan dan penyalahgunaan; untuk mematuhi undang-undang; dan untuk menghantar mesej perkhidmatan, bil dan keselamatan. Kami tidak menjual data anda dan tidak menggunakannya untuk pengiklanan.",
    ] },
    { h: "4. ASAS UNDANG-UNDANG (PDPA 2010)", p: [
      "Kontrak: untuk memberikan perkhidmatan yang anda langgan. Kepentingan sah: untuk menambah baik platform dan menghalang penipuan. Persetujuan: untuk pertanyaan, tempahan, perbualan dan ciri pilihan seperti amaran e-mel, notifikasi push dan Telegram. Kewajipan undang-undang: apabila dikehendaki oleh undang-undang Malaysia.",
    ] },
    { h: "5. DENGAN SIAPA KAMI BERKONGSI DATA", p: [
      "Kami tidak menjual, menyewa atau memperdagangkan data peribadi. Kami berkongsinya dengan: penjual yang anda hubungi; dan pembekal perkhidmatan yang kami gunakan untuk menjalankan Drevo: Supabase (pangkalan data, log masuk dan storan fail, Amerika Syarikat); Vercel (hos laman dan statistik lawatan tanpa kuki, AS); Sentry (laporan ralat, dan di papan pemuka penjual rakaman skrin dengan semua teks dan input disembunyikan, AS); Resend (e-mel, AS); Anthropic (alat draf AI untuk penjual, yang hanya melihat teks perbualan dengan nombor telefon, IC dan e-mel dibuang, AS); Cloudflare (semakan bot pada borang); Upstash (had kadar); wsrv.nl (saiz semula gambar); Google Fonts; Google dan Apple (notifikasi push, hanya jika anda menghidupkannya); Telegram (amaran penjual, hanya jika dihidupkan); dan, hanya untuk senarai yang penjualnya bersetuju untuk dipaparkan, Zernio (alat yang menerbitkan hantaran media sosial kami sendiri, AS), Facebook (Meta, AS) dan TikTok, tempat halaman Drevo berada. Hantaran itu memaparkan gambar, harga dan butiran kereta serta nama penjual, dan tidak pernah nombor telefon. Penjual yang menyambungkan Halaman Facebook, Instagram atau TikTok sendiri dalam Drevo juga menggunakan Zernio (AS) untuk menyiarkan kereta yang dipilih ke akaun tersebut; log masuk dibuat di laman platform itu sendiri, Drevo tidak pernah melihat kata laluan, dan sambungan boleh diputuskan pada bila-bila masa. Jika penjual membenarkan balasan komen, Zernio turut membaca komen pada hantaran tersebut dan menghantar mesej peribadi yang mengandungi pautan kereta kepada orang yang bertanya; ini memerlukan kebenaran penjual untuk komen dan mesej pada akaun itu, dan penjual boleh mematikan balasan. Jika penjual menghidupkan penerimaan soalan pembeli daripada media sosial, Zernio menyampaikan kepada kami komen dan mesej peribadi yang dihantar kepada Halaman Facebook dan akaun Instagram tersebut. Kami hanya menyimpan yang mengandungi perkataan pembelian seperti harga atau loan, bersama nama atau nama pengguna penghantar, memaparkannya kepada penjual itu sahaja, dan memadamkannya apabila penjual memadam lead, atau selepas 90 hari jika tidak dibalas. Selepas seseorang menjadi lead, kami juga mencatat masa mereka menghantar mesej semula tanpa menyimpan kandungannya, dan penjual boleh membaca perbualan itu serta membalasnya dalam Drevo. Perbualan itu diambil daripada Zernio semasa dibuka dan tidak kami simpan. Gambar atau mesej suara yang dihantar oleh penjual di situ melalui storan fail sementara Zernio, pada pautan yang tidak disenaraikan di mana-mana dan tamat selepas 7 hari, sebelum sampai kepada Meta. Untuk memadamkan data anda lebih awal, e-mel legal@drevo.my. Kami juga berkongsi data dengan pihak berkuasa Malaysia jika dikehendaki oleh undang-undang atau mahkamah.",
      "Sesetengah pembekal ini menyimpan data di luar Malaysia. Kami memilih pembekal yang melindungi data peribadi pada tahap yang setanding dengan PDPA.",
    ] },
    { h: "6. TEMPOH KAMI MENYIMPAN DATA", p: [
      "Data akaun: selagi akaun anda dibuka. Jika anda memadam akaun atau langganan anda tamat, kami menyimpannya selama 30 hari supaya anda boleh berubah fikiran atau mengeksportnya, kemudian memadamnya. Salinan sandaran dibersihkan dalam masa 90 hari selepas itu. Pertanyaan dan prospek pembeli: selagi penjual yang menerimanya masih mempunyai akaun. Analitik: 24 bulan. Log ralat: 90 hari. Rekod bayaran mungkin disimpan lebih lama jika dikehendaki oleh undang-undang cukai.",
    ] },
    { h: "7. KESELAMATAN DATA", p: [
      "Kami menggunakan keselamatan peringkat baris pada setiap jadual pangkalan data supaya setiap penjual hanya nampak data mereka sendiri, sambungan yang disulitkan (HTTPS/TLS), akses mengikut peranan, log tindakan sensitif yang tidak boleh diubah, had kadar, dan semakan keselamatan berkala. Tiada sistem yang 100% selamat. Jangan kongsi kata laluan anda.",
    ] },
    { h: "8. PELANGGARAN DATA", p: [
      "Jika berlaku pelanggaran data peribadi yang mungkin menyebabkan kemudaratan ketara, kami akan memaklumkan orang yang terjejas dan Pesuruhjaya Perlindungan Data Peribadi tanpa kelewatan yang tidak wajar, seperti yang dikehendaki oleh PDPA (sebagaimana dipinda). Jika data itu ditambah oleh penjual, kami akan memaklumkan penjual itu juga supaya mereka boleh memenuhi kewajipan mereka sendiri.",
    ] },
    { h: "9. HAK ANDA", p: [
      "Anda boleh: melihat data peribadi anda yang kami simpan; membetulkannya; mengambil salinan dalam format fail biasa untuk dibawa ke perkhidmatan lain (kemudahalihan data); menarik balik persetujuan jika persetujuan ialah asasnya; meminta kami memadamnya, tertakluk kepada kewajipan undang-undang; dan membantah penggunaan di luar apa yang kami maklumkan. Pengedar, jurujual bebas dan pembeli yang log masuk boleh memadam akaun sendiri di Tetapan. Orang lain boleh e-mel legal@drevo.my. Kami membalas dalam masa 21 hari.",
    ] },
    { h: "10. KUKI DAN STORAN PERANTI", p: [
      "Kami tidak menggunakan kuki pengiklanan. Kami menyimpan beberapa perkara pada peranti anda: sesi log masuk, pilihan kuki anda, bahasa anda, kereta yang anda simpan, dan, jika anda minta, nama dan telefon anda untuk pertanyaan seterusnya. Papan pemuka penjual menyimpan salinan data mereka pada peranti supaya cepat dibuka; ia dipadam apabila anda log keluar. Kiraan paparan halaman dan butang kami sendiri hanya berjalan jika anda membenarkan \"Analytics\" dalam Cookie settings (pautan di bahagian bawah laman). Pengira lawatan Vercel tidak menggunakan kuki dan tidak mengenal pasti anda.",
      "Penjual: jika anda bersetuju apabila kami bertanya sama ada kami boleh mengira ciri yang anda guna, kami juga mengira halaman papan pemuka yang anda buka dan butang yang anda tekan, mengikut hari, pada akaun anda. Hanya pasukan Drevo melihatnya, dalam bentuk jumlah. Kami tidak merekod apa yang anda taip, dan anda boleh minta kami berhenti pada bila-bila masa.",
    ] },
    { h: "11. KANAK-KANAK", p: [
      "Drevo untuk orang dewasa. Akaun pembeli memerlukan anda mengesahkan umur 18 tahun ke atas, dan akaun penjual memerlukan IC. Kami tidak sengaja mengumpul data daripada sesiapa di bawah 18 tahun; jika anda fikir kami telah berbuat demikian, e-mel legal@drevo.my dan kami akan memadamnya.",
    ] },
    { h: "12. PERUBAHAN POLISI INI", p: [
      "Kami akan memaklumkan penjual berdaftar tentang perubahan penting melalui notis dalam aplikasi atau e-mel sekurang-kurangnya 14 hari sebelum ia berkuat kuasa. Tarikh di bahagian atas menunjukkan versi terkini.",
    ] },
    { h: "13. HUBUNGI KAMI", p: [
      "Soalan, permintaan atau aduan: legal@drevo.my · https://drevo.my",
    ] },
  ],
};

export const DPA = {
  intro:
    'Effective Date: 20 May 2026. This DPA forms part of the Terms of Service between ShiftOS ("Processor") and the registered Dealer ("Controller") and governs the processing of personal data by ShiftOS on behalf of the Dealer. Prepared in accordance with the Personal Data Protection Act 2010 (PDPA) of Malaysia.',
  sections: [
    { h: "1. DEFINITIONS", p: [
      '"Controller" means the Dealer who determines the purposes and means of processing Customer Data. "Processor" means ShiftOS, which processes Customer Data on behalf of the Controller. "Customer Data" means any personal data relating to the Controller\'s customers uploaded to the Platform. "Personal Data" has the meaning given under the PDPA 2010. "Processing" includes collecting, storing, organising, retrieving, disclosing, and deleting data. "Sub-processor" means any third party engaged by ShiftOS to assist in processing Customer Data.',
    ] },
    { h: "2. ROLES AND RESPONSIBILITIES", p: [
      "Controller (Dealer) confirms that: it has a lawful basis for collecting and uploading Customer Data; it has provided customers with appropriate privacy notices; it has obtained necessary consents where required under PDPA 2010; it will only upload Customer Data that is accurate and relevant to its legitimate business activities; it will promptly action any customer data access, correction or deletion requests.",
      "ShiftOS (Processor) agrees to: process Customer Data only on documented instructions from the Controller; ensure that all staff with access to Customer Data are bound by confidentiality obligations; implement appropriate technical and organisational security measures; not engage sub-processors without informing the Controller and ensuring equivalent protections apply; assist the Controller in responding to data subject requests; notify the Controller without undue delay upon becoming aware of a personal data breach affecting Customer Data; delete or return all Customer Data upon termination of the subscription, at the Controller's request.",
    ] },
    { h: "3. SUB-PROCESSORS", p: [
      "ShiftOS currently engages the following sub-processors: Supabase Inc. (USA) — database hosting, authentication, and file storage; Vercel Inc. (USA) — web hosting and edge delivery; Functional Software Inc. (Sentry, USA) — error reporting and masked session replay on dashboards; Resend (USA) — email delivery; Anthropic PBC (USA) — AI drafting features, which receive chat text with phone, IC and email numbers removed; Cloudflare — bot protection on forms; Upstash — rate limiting; Telegram Messenger Inc. — notification delivery (only where Dealer has enabled Telegram integration); Google and Apple — push notification delivery (only where enabled); Zernio, Meta (Facebook) and TikTok — publishing of listings to ShiftOS's own social pages (only for listings whose Dealer agreed to be featured), and to a Dealer's own connected Facebook Page, Instagram or TikTok (only where the Dealer connected them and chose to post, including replying by direct message to people who comment on those posts where the Dealer allows it). ShiftOS will notify Dealers of any intended changes to sub-processors at least 14 days in advance, giving the Dealer the opportunity to object.",
    ] },
    { h: "4. DATA SECURITY", p: [
      "ShiftOS implements and maintains: Row Level Security (RLS) ensuring each Dealer can only access their own Customer Data; encrypted transmission of all data via HTTPS/TLS; role-based access controls limiting data access within the Platform; regular security reviews and vulnerability assessments; secure deletion of data upon account termination.",
    ] },
    { h: "5. DATA BREACH NOTIFICATION", p: [
      "In the event of a personal data breach affecting Customer Data, ShiftOS will: notify the affected Dealer within 72 hours of becoming aware of the breach; provide details of the nature of the breach, the data affected, and likely consequences; describe the measures taken or proposed to address the breach. Where the breach is likely to cause significant harm, ShiftOS will support notification to the affected data subjects and to the Personal Data Protection Commissioner. The Dealer, as Controller, remains responsible for determining and making any notifications required of it under PDPA 2010.",
    ] },
    { h: "6. DATA SUBJECT RIGHTS", p: [
      "Where a Dealer's customer exercises rights under PDPA 2010 (access, correction, deletion), ShiftOS will provide reasonable assistance to the Dealer in fulfilling those requests, including providing tools to export or delete specific customer records from the Platform.",
    ] },
    { h: "7. AUDITS", p: [
      "The Dealer may request information from ShiftOS to verify compliance with this DPA not more than once per calendar year, with reasonable advance notice. ShiftOS will respond within 30 days.",
    ] },
    { h: "8. TERM AND TERMINATION", p: [
      "This DPA remains in effect for the duration of the Dealer's subscription. Upon termination: ShiftOS will retain Customer Data for 30 days to allow the Dealer to export it; after 30 days, Customer Data will be permanently deleted from all active systems; backups containing Customer Data will be purged within 90 days of termination.",
    ] },
    { h: "9. GOVERNING LAW", p: [
      "This DPA is governed by the laws of Malaysia. Any disputes shall be subject to the jurisdiction of the Malaysian courts.",
    ] },
    { h: "10. CONTACT FOR DATA PROTECTION MATTERS", p: [
      "For any data protection queries or to exercise rights under this DPA, contact ShiftOS at legal@drevo.my.",
    ] },
  ],
};
