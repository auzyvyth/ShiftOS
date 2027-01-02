# Work log

Kept by Diana, the owner's assistant. This repo is public, so it lists work only: what changed, PR numbers,
releases and migrations. No people's or sellers' names, account names, phone numbers, emails, prices, revenue,
plan figures, database ids or keys.

Newest day first. Times are Malaysia time (MYT). "staging" means merged to the staging branch; "live" means
released to drevo.my through a PR into `main`. A line marked *(not in git)* was work outside the repo, taken from
the chat notes and not checked against code.

## 2 Jan 2027

- Sign-up now ends on the seller's own page (owner): after "Create my page", Spark and Drive sellers see their real
  page in a phone frame with Share my page and Copy link for TikTok bio, then the required alerts screen as before.
  With no car on the page yet, Continue is the main button. Malay and English. No database change. Checked by parsing
  the files only, not seen on screen. Staging only.
- Live calculator, Find deposit (owner, from a viewer asking for a set monthly figure): a third calculation on the
  Budget tab, beside Monthly budget and Take-home pay. Type the monthly, see the deposit needed for each loan length
  of the car on screen, tap one to open the car with it filled in. A button on the car opens it for that car. Both
  looks, phone and computer, Malay and English. Premium only. Replaces the first version, a pop-up on the car. Also
  fixed: for a seller with the Apex page, closing a box inside Live could drop them back on their page. Staging only.
- Settings saves, say what is wrong and go there (owner): a save pressed with something missing or wrong now shows
  a toast, opens the tab or screen it is on, scrolls to the field and puts the cursor in it (page sections, handover
  list and photos, About me, WhatsApp number on Drive and Spark, nickname, booking hours). The handover photo button
  is no longer greyed. Staging only; not seen signed in on a phone or laptop.
- WhatsApp taps, counted and shown (owner: every tap recorded and displayed for the dealer and each seller plan).
  Now counted: the WhatsApp buttons on a dealer's own website (header, footer, contact panel, photo hero, dealer
  strip, team cards, loan check and trade-in pop-ups), the loan link's last screen, and deal pages whose link is
  made from now on. A team salesman's tap that names no car now stays under their name. Totals fixed: the dealer
  dashboard's WhatsApp and call totals (website taps were missing; now the 30 days the card says), free and Premium
  sellers (taps on stock that is not theirs), the team salesman panel (taps with no car). Still not counted: the
  loan status page (needs a database change), deal links made earlier, buyers who reject analytics. No migration,
  no edge function. Not checked with live numbers: staging and signed-in sellers are never counted. Staging only.
- Seller settings (owner: could not press save, Dark seemed to switch back, colour and photo errors said
  nothing useful, long scroll). Public Profile is now six tabs, built only when opened, each ending with a Next
  button; the page preview is dropped while its tab is hidden. The bottom save button is no longer greyed out: it
  says all is saved, or names what is not. Failed saves say why (page sections, colour, photos, logo, hours, name,
  delivery photo, and the same photo and profile errors on Spark). The preview no longer draws the old look first.
  No migration, no edge function. Signed-in screens not yet seen in a browser. Staging only.
