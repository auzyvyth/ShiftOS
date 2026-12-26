// What the assistant knows that is NOT about one listed car (ASK-4): general car terms, how buying
// a used car works in Malaysia, and the questions about Drevo itself. Rules for every answer here:
//  * General facts only. Nothing about a specific car (its fuel use, its problems, its value):
//    that comes from the listing or from the seller, never from this file.
//  * No number that changes or needs checking per case (fees, rates, prices, premiums). Where a
//    number is a fixed rule it is quoted with its source (the 9-year loan cap, the NCD steps).
//  * Never an approval, a promise or advice that replaces the bank, the insurer or a mechanic.
// Each topic: a pattern for its subject, the intent it answers, and lines in English + Malay.
import type { Intent, Lang } from './types.ts';

export interface Topic {
  key: string;
  intent: Intent;
  /** 'define' needs a question around it ("what is a CVT"); 'ask' answers whenever it appears */
  mode: 'define' | 'ask';
  re: RegExp;
  en: string[];
  ms: string[];
}

export const TOPICS: Topic[] = [
  // ── About Drevo / this chat ─────────────────────────────────────────
  { key: 'bot', intent: 'GENERAL_GREETING', mode: 'ask',
    re: /\b(are\s+you\s+(?:a\s+)?(?:bot|robot|human|real|ai|person)|who\s+are\s+you|siapa\s+(?:awak|kau|anda|ni)|awak\s+(?:bot|robot|manusia)|you\s+(?:a\s+)?bot|is\s+this\s+(?:a\s+)?(?:bot|ai|human))\b/,
    en: ['I am Drevo\'s automatic car finder: I read what you type and search the cars listed on Drevo. I am not a person and I do not use AI.', 'For a person, tap "Talk to a person" and our team replies on WhatsApp.'],
    ms: ['Saya pencari kereta automatik Drevo: saya baca apa yang anda taip dan cari kereta yang diiklankan di Drevo. Saya bukan manusia dan tidak guna AI.', 'Untuk bercakap dengan orang, tekan "Cakap dengan orang", pasukan kami balas di WhatsApp.'] },
  { key: 'tradein', intent: 'DEALER_CONTACT', mode: 'ask',
    re: /\b(trade[\s-]?in|tukar\s+(?:kereta\s+)?lama|part\s+exchange|sell\s+my\s+(?:old\s+)?car|jual\s+kereta\s+(?:saya|lama|aku))\b/,
    en: ['Trade-ins are up to each seller: some take one, some do not, and the value depends on your car after they see it.', 'Ask the seller from the car page (Contact). I will not guess a trade-in value.'],
    ms: ['Trade-in bergantung pada setiap penjual: ada yang terima, ada yang tidak, dan nilainya ikut keadaan kereta anda selepas mereka tengok.', 'Tanya penjual dari halaman kereta (Hubungi). Saya tidak akan teka nilai trade-in.'] },
  { key: 'viewing', intent: 'DEALER_CONTACT', mode: 'ask',
    re: /\b(test\s*drive|viewing|view\s+the\s+car|see\s+the\s+car|tengok\s+kereta|book\s+(?:a\s+)?(?:viewing|appointment|test)|appointment|temujanji|temu\s+janji)\b/,
    en: ['Open the car and tap "Book a Viewing": you pick a day and time, and the seller confirms it.'],
    ms: ['Buka kereta itu dan tekan "Tempah Lawatan": anda pilih hari dan masa, dan penjual sahkan.'] },
  { key: 'contact', intent: 'DEALER_CONTACT', mode: 'ask',
    re: /\b(contact\s+(?:the\s+)?(?:seller|dealer|owner|agent)|seller(?:'s)?\s+(?:number|phone|contact|whatsapp)|(?:call|whatsapp|message)\s+(?:the\s+)?(?:seller|dealer|owner|agent)|nombor\s+(?:penjual|dealer|telefon)|hubungi\s+(?:penjual|dealer|tuan)|whatsapp\s+(?:dia|penjual))\b/,
    en: ['Every car page has a Contact button: WhatsApp, chat or call the seller from there.'],
    ms: ['Setiap halaman kereta ada butang Hubungi: WhatsApp, chat atau telefon penjual dari situ.'] },
  { key: 'where', intent: 'DEALER_CONTACT', mode: 'ask',
    re: /\b(where\s+are\s+you|where\s+is\s+(?:the\s+|your\s+)?(?:showroom|shop|office)|your\s+(?:location|address)|lokasi\s+(?:awak|anda|kedai)|alamat\s+(?:awak|anda|kedai)|kedai\s+kat\s+mana)\b/,
    en: ['Drevo is a marketplace: each car sits with its own seller. The state is on every car, and the seller gives the exact place when you book a viewing.'],
    ms: ['Drevo ialah pasaran: setiap kereta ada pada penjualnya sendiri. Negeri tertulis pada setiap kereta, dan penjual beri lokasi tepat bila anda tempah lawatan.'] },
  { key: 'nego', intent: 'DEALER_CONTACT', mode: 'ask',
    re: /\b(nego|negotiate|negotiable|boleh\s+kurang|last\s+price|harga\s+(?:akhir|last)|best\s+price|discount\s+(?:or|ke)|lower\s+the\s+price)\b/,
    en: ['Whether a price can move is the seller\'s call. Ask them from the car page; I only show the price they listed.'],
    ms: ['Boleh kurang atau tidak, itu keputusan penjual. Tanya mereka dari halaman kereta; saya hanya tunjuk harga yang mereka iklankan.'] },
  { key: 'warranty', intent: 'DEALER_CONTACT', mode: 'ask',
    re: /\b(warranty|waranti|guarantee|jaminan)\b/,
    en: ['Warranty is set by each seller (some include one, some sell it as an add-on). Check the car page or ask the seller: I cannot promise one.'],
    ms: ['Waranti ditetapkan oleh setiap penjual (ada yang beri, ada yang jual sebagai tambahan). Semak halaman kereta atau tanya penjual: saya tidak boleh janjikan.'] },

  // ── Money ───────────────────────────────────────────────────────────
  // Terms only a seller and their bank can answer: never a general loan talk, never a promise.
  { key: 'sellerterms', intent: 'DEALER_CONTACT', mode: 'ask',
    re: /\b(loan\s+kedai|in[\s-]?house(?:\s+loan)?|loan\s+in[\s-]?house|deposit\s+(?:kosong|zero|0)|(?:zero|no|0)\s+(?:deposit|down\s*payment)|black\s*list(?:ed)?|ctos|ccris|akpk)\b/,
    en: ['In-house loans, zero deposit and blacklist cases are up to each seller and their bank, so I cannot promise any of them.', 'Open the car and ask the seller from its page first.'],
    ms: ['Pinjaman kedai, deposit kosong dan kes senarai hitam terpulang pada setiap penjual dan bank, jadi saya tak boleh janjikan.', 'Buka kereta yang berkenaan dan tanya penjual dari halaman tu dulu.'] },
  { key: 'loan', intent: 'AFFORDABILITY', mode: 'ask',
    re: /\b(loan|financing|finance|hire\s+purchase|bank\s+approval|lulus\s+loan|pinjaman|full\s+loan|blacklist|ctos|ccris|downpayment|down\s+payment|deposit\s+berapa|how\s+much\s+deposit)\b/,
    en: ['The monthly on each card is an estimate: 90% loan over 7 years at 6.5% a year on the reducing balance (EIR), 4.8% for a new Proton or Perodua. Your bank sets the real rate, deposit and approval.',
      'Car loans in Malaysia run up to 9 years. Since the Hire-Purchase (Amendment) Act 2026, new agreements quote the rate on the reducing balance, not the old flat rate.',
      'Tell me your take-home pay and I will show what fits (the guide most banks start from: instalment around 35% of take-home pay).'],
    ms: ['Bayaran bulanan pada setiap kad ialah anggaran: pinjaman 90% selama 7 tahun pada 6.5% setahun atas baki berkurangan (EIR), 4.8% untuk Proton atau Perodua baharu. Bank anda tetapkan kadar sebenar, deposit dan kelulusan.',
      'Pinjaman kereta di Malaysia sehingga 9 tahun. Sejak Akta Sewa Beli (Pindaan) 2026, perjanjian baharu guna kadar atas baki berkurangan, bukan kadar rata lama.',
      'Beritahu gaji bersih anda dan saya tunjuk apa yang muat (panduan biasa bank: ansuran sekitar 35% gaji bersih).'] },
  { key: 'eir', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'define',
    re: /\b(eir|effective\s+interest|flat\s+rate|kadar\s+rata|reducing\s+balance|baki\s+berkurangan)\b/,
    en: ['EIR (effective interest rate) charges interest on what you still owe, so it falls as you pay. A flat rate charged it on the whole loan for the whole term.',
      'The same number is NOT the same cost: 3.5% flat over 7 years is about 6.4% EIR. New hire-purchase agreements must quote the reducing balance since 2026.'],
    ms: ['EIR (kadar faedah efektif) kira faedah atas baki yang masih berhutang, jadi ia turun bila anda bayar. Kadar rata kira atas seluruh pinjaman sepanjang tempoh.',
      'Nombor yang sama BUKAN kos yang sama: 3.5% rata selama 7 tahun lebih kurang 6.4% EIR. Perjanjian sewa beli baharu wajib guna baki berkurangan sejak 2026.'] },
  { key: 'ncd', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'ask',
    re: /\b(ncd|no\s+claims?\s+discount|diskaun\s+tanpa\s+tuntutan)\b/,
    en: ['NCD (no claim discount) cuts the own-damage part of your insurance for every claim-free year: 25%, 30%, 38⅓%, 45%, then 55% at most.', 'It belongs to you, not the car, so it moves with you when you change cars.'],
    ms: ['NCD (diskaun tanpa tuntutan) kurangkan bahagian kerosakan sendiri dalam insurans untuk setiap tahun tanpa tuntutan: 25%, 30%, 38⅓%, 45%, kemudian maksimum 55%.', 'NCD milik anda, bukan kereta, jadi ia ikut anda bila tukar kereta.'] },
  { key: 'insurance', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'define',
    re: /\b(insurance|insurans|takaful|comprehensive|third\s+party|pihak\s+ketiga)\b/,
    en: ['Comprehensive cover pays for your own car and others\'; third party only pays for others. The premium depends on the car\'s value, engine size, where you live and your NCD. Your insurer quotes the real figure.'],
    ms: ['Perlindungan komprehensif bayar untuk kereta anda dan orang lain; pihak ketiga hanya untuk orang lain. Premium ikut nilai kereta, saiz enjin, tempat tinggal dan NCD anda. Syarikat insurans beri harga sebenar.'] },
  { key: 'roadtax', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'define',
    re: /\b(road\s*tax|cukai\s+jalan|lkm)\b/,
    en: ['Road tax in Malaysia goes by engine size (cc), whether you are in Peninsular or East Malaysia, and whether the owner is a person or a company. Electric cars are rated by power instead.', 'Check the JPJ rates for the exact amount.'],
    ms: ['Cukai jalan di Malaysia ikut saiz enjin (cc), Semenanjung atau Malaysia Timur, dan pemilik individu atau syarikat. Kereta elektrik dikira ikut kuasa.', 'Semak kadar JPJ untuk jumlah tepat.'] },
  { key: 'puspakom', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'ask',
    re: /\b(puspakom|b5|b7|inspection|inspect|pemeriksaan)\b/,
    en: ['Puspakom B5 is the inspection for a change of ownership of a used car. B7 is the one the bank asks for when the car is bought on a loan.', 'Neither is a full mechanical check: for that, take the car to a mechanic you trust before you pay.'],
    ms: ['Puspakom B5 ialah pemeriksaan untuk tukar milik kereta terpakai. B7 pula diminta bank bila kereta dibeli dengan pinjaman.', 'Kedua-duanya bukan pemeriksaan mekanikal penuh: untuk itu, bawa kereta kepada mekanik yang anda percaya sebelum bayar.'] },

  // ── Upkeep ──────────────────────────────────────────────────────────
  { key: 'service', intent: 'MAINTENANCE_QUERY', mode: 'ask',
    re: /\b(how\s+often\s+(?:to\s+|should\s+i\s+|do\s+i\s+)?(?:service|servis)|service\s+(?:interval|schedule|record|history|book)|rekod\s+servis|bila\s+(?:nak\s+|perlu\s+)?servis|maintenance\s+(?:cost|tips?|schedule)|kos\s+(?:servis|penyelenggaraan)|oil\s+change|tukar\s+minyak\s+hitam|minyak\s+hitam)\b/,
    en: ['Follow the maker\'s schedule in the service book: it sets the mileage and months between services, and it differs by car and by oil.',
      'On a used car, ask the seller for the service record: regular stamps or receipts are the best sign it was looked after.',
      'Costs depend on the car and the workshop, so I will not quote one.'],
    ms: ['Ikut jadual pengeluar dalam buku servis: ia tetapkan jarak dan bulan antara servis, dan berbeza ikut kereta dan jenis minyak.',
      'Untuk kereta terpakai, minta rekod servis daripada penjual: cop atau resit yang berkala ialah tanda terbaik kereta dijaga.',
      'Kos ikut kereta dan bengkel, jadi saya tidak akan beri angka.'] },
  { key: 'usedcheck', intent: 'MAINTENANCE_QUERY', mode: 'ask',
    re: /\b(what\s+(?:to|should\s+i)\s+(?:check|look\s+for|look\s+out)|things\s+to\s+check|tips?\s+(?:for|on|to|when)?\s*(?:buy|buying|beli|choos)|advice\s+(?:on|for|when)\s+buying|before\s+(?:i\s+)?buy(?:ing)?|apa\s+(?:nak|perlu)\s+(?:check|periksa|semak)|cara\s+(?:pilih|beli)\s+kereta)\b/,
    en: ['Before you pay for a used car: see it in daylight, check the service record, look for uneven panel gaps or paint (past repairs), test every switch and the aircond, and drive it on a road where you can brake and speed up.',
      'Get a mechanic you trust to look underneath, and do the Puspakom inspection for the ownership transfer.'],
    ms: ['Sebelum bayar kereta terpakai: tengok waktu siang, semak rekod servis, cari celah panel atau cat yang tidak sekata (tanda pernah dibaiki), uji setiap suis dan aircond, dan pandu di jalan yang boleh brek dan pecut.',
      'Minta mekanik yang anda percaya periksa bahagian bawah, dan buat pemeriksaan Puspakom untuk tukar milik.'] },

  // ── Words people ask about ──────────────────────────────────────────
  { key: 'cvt', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'define',
    re: /\b(cvt|continuously\s+variable)\b/,
    en: ['A CVT is an automatic gearbox with no fixed gears: it changes its ratio smoothly, which keeps the engine in an efficient range. It feels smooth, sometimes with a steady engine note when you speed up.', 'It is an automatic: no clutch pedal.'],
    ms: ['CVT ialah gear automatik tanpa gear tetap: nisbahnya berubah dengan lancar, jadi enjin kekal dalam julat yang cekap. Rasanya lancar, kadang-kadang bunyi enjin mendatar bila memecut.', 'Ia automatik: tiada pedal klac.'] },
  { key: 'dct', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'define',
    re: /\b(dct|dsg|dual[\s-]clutch|klac\s+berkembar)\b/,
    en: ['A DCT (dual-clutch, called DSG by Volkswagen) is an automatic with two clutches, one for odd gears and one for even, so it changes gear very quickly.', 'It can feel less smooth than a regular automatic in slow traffic.'],
    ms: ['DCT (klac berkembar, Volkswagen panggil DSG) ialah automatik dengan dua klac, satu untuk gear ganjil dan satu untuk genap, jadi tukar gear sangat pantas.', 'Ia boleh terasa kurang lancar berbanding automatik biasa dalam kesesakan.'] },
  { key: 'automanual', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'define',
    re: /\b((?:auto(?:matic)?|automatik)\s+(?:or|and|dan|vs\.?|versus|atau|ke|dengan)\s+manual|manual\s+(?:or|and|dan|vs\.?|versus|atau|ke|dengan)\s+(?:auto(?:matic)?|automatik)|torque\s+converter|what\s+is\s+(?:an?\s+)?(?:automatic|manual))\b/,
    en: ['An automatic changes gear for you (a torque converter, CVT or DCT, three ways of doing it). A manual has a clutch pedal and you change gear yourself.', 'Most cars sold in Malaysia now are automatic; a manual licence (D) lets you drive both, an automatic licence (DA) only automatics.'],
    ms: ['Automatik tukar gear sendiri (torque converter, CVT atau DCT, tiga cara berbeza). Manual ada pedal klac dan anda tukar gear sendiri.', 'Kebanyakan kereta yang dijual di Malaysia kini automatik; lesen manual (D) boleh pandu kedua-dua, lesen automatik (DA) hanya automatik.'] },
  { key: 'turbo', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'define',
    re: /\b(turbo(?:charged|charger)?)\b/,
    en: ['A turbo uses the exhaust to push more air into the engine, so a small engine makes the power of a bigger one.', 'Turbo engines want the right oil on time: ask for the service record.'],
    ms: ['Turbo guna ekzos untuk tolak lebih banyak udara ke dalam enjin, jadi enjin kecil hasilkan kuasa enjin lebih besar.', 'Enjin turbo perlukan minyak yang betul tepat pada masa: minta rekod servis.'] },
  { key: 'hybrid', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'define',
    re: /\b(hybrid|hibrid|phev|plug[\s-]?in|mild\s+hybrid|mhev)\b/,
    en: ['A hybrid has a petrol engine plus an electric motor and battery that it charges itself: it uses less petrol in town. A plug-in hybrid (PHEV) also charges from a socket and can drive a short way on electricity alone.', 'A mild hybrid only assists the engine; it cannot drive on electricity.'],
    ms: ['Hibrid ada enjin petrol serta motor elektrik dan bateri yang dicas sendiri: kurang guna petrol dalam bandar. Hibrid plug-in (PHEV) juga boleh dicas di soket dan bergerak jarak pendek dengan elektrik sahaja.', 'Mild hybrid hanya membantu enjin; ia tidak boleh bergerak dengan elektrik sahaja.'] },
  { key: 'ev', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'define',
    re: /\b(ev|evs|electric\s+cars?|kereta\s+elektrik|charging|cas\s+(?:kereta|bateri))\b/,
    en: ['An EV runs only on a battery: no petrol, no oil changes, but you charge it at home or at a public charger. The range on one charge differs a lot by car, and ask the seller about the battery\'s health and warranty.'],
    ms: ['EV bergerak dengan bateri sahaja: tiada petrol, tiada tukar minyak hitam, tetapi perlu dicas di rumah atau di pengecas awam. Jarak satu cas berbeza ikut kereta, dan tanya penjual tentang kesihatan dan waranti bateri.'] },
  { key: 'recon', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'define',
    re: /\b(recon(?:dition(?:ed)?)?|used\s+(?:or|vs\.?|versus|atau|ke)\s+recon|recon\s+(?:or|vs\.?|versus|atau|ke)\s+used)\b/,
    en: ['A recon (reconditioned) car is a used car imported, usually from Japan or the UK, and registered here for the first time. A "used" car has already been registered in Malaysia.', 'Either way, check the auction or inspection report and the mileage.'],
    ms: ['Kereta recon ialah kereta terpakai yang diimport, biasanya dari Jepun atau UK, dan didaftarkan di sini buat kali pertama. Kereta "terpakai" pula sudah pernah didaftarkan di Malaysia.', 'Apa pun, semak laporan lelongan atau pemeriksaan dan jarak perjalanannya.'] },
  { key: 'body', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'define',
    re: /\b(suv|mpv|sedan|hatchback|crossover|coupe|pickup)\b/,
    en: ['Sedan: a separate boot. Hatchback: the boot opens with the rear window, shorter and easy to park. SUV: higher seat and ground clearance. MPV: built for people, often 7 seats. Pickup: an open load bed.'],
    ms: ['Sedan: but berasingan. Hatchback: but terbuka bersama cermin belakang, lebih pendek dan senang parking. SUV: tempat duduk dan ruang bawah lebih tinggi. MPV: dibina untuk penumpang, selalunya 7 tempat duduk. Pickup: tempat muatan terbuka.'] },
  { key: 'cc', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'define',
    re: /\b(cc|engine\s+(?:size|capacity)|saiz\s+enjin|kapasiti\s+enjin)\b/,
    en: ['cc is the engine\'s size (1,500 cc = 1.5 litres). A bigger engine usually means more power and more fuel; a turbo can give a small one more power. In Malaysia road tax also goes up with cc.'],
    ms: ['cc ialah saiz enjin (1,500 cc = 1.5 liter). Enjin lebih besar biasanya lebih berkuasa dan lebih guna minyak; turbo boleh beri enjin kecil lebih kuasa. Di Malaysia cukai jalan juga naik ikut cc.'] },
  { key: 'hp', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'define',
    re: /\b(horsepower|hp|bhp|torque|tork|kuasa\s+kuda)\b/,
    en: ['Horsepower is how much work the engine can do: it decides top-end speed. Torque is the pulling force: it decides how strongly the car pulls from low speed, which is what you feel when overtaking.'],
    ms: ['Kuasa kuda ialah berapa banyak kerja enjin boleh buat: ia tentukan kelajuan tinggi. Tork ialah daya tarikan: ia tentukan sekuat mana kereta menarik dari kelajuan rendah, yang anda rasa bila memotong.'] },
  { key: 'mileage', intent: 'GENERAL_AUTOMOTIVE_QUESTION', mode: 'define',
    re: /\b(high\s+mileage|mileage\s+(?:tinggi|high)|is\s+\d+\s*k?\s*km\s+(?:a\s+lot|too\s+much|high|ok)|km\s+(?:tinggi|banyak))\b/,
    en: ['Mileage on its own says little: a car driven far on highways and serviced on time can be in better shape than a low-mileage one left standing. Read it with the year and the service record.'],
    ms: ['Jarak perjalanan sahaja tidak cukup: kereta yang banyak dipandu di lebuh raya dan diservis tepat masa boleh lebih elok daripada kereta km rendah yang lama tersadai. Baca bersama tahun dan rekod servis.'] },
];

const QUESTION = /(?:^|\s)(?:what(?:\s+is|\s+are|\s+does|\s+do|s)?|whats|which\s+is\s+better|explain|define|meaning|mean|maksud|apa(?:\s+itu|\s+maksud|\s+beza|kah)?|difference|beza|how\s+(?:does|do|is|much|often)|is\s+(?:a|an|it|the)?\s*\w+\s+(?:good|better|bad|reliable|worth|ok|okay)|should\s+i|vs\.?|versus|pros|cons|kelebihan|keburukan|bagus\s+(?:ke|tak)|ok\s+ke|worth\s+it|tell\s+me\s+about|terangkan|kenapa|why)(?=\s|$|[?,.])/;

/** The general topic a message asks about, or null. A 'define' topic needs a question around it. */
export function topicOf(text: string): Topic | null {
  const isQuestion = QUESTION.test(text);
  for (const t of TOPICS) {
    if (!t.re.test(text)) continue;
    if (t.mode === 'define' && !isQuestion) continue;
    return t;
  }
  return null;
}

export function topicLines(key: string, lang: Lang): string[] {
  const t = TOPICS.find((x) => x.key === key);
  return t ? t[lang] : [];
}
