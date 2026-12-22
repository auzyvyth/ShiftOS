import { GATE_FROM, needsAlertsGate, onSellerDashboard } from '../src/utils/alertsGate.js';
let pass = 0, fail = 0;
const eq = (name, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? pass++ : fail++; if (!ok) console.log('FAIL', name, JSON.stringify(a), '!=', JSON.stringify(b)); };

const NEW = { role: 'salesman', onboarding_complete: true, created_at: '2026-12-22T03:00:00Z' };
eq('new seller, no device = gated', needsAlertsGate(NEW, false), true);
eq('new seller, has a device = not gated', needsAlertsGate(NEW, true), false);
eq('failed device read = not gated', needsAlertsGate(NEW, null), false);
eq('existing seller = not gated', needsAlertsGate({ ...NEW, created_at: '2026-12-01T00:00:00Z' }, false), false);
eq('created exactly at the cutoff = gated', needsAlertsGate({ ...NEW, created_at: GATE_FROM }, false), true);
eq('one second before the cutoff (MYT) = not gated', needsAlertsGate({ ...NEW, created_at: '2026-12-21T15:59:59Z' }, false), false);
eq('signup not finished = not gated (the signup page has its own step)', needsAlertsGate({ ...NEW, onboarding_complete: false }, false), false);
eq('buyer = not gated', needsAlertsGate({ ...NEW, role: 'buyer' }, false), false);
eq('dealer = not gated', needsAlertsGate({ ...NEW, role: 'dealer' }, false), false);
eq('no created_at = not gated', needsAlertsGate({ ...NEW, created_at: null }, false), false);
eq('no profile = not gated', needsAlertsGate(null, false), false);
eq('extended to everyone by moving the date back', needsAlertsGate({ ...NEW, created_at: '2026-01-01T00:00:00Z' }, false, '2020-01-01'), true);

eq('/salesman', onSellerDashboard('/salesman'), true);
eq('/salesman-lite', onSellerDashboard('/salesman-lite'), true);
eq('/salesman-lite/leads', onSellerDashboard('/salesman-lite/leads'), true);
eq('/salesman-premium/settings', onSellerDashboard('/salesman-premium/settings'), true);
eq('/salesman-onboarding is not the dashboard', onSellerDashboard('/salesman-onboarding'), false);
eq('/salesman-onboarding/lite', onSellerDashboard('/salesman-onboarding/lite'), false);
eq('/salesman-setup', onSellerDashboard('/salesman-setup'), false);
eq('public seller page', onSellerDashboard('/s/someone'), false);
eq('marketplace', onSellerDashboard('/'), false);

console.log(`alertsGate: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