- WhatsApp links in the installed app (owner, on their phone: a WhatsApp tap opened a web page first, and its "open
  app" button went to the WhatsApp download page). Installed on a phone, links now go straight into WhatsApp. Browser
  tabs and computers are unchanged. Tested with a headless browser acting as a phone, not yet on a real phone.
  Security: the seller-number route gained a JSON answer with the same lookup and rate limit. No migration, no edge
  function. Staging only.
- Apex seller page, third pass (owner: on computer leave the size as it was, drop the burger menu there and list
  the pages in the header, and take layout ideas from the Drive Showroom). The smaller sizes now apply to phones
  only. From 761px wide the header lists the five pages. The top of Home is a Showroom-style stage: brand and
  model over one car, seller on the side, price with km and year dials and arrows, and a body type filter on the
  stock grid. Security: no new table, query or input, so nothing to lock down. No migration. Staging only.
- Seller pages: the body type tabs under the Showroom top are hidden when the seller has switched the car
  list off (they did nothing when tapped). Staging only.
- Apex seller page scaled down (owner: "it's too zoomed in"): smaller type, buttons, cards and spacing on phone
  and computer, including the booking form, so about a quarter more fits on a screen. Italics removed (the
  no-italics rule), the white page no longer loses to the dark body colour, and the booking pass uses the page's
  blue instead of red. No migration. Staging only.
- Articles page restyle (owner: "Make it look a little polished, more premium, it looks cheap now"). Same layout and
  search. Now a white page, one cool grey studio backdrop for every car with the cut-outs scaled to a similar size
  (`ZOOM` in `config/articleCovers.js`), hairlines instead of boxed cards and shadows, underlined topic tabs. Staging only.
- Apex seller page, second pass (owner: too much empty space, burger menu in the header, "spice it up"): header is
  now the name, a WhatsApp key and a burger menu that opens full screen; a moving strip of models and prices; a
  tighter first screen with arrows that turn the front car; small figure tiles (cars available, sold, lowest monthly,
  base); two cars per row on phones; shorter buying steps, cards and footer; a two-button bar on phones. Same white
  and blue look. No migration. Staging only.
- Apex seller page (owner approved the mockup, then "build it into staging"): a seller with Drevo Apex paid up now
  sees a white and blue page at their own page link, recon and used cars only, with header tabs (home, stock,
  calculator, how to buy, about). "Usual page" returns to the old one. Buyers still see the old page until migration
  `20270126a_apex_page_flag.sql` is run after midnight and `DB_APEX_PAGE` is set to true. Staging only.
- Articles page (owner sent two design references: "Mix these designs into 1, then create a page in the console, I
  want to be able to add images"). `/articles` now has search, topic buttons, the newest news as a big card with three
  beside it, and picture cards. The header search icon is hidden there. New console page Marketplace > Article
  pictures adds or replaces each article's picture; until then the defaults are Drevo's own catalogue photos and site
  art. No migration. Staging only.
- No free trial for dealer plans (owner: "Yes, remove it"). A new dealer sign-up now ends on the payment screen
  for a deposit of half the monthly fee; the console's "Mark payment received" opens the dashboard. Wording changed
  on the plan cards, header menu, feature pages, two articles and the Terms. Accounts opened while the trial was
  offered keep it to its end; Drive's 7-day trial is unchanged. Migration `20270125a_dealer_deposit_no_trial.sql`
  (the database stops giving new dealers a trial) is written and NOT run: run it in the same release. Open: whether
  the deposit is refundable. Staging only.

## 1 Jan 2027

- Drevo DMS page (owner: "build it into staging... make sure the styling are all matching the existing one"; mockup
  approved). The dealer software page moved from `/shiftos` to `/dms` (old link forwards) and is named Drevo DMS.
  New dealer car limits, a "cars" wording, an info circle with the cost per car, a website line on dealer plans, a
  deposit line in place of the free trial wording, and a Social Media Connections section marked coming soon (dealers
  cannot connect accounts yet). Migration `20270124a_dealer_plan_caps.sql` is queued for the 00:00-09:00 window; run
  it before release. Not changed yet: sign up and the database still give dealers a free trial, and the Terms, header
  button and articles still mention it. Staging only.
- Console > Usage (owner: "put every metrics in one page, 2 tabs, internal and external... make sure every page is
  listed"; mockup approved). Internal: sellers, dealers, buyers. External: visitors, the home search buttons and
  every public page. Green and red arrows, a "Needs work" list, light and dark. Marketplace > Engagement and
  Feature use moved into it. New counting: every public page open and tagged button taps (`analytics_events`),
  and dashboard tabs and taps for sellers who said yes (`usage_daily`). Private link keys are no longer stored in
  visit rows. One new privacy line in English and Malay. Migration `20270123a_usage_metrics.sql` is queued for the
  00:00-09:00 window; until it runs the new parts say they are waiting. Rules tested locally, database change
  tried on a throwaway local database. Staging only.
- The car on a social lead (owner: "let's fix it"): a Facebook or Instagram private message, or a comment on the
  seller's own post, now fills in the car when the words name exactly one of the seller's cars for sale (model, a
  matching year, or a Drevo car link). Otherwise the lead stays blank for "Link a car". New
  `_shared/carFromText.js` (`npm run test:carfromtext`). No database change. Staging only, and it does nothing
  until `zernio-webhook` is deployed; that deploy should add only this change to the deployed files, whose other
  shared files are older than the repo.
- "This week" messages in Malay (owner: fill the gaps): the dashboard card and the Seller Pro week list now open
  WhatsApp with Malay text, from the same file as the Assistant (`assistantDrafts.js`), including past-buyer
  renewals, visits and trade-ups. A lead with no car no longer says "kereta tersebut". A seller's own reminder
  text is unchanged. No database change. Week list and assistant tests pass; not seen on screen. Staging.
- TikTok wording (owner: fill the gaps): the salesman page said TikTok posts go up in one tap. A seller gets an
  alert, then posts the car and approves it. The page and the Social media settings now say so, in both languages.
  Text only, no database change. Staging.
- Release to drevo.my of staging in the daytime (owner: "Push everything to prod"): the new Assistant screen, the
  other-brand Live variant comparison, the Classic computer Live layout, new-car compare with its five pair pages and
  advisor list, the festive looks (off until ticked), the offer precaution line, and the screen fixes since #841.
  Held back: "after Apex ends" (PR #860), because it needs `20270122a_apex_ended.sql` and a `zernio-seller` deploy
  together; it stays on staging. Not run: `20270121a_offers_grace.sql`, so ended year-end offers show (with the line)
  on seller pages and the home slides but not on `/deals`, car pages or model pages until it runs. Database changes
  wait for the 00:00-09:00 window. No server function deployed. PR #863. Checked after: build ready, home, `/deals`,
  a compare pair page and Terms load, no server errors. The CNY look is ticked in the console, so it shows. (live)
- APEX-END colours (owner: match the dashboard): a lapsed Apex seller's panel keeps the Apex colours while the
  ended screen shows, instead of turning back to the Premium ones. Staging only. Syntax check; not seen on screen.
- Assistant, after first try on a phone (owner: no footer, only Close at the bottom): "Use this poster" now scrolls
  with the page under the posters and opens the poster sheet on the style shown. Staging only.
- New Assistant (CONCIERGE-1, owner: "Good, build it in, the buyer is looking should be on top"; mockup approved).
  Drive sellers get a draggable square instead of the button beside the bell; it opens a full dark screen: Find me
  requests, bookings and unread buyers, follow-ups with Malay WhatsApp drafts and loan file status (ticks only), the
  last Live's most shown car (this device only), the quiet car, and changing posters of the seller's own cars. No
  database change. Staging only. Tests, lint of the new files and a syntax check; not seen on screen.
- Live variant comparison now covers the other brands (owner: reuse the saved car data). Perodua, BYD, Hyundai
  and Jetour show their saved features and safety as ticks or "—" (not listed), never a cross; Toyota, Honda and
  Jaecoo show technical figures only. A row a cheaper variant lists and a dearer one does not is left out.
  Proton is unchanged (brochure lists). Tests and a syntax check only; not built locally or seen on screen.
- After Apex ends (APEX-END, owner: "Build it"): a lapsed seller sees only their connected accounts, Disconnect and a
  button to start Apex again; a daily cleanup disconnects them 7 days after Apex ends or once the account is deleted;
  Terms get a section 3A for Apex. Staging only. Not live until, together: migration `20270122a_apex_ended.sql`
  (00:00-09:00 MYT), a `zernio-seller` deploy and a release.
- Empty `/compare` (marketplace) no longer fills the whole screen, so the popular comparisons show under it. Staging only.
- Comparison pages for search (owner; mockup approved): five popular pairs of new models now each have an address,
  `/compare/<pair>`, with price, monthly estimate, rebates and advisors, variants, near-same-price matches and
  questions. Listed on `/compare` and in the sitemap; search bots get the same words from `api/og.js`. Figures come
  from `new_car_models` and the checked variant facts the model pages already use. A dealer subdomain sends these
  addresses to drevo.my. No database change. Staging only.
- `/compare` with new models no longer flashes the used-car view (a "Nilai Terbaik" score, "no warranty") while the
  model data loads: it keeps the spinner until the data is in. Staging only.
- Festive looks (owner): the CNY and Hari Raya looks now show only while ticked in console > Marketplace > Settings >
  Festive look, no longer by date; the `?season=` preview switch is gone. No database change. Staging only.
- `/compare` scrolling (owner, from a screen recording): the car cards no longer stick to the top and collapse, which
  hid "Keputusan Kami" and then jumped past it. The cards now scroll away and the small names-and-prices bar shows
  once they are gone, without moving the page. Used cars too. Staging only.

## 31 Dec 2026

- Release to drevo.my of everything on staging (owner: "push everything from today to prod"): the new /showroom and
  header, Listings search and card numbers, Public Profile steps, the Live variant comparison, range pickers, tap
  counting and Apex posting fixes, the Apex platform list, the home header fix, and releases now waiting for a Live
  to close. No database change ran: `20270119a` and `20270120a` are still waiting and the app works without them.
  Known on the S70 comparison: the three sedan turbo variants are switched off in the price list and show brochure-era
  prices, marked to confirm only behind the (i). (live)
- Live presentation update released to drevo.my on its own (owner asked for it): free gifts on Live (both looks),
  the cleaner Drevo Live screen and controller, the Live and Classic calculator fixes, and typing insurance,
  deposit and rebate on the phone stage. Staging PRs #826, #828 and #832; nothing else on staging went with it.
  No database change and no function to deploy. Gifts are saved on the seller's device only. A page left open
  from before a release reloads itself, so a Live open at release time closes and has to be started again. (live)
- Live, Classic look on a computer: new layout (owner; mockup approved). A viewer card (car, monthly, tenures, one line
  of money, comment line) beside a controller (tabs, buttons, car, deposit, NCD, insurance / rate / rebate / gift boxes,
  compare), arranged like Drevo Live in Classic's colours. New file `src/components/live/ClassicDesk.jsx`, layout only:
  no figure or setting changed. The full working opens from the (i); the car list opens from the car's name (no side
  column). End of Live on a computer: four figures in a row, the small print behind (i). Phone and Drevo Live not
  changed. Checked on a sample page at 1366x700 with made-up cars, not with a real account. No database change.
  Staging only. PR #851.
- New-car offers easier to find, with Chinese New Year and Hari Raya looks (owner; mockup approved). "New car offers"
  is now in the top bar (it replaces the used-car "Hot Deals" link there; that list stays in the phone menu), the
  phone menu and the footer; the hero's "New" and "Deals" tabs are one. `/deals` filters its model list by brand and
  price and, with no offers, lists models to ask an advisor about. The festive home hero and `/deals` switch on by
  date (`src/config/seasons.js`), preview with `?season=cny|raya` on staging. No database change. Staging only.
- Live, end-of-Live screen colours (owner, from a laptop photo). On the dark stage the heading could not be read and the
  cards were white; the screen now uses the Classic stage colours in dark and light, for both looks. Also the close
  button on the Lite quote hint and the two error lines on dark pop-ups. Colours only, no database change. Staging only. PR #848.
- New-car compare and the advisor pop-up (owner; mockup seen first). Brand pages, the deals brand view and the model
  page can add a model to the compare tray; `/compare` shows new models as models (variant picker, official price,
  warranty, safety and size rows from `new_car_models`; no score or "best value"). Model page and compare open a list
  of advisors with each one's own rebate, then the same offer pop-up as Deals; its WhatsApp button now asks name and
  phone first. Also fixes new cars showing "no warranty" on compare. No migration. Checked on staging at phone width after the build (nothing sent). Staging only.
- Showroom has one alert bell (owner). The second bell and its saved-search drop-down are removed; saved searches are
  listed on the buyer account page. The first bell still saves a search and removes it. Staging only.
- Pop-ups running off a phone screen: the saved-search list on the showroom opened past the left edge. New shared
  nudge `src/utils/keepOnScreen.js` (`npm run test:keeponscreen`), also put on the other menus pinned to one side:
  dashboard and panel bells, the dashboard status and assign menus, the "i" tip, the Studio's duplicate/lock/delete
  bar. The auction-grade tip on the older car card was cut off by the card and now shows. Staging only.
- Evening release live: everything on staging up to the sweep below (#841: showroom, listings search, public profile
  steps, variant comparison, Apex fixes). Lint, tests and build passed; nobody was live. `zernio-seller` redeployed
  from the released commit. The offer precaution line (#842, #843) reached staging after the release cut: NOT live.
- Migrations `20270119a_tap_and_visit_counts` and `20270120a_car_taps_without_views` run about 17:45 on the owner's
  order, outside the usual window, nobody live. Checked: the new tap type is allowed, both functions run and are
  closed to signed-out visitors. `20270121a_offers_grace` still NOT run: it goes out with the precaution line.

- Offer precaution line (owner: keep the year-end offers and tell visitors to confirm with the seller). Every place a
  seller's rebate or gifts show to a visitor now carries a line: deals pages and their crawler copy, the home hero
  slide, car page, model page, seller page. Offers ending 31 Dec stay listed through 7 Jan 2027 with the dated wording;
  the seller dashboard still treats them as ended. Seller-sent chat cards and quotes are unchanged. Rules:
  `src/utils/offerNote.js`, `npm`-free test `node tests/offerNote.test.mjs`. Migration `20270121a_offers_grace.sql`
  (the same rule inside `get_deals()`) is written and NOT run. Lint, a local build and the screens not checked. Branch
  `claude/offer-confirm-line`.

- Staging sweep before the next release (owner: nothing finished may be left behind). Every remote branch was compared
  with staging by the lines it adds. One finished piece was waiting, #837, now merged. Left out on purpose, all still
  on GitHub: the Google reviews draft (#779, owner dropped it); #704 (replaced by #705); ad, mockup, preview and
  screenshot branches; the tint shop client app (`claude/tinted-*`, a separate project); old work from before
  December that was never merged and would need a fresh look (two-sided invite reward `ccr-0a0a4e5a-qec5cl`, loan
  desk prices per variant `ccr-461aacc1-mjpsvv`, Lite wording proofread #481, Lite starter card phase two #458); the
  29-package update (#815), which needs its own round.
- Build-tool libraries updated in the lockfile only (`npm audit fix --package-lock-only`); no library the site ships
  to buyers changed.
- Checked: 119 of the 132 unit test files pass without installed packages (the other 13 need them), a check for
  undefined names and repeated keys, and every database function and table the code calls exists on the live
  database. Not checked: the project's lint, a local build, the screens. Still not run: migrations `20270119a` and
  `20270120a`; `zernio-seller` redeploy (so a broker car's original post design names the broker).
- A release no longer closes a running Live screen (owner: "Do something about it"). The app's own reload after a
  release now waits until the seller closes Live, its end report included (`src/utils/reloadAfterLive.js`). Takes
  effect for pages that have already loaded this change: the release that ships it still reloads open pages. No
  database change. `npm run test:livehold` and the older reload test pass; lint and build were not run (project
  packages not installed), and it was not tried in a browser. PR into staging, not merged when written.
- Variant comparison on Live (owner: a seller's viewers ask what the lowest variant does not have against the
  highest). Rebuilt from the owner's approved mockup: every variant of a model side by side in words, laid out like
  the marketplace compare page, only what differs first, features and engine tabs, white and soft dark screens.
  Equipment is typed from Proton's official brochures into `src/data/protonEquipment.js` (nine Proton models), not
  taken from the database; other brands have no button. Premium Live only. No database change. Branch
  `claude/live-variant-compare`, PR into staging, not merged when written, not on drevo.my. Before release: check the
  lists against the brochures, confirm the prices of the S70 turbo variants (switched off in the price list but in
  the brochure) and that S70 1.5TD Premium has no CarPlay. Checked: unit tests for the comparison rules and the Live
  tests, a parse of the changed files. Not checked: lint, the full test run and screenshots (packages not installed).
- Settings > Public Profile (Drive) rebuilt as six numbered steps from a mockup the owner approved ("build it into
  staging"): about you, ID check, photos and link picture, page look, delivered cars (Handover day), page sections.
  The page layout and Showroom brand can now be picked with no seller photo (saved in `page_site`); the real page
  preview is always shown, with a labelled sample car in the preview only while the seller has no car; the real link
  picture and its text show under the cover photo; controls that do nothing on the Profile and Recon styles are
  hidden; "Open my page" sits at the top. No database change. Branch `claude/public-profile-steps`, PR into staging.
  Checked by a syntax pass and the pure tests that run without installed packages; the screens were not looked at.
- Tap counting fixes (PR #824) merged into staging, with a second fix (owner: "Do both"): the Apex visits chart and
  "by platform" missed visits to the seller's own cars when the link carried no page name (marketplace, Google,
  plain links). `get_seller_pro_traffic()` now counts them too, past ones included. Both database changes are in
  one file, `20270119a_tap_and_visit_counts.sql` (renamed from the 30 Dec file), NOT applied yet: after midnight.
  Checked with a read-only query and the unit tests; the screens were not looked at.
- Range pickers move from the low end to the high end by themselves (owner). The `/showroom` Year and Price chips
  open on From / Min; a pick switches to To / Max in the same popup, and closing it there keeps the minimum. In the
  two-field versions (advanced search price and year, listing filters year, Find me custom years) a pick in the
  first field opens the second list. The phone price wheels and the desktop price slider already show both ends.
  No database change. Branch `claude/range-picker-auto-max`, PR into staging, not merged when written. The range
  rule has a test (`npm run test:rangepick`); the app was not built or opened in a browser.
- Listings cards show what Drevo counted (owner: the counts were half done): views, WhatsApp taps (was labelled
  "enquiries") and saves over 30 days; dealer stock cards now show the visits that came through the seller's own
  link; sellers who post through Drevo also see their posts' views, likes and comments per car. The "No views in
  over 7 days" line now says "No new views". Migration `20270120a` (a car tapped but never opened lost its taps)
  is written, not applied. No server function change. PR into staging, not merged when written. Build, lint and
  `npm test` pass (the spreadsheet library was stubbed, its download host is blocked); card text checked by
  rendering with sample data; no screenshots.
- Home page crash alert ("toggleAttribute is not a function"): traced to an automated headless browser that lacks
  that standard function, not to a visitor on a normal browser and not to the day's releases (the line shipped with
  #818). The header now sets and removes the attribute instead. No database change. Branch
  `fix/header-toggle-attribute`, PR into staging, not merged when written, not on drevo.my.
- Search and filters on the seller Listings tab (Spark, Drive, Apex): one search field (brand, model, year, plate,
  colour) and a Filters panel (brand, year from, price range, transmission). Drive and Apex sellers who work a
  dealer's stock also get "Dealer cars only". The status tabs count what matched. Filtered on the device, no
  database change. Branch `feat/listings-search-filters`, #829 into staging, not merged when written. Build and
  `npm test` passed (the spreadsheet library was stubbed, its download host is blocked); screenshots on sample data.
- Drevo Live on phones: insurance, deposit and rebate are three boxes at the foot of the viewer screen; tap one,
  type, done, without opening the controller. The car, monthly, years and the line under them moved up to make room,
  the price line no longer repeats the deposit, and the rebate sticker sits beside a short variant name. The contact
  card, when shown, now sits beside the model name instead of under it, so the car stays large (owner: "now the
  car is small"). Desktop and Classic unchanged. No database change. Branch `claude/live-phone-quick-money`, PR into staging, not merged when
  written, not on drevo.my. Checked in a browser preview of the real screen with sample data (preview files on branch
  `preview-live-quick-money`, not part of the app); the app's build and the tests that need installed packages were
  not run.
- Seller post pictures now name "seller • dealership" (owner: a post of a dealer's car showed no name). Cause: the
  picture was made before the broker signing fix reached drevo.my, so a dealer's car found no seller and drew "?".
  Now on every cover and Story of the original look, the five white designs and the Showroom, Story and Card
  posters; a dealer's car names the broker and the dealer, a dealer's own car the dealership. The Showroom and Story
  posters draw the seller's profile photo. The app's loan and moving posters do the same for dealer stock. The
  2-photo slides are unchanged. No database change. PR #830 merged to staging, then released to drevo.my on its own
  (owner: "Put the fix live"); nothing else on staging went with it. `zernio-seller` was not redeployed, so the
  original look names a broker only after its next redeploy. (live)
- Live calculator, both looks, after the owner tested staging. Drevo Live: the contact card (photo, name,
  number) sits under the car name; the seller's insurance, interest, rebate and gifts are four boxes that open a
  pop-up with the box already focused, so nothing on the controller moves; the colour picker and promo screen
  left the controller; the bottom strip is gone and the screen fills the window; reds use the deep red of the
  dealer page unless the seller picks a colour; dark, light and colour choices now apply. Classic, desktop only:
  three columns with bigger figures, contact above the QR, themed Budget, Documents and Settings. Settings:
  the monthly budget box left Financing; Offers goes brand, model, variant, with a rebate and free gifts per
  variant (saved on the device). No database change. Branch `fix/live-classic-calculator`, PR into staging,
  not merged when written, not on drevo.my. Checked on sample data in a browser; the app's build and the tests
  that need installed packages were not run.
- Release to drevo.my (#825), after a check that nobody was live except an owner test account: what was on staging
  at 30 Dec 11:26 (new car model pages, marketplace home and search, compare page, buyer posts, Wagon, drive filter,
  ad cost tab). Migrations applied first: 20261229a wagon, 20270114a ads, 20270115a saved-sold, 20270118a drive.
  `notify-saved-sold` deployed and its hourly job switched on. `zernio-seller` left as deployed from #823. (live)
- NOT in that release, still staging only: the /showroom redesign and header change, the Apex platform list (#822),
  the site parts of the posting fixes (#823) and the cleaner Drevo Live screen with free gifts (#826). The release
  was built from an out-of-date local copy of staging.

## 30 Dec 2026

- WhatsApp taps that were not being counted, two fixes (owner: "Fix both"; PR #824 into staging, to be merged after
  tonight's release): (1) Spark and Drive "WhatsApp taps" only counted taps about one car, so the seller page's
  own buttons never showed. The dashboards now add them (`src/utils/pageTaps.js`, no database change); Spark
  shows "30 days" instead of the tap rate when such taps are in the number, and a seller with taps but no lead
  yet now sees the tiles. (2) The WhatsApp button on `/for-salesmen` inside TikTok, Instagram and Facebook sent
  a tap type the server refused. Migration `20270119a` written, NOT applied. Tests pass; the site build and the
  screens were not run or looked at.
- Cleaner Drevo Live (owner approved the mockup: "Build it"): the viewer screen keeps the car, rebate,
  gifts, monthly and years; price, deposit and total sit on one line with interest and insurance behind an
  (i). The LIVE, DREVO and "selected" labels, the four coloured boxes, the deposit and rebate bar with its
  pencils and the feature icons are gone from that screen. The controller folds insurance, interest, rebate
  and gifts into four boxes that open their editor, with the screen buttons pinned at the foot. Classic look
  unchanged. No database change. On its own branch `claude/live-cleaner-studio`, built on top of the free
  gifts below: not merged, not released. Checked on sample data in a browser, not built with the app's own
  tooling yet.
- Free gifts on Live, both looks (owner approved the mockups, then asked to see it built): the seller ticks up
  to 8 gifts per car (Drevo Live controller, or Adjust > Offers, the old Rebates tab) and viewers see them
  under the car with a line below; the typed all-cars offer moved from Adjust > Look to the same places.
  Drive only, saved on the device, no database change. New file `src/components/live/liveGifts.jsx`. On its
  own branch `claude/live-free-gifts`: not merged, not released. Gifts from a new car's page offer are not
  pre-ticked. Not built with the app's own tooling yet.
- Apex posting and numbers, four small fixes (owner: "Build the fixes"; PR into staging, open, to be merged
  after tonight's release): (1) a post a network refuses is no longer recorded as done, and the seller gets an
  alert, also from Zernio's `post.failed` / `post.partial` webhooks; a queued car that gives up alerts too.
  (2) Settings > Social media shows the comment auto DM's send log. (3) Post results add comments, shares,
  saves, reach and link clicks where the network reports them. (4) A sold car's Facebook post is taken down
  however old it is, retried, then the seller is told. No database change. Needs `zernio-seller` and
  `zernio-webhook` deployed, and the two post events ticked on the Zernio webhook. Tested on sample data only.
- `zernio-webhook` deployed about 4:20 PM on the owner's word ("deploy the webhook first"): the live shared
  files plus the post-failed handler. `zernio-seller` not deployed; the PR is still open.
- About 6:30 PM, owner: "Merge em now". The posting fixes go into staging before the 31 Dec release, so they
  reach drevo.my with it; `zernio-seller` is deployed from the merge commit (a pinned import of the reviewed
  source, as on 28 Dec). No migration added.
- Showroom: site header removed on /showroom only; logo, saved cars, account and language now sit in the page (staging).
- /showroom redesigned to the owner's mockup: red body-type side menu, search, five filter chips and larger
  cards. Filter sidebar replaced by the "More" drawer. Dealer /cars unchanged. No database change. (staging)
- `/for-salesmen`, Apex section (owner: list the platforms that make sense for selling cars): under the drawing
  of the car going out, each of Facebook, Instagram and TikTok now lists what Apex does there, with an "i"
  circle for the account rules. Only what is built for a paying seller is listed; the other Zernio networks are
  not. Malay and English; the crawler page carries the same lines. No database or edge-function change. (staging)
- Release prep: sellers can pick Wagon (goes live only after its migration); privacy policy now covers public buyer
  photo posts (BM and English); the marketplace "New" tab goes to a brand page when there are no offers; dealer
  subdomains send the /en and /u pages to drevo.my (the route test was failing). (staging)
- New car model pages: every model now has the full page the S70 had (price table with monthly estimates, variant
  comparison, size, questions, sources), in Malay and English, from one config. BYD pages say recommended retail
  price instead of on the road. No database change. (staging)

## 29 Dec 2026

- Seller page: an "Arrange cars" button for the owner, so cars can be reordered without opening Live (which shows
  the seller as live). Same saved order as Live > Arrange; full-page plans only. Pinning a car now also works after
  cars were arranged. Site only, no database change. (staging)
- Dealer page (/shiftos): header hides while scrolling down; added Salesman Tracking and Market Demand sections;
  storefront preview is now a full desktop copy of a dealer's own site; AI listed last with what it will do. staging.
- Buyer account and public page: four light colour packs instead of the cream, one per buyer, set by the first letter
  of their name (A, B, C, D, then repeating). No database change. staging.
- Dealer page (/shiftos) restyled to a deep red glass look from the owner's reference: floating glass nav, a side menu
  of the nine features that follows the scroll, white panels. All features and previews kept. staging.
- Compare page: the "Add car" column is now a small + button by Share, so the car photos use the full width at every
  size. Larger photos, names and prices, a button on each car, centred row labels and values. Adding a car from this
  page now keeps the cars already on it. Site only, no database change. (staging)
- Italics removed across the site: headlines, quotes and notes, the seller share card and the calculator image.
  The logo and the poster editor's own italic button stay. (staging)
- Dealer page (/shiftos): rebuilt in a bright look (white with the brand red), a section and sample screen for each of
  the 9 features, and the dashboard and six problem previews kept and corrected to match the app. AI is marked coming
  soon; claims the app does not do, the unattributed dealer quote and the "most popular" badge are removed. Site only,
  no database change. (staging)
- Buyer accounts: image posts and highlights with a public page (/u/...), report on each post, and removal in the
  console. Database change applied and the account clean-up function redeployed, both on request. The pages are on
  staging only. (staging)
- Dealer page (/shiftos): the dark rebuild was rejected (it dropped most of the feature showcase) and is taken off
  staging. The page is back to the version that is live, with every feature. Do not release the rebuild. (staging)
- Seller page: took the image posts and highlights work off staging (it was asked for buyer accounts, not sellers).
  Migration `20270116a` was never applied. (staging)
- Compare page: new "Proof of condition" row in Key facts (auction grade to confirm with the sheet, Puspakom report,
  service record; "Ask seller" when none; hidden when only new car models are compared). Site only, no database
  change. (staging)
- Buyer page (/account) facelift: counts for chats, saved cars and searches, sold saved cars listed last, a
  "Continue looking" row, name and phone moved into an Edit details sheet, and the page now follows BM / EN.
  Site only, no database change. (staging)
- Dealer page (/shiftos): rebuilt in a dark dealership look with one car, a sample stock screen, three problems with
  their screens, the three dealer plans and five questions. Removed the unattributed dealer quote and the "most popular"
  badge; salesman plans now link to /for-salesmen. Site only, no database change. (staging)
- Compare page audit fixes: cars with a hidden price, sold cars and new car model cards no longer win Best Value or
  the chips; sold and new model cards are labelled; a missing value is never read as zero; a broken car link no
  longer empties the page; the phone's sticky bar shows the model; "Add Car" keeps the cars already shown; the price
  chip now says it compares with Drevo's own listings. Site only, no database change. (staging)
- Road tax follows body type (saloon or SUV/MPV/pickup scale) on the car page, loan pages, new car pages, calculator
  and lead deal calculator, and fuel cost reads the stored figure as km per litre. (staging)
- Saved-car sold emails built (owner: "Build it"): a buyer is told once when a car they saved sells, with up to 3
  similar cars and a stop link; privacy notice line added in English and Malay. Switched off: migration `20270115a`
  is not applied and the function `notify-saved-sold` is not deployed, so nobody is emailed. (staging)
- Compare page: the verdict now sits above the table, the table opens on the key facts only (price, monthly, price
  against market, year, mileage, chassis, warranty, running cost, plus grade/owners/loan when they matter), and the
  rest is under a "More details" drop down that stays in the page. Site only, no database change. (staging)

## 28 Dec 2026

- Seller "Post to my socials": switching apps mid-post could drop the reply while the post still went out, and
  the sheet showed "Could not reach the server". The sheet now looks the post up (up to about 2.5 minutes)
  before it says anything. Site only, no function or database change. Not tried on a phone yet. (staging)
- `zernio-seller` redeployed on its own (owner: "Function only"), from branch `fn/dealer-stock-post`: the previous
  live version plus posting a dealer car on a seller's page. drevo.my was not released. (live function)
- Seller page: WhatsApp taps on the main buttons (top, recon section, profile, bottom bar) were never counted; they
  are now. (staging)
- Cost per ad in Analytics: one link per ad, spend typed by the seller, cost per WhatsApp tap. Migration `20270114a`
  is written and not applied; the tab stays hidden until it is. (staging)
- Dealer stock for brokers (owner: "make it as their normal stock, but tag it as dealership stock"): a dealer car on a
  seller's page now sits in My Listings with a "Dealer stock" tag, with caption, share, posters, photos and Post to my
  socials; no edit, status or delete, only remove from page. `zernio-seller` accepts it only while the car is on the
  seller's page (needs a redeploy). Posts of a dealer car are not taken down when it sells. (staging)
- Search check: the public descriptions call the dealer software DrevoOS only, and the old domain is no longer in
  any allowed-origin list (redirects kept). Edge functions need a redeploy with the release. (staging)
- /for-salesmen rebuilt to tell one story (owner: cluttered, no story): opening, three moving jobs, the calculator,
  real feedback and counts, Apex, prices, five questions. Removed the text blocks, written scenarios, plan tour,
  page video, step guides and extra links. The footer there drops the dealer advert and dealer prices, and two
  footer lines now show in Malay. (staging)
- Apex sections cut down to the moving parts (owner: "too much words"): no comparison table, bullet text or
  auto-post switches. (staging)
- Apex is no longer marked coming soon (owner: it is ready to use). /for-salesmen gets separate Apex sections in the
  Apex dashboard's dark theme: Drive against Apex, auto-post, comment to buyer, post numbers, dashboard. The app's own
  cards run on labelled sample data. (staging)
- Apex sections now move (owner: "too static"): a line that draws with the scroll, the car going out to the three
  networks, the comment-to-DM chat playing through, numbers, bars and chart filling in. (staging)
- /for-salesmen gets a Drevo Apex section and the Apex price card, both marked coming soon (owner: "Build it"). The
  interest message no longer calls TikTok posting automatic. (staging)
- Release to drevo.my (owner: "Ship everything to prod now"), after a check that nobody was live: the pricing card
  changes, and the price alert save fix (20270111b, applied as a policy change).

- Pricing cards: the button keeps space around its words when they run to two lines (owner: "Red button, spacing is
  bad"), and the "Done for you" card is gone from /plans and /for-salesmen (owner: "Remove kami setkan untuk ada
  plan"). (staging)

- Release of everything on staging to drevo.my (owner: "merge em now"), after a check that nobody was live: plan names,
  price alert fix and console card, own pop-ups, old marketplace name cleanup, Proton specs, article sources and the
  analytics trim.

- Analytics trim for Drive and Apex (owner: "I dont want anything useless", then "Make the changes, and put the tab
  button below listings"). (staging)
  - Menu: Analytics now sits under My Listings, and the welcome tour follows that order.
  - Cut: the tap-through card and each car's percentage, the 7-day listing views line, the shared-links visit count
    on the Dashboard.
  - Fixed: Apex "By platform" has its own Shared and Direct bars; its visit and popular-car explanations say what is
    counted; the Drive "Page visits" tile covers 30 days like WhatsApp taps (read from `analytics_events`, no
    migration); Analytics opens on Listings unless there are more than three leads; the commission card shows only
    once there is commission. Auto-post visits read "Auto-post".

- Inbox chat fixes, live (owner: "Switch on chat fix", after failing to reply to a comment lead). A new comment from
  the same person gives back the one private message Meta allows for that comment, and a lead that came in on an
  earlier Instagram or Facebook connection can be answered again. The lead keeps its stage, and its card on the Drive
  and Apex leads list now shows "New message" with the unread count on Chat. Released to drevo.my on its own through
  PR #819 about 1 AM, nobody live: nothing else from staging went with it. Migration
  `20270113a_social_repeat_comment.sql` applied and `zernio-seller` redeployed. Comments made before this do not
  reopen; a new one does.

## 27 Dec 2026

- Seller auto-post no longer tries to post new-model catalogue cards: they are not cars for sale and every
  try failed. Ships with the next `zernio-seller` deploy (not deployed yet). Console News screen removed again:
  the owner posts news by hand. (staging)
- Plan names (PLAN-NAMES, owner: "we need to rename them", then picked Spark, Drive, Apex): the free salesman plan
  now reads Spark, the paid one Drive and the auto-posting one Apex on screens, public pages, articles, the salesmen
  link picture and messages, in English and Malay. Dealer plans unchanged. Plan keys, database values, code names and
  web addresses unchanged. Message text in six database functions is queued (`20270112b_plan_names.sql`, not applied).
  Edge functions `create-salesman` and `telegram-notify` not redeployed yet. Both go with the release. (staging)
- Seller Pro is paid only (owner: "it needs to be paid before anyone can use it"): the test list that let chosen accounts use Pro posting without paying is removed, and the comment auto-reply now stops when Pro is not paid up. Switched on that evening on the owner's "apply it now": `zernio-seller` redeployed and migration `20270112a` applied, so both are live.
- Own popups everywhere (POPUPS-1, owner: "get rid of every native pop up in the app, use ours instead"): dropdown
  lists, date and time pickers, colour pickers, suggestion lists, the "are you sure" / "type a reason" / "copy this"
  boxes and the "please fill in this field" bubble are now drawn by us (`src/components/popups/`). On a phone they
  open as a sheet from the bottom, on a computer as a list under the field. Left to the browser, because a site
  cannot replace them: file and camera chooser, camera / notification / location permission, share sheet, install
  prompt, the leave-page warning on a half-filled car form, Google's sign-in prompt. (staging)
- Alert bell in the showroom (owner: "I clicked it, nothing happens"): saving a price alert failed for every signed-in buyer, because the insert rule on `price_alerts` counted the same table (Postgres 42P17) and the button showed no error. Every tap now shows a message, a press effect and a spinner (staging). The database fix is migration `20270111b`, **not applied yet**, so saving still fails until it is.
- Price alerts (ALERT-CONSOLE, owner: "turn that on and create the settings in console"): the email job is **on** and `notify-price-alerts` is redeployed. It now sends cars that went public since the last run (including ones approved late), never a new-car model card, never a hidden price, and every link says drevo.my. Console > Marketplace > Buyers gets a "Price alerts" card (who, what for, last emailed, on/off switch). **The card waits for migration `20270111a`** (queued for the night window). (staging)
- Old marketplace name cleared from the repo (staging, owner: "clear the X drive everywhere from the repo"): copy,
  comments, documents, folder names, saved-setting keys (moved over once on a visitor's device, so saved cars and
  choices stay), old logo files (their addresses now redirect), the email fallback contact, the seller-account email
  and the unpublished native app id. Still spelled on purpose: the old domain in the redirect and trusted-host lists
  and in the plan to let it expire, the reserved subdomain, the guard that rejects the old name, and BMW's xDrive.
  Edge functions not redeployed yet; that goes with the release.
- Site footer and tagline setting cleared so the current wording shows, and the old social links replaced or removed.
  The database is shared with drevo.my, so this is live. *(not in git)*

- Release to drevo.my, PR #818 (owner: "merge everything on staging, then push to prod", and check for work not on staging): everything on staging, plus three finished pieces that had not reached it: official source links on the articles (SEO-SOURCES, #760), the missing Proton models and corrected Proton figures in the add-car form (from the owner's manuals), and the price alert window fix (merged only: the function is not deployed and its job stays off, because it emails real buyers). Migrations `20270109a` (Find me reply time) and `20270105a` (scheduled jobs wait 60 s) applied. `ai-proxy` and `chat-assist` redeployed: the live copies still named a retired model.
- Left out on purpose: Google reviews on the seller page (still a draft, `feat/seller-reviews`), ad video branches and temporary screenshot branches. The car assistant stays off.

- Home page (staging, owner: "keep the mobile design as it is in prod ... only change desktop mode"): offer slides and the glass header now start at 1024px; phones and upright tablets look as on drevo.my. Replaces the 26 Dec phone layout for the slides.

## 26 Dec 2026

- Home hero on phones (staging): the headline slide now fills the hero's height (words on top, car below), and offer prices shrink on narrow screens so the car no longer covers them.
- Home page header (HEADER-GLASS, owner: "Make it glass, but keep the grains"): frosted glass with the same grain, over
  the top of the hero. White over the headline slide, dark over an offer slide. Home page only. Staging.
- Search and AI search, the rest of the brief (FINDME-SEO-2, owner: "Did you take on every task there?"): ten Malay
  buyer guides, buying guides on five small-car model pages, links from the guides to Find Me and the showroom, and the
  AI reader file now written correctly by the build. Staging.
- Home page on laptop (HERO-SIDE, owner: "make it the same shape as before ... make everything visible in the first view frame ... move it to the right, and move it up"): from 1280px wide the search box keeps its old size and sits at the bottom right inside a hero sized to the screen, the car stays above it and the offer details list down the left; the hero changes slide every 2 seconds (still pauses under the mouse). A first try with a smaller box in a side column was rejected and undone. Phones unchanged apart from the 2 seconds. No database change. (into staging)
- Drevo Deals (owner: "compact the spaces", "get rid of the upper thin bar", "add an animation on hover"): one spacing scale for card gaps, card padding, section gaps and page edges on all three Deals views; brand and model pages now use the same width as the home; removed the coloured line on brand cards and the short line before the eyebrow; hover lift, car zoom and arrow nudge on cards, with a press state on phones and no motion when reduced motion is set. No database change. (into staging)
- Released to drevo.my, about 5:50 PM, nobody live (owner: "Switch off"). PR #817 took only the car assistant switch-off (ASK-7) to `main`, so the chat button is gone on the live site. Checked on `/` and `/showroom`. The rest of staging stays unreleased. No database change.
- Drevo Deals white look (owner: "premium in the white theme, clean, a little bit of ambiance"): brand cards, model cards, home banner and brand/model page banners are now white with soft light and floor shadows; live offer counts in the header; "How it works" row; with one offer the model page sits beside the reminders on laptop; the Staria "as low as" line names the smaller rebate it uses. No database change. (into staging)
- Find me page redesigned for desktop too (FINDME-5A, owner: "redesign the whole page, make it look cleaner, more premium, but keep the white theme"). White ground, two-column top with "How it works" beside the headline, request cards two to a row, questions beside their title; one clean column on phones. No database change. (into staging)
- Home page offer slides chosen in the console (HERO-SLIDES, owner: "put it in the settings in platform console where I can control what to display here"). Console > Marketplace > Settings > Home page hero picks live offers (one car, or one seller's offers on a brand) with their rebates, gifts and end dates; ended offers drop off. Dark slide design from the approved mockup. A car page now opens on the version the slide links to. Migration `20270110a_home_hero.sql` applied 26 Dec ~21:23 MYT on the owner's "Apply now" (nobody live), so saving is on; staging can also preview with `?hero=`. (into staging)
- Car assistant switched off (ASK-7, owner: "Switch it off"; they will put AI in it later, when there are more visitors). The chat button is gone from the home page and `/showroom`, so nothing new is logged in Console > Marketplace > Assistant. The code and tests stay in the repo. To turn it back on, mount `components/askbot/AskBot` in `App.jsx` again. No database change. (into staging)
- Drevo Deals brand cards (owner: "do not make it seem like buyers get all of that"): the gift list now reads "Gifts from these, depending on the deal". No database change. (into staging)
- Find me made easier to find on Google and AI search (FINDME-SEO, owner: "make a plan on this, get started"). A questions section on `/find-me`, a Malay-first page for search robots with the steps and questions, a link to it from their home page, and a console line for how fast sellers answer (migration `20270109a_find_me_reply_time.sql` written, NOT applied). No database change. (into staging)
- Cars for sale and the new-car model catalogue are now counted apart (STOCK-VS-CATALOGUE, owner: "separate em"). Model cards are each brand's catalogue for its advisors, not stock. Seller pages, share cards, link previews, advisor hubs, the assistant's result lines, the console's car count, `llms.txt` and page descriptions no longer call them cars for sale. The counting rule is in `CLAUDE.md`. No database change. (into staging)
- Drevo car assistant made smarter (ASK-6, owner: "check the patterns it keeps breaking, where it fails, and patch them"; branch `assistant-smarter`). It now reads Malay number words and formal or short Malay, "ke bawah" / "ke atas" years and prices, every excluded brand, two models at once, and no longer "corrects" Malay words into other words.
- Assistant answers (same branch): new-car model cards now show when no used car fits or the buyer asks for new, marked as a starting price; a model nobody lists is said by name with that brand's other cars; "like an Alphard but cheaper" offers the same kind of car, leaving out 660cc kei cars; a blank body type is judged by the same model's other listings; each new model shows one card however many sellers list it; two named models are compared side by side; zero deposit, in-house loan and blacklist questions are sent to the seller. Rules only, no AI, no database change.
- Released to drevo.my, about 1:30 PM, nobody live (owner: "push into prod right now"). PR #816 took staging into `main`: the Drevo Deals home and brand page redesign, the version named beside a top rebate (Staria terms), and the Seller Pro menu hover name. Build and tests passed. No database or server function change.
- Drevo Deals (staging): where only some versions get a model's top rebate, the page now names the version beside "Up to RM X" and shows what the other versions get. The Staria figure also says 2025 units, incl. trade-in support, from Hyundai Malaysia's year-end page; that wording is typed in `useDeals.js` and drops when the offer's figure or end date changes (offers have no terms field yet). No database change.
- Drevo Deals home redesigned for laptop and phone (staging). Brand cards show the biggest live rebate with the model it is on, that model's car, the gifts and the end date (two across, stacked on phones). "Popular models" is now "Offers by model" with each model's rebate and gifts. The banner gives the words and the car their own space, so they no longer overlap. Brand page: a rebate line on each model card, and "Top rebate" replaces the date stat that always showed a dash. No database change.
- Seller Pro menu (staging): the name shown on hover in the side menu was hidden under the Leads stage column. It is now drawn above the page.

- Released to drevo.my, about 1:00 AM, nobody live (owner: "push everything from today to prod"). PR #814 took all of staging into `main`: Drevo chat ticks and alerts, the Find me notifications gate, clear comment-DM errors, car videos, the classic Live monthly fix, the Find me console list and the rest of staging since release #813. Main's #813 changes were already on staging, so the two clashing files kept staging's newer version. `zernio-seller` deployed again, pinned to staging commit `a6383641`, which adds car video posting (a video post answers `video_missing` until the video storage secret exists; photo posts unchanged; roll back by deploying the `7d74fc52` import). `car-video-upload` deployed for the first time at the same commit; until the Cloudflare R2 bucket and its secrets exist it answers `not_configured`, so the sell form previews a clip and saves nothing, and the car itself saves as before (owner: will set up Cloudflare). Build and tests passed on the release commit. No new migration.

- Find me requests now alert the owner (FINDME-OPS, owner: "set an alert for find me request in the console"). Every new request raises one push and one Telegram message (car, state, timing, budget; nothing about the buyer), and console Home lists the open ones. Migration `20270108a` applied about 12:25 AM on the owner's yes, nobody live; the alert is on for drevo.my and staging. The console list is on staging until the next release.
- `zernio-seller` deployed, about 12:10 AM, nobody live (owner: "Yes, after midnight"). Pinned to staging commit `7d74fc52`: Facebook / Instagram seen ticks (`inbox_read`), clear comment-DM errors (SEND-FAIL) and the safer 15-minute run (HARDEN). It does NOT carry the later car video changes. Previous live version was commit `28ab5189`; roll back by deploying that import again. It built cleanly; no real seller call checked yet. Migrations applied about 12:30 AM, nobody live, after two tries where the approval question went unanswered: `20270106a` (every Facebook / Instagram buyer message pings, a burst rings once in 2 minutes) and `20270107a` (Find me WhatsApp number on the request). New functions checked: rights as planned (helpers closed to app users), number clean-up gives the right result, security check shows nothing new. Not tried with a real buyer message or a real request.

## 25 Dec 2026

- Car videos for sellers (CAR-VIDEO, owner: "some users want to post videos of their cars", "let's build it"). The sell form takes one clip, the phone shrinks it (first 60 s, about 720p) and uploads it straight to Cloudflare R2 with a 10-minute signed link from the new edge function `car-video-upload`; the car's existing `video_url` keeps the link, so no migration. The car page plays it; old YouTube / TikTok / Instagram links still work. The seller post sheet can post the clip instead of the photos (`zernio-seller` `media: "video"`; Instagram makes it a Reel). Until the bucket and secrets exist the form only previews the shrunk clip and saves nothing. `car-video-upload` and `zernio-seller` NOT deployed. Setup and limits: `docs/CAR_VIDEO.md`. Checked by a signing test against AWS's published example, lint and a build, not on a phone or with a real post. (into staging)
- Classic Live monthly figure no longer goes under the QR (LIVE-QR-RM, owner: "the RM is hidden behind a QR code", Lite and Premium). The big monthly is sized to the room beside the QR from its digit count, RM and /bulan shrink with it, and /bulan wraps under on very large phone text. Checked in screenshots at 320, 360 and 412 px phones and desktop, 3 to 5 digit amounts. (staging)
- Instagram / Facebook comment DMs that fail now say why (SEND-FAIL, owner: "Can't send message from the app", staging and drevo.my). A comment allows one DM, and Drevo's own comment-to-DM auto reply (keyword `harga` and others) can use it first. Zernio then refuses the seller's DM, but it puts that flag under `details`, and `sendError` only read the top level, so the seller saw the generic "not sent" and the box stayed open. `sendError` now reads `details` and Meta's `platformError` subcodes: spent DM, Instagram's non-follower refusal (new message `socialChat.err.not_follower`), 7 days passed, refused. A spent or refused comment DM closes the box. The function log now keeps the error codes (never the text). `zernio-seller` NOT deployed, so the fix waits for it; the app part is only the new message. Checked by tests, not with a real comment. (into staging)
- Drevo chat ticks and alerts (SEEN-TICKS, owner: "just like WhatsApp", "no blue tick whatsoever", "chat notifications also go into the assistant"). A sent message, text, photo or voice, now shows in its final colour at once with a small clock, then one tick when it is in, two ticks when delivered, two blue ticks when seen (Drevo and Facebook / Instagram chats). Facebook / Instagram chats now read Meta's delivered and seen times from Zernio, and opening one tells Meta the buyer may see "Seen" (new `zernio-seller` action `inbox_read`). Facebook / Instagram alerts land in the Assistant's "Needs you" and open the chat itself; opening the chat clears them. Migration `20270106a_social_ping_every_message.sql` written, NOT applied: every buyer message pings (a burst rings once in 2 minutes) instead of once per 12 hours. `zernio-seller` NOT deployed, so the seen part waits for it. Checked by tests and reading the code, not with a real message. (into staging)
- Find me: buyers turn on notifications before a request posts (FINDME-ALERTS, owner: if a buyer cannot be notified when a seller texts them, the request is "a waste of space"). Tapping Send on the review screen opens a pop-up: turn on notifications; if blocked, the steps to unblock; on iPhone outside the Home Screen app, the add-to-Home-Screen steps; inside an app's browser, open in Chrome or Safari. A buyer who still cannot turn them on can post with a WhatsApp number instead, shown only to the buyer and to sellers who answer (request page and the chat's pinned card). No way to post with neither. Migration `20270107a_find_me_alerts_gate.sql` written, NOT applied: until it is, the WhatsApp choice says it is not ready and only notifications can post. Checked by tests and reading the code, not on a phone. (into staging)

## 24 Dec 2026

- Classic Live calculator redesigned from the owner's three screenshots (LIVE-CLASSIC-2, owner: "redo them, 1 to 1 in staging"): dark stage by default, light in Adjust > Look, raised chips, the monthly in its own panel with the Live QR as a white tile, the working as one table, phone and desktop stage layouts. Same maths and data as before; new Malay and English words in `liveCopy.js`. No database change. Checked on a local preview with sample data, not signed in. (into staging)
- Live QR: the words under it now ask viewers to scan for offer and rebate details (Malay and English) when the seller's page or this Live has an offer or rebate, and stay "scan me" otherwise. No database change. (#812, into staging)
- Yesterday's builds made to fail safely (HARDEN, owner: "check for their weakest spot and breaking point, and then reinforce them"). A crash in a tab, the chat, one message, a Pro dashboard card, the Live extras, the post sheet or a pop-up now stays in that part instead of replacing the whole page (`SectionBoundary.jsx`). The 15-minute auto-post run no longer stops for everyone when one seller or one car throws (`zernio-seller/sweep.ts`, new test `npm run test:sweep`). The daily check's failed server calls were the scheduler giving up after 5 seconds while the function still finished; fix written as migration `20270105a_cron_timeouts.sql`, NOT applied. `zernio-seller` NOT deployed. Rollback and backup notes: `docs/HANDOVER.md` 6a. Checked by tests and reading the code, not clicked through signed in. (PR into staging, branch `fix/harden-23dec`)
- Released to drevo.my, about 2:50 AM (owner: "Release with voice messages"): release #809 carries #803 to #808, which is the new voice message player, the home page fitting any window width, the BYD Seal hero and the bigger brand card cars. No database migration, no function deploy. CI passed; home page checked on drevo.my at 824px wide. The voice player was not tried signed in. Main merged back into staging.
- Cars made bigger on the home brand cards (owner: "The car images are too small"). The photos have different empty margins, so each home card now measures the car inside its photo (`seeThroughBox`, already used by the seller page) and draws only that; the car rows are also a little taller. `/deals` is unchanged. (PR into staging, branch `fix/brand-car-size`)
- Marketplace home hero car changed to the BYD Seal (owner: "Replace the hero image with the byd seal"). New image `public/home/seal-hero.webp` (blue cut-out on the same light floor, composed to sit where the old car sat, so the sizing rules did not change). The hero image is a file in the repo, not a database setting. (PR into staging, branch `feat/hero-byd-seal`)
- Follow-up to the sizing fix (MARKET-SIZING), seen on the staging screen check: between 900px and 1280px the brand card car covered the model count, as it already did on drevo.my. The car now has its own line at those widths. CSS only. (PR into staging, branch `fix/brand-card-overlap`)
- Marketplace home fitted to small windows and tablets (MARKET-SIZING, owner: "the car image is too close to the title", "the brand strip is one long line when the page is small"). From 600px wide the hero is two columns with the car centred beside the headline (the old layout stopped scaling at 520px and pushed it left), the search card and sections use the same fluid sizes, brand cards wrap into a grid instead of one sideways line, quick filters and popular models wrap, and the car list shows three across instead of two. CSS and one wrapper element; no database or function change. Checked by reading the code and font measurements before merge; screen check on staging follows. (PR into staging, branch `fix/marketplace-responsive`)
- Voice messages given a WhatsApp-style player (CHAT-VOICE, owner: "needs some type of graph like Whatsapp"), both sides, Drevo and Facebook / Instagram chats: play button, sound bars you can tap or drag, time; recording shows live bars. One shared player, `chat/VoicePlayer.jsx`. No database, function or security-header change. Facebook / Instagram recordings from Meta's links draw stand-in bars, not the real sound, and still play. Checked in a test harness at phone width on made-up sounds, not in the full app or on a real phone. (PR into staging, branch `feat/voice-waveform`; not on drevo.my)
- One seller page switched to the Showroom top, the dark theme and turquoise (owner's ask), about 12:10 AM. That seller's saved page settings only, in the live database: no code, no migration, no release. Old values backed up first. Checked on drevo.my at phone width. *(not in git)*
- Two small database fixes (REPO-CHECK, fixes 19 and 20; owner: "Run 19 and 20"), about midnight, inside the database window, nobody live. Migration `20270104a_chat_credit_and_alert_rule.sql` applied: a chat started from a seller's own link is credited to that seller, as WhatsApp, booking and enquiry already were; staff alerts keep one team rule instead of two overlapping ones. Tried on a throwaway local database first. No website release needed, `useChat.js` already sent the link. Not tried with a real chat. (PR into staging, branch `fix/chat-credit`)

## 23 Dec 2026
- Voice and photo sending switched on (owner: "Do it now", about 11 PM, outside the usual database window). Migration `20270103a_chat_voice.sql` applied; `zernio-seller` deployed (version 9, built from `main` at release #798 by importing that exact commit, so the dashboard shows a one-line file); voice messages in Drevo's own chat released to drevo.my. Not tried with a real message on a phone.
- Voice messages in Drevo's own chat, both sides (CHAT-VOICE, owner: "I would want my in app message to have that functions too"). Migration `20270103a_chat_voice.sql` written and tried on a throwaway local database, NOT applied; no mic button until it is. No function deploy. Privacy text now names photos and voice messages. Screens checked on sample data, not on a real phone. (PR into staging, branch `feat/chat-voice`)
- Release to drevo.my (owner: "Release, and the dealer sign up and pro salesmen also"), about 10:30 PM, outside the usual window, nobody live: everything on staging. That is the two groups of fixes (REPO-CHECK, #788 and #789), the Team page and server message code (#790, #796), the white dealer sign-up (#795) and the chat fixes (#797). No database change. No edge function deployed with it: `zernio-seller` still runs without photo and voice sending, so those two buttons stay hidden, and `ai-proxy` / `chat-assist` stay as they were. Seller Pro still says "Akan datang".
- Chat fixes after the owner's test (CHAT-QUIET, OMNICHAT). The open chat no longer pops an alert for its own messages; Facebook / Instagram chats can send a photo or a voice message and show the buyer's; Chat is in the Lite menu on a computer. No database change. Needs a deploy of `zernio-seller` before the two new buttons appear. Privacy text: one sentence on where a sent photo or voice file passes. Checked on sample data, not with a real message. (PR into staging, branch `fix/omnichat-followups`)
- Server functions deployed to the live project (REPO-CHECK, owner: "Switch them on"), about 8 PM, outside the usual window: `appointment-reminder`, `telegram-notify`, `telegram-enquiry-notify`, `zernio-seller` (code merged in the third group below), and `invites`, `create-salesman`, `send-document`, `send-signup-reminder` (this change). Comment lines left out; each live copy was compared with the repo first, JWT settings unchanged. No database change, no release of the website.
  - Staff accounts: a dealership can add staff once it is approved; new staff always set their own password from the email, and if that email cannot be sent the account is not kept. The Team page says so when the dealership is not approved yet.
  - Names and typed values in emails are written as plain text (`_shared/emailText.ts`, one helper for all four). The sign-up reminder's link now goes to drevo.my.
  - NOT deployed: `ai-proxy`, `chat-assist`, `notify-price-alerts`. (PR into staging, branch `fix/team-accounts`)
- Dealer sign-up finished off and restyled (DEALER-SIGNUP, owner hit two errors while testing). Both errors were already fixed on staging and not yet live. On top of that: the sign-up screens and the activation screen are now white like the dealer dashboard, explanations sit behind a small "i", "Check your email" shows only that (resend behind a "?"), sending the application ends on a screen with a WhatsApp button, every step has a "Stuck?" WhatsApp link, a dealer not yet approved sees "WhatsApp to activate" on the dashboard, and a new Google sign-in is no longer greeted as an unfinished sign-up. No database change. (PR into staging, branch `fix/dealer-signup`)
- Release to drevo.my (owner: "Release it"), about 7:45 PM, outside the usual window: only the faster Facebook / Instagram chat below (CHAT-INSTANT). No database or edge-function change.
- Facebook / Instagram chat made instant (CHAT-INSTANT, owner reported a delay): a sent message shows at once, a buyer's message appears within seconds, and the photo button, which did nothing in these chats, is gone. Screen code only: no database change, no function deploy. Checked on sample data. (#791)
- Release to drevo.my (owner: "Release home page fix"), about 7 PM, outside the usual window: only the home page fix below. No database or edge-function change; nothing else from staging went with it.
- Home page that never opened for some visitors (REPO-CHECK): two separate lists decided who is a search-engine or preview robot. Anyone on the first list and not the second was sent back and forth for ever on `/` ("redirected you too many times"): our own test browser, and by its browser name probably links opened inside Telegram on Android. Both now use one list, `src/config/crawlers.js`; new test `npm run test:crawlers`. This, not the slow-connection reload, is what the test browser hit. No database or edge-function change. (PR into staging, branch `fix/home-page-loop`)
- Third group of the same check (REPO-CHECK), server messages. Code only at the time; all but `ai-proxy` and `chat-assist` deployed the same evening, see the entry above.
- Price alerts (REPO-CHECK): `notify-price-alerts` looked back 35 minutes while its job runs every 3 hours, so most new cars were never emailed. It now covers the whole gap and never sends a car twice. **Not deployed, and the job is still switched off**: it emails real buyers, so it waits for the owner's yes. (branch `fix/price-alert-window`)
- Third group of the same check (REPO-CHECK), server messages. Code only: **no edge function deployed yet**, so nothing changes on staging or drevo.my until the owner says yes.
  - `appointment-reminder`: viewing times in Malaysia's time (they showed 8 hours early). `telegram-enquiry-notify` and `telegram-notify`: names and messages go out as plain text, so a `_` or `*` no longer stops the alert; the WhatsApp link no longer repeats the 60.
  - `zernio-seller` (sweep): a sold car's post is looked for in all recent posts, not only the newest 20.
  - `ai-proxy`, `chat-assist`: moved off a retired model; `chat-assist` reads the newest messages of a long chat, not the oldest.
  - Team page: the owner no longer types a starting password for new staff; everyone gets an email to set their own, as salesmen already did. (PR into staging, branch `fix/server-messages`)
- Broken buttons and wrong numbers, first group (REPO-CHECK, owner: "make a plan for each bugs, fix the lightest one first"). No database change, no server function change:
  - "Upgrade to Premium" in the locked AI box opened a page that does not exist; it now opens /plans. "View" on a car in the dealer admin screen now opens /showroom/<car>.
  - Incoming leads (new panel for salesmen under a dealer) asked for a column that does not exist and always showed an error; it loads now. The top-cars picker and the model names in Premium page settings had the same fault.
  - Dealer sign-up: the last step saved two answers (type of dealership, fleet size) the database has no place for, so it always failed. The two questions are gone. Signing up by email now shows "Check your email" with a resend button, as seller sign-up does; before, it moved on to a step that could not save until the email was confirmed.
  - Accountant screen: car costs and service costs load again (profit read too high without them), each month uses its own dates (Malaysia's 1st was read as the last day of the month before), the AI chat's expenses no longer fail in a 30-day month, and ticks on the month-close list are saved.
  - The app reloads itself at most twice in 10 minutes when a page file will not load (`claimAutoReload`, `src/utils/chunkReload.js`), then shows the error screen. Before, a slow connection could reload it forever.
  - New tests `npm run test:chunkreload` and `npm run test:myday`. Libraries not installed, so no local build; the Vercel staging build is the check. (#788 into staging, branch `fix/broken-buttons-1`)
- Second group of the same check (REPO-CHECK). No database change, no server function change:
  - Buyer agreement (BUYER-CONSENT): every way a buyer signs up now ends with an agreement on record. The chat / save sign-in box saves the line it already shows; anyone who comes in through One Tap or Google on /login, and buyers from before, is asked once in a small box on the buyer pages ("I agree" or log out).
  - Google One Tap and the other buyer sign-ins no longer turn a half-finished seller sign-up into a buyer account. "I'm just here to buy" on /plans still does, because the person says so.
  - AI buttons that could not work are hidden while `AI_FEATURES_ENABLED` is off: AI import (Add a car), the accountant's AI summary and advisor, the AI tool in Drevo Studio, "What to do today" in the older linked panel. `lib/aiGuard.js` moves off a retired model, and Studio's AI answer is no longer sent in a form the page could not read. The same model change in the edge functions is still to do.
  - Bookings from the car page and the seller page now carry the same proof-of-human check as enquiries.
  - The buyer sign-up page promised alerts when a saved car gets cheaper, which was never built; it now says chats stay in one place, which is true.
  - New test `npm run test:sellerstub`. Libraries not installed, so not built or rendered locally. (PR into staging, branch `fix/broken-buttons-2`)
- Release to drevo.my (owner: "Release it"), about 6 PM, outside the usual window, nobody live: buyer sign-in and sign-up made easy to find, and Google One Tap on the car list and car pages. Nothing else from staging went with it. No database change.
- Google One Tap on the car list and car pages (BUYER-ENTRY, owner's ask): it was on the home page only. Now mounted once in `App.jsx` for home, car list and car pages; leaving those pages or opening the chat/save sign-in box closes it without starting the 24h pause; if it has to fall back to the full Google redirect, the visitor returns to the car they were on. Its messages are Malay first. It cannot run on staging (Google allows drevo.my and the old domain only), so it is untested until released. It does not record the PDPA consent tick (owner was told). No database change. (PR into staging, branch `onetap-car-pages`)
- Buyer sign-up made easy to find (BUYER-ENTRY, owner's ask): on phones, signed out, a "Log Masuk" button now shows in the marketplace header (it was only inside the menu); /login opens with a "Daftar sebagai pembeli" card above the form and ends with a full-width seller button (both were one small line at the bottom); the phone menu has the buyer button too. /login, the buyer page and the chat/save sign-in box are Malay first. On the buyer page, tapping Google before ticking consent now says to tick the box (the button did nothing), and Instagram, Facebook and TikTok browsers get a message where Google used to show its error page. No database change. Libraries not installed, so no local build; the Vercel staging build is the check. (PR into staging, branch `buyer-signup-entry`)
- Release to drevo.my (owner: "push to prod. I will test everything, apply all migrations"), about 3 PM on the owner's word, outside the usual window, nobody live: the Seller Pro dashboard, colours and menu, the phone menu animation, post views and likes, Inbox to Leads, Reply inside Drevo, comment-to-DM screens, the Seller Pro plan card, the library fix, the update screen (#683) and the ad rebuild (#684). Not in it: the article links PR, #704 and the running plates PR. Database: `20261231a_social_inbox`, `20270101a_omnichat`, `20270102a_seller_pro_traffic` applied just before; function bodies match the repo, no anon access, RLS on `social_leads`, the security advisor shows nothing about the new objects. Edge functions `zernio-webhook` (no JWT check, signature only) and `zernio-seller` deployed, comment lines left out; both answer and refuse an unsigned or signed-out call. Still to do (owner, in Zernio): tick the three inbox events on the webhook, then test a real message.
- Phone side menus now animate when they open (MENU-ANIM, owner's ask): the panel slides in, the backdrop fades and the rows arrive one after another, on the seller panel (Premium and Pro) and the dealer dashboard. Lite's own panel uses a bottom bar, so it has no side menu.
- Seller Pro colours and menu (PRO-DASH, owner's ask after seeing the dashboard): every Pro tab now uses the warm dashboard colours and Pro has the narrow icon menu from his reference. Done with CSS variables that keep the old values for everyone else. Not yet seen on a real screen. (PR into staging)
- Seller Pro dashboard built (PRO-DASH; owner approved the mockup made from his reference): Pro sellers get their own Dashboard tab with a total-visits chart, a looping stack of popular cars, this week's follow-ups, visits by platform and a Live calculator card. Premium is unchanged. Migration `20270102a_seller_pro_traffic` written, not applied. Not yet seen on a real screen. (PR into staging)
- Post designs named the wrong seller: a seller's own car has no `salesman_slug`, so the pictures were signed "Drevo" with no page link. `api/_cards/post.js` now finds the seller from the car's owner. Also checked the "auto-post did not reach Zernio" report: it was sent on the next 15-minute run; nothing was broken there. No database or edge-function change. (PR into staging, branch `fix/post-design-seller-name`)
- Library security warnings (owner: "Fix the weakness"): website: `es-toolkit` 1.45.1 -> 1.54.0 (comes with the chart library; the only one that ships to browsers), and `overrides` for `plist` 5 and `glob` 14 in build tools. Ad video tool: Remotion 4.0.540 -> 4.0.551, `vite` 7.3.8 (the one critical, a development server issue), `i18next` 24 -> 26.7.2, plus small patch updates. `npm audit` on both lockfiles now reports 0; the server functions' libraries had no listed warning. Merged into staging on the owner's word ("merge everything on staging") with the Vercel preview as the build check; lint, unit tests and a test ad render NOT run. No database change, nothing released. (#772 into staging, branch `fix/library-weaknesses`)
- Post views and likes built (POST-STATS, owner: "build all"): Salesman Premium > Analytics > Listings gets one card, for Seller Pro only, with views and likes per network and per car post of the last 30 days, read live from Zernio (included with each connected account, no extra fee per Zernio's price list). The sign-in now also asks for statistics permission, so accounts already connected must allow it once. No database change. `zernio-seller` NOT deployed, not tried against Zernio, screen not rendered (project libraries not installed). Merged into staging on the owner's word, for testing; the card stays hidden until the function is deployed. (#778, branch `feat/seller-post-stats`)
- Reply inside Drevo built (OMNICHAT, owner: "let's work for the leads, OmniChat"): Facebook and Instagram buyers who are leads show in Salesman Premium's Chat tab and can be answered there, with Meta's 24-hour and 7-day limits checked on the server. On the owner's review it has no screen of its own: the chat opens in the existing chat screen, from the Chat tab or the lead's usual Chat button, and long explanations are behind a small "i" circle (new owner rule, 23 Dec). Privacy wording updated. Stacked on the Inbox to Leads branch; migration `20270101a` written and tested on a local database, not applied; nothing deployed. Facebook and Instagram logos in their own colours (`social/NetworkLogo.jsx`, glyphs from simple-icons, CC0) mark these chats and leads in the chat list, chat header, lead card and lead drawer (owner request).
- Owner approved the screens ("build it all in"): Inbox to Leads (#775) and Reply inside Drevo (#777) merged into staging. Checked with a sample backend that lacks the new table: no social rows in Chat and no Chat button on social leads. Migrations not applied, functions not deployed, no release. Go-live order is in `docs/HANDOVER.md`.
- Premium yearly line corrected (owner: "Fix it"): the Premium card on /plans and /for-salesmen (and the plan picker), EN and BM, overstated what paying yearly saves. It now shows the real saving, worked out from the plan config so it follows any price change. No database change. (PR into staging, branch `fix/premium-yearly-saving`)
- Inbox to Leads built (SOCIAL-INBOX, owner's four picks): comments and DMs with buying words on a seller's Facebook Page or Instagram become leads, the seller answers in those apps, unanswered ones are deleted after 90 days. Switch off by default. Privacy and DPA lines added. Stacked on the comment-to-DM branch; migration `20261231a` written and tested on a local database, not applied; nothing deployed.
- Comment-to-DM switched on (owner: "run it now"): #773 merged into staging, migration `20261230a_seller_comment_dm` applied about 10:25 AM (outside the window on the owner's word, nobody live) and `zernio-seller` v6 deployed, checked file by file against staging. Checked after: RLS on the new table, no anon access, the security advisor shows nothing new in kind, the sweep answers. Not yet tried with a real comment. The server change also serves drevo.my; the switch screen is on staging until the next release.
- Comment-to-DM for seller car posts built (COMMENT-DM, owner's handoff): a comment with HARGA, LOAN, MINAT or INFO on a seller's Facebook or Instagram car post gets the car link by DM and a reply under it, with a seller switch in Settings > Social media (on by default). Sold or unavailable cars stop replying. The Facebook / Instagram sign-in now also asks for comment and message permission, so accounts already connected must allow it once. Privacy Policy and DPA wording updated to match (for the owner to review). Migration `20261230a_seller_comment_dm.sql` written and tested on a local Postgres copy, NOT applied; `zernio-seller` NOT deployed; not yet tried against Zernio. (PR into staging, branch `feat/seller-comment-dm`)
- Seller Pro plan (owner): one fixed monthly price with no founding step, and the three social accounts a seller can connect are all included. The paid extra account is gone from the /plans card, the console payment row and the account-limit message, because there is no fourth network to connect. Still shown as coming soon. No database change and no deploy needed; on a branch with a PR into staging.
- Release to drevo.my (owner: "Release it"): only the post-picture seller name fix (#771), from a release branch off `main`. Nothing else on staging is in it.
- Release to drevo.my (#769, about 3:53 AM, owner: "push everything to prod"): everything on staging since #754. That is the Lite full Live (one a month, asked first), Live Quote saving the viewer to Leads, the Live calculator and Live QR, the Showroom photo frame, and the seller social posting work (own Facebook Page / Instagram / TikTok, automatic posting, reconnect alerts, Seller Pro shown as "Akan datang", Story option, saved post designs, progress bar). Checked first: every migration in the range was already in the live database, and the deployed edge functions that changed matched the repo. After: drevo.my built, no runtime errors, the post pictures with designs draw on production. Left out on purpose: the article source links PR (two facts to correct), the update-screen fix, the ad rebuild and the work-log PR.
- Merging the release PR straight from `staging` deleted the `staging` branch (the repo deletes a PR's branch after merge) and moved the four open PRs aimed at it to `main`. `staging` was recreated from `main` and the four PRs pointed back at it. Next time, release from a `temp/release-...` branch, as before.
- Posting progress bar (owner: "a status bar, just like how Instagram does it, by percentage"): in the "Post to my socials" sheet, "Posting..." is now a bar with a percentage. 0 to 70% runs on a timer while the post is sent (the server gives no progress of its own), then each network that finishes fills its share up to 100%. Square ends, no pill.
- Saved post design (POST-DESIGN; owner after five rounds of mockups: "good enough, make an option for these styles also"): Settings > Social media gets a "Reka bentuk siaran" card. A seller picks one look for a normal post (Asal, 5 white designs Galeri / Spesifikasi / Harga / Pameran / Pandu, or the app's Showroom poster) and one for a Story (Asal, the 5 white designs, or the Story / Card posters). Every post after that, by hand or automatic, uses it. White designs post every photo: slide 1 is one photo with the details, then two photos a slide (owner: "max at 2 images per slide"). The app's posters are now also drawn on the server with the same code (`@napi-rs/canvas`), without the phone number. #767 merged into staging on the owner's word ("Run it now", 2:49 AM); migration `20261229a_post_design` (two columns + `set_seller_post_design`) applied about 2:52 AM; `zernio-seller` v4 deployed and checked against the repo. Every seller stays on the original look until they pick. Real posts read their pictures from drevo.my, so the new designs show in posts only after the next release to drevo.my.
- Migration `20261227c_live_qr_channel` applied about 12:20 AM on the owner's word ("Run it tonight"), nobody live: the console's per-seller traffic report now counts Live QR visits as "shared". Checked after: one version of `platform_traffic_by_seller`, signed-in only (not anon), the security advisor shows only its usual notice for superadmin-guarded functions.

## 22 Dec 2026
- Source links in articles (SEO-SOURCES, owner picked "Source links in articles" from the AI SEO checklist review): 13 articles now end with a "Sumber" list linking the official pages behind their facts (Bank Negara Malaysia on the Hire-Purchase (Amendment) Act 2026, PUSPAKOM inspection fees, JPJ ownership transfer guide, JPJ EV road tax circular, Toyota Malaysia model and price pages, the Personal Data Protection Act page; the EV sales figure links the paultan.org report of MAA data). Each link was opened before it was added. 9 articles whose first line already answered the question now label it "Jawapan ringkas:", like the 5 that had it; 4 others already open with a summary box or "Short answer". Article words otherwise unchanged; `dateModified` set to 22 Dec on the 17 articles touched. New component `src/components/articles/ArticleSources.jsx` with a crawler stand-in in `tools/generate-article-pages.mjs`, so the links reach `api/og.js` too. White, links in red text, no tint, no pill, no badge. No database change. (PR into staging, branch `seo/article-sources`)
- SELLER-SOCIAL released to staging on the owner's word ("Run it now", 22:48, before the usual window): #764, #765 and #766 merged into staging; migrations `20261228a_seller_autopost` (the #766 version, with the Story values) and `20261228b_pro_plan` applied; edge functions `zernio-seller` (with the sweep) and `zernio-webhook` (no JWT check, signature only) deployed. Checked: RLS on the three new tables, no anon access to the new functions, cron `seller-social-sweep` on the quarter hours, the sweep answers the cron key and refuses an anon key. Not yet done: the Zernio webhook endpoint and its signing secret (owner, in the Zernio dashboard); the Story photo and the Malay line on photos need `api/_cards/post.js` on drevo.my, so until the next release they render as the feed cover. *(deploy and migration runs not in git)*
- Normal post, Story or both (SELLER-SOCIAL; owner: "keep both an option"): on Facebook and Instagram a seller can now pick a normal post, a Story, or both, by hand in the post sheet and in "Siar automatik". A Story is one tall 1080x1920 photo with the car's name, price, specs and a "cari di drevo.my" line printed on it, because a Story shows no caption and Zernio cannot add a link sticker; it disappears after 24 hours. TikTok has no Story. The photo maker (`api/_cards/post.js`) gains `story=1` and `lang=ms`, and the condition is now plain text in the specs line instead of a pill. Sellers' own posts print the Malay line. Migration `20261228a` (still NOT applied) accepts `facebook_story` and `instagram_story`. Built on #765. (#766 into staging, branch `zernio-seller-story`)
- Testing: edge functions `zernio-seller`, `zernio-post` and `zernio-marketing` deployed from #763 on the owner's word (no database change); #763 merged into staging. *(deploy not in git)*
- The Pro plan, step 3 of 3 (SELLER-SOCIAL; owner: "the pro account, mainly for recon and used car sales", Pro = auto-posting plus per-car platform views): posting to a seller's own socials is now open to a seller with Pro paid up (plus superadmins and the pilot secret for testing), and each seller connects only as many social accounts as their plan pays for (2 included). In Salesman Premium the car pop-up shows which platform brought that car's views, with a one-line verdict. Console > Accounts gets "Log Pro payment" (months, accounts, amount), which also moves Premium forward the same months, and "Remove Pro". The /plans Pro card now reads: for recon and used sellers, founding price for the first 20 then a higher price, 2 social accounts included with extra accounts paid monthly; it stays "Coming soon" until one setting is switched on. Migration `20261228b_pro_plan.sql` (moved from the parked `pro_tier.sql`, with an accounts count and an amount total) written and tested on a local Postgres copy, NOT applied: waits for the owner's word and the 00:00-09:00 window. No payment is taken in the app. (#765 into staging, branch `zernio-pro-plan`, built on #764)
- Sellers' cars post themselves, step 2 of 3 (SELLER-SOCIAL, part of the Pro plan for recon and used sellers; owner: "build it that way", no weekly offer post): Settings > Social media gets a "Siar automatik" card (on/off, Facebook Page and Instagram; TikTok sends an alert to post by hand, because TikTok needs approval on every post; when a car goes live and when its price goes down). A sold car's Facebook posts come down. A dropped login sends one "Sambung semula" alert a day, from the 15-minute run and at once from a signed Zernio webhook (new edge function `zernio-webhook`). Hand and automatic posts share one set of rules (`zernio-seller/publish.ts`). Migration `20261228a_seller_autopost.sql` (two tables with RLS, one write function, a trigger on `car_listings`, cron `seller-social-sweep` on the quarter hours) written and tested on a local Postgres copy, NOT applied: waits for the owner's word and the 00:00-09:00 window. Edge functions not deployed. (#764 into staging, branch `zernio-seller-autopost`, built on #763)
- Sellers post to their own social accounts, step 1 of 3 (SELLER-SOCIAL): in Salesman Premium, Settings > Social media lets a seller connect their own Facebook Page, Instagram (business or creator) and TikTok through Zernio's hosted sign-in (Drevo's name on its welcome screen; the seller logs in on the platform's own page and Drevo never sees a password), reconnect a dropped login, disconnect, and see their posts of the last 30 days (Facebook ones can be taken down). Listings > ··· > Post to my socials posts one live car by hand to the connected accounts: Malay or English text by the panel's language, editable, up to 8 watermarked photos, the Facebook link carries `?src=facebook&ref=<slug>`; TikTok asks who can see it, comments and consent on every post. New edge function `zernio-seller` (one Zernio profile per seller; every account and post re-checked against that profile), shared helpers `supabase/functions/_shared/zernio.ts`, caption file gains a Malay link line (`lang`) and a `src` on `carLink` (`npm run test:postcaption`). Safety fix in the same PR: Drevo's own `zernio-post` and `zernio-marketing` now read only Drevo's own Zernio profile, so a console post can never land on a seller's Page. Open only to superadmins and the `ZERNIO_SELLER_PILOT_IDS` secret until the Pro plan (step 3). Privacy and DPA lines added for sellers' own connected accounts. No migration. The three edge functions are NOT deployed: they wait for the owner's word. Lint and build pass; screenshots could not be made in this session (no browser available). (#763 into staging, branch `zernio-seller-connect`)
- Showroom takes ordinary car photos, and every new Premium page starts on the Showroom (PHOTO-FRAME, owner picked the mockup: "make the frame uniform then, all images same size, make it 80% fit the section, don't add borders, round the corners a bit", then "use that for all new user account layout"). (1) A car with no cut-out photo now shows in the Showroom hero and the Business card ring as its first photo, whole, in one uniform frame: 4:3, 80% of the stage width (at most 520 px on desktop), corners rounded, no border, no reflection, no shadow. A car with a cut-out still shows the cut-out, drawn as before. Before, a seller with only ordinary photos got no Showroom at all (the page fell back to the Big photo). On desktop the frame sits under the model name (a photo over the name hid it); on a phone a list that mixes photos and cut-outs keeps the bar and price in one place for every car. (2) Every NEW Premium page starts on the Showroom (`startSiteFor` in `src/utils/pageSite.js`, and its copy in the `create-salesman` edge function); before, only brand advisors did and everyone else started on the Recon style. Existing pages keep their look (the start look is stamped only when nothing is saved). This also changes the Business card ring on existing pages that use it: a car with only ordinary photos now joins the ring. Files: `src/components/agent/site/CarRing.jsx` (`useRingCars`, `FULL_BOX`), `ShowroomHero.jsx`, `src/utils/pageSite.js`, `src/lib/startLook.js`, `supabase/functions/create-salesman/index.ts`, test `npm run test:pagesite`. No migration. The `create-salesman` edge function was deployed to the live project on 22 Dec about 9:55 PM on the owner's word ("Deploy it"), version 39; it also carries the 11 Dec start look, which had not been deployed before. (#762 into staging, branch `feat/showroom-photo-frame`)
- Lite full Live is asked first (LITE-FULL-LIVE v2, owner after testing: "always ask if they want to try it first", under 5 minutes stays usable): before a Lite seller's Live opens, their own page asks whether to use this month's free full Live ("Guna Live penuh" / "Live biasa"). Only a Live they say yes to becomes full, and it counts as used only after 5 minutes (was 3, and before any Live of 3+ minutes counted even without a yes). While it is on, a toast says so at the start and Adjust carries a line; the Live report says whether it was used or is still there. A refresh or rejoin within 10 minutes stays full with no second question. The seller's line moved from over the profile photo (cut off) to under the WhatsApp button. Migration `20261227d_lite_full_live_ask.sql` (new column `live_sessions.full_live`, `claim_full_live()`, grace 5 minutes, `my_plan_allowances()` counts only Lives marked full) written and tested on a local Postgres copy, applied about 9:52 PM on the owner's word ("Merge and run now"), nobody live; checked after that anon cannot run `claim_full_live` and a Lite account is offered its full Live with none used. (#761 into staging, branch `feat/lite-full-live-ask`)
- Live QR on by default (owner: "Keep it on, and make the animation start every 2 minutes"): the QR now shows from the start of every Live (`LIVE_QR_DEFAULT_ON`), the top-bar button still hides it for that Live, and the scanner pop-up plays again every 2 minutes as well as on each new car (`LIVE_QR_REPLAY_MS`). No database change. (PR into staging, branch `feat/live-qr-on-replay`)
- New Live calculator layout and Live QR (LIVE-QR, owner picked the mockup "QR + bars left: full" and scanner pop-up 2): on a phone the Cars card now shows the car photo large across the top (about 2.2x wider for a cut-out), then the monthly, tenures, deposit chips and the working across the card. No tint on the card: tenure tiles, totals, offer and NCD row are white with grey borders, the picked tenure has the colour on its border, the rebate figure is black, the comment line and contact bar have square corners and the contact bar has no glow; on a phone the contact bar is one slim line. A new top-bar QR button shows a QR to the seller's own page beside the comment line and contact bar, with a scanner pop-up ("IMBAS SAYA!" / "SCAN ME!") that settles after about 4 seconds and plays again on each car. The QR is off when a Live starts (TikTok discourages QR codes on Live; one constant to change). Visits from it show as "Live QR" in the seller's Traffic by platform, Lite and Premium, with no DB change. Migration `20261227c_live_qr_channel.sql` (console per-seller report counts Live QR as "shared") written and tested on a local Postgres copy, NOT applied: waits for the owner's word and the 00:00-09:00 window. Test `npm run test:liveqr`. (PR into staging, branch `feat/live-calculator-qr`)
- One full Live a month on Lite (LITE-FULL-LIVE, owner picked "Full Live presenter" from three Lite ideas): a Lite seller's first Live of each calendar month (Malaysia time) opens the Budget tab, with its Viewer view, for that whole Live; every other Live stays the basic presenter. A Live that ends before 3 minutes does not count, and a refresh or rejoin within 10 minutes stays the same Live. Docs and the other Premium parts stay Premium. The seller reads how many are left beside the Live button on their own page, and after the full Live the Live report says it was the month's free one with a Premium link; nothing is shown on the stage. Malay and English text. White boxes, colour on borders only, no pill, no badge. Migration `20261227b_lite_full_live.sql` (adds keys to `my_plan_allowances()`, two number functions, no table change) written and tested on a local Postgres copy, applied 22 Dec about 3:35 PM on the owner's word ("Run now"), outside the window, with one other seller live (a read function only). Checked after: anon cannot run it, a Lite account gets the new keys. Test `npm run test:fulllive` (now part of `npm test`). (PR into staging, branch `feat/lite-full-live`)
- Lite Live quote saves the viewer to Leads (LITE-QUOTE-LEAD, owner: "it should save to leads once it's made", then picked "A Live quote"): when a Lite seller makes a quote from the Live presenter, the viewer is saved as a lead with the car and figures, the same way Premium's Save lead does it (one shared save in `LivePresenter.jsx`, `saveViewerLead`). The same viewer again in one Live updates their one lead. The viewer's name is now needed in the quote sheet, which says the viewer will be saved to Leads; if the lead save fails the quote still stands and the sheet says to add the lead by hand. The Live report lists those viewers, and its copy button copies the quote already made instead of making a second one (which would use a free quote). Lite still has no Save lead button. No database change. (PR into staging, branch `feat/lite-live-quote-lead`)
- Lite Live quote button (owner: "make it 5 minutes, and make the button visible, always"): a Lite seller presenting on their own page now has a quote button always on the Live presenter's bottom bar, a one-time hint after 5 minutes of Live, the report card after 5 minutes (was 10), and a one-time "New for Lite" card on the Lite dashboard. No database change. Lint, `npm test` and build passed.
- Release (about 3 AM, owner: "Apply all migration, push to prod"; nobody live): #750 (seller review card details), #751 (push and install gaps), #752 (lead alerts required for new sellers) and #753 (sellers with up to 4 brands) merged into staging, then all of staging went live on drevo.my, together with #749 (a taste of Premium on Lite). `npm test` now also runs `test:sellerbrands`. Migrations `20261226b_seller_review_details` and `20261227a_multi_brand_sellers` applied about 3:06 AM, nobody live; `20261226a_lite_allowances` had already run on 21 Dec. Checked after: the new review function runs for signed-in staff only (not anon), every seller's main brand is first in their brand list, `new_car_add_cards` is closed to anon, the Hyundai model pages now list advisors. Lint, `npm test` and build passed on the merged staging.

## 21 Dec 2026
- Seller review card shows every detail (REVIEW-DETAILS, owner: "display every info that is missing here because I cannot verify"): an opened card in the Superadmin review queue (New sellers, ID checks) now shows four groups under the ID photos: Who they are (sells as, brand, job title, showroom or company, location, profile photo, Google or email sign-in, email confirmed, and a warning when the phone or IC matches another account), Where they sell (mini page link, page name, WhatsApp, Instagram, TikTok, Facebook, website, years selling, areas, languages, bio), Activity (signed up, last sign-in, last active, cars listed, enquiries, leads, times gone live) and Plan and payments (status, Premium trial start, trial and plan end, payment status, payments recorded). Empty fields read "Not given" instead of disappearing. "Business" showed a salesman's page name (signup saves the page link there), so for salesmen it moved to "Page name"; "Submitted" now reads "ID submitted" with "Not yet". Salesman signup step 2 asks, optional, for the company or showroom they work with, kept private for the account check and never shown to buyers. No tint, no pill, no badge. Files: `src/components/platform/SellerReviewDetails.jsx` (new), `UserApprovalsTab.jsx`, `src/pages/SalesmanOnboarding.jsx`, Malay and English signup text. Migration `20261226b_seller_review_details.sql` (new column `profiles.showroom_name`, new superadmin-only `get_seller_review_extra()`) written, NOT applied: waits for the owner's word and the 00:00-09:00 window. Until then the card shows "Not available yet" on sign-in method, last sign-in, times gone live and showroom, and signup skips saving the showroom name without blocking. (PR into staging, branch `feat/review-card-seller-details`)
- Sellers with several brands (MULTI-BRAND, owner: "if a seller have 2 4 brands, just let every new car display their name"). Cause found: the "Advisors who sell it" list on a new-car model page matched only the one brand saved on the seller's profile, so a seller saved as one brand never showed on another brand's pages, even with a live card for that model (seen on a Hyundai model page with no advisor). Now a seller can sell up to 4 brands (`profiles.new_car_brands`, the old `new_car_brand` stays as the main brand, first in the list) and is listed on every model page of each brand, with their card for that model when they have one and a link to their page when not. Brands are set at signup (pick up to 4), in Settings > New cars (tap to add or take off, then pick which brand's models and prices to show) and in Add car > New (a new brand asks, then is added; nothing is replaced). Model cards can be made for any of the seller's brands; Find me new-car alerts reach every brand's sellers. Existing sellers keep their brand; the migration adds the brands of the model cards already live on their page (most cards first, at most 4). No tint, no pill: picked brands have a red border. Advisor hub pages still use the main brand only (later). Migration `20261227a_multi_brand_sellers.sql` written, NOT applied: waits for the owner's word and the 00:00-09:00 window. The app works before it runs (one brand, as today); adding a second brand only saves after it. Migration tested on a local Postgres copy of the functions; lint, `npm test` and build pass locally. (PR into staging, branch `multi-brand-sellers`)
- Lead alerts are now required before a new seller's dashboard (ALERTS-GATE, owner: "make notifications mandatory ... before they can get into their dashboard. Block everything and put a red button, just one."). The alerts screen at the end of signup and of the set-up page (`LeadAlertsStep`) no longer has a skip link: it stays open until the browser says yes and the device is saved, with one red button that does the right thing per device (turn on; check again after unblocking or after adding to the iPhone Home Screen; open in Chrome or copy the link inside an app's own browser). A new seller with no push device on any device also meets that screen over the dashboard (`src/components/onboarding/SellerAlertsGate.jsx`, mounted in `App.jsx`), because signup marks the account done before its last step and the iPhone home-screen app has its own login. Only accounts created from 22 Dec 2026 00:00 Malaysia time (`GATE_FROM` in `src/utils/alertsGate.js`); existing sellers are not touched. No trap on our side: a browser with no push at all, or our own save failing twice, lets the seller continue, and the dashboard asks again at the next sign-in. The Live pop-up keeps its old behaviour (closes at once, result as a toast). Screen restyled white with colour on borders only. Malay copy fixed ("tak", "dah", "Allow", and English "or"/"to" inside the Malay steps). Test `npm run test:alertsgate`. No migration. (PR into staging, branch `claude/mandatory-push-gate`, built on `claude/push-install-gaps`)
- Push and home-screen app gaps (PUSH-INSTALL-GAPS, owner: "6 of our new users haven't turned both on"). Checked first: the live manifest, service worker and device saving all work; the new sellers were stuck on their browsers. Three fixes, no migration. (1) Threads' own browser ("Barcelona") is now known as an app browser, so the alerts screen says to open drevo.my in Safari or Chrome and the install card no longer shows Safari steps that cannot work there. The two different in-app lists are now one, `src/utils/inAppBrowser.js`; Google sign-in keeps its old, narrower list (Threads sign-up with Google works, so it is not blocked). (2) iPhone Chrome gets the add-to-home-screen steps (Share button in Chrome's address bar), on the install card and the alerts screen; before, it got none, and an iPhone without the home-screen app cannot get push. The install card is now in Malay and English through i18n, and its icon box has a red border instead of a tint. (3) The alerts screen stamps what each seller saw and did (device, what it offered, tapped, allowed / blocked / no answer, skipped) on their own account, `starter_tasks.news_log.lead_alerts` (`src/utils/leadAlertsLog.js`), shown in Console > Marketplace > Pop-ups > Lead alerts. Also one casual Malay word fixed on the alerts screen ("tak" to "tidak"). (PR into staging, branch `claude/push-install-gaps`)
- A taste of Premium on Lite (LITE-TASTE, owner: make Lite sign-up easier and keep a reason to pay). Lite salesmen can now make a few quotes a calendar month (Malaysia time) from the lead drawer ("Sebut harga") and the chat + sheet, with a line saying how many are left; Live Quote is first introduced to a Lite seller on the Live report, only after a Live of more than 10 minutes (never on the stage). Find me: Premium salesmen get a head start on each new request before Lite can answer; Lite still gets the alert and sees the request, with the time it opens to them. Also made the plan rule readable: one DB function `_salesman_is_premium(id)` (RLS's `is_salesman_premium()` now calls it, same answer), notes on `profiles.plan` / `plan_expires_at`, an app helper `salesmanPlanState` with a test (`npm run test:plan`) and a full Lite vs Premium gate table in `docs/HANDOVER.md` 7a. No seller rows rewritten. Migration `20261226a_lite_allowances.sql` written and tested on a local Postgres copy of the functions, NOT applied: waits for the 00:00-09:00 window; until then the app shows nothing new. White / border-only look, no pill, no badge. (PR into staging, branch `lite-taste-of-premium`)
- Release #748 (evening): per-variant rebate rule (#744), the Console's Marketplace Overview tab (#745, migration `20261225a` already applied earlier today) and its dark look and phone fixes (#746, #747) went live on drevo.my. CI (lint, tests, build) passed on the release branch; nobody was live.
- Console > Marketplace > Overview, phone fix (owner: the trend chart in the top section was "floating out"): the tile trend lines now sit under the figure at the card's width instead of a fixed 84 px beside it, and the daily chart's end dot stays inside its card. Checked at 360 and 412 px wide: nothing draws outside a card, no sideways scroll. Look only, no migration. (PR into staging, branch `fix/marketplace-overview-spark`)
- Console > Marketplace > Overview in the console's dark look (owner: "make it dark theme just as the console"): solid dark cards with hairline borders, Bebas Neue headline figures, trend lines in the visitor and contact tiles, a red top edge on the contact tile, a pulsing dot for today on the daily chart. Still no tint, no pill, no badge. Look only, no migration. (PR into staging, branch `feat/marketplace-overview-dark`)
- One big rebate no longer shows on every variant (REBATE-PER-VARIANT, owner: "make sure this does not happen next time"): a large rebate meant for one variant had been saved as one rebate for the whole model, so the cheapest variant showed a price after rebate that no buyer could get. Two guards. (1) Saving: a same-for-all rebate above RM10,000 on a model with two or more priced variants now says on the "Semak semula" step that it will show on all N variants, and leads with "Tetapkan ikut varian" (back to the offer sheet with the switch off and every variant box empty), then "Ya, sama untuk semua varian", then Ubah. In the daily brand deals pop-up, "Tetapkan ikut varian" opens the offer sheet for that model with the gifts, line and last day carried over; on "same offer for all" the step explains how to set it per variant instead. (2) Showing: a same-for-all rebate above 30% of a variant's official price no longer gives a "Serendah RM Y" / "as low as" price on the seller page, car page, model page or /deals (the "Rebat sehingga RM X" line stays); a per-variant rebate always gives its own variant's price. The 30% line clears every same-for-all offer live today (highest 26%). Also fixed one casual Malay line in the offer sheet ("Biar kosong kalau varian tu" to "Biarkan kosong jika varian itu"). Rules in `src/utils/rebateCheck.js` and `src/utils/offerPrice.js` (`netAfter`, `SAME_FOR_ALL_MAX_SHARE`), tests in `npm run test:rebatecheck` (now part of `npm test`) and `npm run test:offerprice`. No migration. (PR into staging, branch `rebate-per-variant-guard`)
- Console > Marketplace > Overview (MKT-OVERVIEW, owner: "put it all in one tab"): one tab for every marketplace number, replacing Funnel, Traffic and Volume. Fix list (Premium ending with live offers, Find me with no reply, Deals photo that does not load, a page gone quiet), visitors and what they did, every page with its sources, share links counted per post (`?c=` tag), sellers reached from Drevo, search and cars, stock. Dealer dashboard look, white with colour on borders only, no pill, no badge, light motion. Tracking added for /deals, /find-me, /used-cars and every in-app page change, Deals offer taps, Find me requests and chats; Threads visits are now checked before Facebook and Instagram. Running plates tab link fixed (it opened Home). Merged to staging in #745. Migration `20261225a_marketplace_overview.sql` applied at about 4:20 PM on the owner's word ("Run it now"), outside the usual window; it adds three functions and changes no table. Checked after: the overview reads back for the superadmin, anon cannot run any of the three, the security advisor shows only the usual notice for superadmin-guarded functions. (Branch `feat/marketplace-overview`)
- Release #740 (about 2:10 PM): all of staging went live on drevo.my. That is the 20 and 21 Dec work (#705, #713 to #739: Find me facelift, one request per buyer, alerts to every active seller, Find me in the Assistant with the active icon, chat pinned answers, photos, + sheet and two-way card flows, loan check OTR, advisor hub pages, missing fields pop-up, Hyundai and Jetour logos, handover guide, buyer-waiting bubble once a day, header profile picture, offer price beside the list price, offer units and labels, link preview pictures, seller name under offers, model year choice), plus the Find me OTR fix (#741), the new offer label look (#742) and the rebate check above RM10,000 (#743). Migrations `20261224a_find_me_active` and `20261224d_find_me_keep_otr` applied at about 2:07 PM on the owner's word, outside the usual window, with one seller live (owner chose to go ahead). Checked after: `find_me_my_threads` exists for signed-in users only, `create_find_me_post` keeps the OTR budget. CI (lint, tests, build) passed on the release branch.
- Rebate check (REBATE-CONFIRM, owner: "a confirmation gate if it's higher than 10,000"): a rebate above RM10,000 no longer saves straight away. The seller first sees "Semak semula jumlah rebat ini" with the amount, the model's lowest official price (or the variant's own price for a per-variant rebate), the price after rebate and the share of the price, then picks Sahkan (save) or Ubah (back to the form). Covers every place a rebate is saved: the offer sheet (same for all and each variant) and the daily brand deals pop-up (one model and "same offer for all"). Plain card with a red border, no tint, no pill, no badge. Rule in `src/utils/rebateCheck.js` (`npm run test:rebatecheck`), step in `src/components/offers/RebateConfirm.jsx`. Client-side only, no migration. (PR into staging, branch `claude/rebate-confirm`)
- Offer label look (OFFER-LOOK, owner: "looks more exclusive and gets more urgency"): one component, `src/components/offers/OfferUrgency.jsx`, now draws the seller's offer label everywhere it shows (seller page price list and Promo board, car page, model page, /deals card and details). The label word is red capitals with its own icon (Stok terhad: box, Unit terakhir: flame, Jarang ditemui: gem, Permintaan tinggi: rising line, Tawaran hujung tahun: calendar clock), units left beside it, and the end date on its own line with a clock; in the last 3 days a red dot pulses beside it (still for people who turn motion off) and on the last day or the day before the date turns red. One red rule at the left edge; no tint, no fill, no pill, no badge. Words unchanged; new `urgencyParts()` in `src/utils/offerUrgency.js` (tests in `npm run test:offerurgency`). No migration. (PR into staging, branch `claude/offer-label-look`)
- Release check (all of staging against `main`): two bugs found in the loan buyer's OTR budget (LOAN-OTR, #723), both fixed here. (1) The Find me form never showed the OTR question: its list of screens was not worked out again after the buyer picked "loan", so after the monthly budget the form jumped back to an earlier screen; `f.pay` added to the `steps` memo in `src/pages/findme/FindMeWizard.jsx`. (2) The live `create_find_me_post()` dropped the OTR budget again: `20261223a` re-created it from the body before `20261222d`. New migration `20261224d_find_me_keep_otr.sql` (same function, the one line fixed) applied 21 Dec about 2:07 PM, released in #740. Draft release PR #740 opened so CI runs; not merged. (PR into staging, branch `claude/findme-otr-fixes`)
- Model year on new-car cards (MODEL-YEAR): the add and edit screens for a price-list model card now have "Tahun model" with two choices, this year and last year, so a seller with last year's new stock can show the right year on the card, car page, captions and posters. Price, variants and specs still follow the official price list; the note under an older year tells the seller to mention a spec difference in "Apa yang anda tawarkan" and to put a discount in the offer as a rebate. White boxes with a red border when picked, no tint, no pill. Saved to `car_listings.year` with colour and description; no migration. New file `src/components/newcar/ModelYearPick.jsx`. (PR into staging, branch `feat/new-car-model-year`)
- Offer box names the seller (OFFER-FROM): on the car page and on the model page's best-offer box, the offer now says "Daripada <seller>" (en "From"), with the name linking to that seller's page, so buyers do not read one advisor's offer as every advisor's price. The model page box also says other advisors may offer differently. No migration. (PR into staging, branch `offer-from-seller`)
- Offer labels (OFFER-TAGS): the offer sheet now has "Label tawaran" with five choices as plain rows with a tick: Stok terhad (with the optional units-left count), Unit terakhir, Jarang ditemui, Permintaan tinggi, Tawaran hujung tahun. Buyers read the label as red text in the offer box on the seller page, car page, model page and /deals ("Limited stock", "Rare find" and so on on the English pages). The units count now reads "Stok terhad: baki N unit". Migration `20261224c_offer_tags.sql` applied at about 11:10 AM on the owner's yes (nobody live); checks passed. `DB_OFFER_TAGS` on. (Same PR as the units switch-on, branch `offer-units-gate-on`)
- Limited units, switched on: migration `20261224b_offer_units.sql` applied at about 10:57 AM on the owner's word (nobody live); checks passed (offer count unchanged, no page failed the new check, security advisor shows nothing new). `DB_OFFER_UNITS` set to true, so the "Baki unit" box shows in the offer sheet. (PR into staging, branch `offer-units-gate-on`)
- Link preview pictures (OG-2): Find me, Drevo Deals and new-car model pages each get their own picture when shared (`og-find-me.jpg`, `og-deals.jpg`, `og-new-cars.jpg`), and /for-salesmen and /plans get a new Premium picture (`og-salesmen-premium.jpg`: the seller's own page, the loan check result and a brand rebate offer) in place of the calculator and CRM one. Same look as the other pictures, Malay words. Screens are drevo.my at 500 px wide plus the loan check still from the loan check ad; no real buyer data. Wired in `src/config/ogImages.js` and `api/og.js` (`/find-me`, `/find-me/:id`, every `/deals` page, `buildNewModelHtml`). The old `og-salesmen.jpg` stays for links shared earlier. Note: these four JPGs were drawn with a Python copy of `tools/og/compose.mjs` (the build machine had no node packages); `compose.mjs` holds the same layout and rebuilds them. No migration. (PR into staging, branch `og-banners-findme-deals-newcars`)
- Limited units on brand deal offers (OFFER-UNITS): a new-car seller can type how many units an offer has left in the offer sheet (Premium panel, Kereta tab, "Tambah tawaran"), and buyers read "Unit terhad: baki N unit" in red text inside the offer box on the seller page (price list and Promo board), the car page, the brand's model page and /deals. In its last 7 days an offer also says "Tamat dalam N hari" / "Tamat esok" / "Tamat hari ini". A count set more than 3 days ago says when it was set. Text only, no pill, no badge, no tint. Rules in `src/utils/offerUrgency.js` (`npm run test:offerurgency`). Migration `20261224b_offer_units.sql` (offer check + two new `get_deals()` columns) written, NOT applied: waits for the owner's yes and the 00:00-09:00 window; then flip `DB_OFFER_UNITS` in `src/utils/pageSite.js`. Until then the units box is hidden and only the "ends soon" words show. Also fixed one casual Malay line in the offer sheet ("Ni" to "Ini"). (PR into staging, branch `offer-units-urgency`)
- Offer price beside the list price (OFFER-PRICE): where a new-car seller has a live offer, the price list on their page, their car page and the brand's model page now show "Rebat sehingga RM X" and "Serendah RM Y dengan rebat penuh" under the official price, for the picked variant (a per-variant offer also names each variant's rebate in the seller page's variant list). The model page's advisor offer block, which never showed because its data call has no offer fields, now reads the offers from `get_deals()`, and its "Ada tawaran" switch works again. White boxes with a red border, no tint, no pill, no badge. One shared read of `get_deals()` per visit (`src/hooks/useLiveOffers.js`, also used by /deals), one rule file `src/utils/offerPrice.js` (`npm run test:offerprice`). No migration. (PR into staging, branch `offer-price-line`)
- Marketplace header: a signed-in user now sees their own round profile picture in the header at every width (desktop keeps the Papan Pemuka / Akaun Saya word beside it; phone and tablet show the picture alone). Tapping it goes where the old account link went. No photo shows the first letter of the name, then a person icon. White circle with a red ring, no tint. Reads two more columns from the user's own profile row in the header's existing query; no migration. `src/components/HeaderAccountButton.jsx`, test `npm run test:accountinitial`. (PR into staging, branch `claude/header-profile-avatar`)
- Find me (FINDME-8): on Premium the "Buyers looking for your cars" list left the top of the dashboard and is now the first section of the Assistant (Lite, linked and lapsed sellers keep the dashboard card, as they have no Assistant). Every card tied to an active Find me request (open and not past its expiry) shows one green active icon, no pill: the request rows, Enquiries lead cards on Premium and Lite, chat list rows and the pinned request card. Migration `20261224a_find_me_active.sql` (new `find_me_my_threads()`, `chat_thread_pin` says `expired`) written, NOT applied: waits for the owner's yes and a nobody-live check. (PR into staging, branch `claude/find-me-assistant-active`)
- Premium dashboard: the Assistant speech bubble under the chat icon ("A buyer messaged you and is waiting") now shows at most once a day, and after a seller closes it with the X it stays away for 12 hours, even past midnight. Kept on the device per seller in localStorage (`xd_assistant_peek_gate_<uid>`); gate in `src/components/assistant/assistantRules.js` (`canPeekNow`), used by `AssistantPeek.jsx`; tests in `npm run test:assistant`. No migration, other pop-ups unchanged. (#731 into staging, branch `claude/buyer-waiting-box-once-a-day`)
- Chat database fixes from the test run: earlier loan check results are kept in `loan_check_history` when a new check replaces them; a replaced quote can no longer be accepted, countered or booked; the buyer sees their own result band in chat; a new trade-in card replaces the old gearbox note and a trade-in inspection is filed as one (no viewing_booked move); a seller can quote a car that is not in stock (`create_quote_custom`). Migration `20261223d_chat_db_fixes.sql` applied 21 Dec, 1:40 AM MYT, nobody live; tested on a local copy first. (PR into staging, branch `claude/chat-db-fixes`, built on `claude/chat-flow-fixes`)
- Chat fixes after a buyer-and-seller test run on staging: loan check status updates by itself (re-read when the chat comes back into view and every 15 s while a check is out); loan check card is now white with a red border; older loan checks and quotes read "Diganti" and lose their buttons; quotes show the brand deal rebate and the seller's own discount apart, the price after discount, and which counter offer they answer; the quote form picks the right car from a card and has a search box; the buyer's asks under a car show once; the deposit card says what happens next; a trade-in inspection keeps its "Pilih masa pemeriksaan" button; the loan check page offers "Kembali ke chat" when opened from chat. No migration. Test file now points at the renamed `20261223c`. (PR into staging, branch `claude/chat-flow-fixes`)
- Staging round for an end-to-end test, 12:45 AM: merged into staging #723 (loan check OTR price), #728 (chat card
  flows), #727 (pinned card jump fix), #720 (mini page SEO), #725 (missing profile fields pop-up), #717 (Hyundai and
  Jetour logos), #719 (work log line) and #705 (handover guide, which also carries #704). The chat flows migration
  was renamed `20261223c` because `20261223a` was already used, then applied 12:47 AM with nobody live. Nothing
  went to `main`.
- Chat card flows: every chat card now has a next step on the other side and a status line, and each step lands on the CRM lead (quote accept or counter offer moves the lead to negotiating, a confirmed deposit to deposit taken, a trade-in range fills the valuation). New: counter offer on a quote, booking request after an accepted quote, loan documents request, buyer's loan, quote and viewing asks under a car. Migration `20261223c` (renamed from 20261223a, which the Find me one-request migration already uses) applied 21 Dec, 12:47 AM MYT. Handover: `docs/CHAT_SEND.md` (Card flows). (PR into staging, branch `claude/chat-card-flows`)
- Chat glitch fix: in a short chat the pinned request card folded and opened over and over while scrolling, so the
  screen jumped. It now folds only when the chat has room to scroll after it folds, and opens again only at the top
  (`onListScroll` in `src/components/chat/ChatThread.jsx`). No migration.
- Missing profile fields pop-up (PROFILE-ASK), Lite and Premium: after 2 minutes on the Dashboard (app in front; leaving the tab pauses the count), it asks one field per screen for what puts a seller on the advisor hub pages and in Google: state, town (Lite and Premium), then areas covered, about me and job title (Premium only, as only the Premium page shows them). "Missing" uses the hub rules, so a state typed as the town counts as missing. "Later" waits 3, then 7, then 14 days; it stops once every field is filled. One pop-up per visit: it opens only when no other pop-up showed, and after it the others wait for the next visit. Tracked in Console > Pop-ups ("Missing profile fields"). `?news=fields` opens it after 5 seconds for checking. No database change. Rules + words: `src/utils/profileFieldsAsk.js` (`npm run test:profileask`). Builds on the advisor hubs PR #720. (PR into staging, branch `claude/missing-fields-popup`)

## 20 Dec 2026
- After a release, a page still running the old code now shows "Loading the update" while it reloads, instead of the crash screen, and logs `chunk_reload_stalled` to Console > Errors if the reload has not happened 12 seconds later. Premium and Lite tabs retry a failed code download 3 times. No migration. Merged staging into the branch to clear a conflict in `SalesmanLite.jsx`. (PR #683 into staging, branch `claude/stale-code-reload-log`, opened 16 Dec)
- Loan check in chat runs on a car name and OTR price the seller can change, prefilled from the buyer's OTR budget
  (LOAN-OTR). The Find me form asks a loan buyer for the car's OTR budget as well as the monthly. Migration `20261222d`
  applied 23:59. Also: migration `20261222c` (chat + sheet, #715) applied 23:00.
- SEO for seller mini pages, Lite and Premium: advisor hub pages `/sales-advisors/<brand>/<state>/<town>` with an area filter and FAQs, breadcrumbs + Person / ItemList / FAQPage structured data for crawlers (through `api/og.js`, no Next.js), breadcrumb and town-hub link on every `/s/` page, and the sitemap now lists the hubs plus each mini page with a real last-changed date and Premium ranked higher. Migration `20261222f` (`get_advisor_directory`, `profiles.profile_updated_at`) APPLIED 21 Dec 00:01 MYT; security advisor shows only the expected public-read warning for the new function. (PR into staging, branch `claude/advisor-hubs-seo`)
- Hyundai and Jetour logos added to the brand logo map (`src/config/brandLogos.js`, files `public/brands/hyundai.png` and `public/brands/jetour.png`), from the owner's files. They now show wherever the other brand logos show: marketplace new-car picker, brand row, brand cards, filters, Deals banner, dealer-site brand strip, and the Premium page's brand strip (only drawn when a seller has model cards in 2 or more brands). The owner's Jetour file was white on see-through, so the repo copy is the same shape recoloured near black. To add a brand logo later: put the file in `public/brands/` and add one line to that map. The owner then chose to show the logo on one-brand pages too: the Showroom hero's brand line (over the model name) now carries the brand's logo in white beside the word, on every Premium page whose brand has a logo (`ShowroomHero.jsx`). No migration. (PR into staging, branch `claude/hyundai-jetour-logos`)
- Live: save a viewer as a lead with the car and figures on screen, then an after-Live list in the Live report. Premium only. (#697)
- Lead panel: send a quote from the Live figures, plus a Poster button that opens the loan poster on those figures. (#698)
- Showroom showcase: a page setting picks the brand when the hero photo has none. (#699)
- Running plate numbers on Premium pages, fed by a paste box in Console. Migration `20261220a` applied. (#687, released in #701, 13:45)
- Release to drevo.my of everything on staging: #697, #698, #699, plus a fix to a duplicate row in `docs/FEATURES.md`. (#703, 14:12)
- New-car console: Hyundai photo cut-outs (Tucson, Santa Fe, Stargazer, Staria, IONIQ 5 N, IONIQ 6 N) and colour name fixes. *(not in git)*
- Weekly reminders set up for the running plates paste and a lead check. *(not in git)*
- Started this work log and the rule in `CLAUDE.md` that keeps it current.
- Read-only health check of the code and database; nothing changed, migrated or dropped. Added `docs/HANDOVER.md` (start here for a human developer), `docs/DATABASE_MAP.md` (every table by feature, with status), `docs/HEALTH_CHECK.md` (problems ranked, worst first), header comments on the ten largest files, a warning at the top of `README.md`, and the handover-ready rule in `CLAUDE.md`. (#705)
- Chat sales tools, build 1 of 3: a card pinned at the top of every chat (the buyer's Find me answers, or the car a buyer asked about) and formal Malay quick replies for sellers above the message box. Migration `20261221c` (`chat_thread_pin`) written, NOT applied. Text of the quick replies in `src/config/chatQuickReplies.js`. (PR into staging, branch `claude/chat-pinned-answers`)
- Chat replies now count as contact on the lead: a seller's reply in the chat stamps the lead's last contact and first response, so the dealer Overview, This week follow-ups, Outreach and Sales performance see it (trigger in the same migration `20261221c`, with a one-time catch-up). The buyer's Find me answers also show in the lead panel on Premium, Lite and the dealer dashboard. (same PR)
- Chat sales tools, build 2 of 3: buyer and seller can send up to 4 photos per message, private to that chat (private bucket `chat-images`, short signed links, photos re-encoded on the phone so location data is removed), a one-time privacy notice for the buyer, daily clean-up 90 days after a chat closes. Migration `20261222a` (`chat_photos`) applied and edge function `purge-chat-images` deployed on 20 Dec at 22:58 MYT (owner's go-ahead, nobody live), clean-up checked with a dry run. Photos also show on the lead in the CRM (lead drawer). Database rules tested on a throwaway local copy, 22 of 22 checks passed (`supabase/tests/chat-photos`). Handover: `docs/CHAT_PHOTOS.md`. (#714, staging)
- Chat + sheet (CHAT-SEND, build 3 of the chat sales tools): sellers send a loan check, a quote, a car from stock
  or a brand deal; buyers send a trade-in car, a viewing time, a quote request or a request update. Every card
  also lands on the CRM lead (timeline, trade-in, confirmed viewing, stage). Migration `20261222c` written, NOT
  applied. Notes: `docs/CHAT_SEND.md`. (PR #715 into staging)
- Find me, one open request per buyer (owner's rule, to stop confusion and spam): posting is refused while the buyer
  has an open request, enforced in the database (`create_find_me_post` + a unique index), and the page asks the buyer
  to close their open request before a new form starts. Closing keeps the sellers' chats. Migration `20261223a`
  applied 21 Dec, 12:05 AM MYT. (PR into staging, branch `claude/findme-one-request`)
- Find me, alert every seller for now (owner's call, to prove the flow works before smarter matching): every new
  request sends the bell (and phone push where turned on) to every active approved seller, and the sellers'
  "Buyers looking for your cars" card lists every open request. Brand matching is kept for later. Migration
  `20261223b` applied 21 Dec, 12:27 AM MYT. (PR into staging, branch `claude/findme-alert-everyone`)

## 19 Dec 2026
- Public account deletion page, `/delete-account`, for the Play Store listing. (#694)
- Lockfile: updated `tar` and `semver` to clear two security alerts. (#695)
- Release #696 (23:22), main points:
  - First login: one welcome card that leads with the loan check, plain Malay for the tour and alerts, first car saved as a private draft with 1 photo, one human check per signup, the renewal sheet waits its turn.
  - Premium bar says "free trial" during the trial; Renew shows only in the last 3 days.
  - Car posters: 2 in 1 and 3 in 1 (POSTER-7), one size rule for see-through cars.
  - Drevo Deals pop-up: one model a day, most-listed first.
  - Share picture: lead car on the showroom stage when a seller has no cover photo.
  - Profile (TikTok) page style: showroom sections under the grid, cut-out cars on the page colour.
  - Drevo News: upcoming cars in Malaysia 2027 article, in Malay.
  - `/for-salesmen`: pain-first hero, feature blocks and reels, shorter page.
  - New sellers start on a finished page look: Showroom for brand advisors, Recon for everyone else. Settings has one "How your page looks" card (LOOK-1).
  - Live report shows the most-shown car and one next step (IDEA-62).
  - Migration `20261219a` (news subscribers). *Applied per the chat notes; git does not record it.*

## 18 Dec 2026
- Car poster 2 in 1 and 3 in 1 started (POSTER-7), and the 2027 upcoming cars article drafted. Both released on 19 Dec in #696.

## 17 Dec 2026
- "Other brand" (Jenama lain) for new cars outside the price list. (#689, staging)
- Hyundai and Jetour added to the new-car catalogue. (#690, released in #691, 10:41, migration `20261217a` applied)
- Release #692 (12:05): Quote tab and per-variant rebates switched on (migrations `20261216a`, `20261216b`, `20261216c` applied), plus Other brand (#689), "Sehingga" rebates (#685), Console Premium filter (#667) and for-salesmen feedback (#686, #688).

## 16 Dec 2026
- Release #668 (01:22): brand deals wizard, 50 offers per page (#666, migration `20261215b` applied), Deals compare, Malay-first pages.
- Security: a bot token kept on the server only. (#665)
- Release #671 (02:34): loan check pop-up for every Premium advisor (model cards too), brand deals one pop-up at a time, Brand deals tab in Console > Pop-ups. (#669)
- Brand deals copy: "rebate", not "extra rebate" (#672); Deals intro and search copy (#674); loan check asks if the buyer applied for a loan elsewhere (#675); formal Malay on the seller side of the loan check (#677). Released together in #678 (15:44).
- Per-variant rebates (#673) and the Quote tab built behind a switch, left off until their migrations.
- `/for-salesmen`: labelled SA scenario bubbles (#679, released in #682, 17:12); first real feedback screenshot with the name hidden, linked to the SA's page (#686, #688, staging).
- Every brand deal rebate reads as "up to" / "Sehingga". (#685, staging)
- Console People: Premium filter with exact end time, ended accounts first. (#667, staging)
- Running plate numbers built (#687), held until its migration.

## 15 Dec 2026
- Brand deals wizard: one screen per model, same offer for all, end date first and required, custom gift line, scroll hint. Built on staging, released 16 Dec in #668.
- Malay-first pass: crawler pages, `/s/` mini pages, new-car and used-car hubs, dealer storefronts and calculator now Malay first, with a BM | EN switch on mini pages. The audit behind it was a separate doc. *(audit not in git)*
- Deals: offer cards first, buyers pick 2 to 4 offers to compare, price after rebate.
- Console People Premium filter started (released 17 Dec in #692).
- Compare page redesigned (owner: no tint colours): white page, hairlines, row labels once on phones, car columns lined up with their values, winners in green with a tick, no mark on ties, "differences only" is a switch. Checked with mocked data at 360/375/1280. Staging only.
- Five dealer banner mock-ups for the owner: temporary static pages under /mockups/hero on staging, removed after screenshots.
- Stock upload (Import a CSV) fixed: prices with commas or RM read right, the asking price no longer copies the buy price, buy date and Excel files are taken, and an unreadable figure stops the import and names the row (test:stockcsv). Excel files not yet tried with a real file. Staging only.
- /shiftos storefront preview: new dark banner (search first over a dimmed Alphard, picked by the owner). Real dealer sites are unchanged. Staging only.
