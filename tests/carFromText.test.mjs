// LEAD-CAR: which of the seller's cars a Facebook / Instagram buyer is asking about.
// Run: npm run test:carfromtext
import assert from 'node:assert';
import { carFromText } from '../supabase/functions/_shared/carFromText.js';

const car = (id, brand, model, year = 2022) => ({ id, brand, model, year, slug: `${year}-${brand}-${model}-${id}`.toLowerCase().replace(/[^a-z0-9]+/g, '-') });
const stock = [
  car('myvi', 'Perodua', 'Myvi', 2022), car('x50', 'Proton', 'X50'), car('hrv', 'Honda', 'HR-V'),
  car('emas', 'Proton', 'e.MAS 7'), car('seal', 'BYD', 'Seal'), car('is', 'Lexus', 'IS'),
  car('911', 'Porsche', '911'), car('civic', 'Honda', 'Civic'), car('ctr', 'Honda', 'Civic Type R'),
];
let n = 0;
const ask = (text, want, cars = stock) => { assert.equal(carFromText(text, cars), want, text); n++; };

// the model, however it is typed, with Malay endings
ask('Myvi ni harga berapa?', 'myvi');
ask('myvinya ada lagi?', 'myvi');
ask('x 50 masih ada ke', 'x50');
ask('HRV loan boleh?', 'hrv');
ask('emas7 price?', 'emas');
// the longer name wins
ask('civic type r ada lagi?', 'ctr');
ask('civic ada lagi?', 'civic');
// ordinary words and numbers need the brand
ask('is it still available?', null);
ask('lexus is masih ada?', 'is');
ask('boleh call 911', null);
ask('porsche 911 price', '911');
// nothing named, two named, part of another word
ask('harga berapa?', null);
ask('myvi ke x50 lagi murah?', null);
ask('x500 ada?', null);
// a different car the seller does not have
ask('seal 6 ada?', null);
// a year must match and chooses between two of one model
ask('myvi 2019 ada?', null);
ask('myvi 2022 ada?', 'myvi');
const two = [car('old', 'Perodua', 'Myvi', 2019), car('new', 'Perodua', 'Myvi', 2023)];
ask('myvi ada lagi?', null, two);
ask('myvi 2019 ada lagi?', 'old', two);
// a pasted Drevo link beats the words
ask(`https://drevo.my/cars/${stock[1].slug}?ref=ali masih ada? myvi pun boleh`, 'x50');
ask('https://drevo.my/cars/someone-elses-car myvi', null);
// nothing to read
ask('', null);
ask('myvi', null, []);

console.log(`car from text: ${n} checks passed`);
