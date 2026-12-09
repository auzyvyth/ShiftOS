// The marketplace's REAL car card (ShowroomCard, size "big": price on the photo, one WhatsApp
// button) for the "give your link" ad. The car is the owner's own listing on premiummotors
// (2025 Toyota Alphard Z, RM295,000, photo from that listing). ?lng=ms|en
import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import i18n from '../../../../src/i18n/config.js';
import '../../../../src/index.css';
import './fonts.css';
import ShowroomCard from '../../../../src/components/ShowroomCard.jsx';

const lang = new URLSearchParams(location.search).get('lng') === 'en' ? 'en' : 'ms';
export const CAR = {
  id: '28934c51-e0ec-47fc-88c9-a4e44fdd49a6', slug: 'toyota-alphard-2025-2893', year: 2025, brand: 'Toyota', model: 'Alphard', variant: 'Z',
  selling_price: 295000, original_price: null, mileage: 1819, condition: 'used', body_type: 'MPV', transmission: 'Auto', fuel_type: 'Petrol',
  engine_cc: 2493, state: 'Kuala Lumpur', city: 'Titiwangsa', status: 'available', images: ['/photos/alphard-2025.jpg'],
  seller_role: 'salesman', is_model_card: false, dealer_id: 'demo',
};
i18n.changeLanguage(lang).then(() => {
  createRoot(document.getElementById('root')).render(
    <MemoryRouter><div style={{ padding: 16 }}><ShowroomCard car={CAR} size="big" priority /></div></MemoryRouter>,
  );
  setTimeout(() => { window.LINK_READY = true; }, 900);
});
