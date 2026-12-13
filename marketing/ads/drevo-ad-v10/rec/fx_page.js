// Fixture for /s/airymotors: the seller's real profile, page settings and Proton stock
// (read 2026-12-12). Photos are the repo's cut-outs (storage host is offline here).
// Left out: test text (FAQ "how can i do this", "sportscar", "@test" socials), the
// cars with no local photo, and reviews (test ratings).
(() => {
  const SID = '673d0772-871c-4586-bc67-98f4382503a7';
  const L = (id, model, price, body, tx, img, variant = null) => ({
    id, slug: `proton-${model.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-2026-${id.slice(0, 4)}`, year: 2026, brand: 'Proton', model, variant,
    selling_price: price, images: ['/rec/' + img], mileage: 0, transmission: tx, colour: null, dealer_id: SID, assigned_to: SID,
    docs_verified: false, condition: 'new', state: 'Kuala Lumpur', status: 'available', is_model_card: true, engine_cc: null,
    body_type: body, is_recon: false, auction_grade: null, interior_grade: null, import_country: null, created_at: '2026-12-01T00:00:00Z',
  });
  const cars = [
    L('4de927a3-2f82-4e2a-a6b7-45c7a8fe9ea4', 'S70 RS', 80800, 'Sedan', '7-speed DCT', 's70rs-white.webp'),
    L('153176b0-83ef-40f4-a539-13fd96d8d974', 'S70', 59800, 'Sedan', 'CVT', 'proton-s70.png'),
    L('b6fe87b1-291a-41aa-a10e-7530be9bd91a', 'Saga', 38990, 'Sedan', '4-speed auto', 'proton-saga.png'),
    L('b1973138-38a0-4551-b128-d10f2b7a5a64', 'X50', 89800, 'SUV', '7-speed DCT', 'proton-x50.png'),
    L('0cef9060-1ade-4e40-b132-3e74d2f60bfc', 'X70', 106800, 'SUV', '7-speed DCT', 'proton-x70.png'),
    L('d40a7a11-6bb8-4ef5-92ff-59288275df28', 'X90', 106800, 'SUV', '7-speed DCT', 'proton-x90.png'),
    L('580979c7-c46a-461f-9dd5-e77980659b43', 'e.MAS 7', 103800, 'SUV', 'Auto', 'emas7.png'),
    L('407bdd02-642a-4c1a-a752-e7da5841a3f2', 'e.MAS 7 PHEV', 109800, 'SUV', 'Auto', 'emas7-phev.png'),
  ];
  const s70rsVariants = [
    { price: 80800, variant: '1.5TD Premium', body_type: 'Sedan', fuel_type: 'Petrol', transmission: '7-speed DCT', model_id: '7c7e2b48-c20d-44d9-83b0-1d5625da2f4d',
      specs: { seats: 5, engine: '1.5L turbo', safety: ['Level 2 ADAS'], power_ps: 181, torque_nm: 290, zero_100_s: 7.5, engine_cc: 1499, warranty: '5 years / unlimited km',
        features: ['Column shifter with commander dial', 'Floating centre console', 'Ambient lighting', 'Dual-tone black and red cabin', '14.6-inch touchscreen with wireless Apple CarPlay and Android Auto', '8.88-inch digital instrument cluster'] } },
    { price: 84800, variant: '1.5TD Sportline', body_type: 'Sedan', fuel_type: 'Petrol', transmission: '7-speed DCT', model_id: '4d5f979b-66d6-4e09-9a6b-65d098907608',
      specs: { seats: 5, engine: '1.5L turbo', safety: ['Level 2 ADAS'], wheels: '17-inch alloy', power_ps: 181, torque_nm: 290, zero_100_s: 7.5, engine_cc: 1499, warranty: '5 years / unlimited km',
        features: ['Red brake calipers', 'Quad exhaust tips', 'Redesigned grille and bumpers', 'Side skirts and aero diffuser', 'Ambient lighting', 'Dual-tone black and red cabin'] } },
  ];
  const profile = {
    id: SID, full_name: 'airymotors', avatar_url: null, cover_url: null, dealership: 'AiryMotors', site_name: null, brand_color: '#E8590C',
    slug: 'airymotors', subdomain: null, whatsapp_number: null, dealer_id: null, bio: 'Proton baru, harga terus, loan dibantu.',
    city: 'Kuala Lumpur', state: 'Kuala Lumpur', location: 'Jalan Sultan Yahya Petra, 54100 Kuala Lumpur', facebook: null, website: null,
    instagram: null, tiktok: null, job_title: 'Sales Advisor', about_text: null, response_time: null, specializations: ['Proton', 'Kereta baru'],
    is_verified: true, seller_type: 'broker', has_whatsapp: true, page_basic: false,
  };
  const site = {
    v: 1, faq: [], off: [], mode: 'dark', notes: [], ranks: [],
    order: ['models', 'cars', 'promos', 'delivery', 'book', 'calculator', 'handover', 'steps', 'faq'],
    steps: [{ d: 'Try the car at the showroom, or ask if I can bring it to you.', t: 'Test drive' }, { d: 'The full price, what is included and the monthly, in writing.', t: 'Price and quote' }, { d: 'I send your documents to the bank. The bank decides.', t: 'Loan application' }, { d: 'Bring your current car; I get you a valuation.', t: 'Trade-in' }, { d: 'Booking fee and the car is held for you.', t: 'Booking' }, { d: 'Insurance, road tax and the number plate, done for you.', t: 'Insurance and registration' }, { d: 'Checked together, explained, keys handed over.', t: 'Handover' }],
    promos: [{ text: 'full bodykit', model: 'proton s70 rs', price: 2300, until: '2026-12-31' }],
    delivery: { base: 'Sungai Jawi to Ipoh', items: [] },
    handover: [{ d: 'Body, paint, tyres and papers, before the keys are yours.', t: 'We check the car together' }, { d: 'Infotainment, drive modes and the safety features.', t: 'Every feature, one by one' }, { d: 'Apple CarPlay or Android Auto, where the car has it.', t: 'Your phone connected' }, { d: 'When the first service is due and what the warranty covers.', t: 'Service and warranty' }, { d: 'For you to keep and share with family.', t: 'A handover photo' }],
  };
  globalThis.__FX = {
    rpc: {
      get_salesman_by_slug: [profile], resolve_seller_slug: null, get_agent_site: site,
      get_agent_hero: '/rec/s70rs-white.webp?hs=102&hx=-27&hy=19&hk=124&hl=showroom&hb=Proton&hc=4de927a3-2f82-4e2a-a6b7-45c7a8fe9ea4',
      get_agent_pins: ['4de927a3-2f82-4e2a-a6b7-45c7a8fe9ea4'], get_agent_car_order: cars.map((c) => c.id), get_agent_nickname: null,
      get_agent_about: [{ years_selling: 1, languages: ['ms', 'en'], areas_covered: 'Kuala Lumpur, Johor', my_promise: 'Harga, ansuran dan loan, semua jelas sebelum datang.' }],
      get_agent_handover_photos: [], get_salesman_featured_listings: [], get_salesman_live: null,
      get_new_car_variants_batch: (a) => (a.p_listing_ids || []).map((id) => ({ listing_id: id, variants: id.startsWith('4de927a3') ? s70rsVariants : [] })),
    },
    tables: { public_car_listings: cars, seller_public_stats: [{ seller_id: SID, sold_count: 6 }], reviews: [], profiles: [profile] },
  };
})();
