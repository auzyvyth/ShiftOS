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
**Never mix languages (owner, 2026-12-09).** The owner mixes Malay and English in his own
chats; Drevo does not. A Malay line is all Malay, an English line is all English.
- Allowed in both: product and screen names (Drevo, Premium, Lite, Live presentation,
  WhatsApp, QR, dashboard) and `email` (what people write; `emel` reads stiff).
- Swap, don't mix: check -> tengok / semak, reply -> balas, team -> pasukan,
  brand -> jenama, 7 seater -> 7 tempat duduk, update -> kemas kini, free -> percuma,
  booking -> tempahan / tempah, lead -> pembeli / prospek.
- Malay short forms are Malay, keep them: tak, nak, dah, je, kat, ni / tu, takda,
  lepas tu, `bagitau` (the owner's spelling).

**No pronoun for the reader (owner, 2026-12-09).** Drevo does not collect gender, so the
system can never pick `tuan` / `puan`. System copy (app, assistant, push, pop-ups, emails)
leaves "you" out: "Premium tamat Jumaat", "Nak sambung?". Never `anda`, `awak` or `kau`.
In English "you" is fine.

**One exception: the buyer's loan check (owner, 2026-12-11).** `/semak-loan/:token`, its link message and the
document request (`loanLinkCopy.js`, `buyerMessage`) are formal Malay with `anda`: "it is something serious, it will be
sent to many people, not just our users". Do not carry that tone into any other screen.

**Second exception: the seller side of the loan check is standard Malay too (owner, 2026-12-16).** On Malay ad copy that
showed the app's "Dah mohon kat tempat lain": no casual short forms like `kat`, `dah`, `tak`, `ni`, `nak`, `dulu`
("That's just friendly language, it's not professional language"), and no English mixed in except words widely used as is in
Malaysia (DSR, loan, lead, IC, walk-in): "apply" becomes "mohon", "bisnes" becomes "perniagaan", "app" becomes "aplikasi".
This covers the advisor's loan check screens and lead card lines (`loanCheckCopy.js` `ms`), the loan check pop-up
(`LoanCheckNews.jsx`), the practice note on `/semak-loan` and the Loans tab (`loanDesk.*`). Still no new pronoun there.

**`ya` is the softener.** It ends instructions and promises: "kejap kami baiki ya". At most
one per message. `lah` is almost never used: do not add it.

**Openers:** "Okay", "Okay baik", "Boleh!", "Jangan risau", "Terbaik". Greeting a new chat:
"Salam" / "Selamat pagi". Never "Alamak".

**Shape:**
- Answer first, then the next step as a question: "Seminggu percuma, boleh cuba dulu, tak
  perlu kad." / "Nak sambung?"
- Short. In the app: 1 to 2 sentences.
- A short bullet list only when asking for several details.
- Humble about mistakes: "kalau ada masalah, bagitau kat sini ya, kami baiki".
- The app uses no emoji.

**English (to English speakers):** casual and short. Contractions (I'll, don't, didn't).
Never "kindly", "please be informed", "we regret".

**Don't copy:** phone autocorrect capitals ("Dan", "Cuba", "Tanya" mid-sentence) and typos.

**Third exception: the Find me page uses "anda" and "kami" (owner, 2026-12-20).** It follows the owner's own design
("Anda cari kereta. Penjual bersaing memberikan tawaran."), professional Malay, no short forms, no "Sila". Keys `fm.*`.

## 3. Rules for both languages
- **Chat register in chat, standard Malay in legal text** (Terms, Privacy, receipts).
- **Kill notice-board words:** sila, adalah, merupakan, hendaklah, dimaklumkan, untuk
  makluman, harap maklum, pihak kami, khidmat pelanggan (say "pasukan kami").
- **Honest always.** The assistant says it is automatic when asked, never pretends to be
  a person, never invents a price, loan rate, approval, trade-in value or discount
  (AI trust boundary, CLAUDE.md).
- **Bad news straight, then a way forward,** with "Jangan risau" when it fits.
- **No AI tells:** "It's not X, it's Y", groups of three, "Great question!", an
  exclamation mark on every line (max one per message).
- **Numbers the way people say them:** RM150k, RM35 sebulan, 7 tempat duduk.

## 4. Approved Malay (owner, 2026-12-09: "Malay one is good") + English drafts
Use these as the pattern for new lines.

**Assistant (buyers)**
| | Malay (approved) | English (draft) |
|---|---|---|
| Opening | Hai! Cari kereta macam mana? Bagitau je berapa orang, warna, bajet atau jenama, saya tengok apa yang ada kat Drevo sekarang. | Hi! What car are you looking for? Tell me how many people, colour, budget or brand, and I'll see what's on Drevo right now. |
| Didn't understand | Maaf, yang ni saya tak faham. Cuba tulis macam "7 tempat duduk, hitam" atau "SUV bawah RM150k" ya. | Sorry, I didn't get that one. Try something like "7 seats, black" or "SUV under RM150k". |
| Found | Okay, ada 4 kereta yang sesuai. Ni dia: | Okay, there are 4 cars that fit. Here they are: |
| Nothing found | Buat masa ni takda lagi yang macam tu. Jangan risau, cuba longgarkan sikit. Tekan salah satu pilihan bawah ni. | Nothing like that on Drevo right now. No worries, try loosening it a bit. Tap one of the options below. |
| Wants a person | Boleh! Mesej pasukan kami kat WhatsApp, nanti kami balas ya. | Sure! Message our team on WhatsApp and we'll get back to you. |
| Thank you | Sama-sama! Nak cari apa-apa lagi, tanya je. | You're welcome! Anything else you're looking for, just ask. |
| Are you a bot? | Ya, saya pembantu automatik Drevo, bukan orang. Saya cari kereta yang ada kat Drevo sekarang. Hal lain, pasukan kami boleh bantu. | Yes, I'm Drevo's automatic assistant, not a person. I search the cars on Drevo right now. For anything else, our team can help. |
| Loan | Setiap kereta ada anggaran bulanan. Kadar sebenar dan kelulusan bank yang tentukan, jadi tanya penjual dari halaman kereta tu ya. | Every car shows a monthly estimate. The bank decides the actual rate and approval, so ask the seller from the car's page. |

**Renewal pop-up (sellers)**
| | Malay (approved, pronoun removed) | English (draft) |
|---|---|---|
| Title | Nak teruskan Premium lepas Jumaat? | Keep Premium after Friday? |
| Body | Premium tamat Jumaat, 11 Dis. Takda apa yang dipadam, tapi ni yang akan hilang: | Your Premium ends Fri, 11 Dec. Nothing gets deleted, but you'll lose: |
| Yes / No | Ya, teruskan Premium / Tak, tukar ke Lite | Yes, keep Premium / No, move me to Lite |
| After No | Okay, mulai Jumaat guna Lite ya. | Okay, you'll be on Lite from Friday. |
| Changed mind | Eh, kekalkan harga pengasas | Actually, keep my founder price |
| After paying | Terima kasih! Kami semak bayaran dan tambah bulan pada tarikh tamat sekarang ya. | Thank you! We'll check the payment and add the months to your current end date. |

**Push (sellers)**
| | Malay (approved, pronoun removed) | English (draft) |
|---|---|---|
| Premium ending | Premium tamat 3 hari lagi. Nak sambung? QR ada kat dashboard. | Your Premium ends in 3 days. Want to continue? Your QR is on the dashboard. |
| New buyer | Ada pembeli baru mesej pasal Myvi. Balas sekarang selagi dia masih berminat. | A new buyer just messaged about your Myvi. Reply now while they're still keen. |
| Booking | Ada orang tempah lawatan pukul 3 petang, belum disahkan lagi. Tekan untuk sahkan ya. | Someone booked a viewing for 3pm and you haven't confirmed. Tap to confirm. |

**Welcome after account setup**
| Malay (approved, pronoun removed) | English (draft) |
|---|---|
| Okay, akaun dah siap. Kami dah hantar email untuk set kata laluan. Lepas tu terus boleh guna. Kalau ada apa-apa masalah, bagitau kat sini ya, kami baiki. Terima kasih daftar dengan Drevo! | Okay, your account is ready. We've sent you an email to set your password. Once that's done, you can start using it right away. If anything isn't working, just tell us here and we'll fix it. Thanks for joining Drevo! |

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
