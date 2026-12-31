import {createElement as h} from 'react';
import {createRoot} from 'react-dom/client';
import LivePresenter from './components/live/LivePresenter.js';
import fx from './fixtures.js';
createRoot(document.getElementById('root')).render(h(LivePresenter,{listings:fx.cars,onClose(){},officialNew:true,...(new URLSearchParams(location.search).get('seller')?{sellerName:'Sample Seller',sellerPhone:'0100000000'}:{}),initialLang:new URLSearchParams(location.search).get('lang')||'en'}));
