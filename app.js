import {createElement as h} from 'react';
import {createRoot} from 'react-dom/client';
import LivePresenter from './components/live/LivePresenter.js';
import fx from './fixtures.js';
const Q=new URLSearchParams(location.search);const cars=Q.get('long')?fx.cars.map((c)=>({...c,model:Q.get('long'),variant:Q.get('variant')||c.variant})):fx.cars;
createRoot(document.getElementById('root')).render(h(LivePresenter,{listings:cars,onClose(){},officialNew:true,...(new URLSearchParams(location.search).get('seller')?{sellerName:Q.get('name')||'Sample Seller',sellerPhone:'0100000000'}:{}),initialLang:new URLSearchParams(location.search).get('lang')||'en'}));
