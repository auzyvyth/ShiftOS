(() => {
  const SID = '673d0772-871c-4586-bc67-98f4382503a7';
  const STAGE = (globalThis.__REC_STAGE = new URLSearchParams(location.search).get('stage') || 'before');
  const user = { id: SID, email: 'demo@drevo.my', user_metadata: {}, app_metadata: {}, aud: 'authenticated', role: 'authenticated' };
  globalThis.__FX_SESSION = { access_token: 'stub', refresh_token: 'stub', expires_at: 4102444800, expires_in: 3600, token_type: 'bearer', user };
  const profile = { id: SID, role: 'salesman', full_name: 'Aida', slug: 'airymotors', dealership: 'AiryMotors', plan: 'salesman_full', plan_expires_at: '2027-12-31T00:00:00Z', payment_status: 'received', is_active: true,
    onboarding_complete: true, brand_color: '#E8590C', whatsapp_number: '60123456789', phone: '60123456789', email: 'demo@drevo.my', created_at: '2026-01-01T00:00:00Z',
    state: 'Kuala Lumpur', city: 'Kuala Lumpur', showroom_state: 'Kuala Lumpur', showroom_city: 'Kuala Lumpur', tour_done: true, tour_completed: true, onboarding_tour_done: true, last_seen_at: new Date().toISOString() };
  const car = (id, model, price, img, mid) => ({ id, slug: 'proton-' + model.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-2026', brand: 'Proton', model, year: 2026, variant: null, selling_price: price, images: ['/rec/' + img], mileage: 0, transmission: 'Auto', colour: null, status: 'available', sold_at: null, dealer_id: SID, assigned_to: SID, condition: 'new', is_model_card: true, body_type: 'Sedan', created_at: '2026-12-01T00:00:00Z', new_car_model_id: mid || null });
  const S70RS = car('4de927a3-2f82-4e2a-a6b7-45c7a8fe9ea4', 'S70 RS', 80800, 's70rs-white.webp', '7c7e2b48-c20d-44d9-83b0-1d5625da2f4d');
  const cars = [S70RS, car('153176b0-83ef-40f4-a539-13fd96d8d974', 'S70', 59800, 'proton-s70.png'), car('b6fe87b1-291a-41aa-a10e-7530be9bd91a', 'Saga', 38990, 'proton-saga.png'), car('b1973138-38a0-4551-b128-d10f2b7a5a64', 'X50', 89800, 'proton-x50.png'), car('0cef9060-1ade-4e40-b132-3e74d2f60bfc', 'X70', 106800, 'proton-x70.png'), car('d40a7a11-6bb8-4ef5-92ff-59288275df28', 'X90', 106800, 'proton-x90.png')];
  const ago = (m) => new Date(Date.now() - m * 60000).toISOString();
  const lead = (id, name, c, mins, extra = {}) => ({ id, buyer_name: name, stage: 'new', dealer_id: SID, salesman_id: SID, assigned_to: SID, is_deleted: false, lead_source: 'minipage', phone: '60123456789', phone_norm: '60123456789',
    car_listing_id: c.id, car_listings: c, car_rebate: null, created_at: ago(mins), updated_at: ago(mins), notes: '', loan_status: 'none', jpj_status: 'pending', ...extra });
  const L = {
    hafiz: lead('11111111-1111-4111-8111-000000000001', 'Hafiz', S70RS, 6, STAGE === 'after' ? { car_rebate: 5000, new_car_model_id: '7c7e2b48-c20d-44d9-83b0-1d5625da2f4d' } : {}),
    aina: lead('11111111-1111-4111-8111-000000000002', 'Aina', cars[3], 180),
    faiz: lead('11111111-1111-4111-8111-000000000003', 'Faiz', cars[1], 300),
    syafiq: lead('11111111-1111-4111-8111-000000000004', 'Syafiq', cars[4], 420),
    meiling: lead('11111111-1111-4111-8111-000000000005', 'Mei Ling', cars[2], 600),
  };
  const linkCar = (c, rebate = 0) => ({ label: `2026 Proton ${c.model}`, photo: c.images[0], price: c.selling_price - rebate, rebate, list_price: c.selling_price });
  const check = (id, l, c, o) => ({ id, salesman_id: SID, dealer_id: SID, lead_id: l.id, listing_id: c.id, source: 'link', buyer_name: l.buyer_name, buyer_lang: 'ms', consent_version: '2026-12-11', marketing_consent: true,
    link_car: linkCar(c, o.rebate || 0), link_sent_at: ago(o.m + 20), opened_at: ago(o.m + 15), consent_at: ago(o.m + 14), started_at: ago(o.m + 14), completed_at: ago(o.m), last_seen_at: ago(o.m), created_at: ago(o.m + 20), updated_at: ago(o.m), last_step: 'result',
    docs_received: [], delete_after: '2027-12-12T00:00:00Z', ...o.row });
  const ans = (pay, commit, price, x = {}) => ({ dep: 10, eir: 6.5, job: 'gt12', pay, earn: 'salary', late: 'none', ccris: 'clean', price, years: 7, commit, history: 'yes', confirmed: 'confirmed', guarantor: 'yes', ...x });
  const checks = [
    check('22222222-2222-4222-8222-000000000002', L.aina, cars[3], { m: 90, row: { outcome: 'ready', fix_count: 0, dsr: 0.31, band: 'comfortable', monthly: 1200, answers: ans(6500, 800, 89800), docs: ['ic', 'payslips', 'epf', 'bank3'] } }),
    check('22222222-2222-4222-8222-000000000003', L.faiz, cars[1], { m: 200, row: { outcome: 'ready', fix_count: 0, dsr: 0.28, band: 'comfortable', monthly: 799, answers: ans(5200, 650, 59800), docs: ['ic', 'payslips', 'epf', 'bank3'] } }),
    check('22222222-2222-4222-8222-000000000004', L.syafiq, cars[4], { m: 330, row: { outcome: 'fix', fix_count: 1, dsr: 0.44, band: 'tight', monthly: 1427, answers: ans(5400, 950, 106800, { job: 'lt3' }), docs: ['ic', 'payslips', 'epf', 'bank3', 'offerLetter'] } }),
    check('22222222-2222-4222-8222-000000000005', L.meiling, cars[2], { m: 500, row: { outcome: 'hold', fix_count: 2, dsr: 0.71, band: 'heavy', monthly: 521, answers: ans(2600, 1300, 38990, { late: 'three' }), docs: ['ic', 'payslips'] } }),
  ];
  if (STAGE === 'after') checks.unshift(check('22222222-2222-4222-8222-000000000001', L.hafiz, S70RS, { m: 1, rebate: 5000, row: { outcome: 'fix', fix_count: 1, dsr: 0.261, band: 'comfortable', monthly: 836,
    answers: ans(7800, 1200, 75800, { job: 'lt3', years: 9 }), docs: ['ic', 'payslips', 'epf', 'bank3', 'offerLetter', 'guarantor'] } }));
  const S70V = [{ price: 80800, variant: '1.5TD Premium', model_id: '7c7e2b48-c20d-44d9-83b0-1d5625da2f4d', body_type: 'Sedan', fuel_type: 'Petrol', transmission: '7-speed DCT', specs: {} }, { price: 84800, variant: '1.5TD Sportline', model_id: '4d5f979b-66d6-4e09-9a6b-65d098907608', body_type: 'Sedan', fuel_type: 'Petrol', transmission: '7-speed DCT', specs: {} }];
  globalThis.__FX_WRITE = (table, op, filters) => {
    const id = (filters.find((f) => f[1] === 'id') || [])[2];
    if (table === 'leads') { const l = Object.values(L).find((x) => x.id === id); if (l) Object.assign(l, { car_rebate: 5000 }); return [{ id }]; }
    return [{ id }];
  };
  globalThis.__FX = { rpc: { loan_check_link_create: '7Hk2pQ', get_new_car_listing_info: (a) => (a.p_listing_id === S70RS.id ? { brand: 'Proton', model: 'S70 RS', variants: S70V } : null), get_new_car_variants_batch: (a) => (a.p_listing_ids || []).map((id) => ({ listing_id: id, variants: id === S70RS.id ? S70V : [] })) },
    tables: { profiles: [profile], leads: Object.values(L), loan_checks: checks, car_listings: cars, public_car_listings: cars } };
})();
// Recording only: hide the floating coach pop-ups ("... takde view", "pembeli tunggu ...")
// so they do not cover the screens being shown.
setInterval(() => {
  for (const el of document.querySelectorAll('body *')) {
    if (el.childElementCount > 6) continue;
    const t = el.textContent || '';
    if (!/takde view|tunggu dihubungi semula|Kongsi semula/.test(t)) continue;
    let a = el; while (a && a !== document.body && getComputedStyle(a).position !== 'fixed') a = a.parentElement;
    if (a && a !== document.body) a.style.display = 'none';
  }
}, 200);
