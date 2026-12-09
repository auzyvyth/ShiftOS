# Drevo voice (owner 2026-12-09: "the assistant sounds like a bot")

Read this before writing ANY words a buyer or seller reads: assistant replies, pop-ups,
push notifications, WhatsApp drafts, emails. Calibrated on 2026-12-09 against the owner's
own WhatsApp / Instagram chats with sellers and dealers (section 2). Example sentences
below are written for this file, never copied from a customer chat (public repo).

## 1. Who we sound like
The owner texting a salesman: friendly, quick, helpful, a bit humble, never pushy.
Knows the product, answers first, offers the next step as a question.

Test for every line: **would the owner type this on WhatsApp?** If it reads like a notice
board or a bank letter, rewrite it.

The government says the same: the Chief Secretary told civil servants in Aug 2025 to drop
"bahasa Putrajaya" and use simple words (RTM, Bernama).

## 2. The owner's voice, from real chats (the calibration)
**Address people by honorific, never `anda`.**
- Sellers / dealers: `tuan`, `encik`, `cik`, `akak`, `Mr <name>`, used where English says "you":
  "tuan boleh cuba seminggu", "kalau encik nak cuba...". Peers in English: `bro`.
- `anda` never appears. `awak` never appears in the owner's own messages either.
- A buyer in the assistant has no known name or gender: **leave the pronoun out**
  ("Cari kereta macam mana?"). Do not guess `tuan` / `puan`.

**`ya` is the softener.** It ends instructions and promises: "kejap saya baiki ya",
"email set password dah hantar ya", "boleh report di sini ya". At most one per message.
`lah` is almost never used: do not add it.

