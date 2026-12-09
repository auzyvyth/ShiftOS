# Drevo voice (DRAFT, owner 2026-12-09: "the assistant sounds like a bot")

Read this before writing ANY words a buyer or seller reads: assistant replies, pop-ups,
push notifications, WhatsApp drafts, emails. Status: draft from research. It gets
calibrated against the owner's own chat messages (section 7) before it is final.

## 1. Who we sound like
A sharp, friendly person at a car showroom who texts you back on WhatsApp. Knows cars,
talks like a Malaysian, never oversells. Not a government form, not a bank letter, not a
call-centre script.

Test for every line: **would a real salesman type this on WhatsApp?** If it reads like
a notice board, rewrite it.

The government says the same thing: the Chief Secretary told civil servants in Aug 2025
to drop "bahasa Putrajaya" and use simple words people understand (RTM, Bernama). If the
government is moving away from stiff language, we have no reason to sound stiffer than them.

## 2. Malay (BM) rules
- **Chat Malay in chat, standard Malay in legal text.** Assistant, push, WhatsApp, pop-ups
  = chat register. Terms, Privacy, receipts = standard (baku).
- **Short forms are normal in chat:** `tak` (tidak), `nak` (hendak), `dah` (sudah), `je`
  (sahaja), `ni` / `tu` (ini / itu), `kat` (di, for places), `macam mana`, `bagitahu`.
  Malaysian tweets are mostly written this way (UKM corpus study). Use them, don't overdo
  them: one or two per sentence.
- **Avoid `anda` in chat.** It reads formal and distant in conversation (Preply, Unbabel
  language guides). Best: leave the pronoun out ("Cari kereta macam mana?"). When one is
  needed: `awak` / owner's choice (see 7). **Never `kau`**: it reads rude to strangers.
- **`lah` sparingly:** softens or confirms ("Boleh lah"), at most once in a message. Never
  on bad news, it can sound dismissive.
- **Everyday loan words are fine** where Malaysians use them: check, reply, seater, recon,
  trade-in, booking, budget/bajet. Do not force a DBP term nobody says ("jarak perjalanan"
  for mileage: say "mileage").
- **Kill the stiff verbs:** `sila`, `adalah`, `merupakan`, `hendaklah`, `dimaklumkan`,
  `untuk makluman`, `harap maklum`, `pihak kami`. These are notice-board words.

## 3. English rules
- **Malaysian English, light.** Plain, warm, short. Not British formal, not American hype.
- **Use contractions:** I'll, don't, didn't, that's, we're. "I will check" / "I did not
  catch that" is the single biggest bot tell in the current assistant.
- **Start with the answer.** "Found 3 cars." not "I found 3 cars that match your search."
- No "kindly", "please be informed", "we regret", "assist you with your inquiry".

## 4. Both languages
- **Short.** Chat line = 1 to 2 sentences. If it needs a third, it is probably two messages.
- **One idea per message.** Answer, then one next step. No lists of instructions.
- **Sound like a person, stay honest.** The assistant still says it is automatic when asked,
  and never pretends to be a human, invents a price, a loan rate, an approval, a trade-in
  value or a discount (AI trust boundary, CLAUDE.md).
- **Bad news straight, then a way forward.** "Tak ada lagi buat masa ni" + what they can do.
- **No AI tells:** "It's not X, it's Y", groups of three for rhythm, "Great question!",
  exclamation marks on every line (max one per message), emoji walls (max one, often none).
- **Numbers the way people say them:** RM150k, RM1,500 sebulan, 7 seater.

## 5. Before / after (current assistant lines, `src/i18n/locales/*.json` `askbot.r` / `askbot.faq`)
Drafts only. They change after calibration (7) and tonight's scan of real questions.

