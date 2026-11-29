// The REAL "This week" call list (src/components/crm/ThisWeek.jsx) on SAMPLE buyers, on Premium's dark card.
import React from 'react';
const day = 864e5, ago = (d) => new Date(Date.now() - d * day).toISOString(), ahead = (d) => new Date(Date.now() + d * day).toISOString().slice(0, 10);
const car = (year, brand, model) => ({ year, brand, model });
export const SAMPLE_LEADS = [
  { id: 'l1', stage: 'new', buyer_name: 'Hafiz Rahman', phone: '60123456701', created_at: ago(3), last_contacted_at: null, car_listings: car(2026, 'Proton', 'X50') },
  { id: 'l2', stage: 'negotiating', buyer_name: 'Aina Zulkifli', phone: '60123456702', created_at: ago(14), last_contacted_at: ago(6), car_listings: car(2026, 'Perodua', 'Myvi') },
  { id: 'l3', stage: 'contacted', buyer_name: 'Ravi Kumar', phone: '60123456703', created_at: ago(20), last_contacted_at: ago(9), car_listings: car(2026, 'Honda', 'City') },
  { id: 'l4', stage: 'new', buyer_name: 'Mei Ling Tan', phone: '60123456704', created_at: ago(2), last_contacted_at: null, car_listings: car(2026, 'Toyota', 'Vios') },
];
export const SAMPLE_CUSTOMERS = [
  { id: 'c1', name: 'Faizal Hassan', phone: '60123456705', car_year: 2023, car_brand: 'Perodua', car_model: 'Axia', road_tax_expiry: ahead(12) },
];
