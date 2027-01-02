// One picture per article on /articles. The owner's own upload (console > Marketplace > Article pictures,
// saved in marketplace_settings.home_hero.article_images = { slug: url }) always wins over the default here.
// Defaults are only pictures Drevo already shows: new-car catalogue cut-outs and the art in public/home/.
const NC = 'https://lemdkdizdlcirhbzqlos.supabase.co/storage/v1/object/public/car-images/d34d145d-ccd1-4a07-b14b-43db42a20a56/new-car-models/';

export const FALLBACK_COVER = '/home/sedan.webp';

export const DEFAULT_COVERS = {
  'cara-baca-auction-sheet-jepun': '/home/mpv.webp',
  'checklist-puspakom-b2-pembeli': '/home/sedan.webp',
  'risiko-beli-kereta-bawah-rm30000': `${NC}1795774424711-mnjchv72sn.webp`,
  'harga-axia-myvi-saga-bezza-terpakai': `${NC}1795792523226-t2xw12v4zqh-fit.webp`,
  'cara-kira-ansuran-kereta-dan-dsr': `${NC}1795774444999-igf9yp0bul.webp`,
  'bila-patut-beli-recon-atau-terpakai': '/home/suv.webp',
  'cari-kereta-tanpa-tengok-listing': `${NC}1795774721576-cy98hn1cyaq.webp`,
  'cara-minta-salesman-cari-kereta': `${NC}1795793137556-q9qea4mnjxt.webp`,
  'request-kereta-terpakai-malaysia': `${NC}1795774617820-z88xprbsbu.webp`,
  'facebook-group-vs-request-kereta': '/home/hatchback.webp',
  'kereta-baru-malaysia-2027': `${NC}1796743602109-gde8t8m9d4w-fit2.webp`,
  'harga-alphard-recon-malaysia': `${NC}1798607789981-akmxhbx7ns-fit2.webp`,
  'harga-harrier-recon-malaysia': `${NC}1798607802692-dammu6ko5sp-fit2.webp`,
  'apa-itu-puspakom-b5-b7': '/home/sedan.webp',
  'cara-pindah-milik-kereta-mysikap': `${NC}1796743648503-438d12c1ow3-fit2.webp`,
  'beza-kereta-recon-dan-terpakai': '/home/mpv.webp',
  'apa-itu-dms-dealer-kereta': `${NC}1795774764159-blngfvshoj9.webp`,
  'cara-urus-stok-kereta-terpakai-sistem-digital': `${NC}1796728540815-ruaifpec5cq-fit.webp`,
  'app-terbaik-dealer-kereta-terpakai-malaysia': `${NC}1796743626938-xx5gmbm4e48-fit2.webp`,
  'cara-kira-komisen-salesman-kereta': `${NC}1796732137932-gx8timaia9-fit.webp`,
  'cara-buat-sales-agreement-kereta-terpakai': `${NC}1795774424711-mnjchv72sn.webp`,
  'cara-urus-dealership-kedai-kereta-terpakai': `${NC}1795793137556-q9qea4mnjxt.webp`,
  'akta-sewa-beli-2026-eir-pinjaman-kereta': `${NC}1795774744539-twg8vei9gw.webp`,
  'car-loan-malaysia-flat-rate-vs-eir': `${NC}1796743648503-438d12c1ow3-fit2.webp`,
  'beli-kereta-ev-terpakai-apa-perlu-semak': `${NC}1798041063498-6n7o2rcgpzi-fit2.webp`,
  'cara-jadi-salesman-kereta-freelance': `${NC}1798040827876-srhfkhfu52d-fit2.webp`,
  'cara-kira-loan-kereta-excel': `${NC}1796725050038-i50y720jwrf-fit.webp`,
  'template-excel-rekod-prospek-salesman-kereta': `${NC}1797162722775-lb4t499c8xf-fit2.webp`,
  'cara-ambil-gambar-kereta-untuk-jual': `${NC}1798041318685-0cv1bg3wqfst-fit2.webp`,
};

// The catalogue cut-outs carry different amounts of empty space around the car. These factors (matched by
// the file's number) even them out, so every car sits at about the same size. Uploads are never scaled.
const ZOOM = {
  1795774424711: 1.5, 1795774444999: 1.5, 1795774617820: 1.5, 1795774721576: 1.5, 1795774744539: 1.5,
  1795774764159: 1.5, 1795792523226: 1.55, 1795793137556: 1.5, 1796725050038: 1.58, 1796728540815: 1.5,
  1796732137932: 1.5, 1796743602109: 1.45, 1796743626938: 1.55, 1796743648503: 1.52, 1797162722775: 1.4,
  1798040827876: 1.55, 1798041063498: 1.5, 1798041318685: 1.45, 1798607789981: 1.5, 1798607802692: 1.5,
};
// The site art in public/home/ is trimmed to the car's edge, so it is drawn a little smaller.
const zoomFor = (src) => (src.startsWith('/home/') ? 0.9 : ZOOM[src.match(/new-car-models\/(\d+)-/)?.[1]] || 1);

// Uploads are photos (fill the frame); the defaults are mostly cut-out cars (sit whole inside it).
const isPhoto = (src) => src.includes('/articles/');

export function coverFor(slug, uploads) {
  const own = uploads && typeof uploads[slug] === 'string' && uploads[slug].startsWith('https://') ? uploads[slug] : '';
  const src = own || DEFAULT_COVERS[slug] || FALLBACK_COVER;
  const fit = isPhoto(src) ? 'cover' : 'contain';
  return { src, fit, zoom: fit === 'contain' ? zoomFor(src) : 1, own: Boolean(own) };
}
