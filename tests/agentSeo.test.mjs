// Agent page title/description + settings-preview warnings.
// Run: npm run test:agentseo
import { agentPageTitle as titleIn, agentPageDescription as descIn, agentSeoIssues, DESC_LIMIT } from '../src/utils/agentSeo.js';

// The existing cases below are the ENGLISH page; Malay (the default) is checked in its own block.
const agentPageTitle = (p, c) => titleIn(p, c, 'en');
const agentPageDescription = (p, n, c) => descIn(p, n, c, 'en');

let pass = 0, fail = 0;
const is = (name, got, want) => {
  if (JSON.stringify(got) === JSON.stringify(want)) pass++;
  else { fail++; console.log(`FAIL ${name} - got ${JSON.stringify(got)} want ${JSON.stringify(want)}`); }
};
const keys = (p) => agentSeoIssues(p).map((i) => i.key);

is('title trims stray spaces', agentPageTitle({ full_name: ' Ali ', city: 'Klang ', state: ' Selangor' }), 'Ali — Car Agent in Klang, Selangor | Drevo');
is('title without location', agentPageTitle({ full_name: 'Ali' }), 'Ali — Car Agent | Drevo');
is('title falls back to slug', agentPageTitle({ slug: 'ali88' }), 'ali88 — Car Agent | Drevo');
is('business name rides along', agentPageTitle({ full_name: 'Auzyvyth', dealership: 'PremiumMotors', state: 'Kuala Lumpur' }), 'Auzyvyth (PremiumMotors) — Car Agent in Kuala Lumpur | Drevo');
is('business same as name is not repeated', agentPageTitle({ full_name: 'Ali Motors', dealership: 'ali motors' }), 'Ali Motors — Car Agent | Drevo');
is('bio collapses whitespace', agentPageDescription({ bio: 'Recon\n\nAlphard  Penang' }), 'Recon Alphard Penang');
const long = agentPageDescription({ bio: 'x'.repeat(300) });
is('long bio capped', long.length, DESC_LIMIT);
is('dealer about_text never used', agentPageDescription({ full_name: 'Ali', about_text: 'DEALER' }).includes('DEALER'), false);
const proton = [{ condition: 'new', brand: 'Proton' }, { condition: 'new', brand: 'Proton ' }];
is('all new, one brand = brand advisor', agentPageTitle({ full_name: 'Yazeed', city: 'Selayang', state: 'Selangor' }, proton), 'Yazeed — Proton Sales Advisor in Selayang, Selangor | Drevo');
is('a used car keeps Car Agent', agentPageTitle({ full_name: 'Ali' }, [...proton, { condition: 'used', brand: 'Honda' }]), 'Ali — Car Agent | Drevo');
is('two new brands keep Car Agent', agentPageTitle({ full_name: 'Ali' }, [{ condition: 'new', brand: 'Proton' }, { condition: 'new', brand: 'Perodua' }]), 'Ali — Car Agent | Drevo');
is('no cars keeps Car Agent', agentPageTitle({ full_name: 'Ali' }, []), 'Ali — Car Agent | Drevo');
is('advisor sentence names the brand', agentPageDescription({ full_name: 'Yazeed', city: 'Selayang', state: 'Selangor' }, 2, proton), 'Yazeed is a Proton sales advisor in Selayang, Selangor on Drevo. Browse 2 cars for sale and message them directly.');
is('no-bio sentence counts cars', agentPageDescription({ full_name: 'Ali' }, 1), 'Ali is a car sales agent on Drevo. Browse 1 car for sale and message them directly.');

// Malay first: the default language.
is('ms title', titleIn({ full_name: 'Ali', city: 'Klang', state: 'Selangor' }), 'Ali — Ejen Kereta di Klang, Selangor | Drevo');
is('ms title keeps the brand advisor words', titleIn({ full_name: 'Yazeed', city: 'Selayang', state: 'Selangor' }, proton), 'Yazeed — Proton Sales Advisor di Selayang, Selangor | Drevo');
is('ms description with cars', descIn({ full_name: 'Ali', city: 'Klang', state: 'Selangor' }, 3), 'Ali, ejen jualan kereta di Klang, Selangor. Layari 3 kereta dijual di Drevo dan mesej terus kepada mereka.');
is('ms description names the nickname', descIn({ full_name: 'Ali', nickname: 'fedaus' }, 0).includes('(@fedaus)'), true);
is('ms description advisor', descIn({ full_name: 'Yazeed' }, 2, proton), 'Yazeed, Proton sales advisor. Layari 2 kereta dijual di Drevo dan mesej terus kepada mereka.');
is('the agent\'s own bio is never translated', descIn({ bio: 'Recon Alphard Penang' }, 2), 'Recon Alphard Penang');