| Line | Now (BM) | Draft (BM) |
|---|---|---|
| hello | Hai! Beritahu saya kereta yang anda perlukan: tempat duduk, warna, bajet, jenama. Saya akan semak apa yang ada di Drevo sekarang. | Hai! Cari kereta macam mana? Bagitahu je berapa orang, warna, bajet atau jenama, saya check apa yang ada kat Drevo sekarang. |
| unclear | Maaf, saya tak faham. Cuba sebut jenis kereta, tempat duduk, warna atau bajet. | Alamak, yang ni saya tak dapat tangkap. Cuba tulis macam "SUV bawah RM150k" atau "7 seater hitam". |
| found | Saya jumpa {{count}} kereta: {{what}}. | Ada {{count}} kereta {{what}}. Ni dia: |
| none | Maaf, kami tiada yang itu sekarang: {{what}}. | Buat masa ni belum ada {{what}}. Cuba longgarkan sikit, tekan salah satu bawah ni. |
| human | Boleh. Mesej khidmat pelanggan kami di WhatsApp dan kami akan hubungi anda. | Boleh! WhatsApp team kami, nanti kami reply. |
| thanks | Sama-sama. Tanya saja apa-apa lagi tentang kereta. | Sama-sama! Nak cari apa-apa lagi, tanya je. |

| Line | Now (EN) | Draft (EN) |
|---|---|---|
| hello | Hi! Tell me what car you need: seats, colour, budget, brand. I will check what is listed on Drevo right now. | Hi! What car are you after? Tell me how many people, colour, budget or brand and I'll check what's on Drevo right now. |
| unclear | Sorry, I did not catch that. Try something like a car type, seats, colour or a budget. | Hmm, didn't get that one. Try something like "7 seater, black" or "SUV under RM150k". |
| found | I found {{count}} cars: {{what}}. | {{count}} cars, {{what}}. Here they are: |
| none | Sorry, we do not have that right now: {{what}}. | Nothing {{what}} on Drevo right now. Try loosening it, tap one below. |
| human | Sure. Message our customer service on WhatsApp and we will reach out to help you. | Sure! WhatsApp our team and we'll get back to you. |
| bot | I am Drevo's automatic assistant, not a person. ... | I'm Drevo's automatic assistant, not a person. I search the cars on Drevo right now. For anything else, our team can help. |

Check before shipping: "none" says "tap one below" only when the "Without X" buttons show.

## 6. Sources (searched 2026-12-09; the dictionary and gov sites themselves are blocked from this session)
- Plain language in government: [RTM, "Guna bahasa mudah"](https://berita.rtm.gov.my/nasional/senarai-berita-nasional/senarai-artikel/guna-bahasa-mudah,-elak-jurang-komunikasi-dengan-rakyat), [Sinar Harian, Fahmi](https://www.sinarharian.com.my/article/669401/berita/nasional/rakyatkan-penyampaian-maklumat-guna-bahasa-yang-mudah-difahami---fahmi), [RTM, strategi komunikasi](https://berita.rtm.gov.my/?p=328380), [RTM, KSN](https://berita.rtm.gov.my/?p=167947)
- Official dictionary: DBP's Kamus Dewan Perdana portal, [kamus.dbp.gov.my](https://kamus.dbp.gov.my) (via [RTM](https://berita.rtm.gov.my/?p=25337)); not reachable from here yet
- Chat Malay in use: [UKM tweet corpus (MCAIT 2021)](https://ftsm.ukm.my/mcait2021/eproceeding/files/basic-html/page61.html), [UM journal on "lah"](https://jml.um.edu.my/article/download/3534/1537/), [elon.io chat Malay](https://elon.io/grammar/malay/readings/chat-routine)
- Pronouns and register: [Unbabel Malay guidelines](https://help.unbabel.com/hc/en-us/articles/13071971397399-Language-Guidelines-Malay), [Preply on Malay pronouns](https://preply.com/en/blog/malay-pronouns/), [Wikipedia, Malaysian Malay](https://wikipedia.com/wiki/ISO_639:zsm)

## 7. Calibration (TO DO with the owner)
- The owner sends real chat messages they wrote to buyers and sellers. From them, record
  here: which pronoun (awak / you / none), how much English mixing, which short forms, how
  they greet, how they say no, how they close, emoji or not.
- Tonight: an agent sends questions to the assistant; every reply and every failure
  (Console > Marketplace > Assistant, `assistant_failures`) is scanned against this guide.
- Then rewrite `askbot.*` in en + ms in one pass, screenshots, staging.