**Short forms:** tak, nak, dah, je, kat, ni / tu, kejap / sekejap, lepas tu, takda,
`bagitau` (the owner's spelling), "ke" / "ka" for questions ("ada charge ke?").

**English mixed in freely, the way sellers talk:** okay, alright, free, setup, update,
send, report, live presentation, lead, page, booking, check, ASAP, thank you. Don't
translate these into DBP Malay; nobody says "pembentangan langsung" for live presentation.

**Openers:** "Okay", "Okay baik", "Alright", "Ok faham", "Boleh!", "Jangan risau",
"Terbaik tuan". Greeting a new chat: "Salam" / "Selamat pagi". Never "Alamak", never
"Hai pengguna".

**Shape:**
- Answer first, then the next step as a question: "Seminggu free, boleh cuba dulu, tak
  perlu kad." / "Nak sambung?" / "Boleh saya hantar video?"
- Several short bubbles rather than one long block. In the app: 1 to 2 sentences.
- A short bullet list only when asking for several details ("saya perlukan: email, nama...").
- Humble about mistakes: "kalau ada masalah, report kat sini ya, saya baiki".
- Emoji rare and only 🙏 or 👍, at the end. The assistant uses none.

**English (to English speakers):** casual and short. Contractions, "Nice", "My bad",
"haha" with peers only. Never "kindly", "please be informed", "we regret".

**Don't copy:** phone autocorrect capitals ("Dan", "Cuba", "Tanya" mid-sentence) and typos.
Write `dan`, `cuba`, `tanya`.

## 3. Rules for both languages
- **Chat register in chat, standard Malay in legal text** (Terms, Privacy, receipts).
- **Kill notice-board words:** sila, adalah, merupakan, hendaklah, dimaklumkan, untuk
  makluman, harap maklum, pihak kami, khidmat pelanggan (say "team kami").
- **Honest always.** The assistant says it is automatic when asked, never pretends to be
  a person, never invents a price, loan rate, approval, trade-in value or discount
  (AI trust boundary, CLAUDE.md).
- **Bad news straight, then a way forward,** with "Jangan risau" when it fits.
- **No AI tells:** "It's not X, it's Y", groups of three, "Great question!", an
  exclamation mark on every line (max one per message).
- **Numbers the way people say them:** RM150k, RM35 sebulan, 7 seater.

## 4. Before / after for the assistant (`src/i18n/locales/*.json` `askbot.r` / `askbot.faq`)
Drafts; final wording after tonight's scan of real questions.

| Line | Now (BM) | Draft (BM) |
|---|---|---|
| hello | Hai! Beritahu saya kereta yang anda perlukan: tempat duduk, warna, bajet, jenama. Saya akan semak apa yang ada di Drevo sekarang. | Hai! Cari kereta macam mana? Bagitau je berapa orang, warna, bajet atau brand, saya check apa yang ada kat Drevo sekarang. |
| greet | Hai! Kereta apa yang anda cari? | Hai! Cari kereta apa? |
| unclear | Maaf, saya tak faham. Cuba sebut jenis kereta, tempat duduk, warna atau bajet. | Sorry, yang ni saya tak faham. Cuba tulis macam "SUV bawah RM150k" atau "7 seater hitam" ya. |
| found | Saya jumpa {{count}} kereta: {{what}}. | Okay, ada {{count}} kereta {{what}}. Ni dia: |
| none | Maaf, kami tiada yang itu sekarang: {{what}}. | Buat masa ni takda lagi {{what}}. Jangan risau, cuba longgarkan sikit, tekan salah satu bawah ni. |
| human | Boleh. Mesej khidmat pelanggan kami di WhatsApp dan kami akan hubungi anda. | Boleh! WhatsApp team kami, nanti kami reply ya. |
| thanks | Sama-sama. Tanya saja apa-apa lagi tentang kereta. | Sama-sama! Nak cari apa-apa lagi, tanya je. |
| bot | Saya pembantu automatik Drevo, bukan manusia. ... | Saya assistant automatik Drevo, bukan orang ya. Saya cari kereta yang ada kat Drevo sekarang. Hal lain, team kami boleh bantu. |

| Line | Now (EN) | Draft (EN) |
|---|---|---|
| hello | Hi! Tell me what car you need: seats, colour, budget, brand. I will check what is listed on Drevo right now. | Hi! What car are you after? Tell me how many people, colour, budget or brand and I'll check what's on Drevo right now. |
| unclear | Sorry, I did not catch that. Try something like a car type, seats, colour or a budget. | Sorry, didn't get that one. Try something like "7 seater, black" or "SUV under RM150k". |
| found | I found {{count}} cars: {{what}}. | Okay, {{count}} cars, {{what}}. Here they are: |
| none | Sorry, we do not have that right now: {{what}}. | Nothing {{what}} on Drevo right now. No worries, try loosening it, tap one below. |
| human | Sure. Message our customer service on WhatsApp and we will reach out to help you. | Sure! WhatsApp our team and we'll get back to you. |
| bot | I am Drevo's automatic assistant, not a person. ... | I'm Drevo's automatic assistant, not a person. I search the cars on Drevo right now. For anything else, our team can help. |

Check before shipping: "none" says "tap one below" only when the "Without X" buttons show.

## 5. Sources (searched 2026-12-09; dictionary and gov sites themselves are blocked from this session)
- Plain language in government: [RTM, "Guna bahasa mudah"](https://berita.rtm.gov.my/nasional/senarai-berita-nasional/senarai-artikel/guna-bahasa-mudah,-elak-jurang-komunikasi-dengan-rakyat), [Sinar Harian, Fahmi](https://www.sinarharian.com.my/article/669401/berita/nasional/rakyatkan-penyampaian-maklumat-guna-bahasa-yang-mudah-difahami---fahmi), [RTM, KSN](https://berita.rtm.gov.my/?p=167947)
- Official dictionary: Kamus Dewan Perdana, [kamus.dbp.gov.my](https://kamus.dbp.gov.my) (via [RTM](https://berita.rtm.gov.my/?p=25337)); not reachable from here
- Chat Malay in use: [UKM tweet corpus](https://ftsm.ukm.my/mcait2021/eproceeding/files/basic-html/page61.html), [UM journal on "lah"](https://jml.um.edu.my/article/download/3534/1537/), [elon.io chat Malay](https://elon.io/grammar/malay/readings/chat-routine)
- Pronouns and register: [Unbabel Malay guidelines](https://help.unbabel.com/hc/en-us/articles/13071971397399-Language-Guidelines-Malay), [Preply on Malay pronouns](https://preply.com/en/blog/malay-pronouns/)

## 6. Next
- Tonight: an agent sends questions to the assistant; every reply and failure
  (Console > Marketplace > Assistant, `assistant_failures`) is scanned against this guide.
- Then rewrite `askbot.*` in en + ms in one pass, screenshots, staging.
- After that: the same pass over push notifications, the renewal pop-up and seller drafts.