is('clean profile has no issues', keys({ full_name: 'Ali Hassan', nickname: 'ali.cars', city: 'Klang', state: 'Selangor', bio: 'Recon Alphard' }), []);
is('no nickname is a tip, not an error', keys({ full_name: 'Ali Hassan', city: 'Klang', state: 'Selangor', bio: 'Recon Alphard' }), ['nickname']);
// NICKNAME-1: the social media name is told to Google, only while it fits.
is('nickname joins the title', agentPageTitle({ full_name: 'Ali', nickname: 'fedaus', city: 'Klang', state: 'Selangor' }), 'Ali (@fedaus) — Car Agent in Klang, Selangor | Drevo');
is('a long location gives way before the nickname does', agentPageTitle({ full_name: 'Mohamad Firdaus', nickname: 'fedaus', city: 'Kuala Kangsar', state: 'Perak' }), 'Mohamad Firdaus (@fedaus) — Car Agent | Drevo');
is('a leading @ is not doubled', agentPageTitle({ full_name: 'Ali', nickname: '@ali.cars' }), 'Ali (@ali.cars) — Car Agent | Drevo');
is('nickname + business', agentPageTitle({ full_name: 'Ali', nickname: 'ali88', dealership: 'Ali Motors' }), 'Ali (@ali88) · Ali Motors — Car Agent | Drevo');
const longNick = agentPageTitle({ full_name: 'Mohamad Firdaus Bin Nor Aizam', nickname: 'fedaus.perodua.sales', dealership: 'Fedaus Perodua Sales', city: 'Kuala Kangsar', state: 'Perak' });
is('a name + nickname + business too long even without the location leaves the title as it was', longNick, 'Mohamad Firdaus Bin Nor Aizam (Fedaus Perodua Sales) — Car Agent in Kuala Kangsar, Perak | Drevo');
is('the same word as the name adds nothing', agentPageTitle({ full_name: 'Auzyvyth', nickname: 'auzyvyth' }), 'Auzyvyth — Car Agent | Drevo');
is('description names the nickname when there is no bio', agentPageDescription({ full_name: 'Ali', nickname: 'ali88' }).startsWith('Ali (@ali88) is a car sales agent'), true);
is('a bio still wins the description', agentPageDescription({ full_name: 'Ali', nickname: 'ali88', bio: 'Recon Alphard' }), 'Recon Alphard');
is('lowercase name flagged', keys({ full_name: 'diara', nickname: 'diara88', city: 'Klang', state: 'Selangor', bio: 'x' }), ['name']);
is('caps name flagged', keys({ full_name: 'AISY AZIM', nickname: 'aisy.azim', city: 'Klang', state: 'Selangor', bio: 'x' }), ['name']);
is('missing bio + location flagged', keys({ full_name: 'Ali', nickname: 'ali88' }), ['bio', 'location']);
is('long title flagged', keys({ full_name: 'Airy Motors', city: 'Wilayah persekutuan', state: 'Kuala Lumpur', bio: 'x' }), ['nickname', 'title']);

// STOCK-VS-CATALOGUE (owner, 2026-12-26): model cards are a catalogue, never counted as cars for sale.
const card = { condition: 'new', brand: 'Proton', is_model_card: true };
is('model cards only: no car count', agentPageDescription({ full_name: 'Ali' }, 2, [card, card]), 'Ali is a Proton sales advisor on Drevo. See new car models and prices, and message them directly.');
is('mixed: only real cars counted', agentPageDescription({ full_name: 'Ali' }, 3, [card, card, { condition: 'used', brand: 'Honda' }]).includes('Browse 1 car for sale'), true);
is('table row model card is not counted', descIn({ full_name: 'Ali' }, 1, [{ condition: 'new', brand: 'Proton', new_car_model_id: 'x', new_car_unit: false }]).includes('kereta dijual'), false);

console.log(`agentSeo: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
