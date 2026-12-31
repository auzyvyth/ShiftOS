import {createElement as h} from 'react';
import {createRoot} from 'react-dom/client';
import LivePresenter from './components/live/LivePresenter.js';
import fx from './fixtures.js';
createRoot(document.getElementById('root')).render(h(LivePresenter,{listings:fx.cars,onClose(){},officialNew:true,initialLang:new URLSearchParams(location.search).get('lang')||'en'}));
