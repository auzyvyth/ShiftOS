/* eslint-env node */
// The app's own poster styles (Showroom, Story, Card), drawn on the SERVER for a seller's
// social posts (POST-DESIGN, 2026-12-23). It runs the very same drawing code as the poster
// sheet in the app (src/components/poster/renderCarPoster.js), so a posted poster looks
// like the one the seller sees. The browser bits that code needs (Image, a canvas for
// sampling, FileReader, fonts) are given here by @napi-rs/canvas.
//
// Differences from the app, on purpose:
//   - no phone number: the picture is served from a public URL (CDP-3), so the seller
//     bar shows the name and page link only;
//   - no cut-out: cut-outs are made on the phone. A plain photo is drawn whole instead;
//   - loan numbers use the app's own defaults (defaultDeposit, defaultEir).
//
// Called by post.js (?d=showroom|story|card). Photos arrive as data URLs that post.js has
// already fetched from Drevo's own storage, so this file never fetches a URL itself.
import { createCanvas, Image, GlobalFonts } from '@napi-rs/canvas';
import { signLine } from '../../src/utils/signLine.js';

const font = (f) => new URL(`../_fonts/${f}`, import.meta.url).pathname;
let ready = null;
function setup() {
  if (ready) return ready;
  // fonts: same families the app loads from Google Fonts
  for (const w of [400, 500, 600, 700, 800]) GlobalFonts.registerFromPath(font(`outfit-latin-${w}-normal.woff`), 'Outfit');
  GlobalFonts.registerFromPath(font('bebas-neue-latin-400-normal.woff'), 'Bebas Neue');
  // browser globals the poster code uses
  if (!globalThis.Image) globalThis.Image = Image;
  if (!globalThis.FileReader) {
    globalThis.FileReader = class {
      readAsDataURL(blob) {
        blob.arrayBuffer().then((ab) => {
          this.result = `data:${blob.type || 'image/jpeg'};base64,${Buffer.from(ab).toString('base64')}`;
          this.onload?.();
        }, (e) => this.onerror?.(e));
      }
    };
  }
  if (!globalThis.document) globalThis.document = { createElement: () => createCanvas(8, 8) };
  ready = Promise.all([
    import('../../src/components/poster/renderCarPoster.js'),
    import('../../src/utils/loanPoster.js'),
    import('../../src/utils/financing.js'),
  ]);
  return ready;
}

export const POSTER_SIZE = { showroom: [1080, 1350], story: [1080, 1920], card: [1080, 1920] };

// car: the listing row with images[] already turned into data URLs.
// seller: { full_name, job_title, dealership, avatar (data URL) }, signed "name • dealership".
export async function renderPosterStyle(style, car, seller, { lang = 'ms', pageUrl = '' } = {}) {
  const [{ renderPoster }, { loanPosterNumbers, defaultDeposit }, { defaultEir }] = await setup();
  const price = Number(car.selling_price) || 0;
  const numbers = loanPosterNumbers({ price, deposit: defaultDeposit(price), rate: defaultEir(car), basis: 'eir' });
  const canvas = createCanvas(8, 8);
  await renderPoster(canvas, {
    style, palette: 'carbon', ribbon: 'none', car, numbers, lang, pageUrl,
    seller: { // never a phone (public URL)
      full_name: signLine(seller?.full_name, seller?.dealership) || 'Drevo',
      job_title: seller?.job_title || '',
      avatar_url: seller?.avatar || null,
    },
    preview: false, dpr: 1,
  });
  return canvas.toBuffer('image/jpeg', 88);
}
