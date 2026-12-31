import React, { useState, useEffect, useCallback, useRef, useLayoutEffect, useMemo, lazy, Suspense } from 'react';
import { useModalHistory } from '../hooks/useModalHistory';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import { valLabel } from '../utils/valLabel';
import { X, RotateCcw, SlidersHorizontal, Flame, Car, Search, Sparkles, ArrowDownWideNarrow, LayoutGrid, GalleryVerticalEnd, ChevronDown } from 'lucide-react';
import { useCompare } from '../hooks/useCompare';
import MarketplaceFooter from '../components/MarketplaceFooter';
import { useCTAContext } from '../hooks/useCTAContext';
import { supabase, publicClient } from '../supabaseClient';
import { usePriceMode } from '../utils/priceMode';
import { useCardSize } from '../utils/cardSize';
import { trackEvent } from '../utils/analytics';
import { visitSource } from '../utils/refTracking';
import { cleanSearchText, activeFilterKeys, searchKey } from '../utils/searchTracking';
import { readFilters, applyScope, applySearch, applyFilters, toggleBodyType } from '../utils/showroomFilters';
import { useHasDrive } from '../utils/driveColumn';
import { useMarketplaceTracking } from '../hooks/useMarketplaceTracking';
import useTenant, { isSubdomain, getSubdomain, getStorefrontUrl } from '../hooks/useTenant';
// The showroom takes the FINE price steps (every RM5k / 10k / 50k): the wheel picks from them.
// PRICE_STEPS stays the short list for dealer-site budget buttons, and each of its steps is a fine one.
import { PRICE_STEPS_FINE as PRICE_STEPS } from '../utils/priceSteps';
import {
  BODY_TYPES, FINANCING_TYPES,
  MILEAGE_OPTIONS as MILEAGE_OPTS, CONDITION_OPTIONS as CONDITION_OPTS,
  sanitizeBrand, sanitizeBodyType, sanitizeBodyTypes, sanitizeTransmission, sanitizeFinancing,
  sanitizeState, sanitizeYear, sanitizeQ, sanitizeCondition, sanitizeMileageMax,
  sanitizeFuelType, sanitizeColour, sanitizeSellerType, sanitizeStr,
  LIVE_CARS_CACHE_KEY, readLiveCarsFallback, withTimeout,
} from '../config/marketplaceConfig';
import { readCache, writeCache } from '../utils/localCache';
import StaleListingsNotice from '../components/StaleListingsNotice';
import SearchAutocomplete from '../components/SearchAutocomplete';
import PriceAlertButton from '../components/PriceAlertButton';
import ShowroomCard, { ShowroomCardSkeleton } from '../components/ShowroomCard';
import NewBrandRow, { useNewCarBrands } from '../components/marketplace/NewBrandRow';
import BodyRail from '../components/listing/showroom/BodyRail';
import { ShowroomLogo, ShowroomActions } from '../components/listing/showroom/ShowroomTop';
import LanguageToggle from '../components/LanguageToggle';
import FilterChips from '../components/listing/showroom/FilterChips';
import SectionBoundary from '../components/SectionBoundary';
import '../components/listing/showroom/showroom.css';
import FiltersPanel, { filterTheme } from '../components/listing/FiltersPanel';
import { useAutoLoadMore } from '../hooks/useAutoLoadMore';
import { storefront as SF } from '../theme/tokens';
import { StorefrontError } from '../components/ErrorScreen';
import { themeOf, themeCss } from '../utils/storefrontTheme';
import { accentTheme, hexToRgb } from '../utils/liveAccent';
import { chosenPageColor, PAGE_COLOR_DEFAULT } from '../utils/pageAccent';
import { sv } from '../components/storefront/sections/shared';
import Select from '../components/popups/Select';

// Dealer-storefront chrome only (/cars on <sub>.drevo.my). Lazy so the
// marketplace /showroom does not download them, nor the framer-motion they
// pull in (~42 KB gz). Both are position:fixed, so loading late moves nothing.
const Header = lazy(() => import('../components/Header'));
const StickyWhatsAppButton = lazy(() => import('../components/StickyWhatsAppButton'));

/* ── Constants ──────────────────────────────────────────────────── */
// 50 at a time, the next 50 load by themselves near the bottom (owner, 2026-11-22; was 15 +
// numbered pages). useAutoLoadMore + the end line under the grid.
const PER_PAGE = 50;
// Same freshness window as the marketplace grid's saved copy.
const SEED_TTL = 30 * 60 * 1000;

/* Brands, body types, transmissions, financing, mileage bands, conditions,
   fuel types, colours, the year range and every sanitiser are IMPORTED from
   src/config/marketplaceConfig.js — the same whitelists MarketplacePage uses.
   This file used to carry its own byte-identical copy of all nine lists, so
   adding a brand in one place silently made that brand unfilterable on
   /showroom. Only the things that genuinely differ from the marketplace grid
   stay local: this page's own sort options, CAR_FIELDS (it selects
   market_avg_price) and the seller pills. */
// MET-1: one search_run per distinct filtered search per visit (what was asked,
// and how many cars it found: 0 = a search with no match), and one
// listing_impressions per distinct list (how many cars were put on screen), so a
// click rate has a bottom line. Page 2+ is the same search, not a new one.
const seenBrowse = new Set();
function trackBrowse({ surface, dealerId, filters, sort, page, count, shown }) {
  if (page > 1) return;
  const key = searchKey(surface, filters, sort);
  if (seenBrowse.has(key)) return;
  seenBrowse.add(key);
  const keys = activeFilterKeys(filters);
  const dealer = dealerId || null;
  if (keys.length) {
    trackEvent(supabase, 'search_run', { dealer_id: dealer, metadata: { surface, q: cleanSearchText(filters.q), filters: keys, results: count, sort } });
  }
  trackEvent(supabase, 'listing_impressions', { dealer_id: dealer, metadata: { surface, shown, results: count, filtered: keys.length > 0 } });
}

const SORT_OPTIONS = ['newest', 'price_asc', 'price_desc', 'year_desc', 'year_asc', 'mileage_asc'].map((value) => ({ value }));
const SELLER_TYPES = [{ value:'dealer', key:'lst.f.dealer' },{ value:'agent', key:'lst.f.agent' },{ value:'private', key:'lst.chip.privateSeller' }];

const CAR_FIELDS  = 'id,slug,listing_title,brand,model,variant,year,selling_price,original_price,mileage,transmission,fuel_type,body_type,state,colour,engine_cc,condition,previous_owners,auction_grade,interior_grade,is_recon,financing_type,images,status,created_at,market_avg_price,seller_role,seller_type,dealer_is_verified,seller_sold_count,is_model_card';
const DEALER_JOIN = 'dealer:profiles!dealer_id(dealership,site_name,subdomain,whatsapp_number,site_logo_url,brand_color,role)';

/* ── Sanitisers ─────────────────────────────────────────────────────
   Thin aliases onto the shared ones so the ~40 `san.x(...)` call sites below
   stay as they are. `price` and `page` are the only real locals: price depends
   on PRICE_STEPS (which lives in PriceDrumPicker, not the config), and only
   this grid is paginated. */
const san = {
  brand:     sanitizeBrand,
  bodyType:  sanitizeBodyType,
  tx:        sanitizeTransmission,
  financing: sanitizeFinancing,
  state:     sanitizeState,
  price:     v => { const n=parseInt(v,10); return PRICE_STEPS.some(s=>s.value===String(n)) ? n : null; },
  page:      v => { const n=parseInt(v,10); return Number.isFinite(n)&&n>=1 ? n : 1; },
  year:      sanitizeYear,
  q:         sanitizeQ,
  condition: sanitizeCondition,
  mileage:   sanitizeMileageMax,
  fuelType:  sanitizeFuelType,
  colour:    sanitizeColour,
  seller:    sanitizeSellerType,
  str:       sanitizeStr,
};

/* ── Main ───────────────────────────────────────────────────────── */
// The applied-price chip says it like the filter does: "Up to RM 100k", "From RM 50k",
// or "RM 50k – RM 100k". It read "Any – RM 100k" (2026-12-02 design pass).
function priceRangeLabel(min, max, t) {
  const lbl = (v) => PRICE_STEPS.find(s => s.value === String(v))?.label || `RM ${Number(v).toLocaleString('en-MY')}`;
  if (min && max) return `${lbl(min)} – ${lbl(max)}`;
  return max ? t('lst.chip.upTo', { p: lbl(max) }) : t('lst.chip.fromPrice', { p: lbl(min) });
}

export default function CarListingPage() {
  const { t } = useTranslation();
  useMarketplaceTracking();
  const isMarketplace = !isSubdomain();
  const { tenant, loading: tenantLoading, error: tenantError } = useTenant();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  // Keep marketplace routes off a dealer subdomain: /showroom is the all-dealer
  // search, so on a subdomain redirect it to the tenant-scoped /cars (preserving
  // any query). Defensive — the component already scopes by isSubdomain().
  useEffect(() => {
    if (!isMarketplace && window.location.pathname.startsWith('/showroom')) {
      navigate('/cars' + window.location.search, { replace: true });
    }
  }, [isMarketplace, navigate]);
  const { addToCompare, removeFromCompare, isInCompare, compareIds } = useCompare();
  const ctaCtx = useCTAContext();
  const basePath = isMarketplace ? '/showroom' : '/cars';
  // Bug fix (2026-08-20): this used to hardcode `https://drevo.my${basePath}`
  // even on a dealer subdomain, so every dealer storefront's /cars page told
  // Google "the real version of me is the root marketplace" — a different
  // page with different inventory. Point subdomain pages at their own host.
  const canonicalUrl = isMarketplace
    ? `https://drevo.my${basePath}`
    : getStorefrontUrl(getSubdomain(), basePath);

  // Subdomain storefront = dark theme (matches the rest of the dealer page);
  // marketplace = light. Drives the page surfaces below.
  // On a dealer site every colour is `var(--sf-x, <old dark value>)` (sv, shared.js): it follows
  // the dealer's Dark/Light theme + accent (storefrontTheme.js) and is the old look with no theme.
  const dark = !isMarketplace;
  const brandAccent = accentTheme(chosenPageColor(tenant) || PAGE_COLOR_DEFAULT).accent;
  const brandRgb = (hexToRgb(brandAccent) || [220, 38, 38]).join(',');
  const themeStyle = dark ? themeCss(themeOf(tenant?.storefront_layout), brandAccent) : '';
  const T = dark
    ? { pageBg:sv('bg','#08090f'), overlay:'rgba(8,9,15,0.55)',
        text:sv('text','#f3f4f6'), textMuted:sv('muted','#9ca3af'),
        // The top block: one glossy surface with the accent's faint glow at the left (the
        // marketplace header's recipe), card colour down to the page colour.
        topBg:`radial-gradient(ellipse 420px 160px at 0% 0%, rgba(var(--sf-accent-rgb, ${brandRgb}),0.14), transparent 70%), linear-gradient(180deg, ${sv('card','#12141b')} 0%, ${sv('bg','#0b0d13')} 100%)`,
        topLine:sv('border','rgba(255,255,255,0.07)'),
        field:sv('bg','rgba(255,255,255,0.06)'),
        ctl:sv('card','rgba(255,255,255,0.05)'), ctlLine:sv('border','rgba(255,255,255,0.10)'),
        ink:sv('text','#f3f4f6'), inkText:sv('bg','#0b0d13') }
    : { pageBg:'#F7F6F2', overlay:'rgba(247,246,242,0.55)',
        text:'#111827', textMuted:'#6b7280',
        topBg:'radial-gradient(ellipse 420px 160px at 0% 0%, rgba(220,38,38,0.08), rgba(220,38,38,0) 70%), linear-gradient(180deg, #ffffff 0%, #f3f4f7 100%)',
        topLine:'rgba(15,23,42,0.08)',
        field:'#F4F3EF',
        ctl:'#fff', ctlLine:'rgba(15,23,42,0.09)',
        ink:'#0f1115', inkText:'#ffffff' };
  // The ONE glossy red (marketplace: --xd-crimson, the home page's search button) or, on a
  // dealer site, the dealer's accent with the same gloss. Only the main action wears it.
  const accentFill = dark
    ? { background:`linear-gradient(180deg, rgba(255,255,255,0.18), rgba(255,255,255,0) 60%), var(--sf-theme-accent, ${brandAccent})`,
        color:'var(--sf-on-accent, #fff)', boxShadow:`0 4px 12px -4px rgba(var(--sf-accent-rgb, ${brandRgb}),0.55)` }
    : null; // marketplace uses the xd-crimson-fill class
  const accentClass = dark ? undefined : 'xd-crimson-fill';

  // Monthly | Price switch for the cards (device-remembered, src/utils/priceMode.js).
  const [priceMode, setPriceMode] = usePriceMode();
  // Grid | Big card switch (device-remembered, src/utils/cardSize.js).
  const [cardSize, setCardSize] = useCardSize();

  /* ── Parse URL params ── */
  // Every filter, read and cleaned ONCE (src/utils/showroomFilters.js). The same object builds
  // the grid's query below and, from Session 2, the live counts.
  // Read once per LINK, not per render: bodyType is a list, and a new list each render would count
  // as a new filter in the fetch's dependencies and reload the grid without end (caught 2026-12-14
  // by a request count in the Session 2 screenshot run: ~45 reloads a second).
  // `linkKey`, not `searchKey`: that name is the search-tracking helper imported above, and a local
  // string under the same name would turn any later searchKey(...) call in here into a crash.
  const linkKey = searchParams.toString();
  const linkFilters = useMemo(() => readFilters(new URLSearchParams(linkKey), PRICE_STEPS), [linkKey]);
  // Drive wheel needs its column (utils/driveColumn.js). Until the database has it, a `drive`
  // link is ignored instead of breaking the list.
  const hasDrive = useHasDrive(!!linkFilters.drive);
  const filters = useMemo(() => (linkFilters.drive && !hasDrive ? { ...linkFilters, drive: null } : linkFilters), [linkFilters, hasDrive]);
  const { brand, bodyType, transmission, state, minPrice, maxPrice, financing, yearFrom, yearTo, q,
    condition, mileageMax, hotDeals, fuelType, colour, sellerType, model, variant, area, drive } = filters;
  const sort        = ['newest','price_asc','price_desc','year_desc','year_asc','mileage_asc'].includes(searchParams.get('sort')) ? searchParams.get('sort') : 'newest';
  // Which batch of 50 is loaded. Kept with the filters it belongs to, so a new filter starts
  // at batch 1 in the same render (no fetch of batch 3 of the old search). Old ?page= links
  // just open at the top.
  const filterKey = [brand, model, variant, bodyType, state, minPrice, maxPrice, transmission, financing, yearFrom, yearTo, q, condition, mileageMax, hotDeals, fuelType, colour, sellerType, area, drive, sort].join('|');
  const [paging, setPaging] = useState({ key: filterKey, page: 1 });
  const page = paging.key === filterKey ? paging.page : 1;

  const [searchInput, setSearchInput]   = useState(q);
  // Unfiltered marketplace page 1 paints the fresh saved list on its first
  // render (the server puts one in the page, src/utils/serverSeed.js) instead
  // of skeletons. The fetch below still runs and replaces it.
  const [seed] = useState(() => {
    const unfiltered = isMarketplace && page === 1 && sort === 'newest' && !q
      && !brand && !model && !variant && !bodyType && !state && !minPrice && !maxPrice
      && !financing && !yearFrom && !yearTo && !mileageMax && !hotDeals && !condition
      && !transmission && !fuelType && !colour && !sellerType && !area && !drive;
    const hit = unfiltered ? readCache(LIVE_CARS_CACHE_KEY, SEED_TTL) : null;
    return hit?.cars?.length ? hit : null;
  });
  const [cars, setCars]                 = useState(() => seed?.cars.slice(0, PER_PAGE) || []);
  const [totalCount, setTotal]          = useState(() => seed?.totalCount || 0);
  const [loading, setLoading]           = useState(() => !seed);
  const [fetching, setFetching]         = useState(false);
  const [loadingMore, setLoadingMore]   = useState(false);
  const [moreError, setMoreError]       = useState(false);
  // The first live answer has landed (the grid may first show the device's saved 15), so the
  // next batch never races the batch-1 refresh.
  const [liveReady, setLiveReady]       = useState(false);
  const [error, setError]               = useState(null);
  // Showing the device's saved copy because the live fetch failed (marketplace,
  // unfiltered page 1 only) -- drives StaleListingsNotice.
  const [showingSaved, setShowingSaved] = useState(false);
  const [drawerOpen, setDrawerOpen]     = useState(false);
  useModalHistory(drawerOpen, () => setDrawerOpen(false));
  const initialLoad = useRef(true);
  // Stays set until the first answer lands: the fetch re-runs once while the
  // tenant check settles, and that re-run must not bring the skeletons back.
  const refreshQuietly = useRef(!!seed);

  // Sidebar / grid-cols are driven by JS so the correct layout is set on the
  // very first render — no FOUC from CSS class overrides loading after paint.
  const [isWide, setIsWide] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth > 1024
  );
  useEffect(() => {
    const update = () => {
      setIsWide(window.innerWidth > 1024);
      setIsPhone(window.innerWidth <= 767);
    };
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const [isPhone, setIsPhone] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 767);
  // The marketplace's big/grid switch is phone only, so a saved "big" never sticks on desktop.
  const gridSize = isMarketplace && !isPhone ? 'grid' : cardSize;

  // Desktop filter sidebar (dealer /cars): its Search button must stay on screen (owner, 2026-12-02).
  // The CSS max-height assumed the sidebar is already stuck, but at the top of the page it
  // starts ~220px lower, so Search sat below the fold until you scrolled. Size it to the
  // space it really has from where it starts now. Written to the element, no re-render.
  const sidebarRef = useRef(null);
  useEffect(() => {
    if (!isWide) return;
    let raf = 0;
    const fit = () => {
      raf = 0;
      const el = sidebarRef.current;
      if (!el) return;
      const top = Math.max(el.getBoundingClientRect().top, 0);
      el.style.maxHeight = `${Math.max(window.innerHeight - top - 20, 240)}px`;
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(fit); };
    fit();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    // The header hides/shows on scroll and the sidebar's sticky top slides 0.28s after it.
    const el = sidebarRef.current;
    el?.addEventListener('transitionend', queue);
    return () => {
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
      el?.removeEventListener('transitionend', queue);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [isWide]);

  useEffect(() => setSearchInput(q), [q]);

  // Search commits ONLY on submit (Enter / search-button), never per keystroke —
  // a debounced live search fired a DB query on every pause in typing, burning
  // database usage. commitSearch preserves the other active filters instead of
  // navigating to a bare ?q= (which used to wipe them).
  const commitSearch = (val) => {
    const sq = san.q(val);
    const next = new URLSearchParams(searchParams);
    sq ? next.set('q', sq) : next.delete('q');
    next.delete('page');
    setSearchParams(next, { replace:true });
  };

  // Phone search: an icon that opens the field (owner, 2026-11-21). Cancel puts the words back.
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = () => { setSearchOpen(false); setSearchInput(q); };
  const submitSearch = (val) => { commitSearch(val); setSearchOpen(false); };

  // Quick-pick chips: white pills on a hairline, selected = ink (never a tint).
  const chipBase = { flexShrink:0, display:'inline-flex', alignItems:'center', gap:'5px', height:'38px', padding:'0 14px', borderRadius:'999px', fontSize:'13px', fontWeight:'600', cursor:'pointer', whiteSpace:'nowrap', fontFamily:'inherit', transition:'background-color 120ms var(--xd-ease-out), color 120ms var(--xd-ease-out), box-shadow 120ms var(--xd-ease-out)' };
  const chip = (on) => ({ ...chipBase, border:'none', background: on ? T.ink : T.ctl, color: on ? T.inkText : T.text, boxShadow: on ? 'none' : `0 0 0 1px ${T.ctlLine}` });

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawerOpen]);

  const setParam = (key, val) => {
    const next = new URLSearchParams(searchParams);
    val ? next.set(key, val) : next.delete(key);
    next.delete('page');
    setSearchParams(next, { replace:true });
  };

  // ── Draft filters ── The filter panel edits a local draft; nothing refetches
  // until the user hits Search. Committed filters live in the URL (drive the
  // fetch, chips, share links). This stops every colour/brand tap from loading.
  const PANEL_KEYS = ['hot_deals','brand','model','variant','min_price','max_price','year_from','year_to','body_type','transmission','condition','fuel_type','mileage_max','state','financing','colour','seller_type','area','drive'];
  // The panel only ever sees values the grid would use: a link with `max_price=123` or `body_type=SUV,Foo`
  // used to put the raw text in the draft, so the sheet said "Up to RM 0.123k" while the grid ignored it.
  const panelVal = (k) => {
    const v = searchParams.get(k) || '';
    if (k === 'min_price' || k === 'max_price') return String(san.price(v) || '');
    if (k === 'body_type') return (sanitizeBodyTypes(v) || []).join(',');
    return v;
  };
  const draftFromParams = () => { const o = {}; PANEL_KEYS.forEach(k => { const v = panelVal(k); if (v) o[k] = v; }); return o; };
  const [draft, setDraft] = useState(draftFromParams);
  const committedSig = PANEL_KEYS.map(panelVal).join('|');
  // Resync the draft whenever committed (URL) filters change — apply, chip
  // removal, reset, or back/forward navigation.
  useEffect(() => { setDraft(draftFromParams()); }, [committedSig]); // eslint-disable-line
  const setDraftParam = (key, val) => setDraft(p => {
    const n = { ...p };
    if (val) n[key] = val; else delete n[key];
    if (key === 'brand') { delete n.model; delete n.variant; }
    if (key === 'model') { delete n.variant; }
    if (key === 'state') { delete n.area; }
    return n;
  });
  const draftDirty = committedSig !== PANEL_KEYS.map(k => draft[k] || '').join('|');
  const applyDraft = () => {
    const next = new URLSearchParams(searchParams);
    PANEL_KEYS.forEach(k => next.delete(k));
    Object.entries(draft).forEach(([k, v]) => { if (v) next.set(k, v); });
    next.delete('page');
    setSearchParams(next, { replace: true });
    setDrawerOpen(false);
  };

  const resetAll = () => { setSearchInput(''); setDraft({}); setSearchParams({}, { replace:true }); };

  // The marketplace layout's chips and rail write several link values in one go.
  const applyPatch = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => { v ? next.set(k, v) : next.delete(k); });
    next.delete('page');
    setSearchParams(next, { replace:true });
  };
  const newBrands = useNewCarBrands();
  const [newOpen, setNewOpen] = useState(false);

  /* ── Fetch ── */
  const reqSeq = useRef(0);
  const fetchCars = useCallback(async () => {
    if (!isMarketplace && tenantLoading) return;
    const myReq = ++reqSeq.current;
    // Same sanitised values the query below filters on, so "unfiltered" here
    // means exactly the rows the query returns.
    const isDefaultShowroom = isMarketplace && page === 1 && sort === 'newest' && !q
      && !brand && !model && !variant && !bodyType && !state && !minPrice && !maxPrice
      && !financing && !yearFrom && !yearTo && !mileageMax && !hotDeals && !condition
      && !transmission && !fuelType && !colour && !sellerType && !area && !drive;
    // Seeded cars are refreshed quietly: no skeleton, no dimmed grid over
    // cars that are already right.
    const more = page > 1;
    if (more) { setLoadingMore(true); setMoreError(false); }
    else if (refreshQuietly.current) { /* keep the seeded grid up */ }
    else if (initialLoad.current) { setLoading(true); } else { setFetching(true); }
    if (!more) setError(null);
    try {
      const from = (page-1)*PER_PAGE, to = from+PER_PAGE-1;
      // publicClient: a public read must never wait on the login lock. On
      // `supabase` a stuck lock left this grid on skeletons with the request
      // never sent (2026-10-12, signed-in seller searching "Ferrari").
      let query = publicClient
        .from('public_car_listings')
        .select(`${CAR_FIELDS}, ${DEALER_JOIN}`, more ? undefined : { count:'exact' });
      // Which cars the page may show (live, this dealer's own on a subdomain, no new-car model
      // cards on the marketplace), the search words, then every filter: ONE definition each in
      // src/utils/showroomFilters.js, shared with the live counts so they can never disagree.
      query = applyScope(query, { isMarketplace, dealerId: tenant?.id });
      query = applySearch(query, q);
      query = applyFilters(query, filters, { isMarketplace });

      if (sort==='price_asc')    query = query.order('selling_price', { ascending:true });
      else if (sort==='price_desc')  query = query.order('selling_price', { ascending:false });
      else if (sort==='year_desc')   query = query.order('year', { ascending:false });
      else if (sort==='year_asc')    query = query.order('year', { ascending:true });
      else if (sort==='mileage_asc') query = query.order('mileage', { ascending:true, nullsFirst:false });
      else                           query = query.order('created_at', { ascending:false });

      query = query.range(from, to);
      // Hard timeout: on a flaky mobile / in-app-webview connection, or a
      // stalled database, a request can neither resolve nor reject, leaving the
      // spinner up forever. withTimeout settles it into data or the fallback.
      const { data, error:err, count } = await withTimeout(query);
      if (err) throw err;
      if (myReq !== reqSeq.current) return; // a newer fetch superseded this one
      if (more) {
        // Append, skipping any car already shown (a car added meanwhile shifts the pages by one).
        setCars(prev => { const seen = new Set(prev.map(c => c.id)); return [...prev, ...(data || []).filter(c => !seen.has(c.id))]; });
        if ((data || []).length < PER_PAGE) setTotal(t => Math.min(t, (page - 1) * PER_PAGE + (data || []).length));
      } else {
        setCars(data||[]); setTotal(count||0); setShowingSaved(false);
      }
      trackBrowse({
        surface: isMarketplace ? 'marketplace' : 'storefront',
        dealerId: !isMarketplace ? tenant?.id : null,
        filters: { brand, model, variant, bodyType, state, minPrice, maxPrice, transmission, financing, yearFrom, yearTo, q, condition, mileageMax, hotDeals, fuelType, colour, sellerType, area, drive },
        sort, page, count: count || 0, shown: (data || []).length,
      });
      // Keep the device's copy of the live grid fresh from here too, so a buyer
      // who only ever lands on /showroom still has something during an outage.
      if (isDefaultShowroom && !more) writeCache(LIVE_CARS_CACHE_KEY, { cars: data || [], totalCount: count || 0 });
    } catch {
      if (myReq !== reqSeq.current) return;
      // A failed NEXT batch keeps the cars on screen and offers a retry under them.
      if (more) { setMoreError(true); return; }
      // Unfiltered marketplace page 1 only: unfiltered cars under an active
      // filter (or on a dealer's own storefront) would be wrong, not just stale.
      const saved = isDefaultShowroom ? readLiveCarsFallback() : null;
      if (saved) {
        setCars(saved.cars); setTotal(saved.cars.length); setShowingSaved(true);
      } else {
        setError('load');
      }
    }
    finally { if (myReq === reqSeq.current) { if (!more) setLiveReady(true); setLoading(false); setFetching(false); setLoadingMore(false); initialLoad.current = false; refreshQuietly.current = false; } }
  }, [page, brand, model, variant, bodyType, state, minPrice, maxPrice, transmission, financing, yearFrom, yearTo, q, condition, mileageMax, hotDeals, fuelType, colour, sellerType, area, drive, sort, isMarketplace, tenant?.id, tenantLoading]); // eslint-disable-line

  useEffect(() => { fetchCars(); }, [fetchCars]);
  const hasMore = liveReady && !error && !showingSaved && !loading && cars.length > 0 && cars.length < totalCount;
  const moreRef = useAutoLoadMore({
    hasMore: hasMore && !moreError, busy: loadingMore || fetching,
    onLoadMore: () => setPaging({ key: filterKey, page: page + 1 }),
  });

  /* Store visit tracking */
  useEffect(() => {
    if (!isMarketplace) return;
    const key = 'sv_fired_main';
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key,'1');
    trackEvent(supabase,'store_visit',{ dealer_id:null, metadata:{ source: visitSource() } });
  }, []); // eslint-disable-line

  const hasFilters = brand||bodyType||transmission||state||minPrice||maxPrice||financing||yearFrom||yearTo||q||condition||mileageMax||hotDeals||fuelType||colour||sellerType||model||variant||area||drive;

  /* Active chip list */
  const activeChips = [
    q          && { key:'q',           label:`"${q}"` },
    brand      && { key:'brand',       label:brand },
    model      && { key:'model',       label:model },
    variant    && { key:'variant',     label:t('lst.chip.variant', { v: variant }) },
    // One chip per picked body type, so "x" on SUV keeps MPV.
    ...(bodyType || []).map(bt => ({ key:`body_type:${bt}`, label:valLabel('body', bt) })),
    transmission && { key:'transmission', label:valLabel('trans', transmission) },
    state      && { key:'state',       label:state },
    area       && { key:'area',        label:area },
    (minPrice||maxPrice) && { key:'price_range', label: priceRangeLabel(minPrice, maxPrice, t) },
    financing  && { key:'financing',   label:financing === 'cash' ? t('lst.chip.cash') : financing === 'loan' ? t('lst.chip.loan') : '' },
    yearFrom   && { key:'year_from',   label:t('lst.chip.from', { y: yearFrom }) },
    yearTo     && { key:'year_to',     label:t('lst.chip.to', { y: yearTo }) },
    condition  && { key:'condition',   label:condition === 'recon' ? t('lst.chip.recon') : condition === 'used' ? t('lst.chip.used') : condition },
    mileageMax && { key:'mileage_max', label:t('lst.chip.underKm', { n: Number(mileageMax).toLocaleString('en-MY') }) },
    hotDeals   && { key:'hot_deals',   label:t('lst.chip.hotDeals') },
    fuelType   && { key:'fuel_type',   label:valLabel('fuel', fuelType) },
    colour     && { key:'colour',      label:valLabel('colour', colour) },
    drive      && { key:'drive',       label:drive },
    sellerType && { key:'seller_type', label: (() => { const st = SELLER_TYPES.find(x => x.value === sellerType); return st ? t(st.key) : sellerType; })() },
  ].filter(Boolean);

  // The search words show in the open field, so they are not a chip too.
  const filterChips = activeChips.filter(c => c.key !== 'q');

  const removeChip = key => {
    if (key==='price_range') { const n=new URLSearchParams(searchParams); n.delete('min_price'); n.delete('max_price'); n.delete('page'); setSearchParams(n,{replace:true}); }
    else if (key==='hot_deals') setParam('hot_deals','');
    else if (key.startsWith('body_type:')) setParam('body_type', toggleBodyType(bodyType, key.slice(10)));
    else if (key==='brand') { const n=new URLSearchParams(searchParams); n.delete('brand'); n.delete('model'); n.delete('variant'); n.delete('page'); setSearchParams(n,{replace:true}); }
    else if (key==='state') { const n=new URLSearchParams(searchParams); n.delete('state'); n.delete('area'); n.delete('page'); setSearchParams(n,{replace:true}); }
    else if (key==='model') { const n=new URLSearchParams(searchParams); n.delete('model'); n.delete('variant'); n.delete('page'); setSearchParams(n,{replace:true}); }
    else setParam(key,'');
  };

  const filtersProps = { isMarketplace, draft, setDraftParam, priceMode, setPriceMode };
  const fpVars = filterTheme(dark, brandAccent);
  // Each opening starts the panel fresh (main screen, not a brand list left open last time).
  const [drawerSeq, setDrawerSeq] = useState(0);
  useEffect(() => { if (drawerOpen) setDrawerSeq((n) => n + 1); }, [drawerOpen]);

  /* ── Early states ── */
  if (!isMarketplace && !tenantLoading && !tenant) {
    // tenantError = lookup failed (network/database), not a miss.
    return <StorefrontError failed={tenantError} />;
  }

  const results = (
    <>
              {showingSaved && !error && <StaleListingsNotice onRetry={fetchCars} />}
              {error && (
                <div style={{ textAlign:'center', padding:'60px 20px' }}>
                  <p style={{ color:'#dc2626', fontSize:'15px', marginBottom:'16px' }}>{t('lst.loadFailed')}</p>
                  <button onClick={fetchCars} style={{ ...(accentFill || { background:'var(--xd-crimson)', boxShadow:'var(--xd-crimson-shadow)' }), color:'#fff', border:'none', padding:'12px 24px', borderRadius:'10px', fontSize:'14px', fontWeight:'700', cursor:'pointer', fontFamily:"'Outfit',sans-serif" }}>{t('lst.tryAgain')}</button>
                </div>
              )}
              {!error && (
                <div style={{ position:'relative' }}>
                  {fetching && (
                    <div style={{ position:'absolute', inset:0, zIndex:5, background:T.overlay, borderRadius:'12px', backdropFilter:'blur(2px)', display:'flex', alignItems:'flex-start', justifyContent:'flex-end', padding:'8px' }}>
                      <span style={{ background:T.ink, color:T.inkText, fontSize:'11px', fontWeight:'700', padding:'4px 8px', borderRadius:'4px', fontFamily:"'Outfit',sans-serif" }}>{t('lst.updating')}</span>
                    </div>
                  )}
                  <div className={`cl-grid sc-grid${gridSize === 'big' ? ' sc-grid-big' : ''}`} style={{ opacity:fetching?0.5:1, transition:'opacity 0.18s' }}>
                    {loading
                      ? Array.from({ length: PER_PAGE }).map((_,i) => <ShowroomCardSkeleton key={i} dark={dark} big={gridSize === 'big'}/>)
                      : cars.length === 0
                        ? (
                          <div style={{ gridColumn:'1/-1', textAlign:'center', padding:'80px 20px' }}>
                            <Car size={48} color="#d1d5db" style={{ display:'block', margin:'0 auto 16px' }}/>
                            <p style={{ color:T.text, fontSize:'18px', fontWeight:'700', margin:'0 0 8px', fontFamily:"'Outfit',sans-serif" }}>{t('lst.noMatch')}</p>
                            <p style={{ color:T.textMuted, fontSize:'14px', margin:'0 0 24px' }}>{t('lst.noMatchHint')}</p>
                            <button onClick={resetAll} style={{ display:'inline-flex', alignItems:'center', gap:'6px', ...(accentFill || { background:'var(--xd-crimson)', boxShadow:'var(--xd-crimson-shadow)' }), border:'none', color:'#fff', fontSize:'13px', fontWeight:'700', padding:'11px 24px', borderRadius:'10px', cursor:'pointer', fontFamily:"'Outfit',sans-serif" }}>
                              <RotateCcw size={13}/> {t('lst.clearAllFilters')}
                            </button>
                          </div>
                        )
                        : cars.map((car,i) => {
                            const inCompare = isInCompare(car.id);
                            const compareFull = compareIds.length >= 4 && !inCompare;
                            return (
                              <ShowroomCard
                                key={car.id} car={car} ctaContext={ctaCtx} dark={dark} priceMode={priceMode} size={gridSize}
                                inCompare={inCompare} compareFull={compareFull}
                                onCompare={()=>{ inCompare ? removeFromCompare(car.id) : addToCompare(car.id); }}
                                priority={i===0}
                              />
                            );
                          })
                    }
                  </div>
                </div>
              )}
              {/* Next 50 load by themselves; the line says so when it truly ends. */}
              {!loading && !error && !showingSaved && cars.length > 0 && (
                <div ref={moreRef} style={{ padding:'28px 0 12px', textAlign:'center', fontSize:'13px', fontWeight:600, color:T.textMuted }}>
                  {moreError ? (
                    <button type="button" onClick={() => { setMoreError(false); setPaging({ key: filterKey, page }); fetchCars(); }}
                      style={{ background:'none', border:'none', color:T.text, font:'inherit', fontWeight:700, cursor:'pointer', minHeight:'40px' }}>
                      {t('lst.moreFailed')}
                    </button>
                  ) : cars.length < totalCount ? (
                    <span aria-live="polite">{loadingMore ? t('lst.loadingMore') : t('lst.shownOf', { n: cars.length, total: totalCount.toLocaleString() })}</span>
                  ) : (
                    <span>{t('lst.thatsAll', { count: totalCount, total: totalCount.toLocaleString(), suffix: hasFilters ? t('lst.forThisSearch') : '' })}</span>
                  )}
                </div>
              )}
    </>
  );
  const appliedChips = (
    <>
          {filterChips.length > 0 && (
            <div style={{ display:'flex', flexWrap:'wrap', gap:'6px', alignItems:'center', marginBottom:'14px' }}>
              {filterChips.map(chip=>(
                <span key={chip.key} style={{ display:'inline-flex', alignItems:'center', gap:'2px', background:T.ctl, boxShadow:`0 0 0 1px ${T.ctlLine}`, color:T.text, fontSize:'12px', fontWeight:'600', padding:'0 4px 0 11px', height:'30px', borderRadius:'999px', maxWidth:'100%', minWidth:0 }}>
                  <span style={{ minWidth:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{chip.label}</span>
                  <button onClick={()=>removeChip(chip.key)} aria-label={t('lst.removeFilter', { label: chip.label })} style={{ background:'none', border:'none', cursor:'pointer', color:T.textMuted, padding:'8px 6px', display:'flex', alignItems:'center' }}><X size={12}/></button>
                </span>
              ))}
              <button onClick={resetAll} style={{ background:'none', border:'none', cursor:'pointer', color:T.textMuted, fontSize:'12px', fontWeight:'700', minHeight:'30px', padding:'0 6px', fontFamily:'inherit' }}>
                {t('lst.clearAll')}
              </button>
            </div>
          )}
    </>
  );
  const aiTeaser = (
    <>
          {q && (
            <div style={{ display:'flex', alignItems:'center', gap:'8px', background:T.ctl, boxShadow:`0 0 0 1px ${T.ctlLine}`, borderRadius:'12px', padding:'10px 14px', marginBottom:'14px' }}>
              <Sparkles size={14} style={{ color:T.textMuted, flexShrink:0 }} />
              <span style={{ fontSize:'12.5px', fontWeight:'600', color:T.text }}>
                {t('lst.aiSoon', { q })}
              </span>
            </div>
          )}
    </>
  );
  const heading = (
    <h1 style={{ position:'absolute', width:1, height:1, margin:-1, padding:0, overflow:'hidden', clip:'rect(0 0 0 0)', whiteSpace:'nowrap', border:0 }}>
            {hotDeals ? t('lst.h1.hot') : t('lst.h1.base', { brand: brand ? ' - ' + brand : '', model: model ? ' ' + model : '', loc: state ? t('lst.title.inState', { state }).replace(', Malaysia', '') : t('lst.title.inMy') })}
          </h1>
  );

  return (
    <>
      <Helmet>
        <title>{(() => {
          if (hotDeals) return t('lst.title.hot');
          const parts = [];
          if (condition==='recon') parts.push(t('lst.title.recon'));
          if (brand) parts.push(brand);
          if (model) parts.push(model);
          if (bodyType) parts.push(bodyType.map(bt => t('lst.title.plural', { bt: valLabel('body', bt) })).join(' & '));
          const carType = parts.length ? parts.join(' ')+' ' : '';
          const loc = state ? t('lst.title.inState', { state }) : t('lst.title.inMy');
          return t('lst.title.base', { type: carType, loc });
        })()}</title>
        <meta name="description" content={t('lst.metaDesc', { loc: state ? t('lst.title.inState', { state }).replace(', Malaysia', '') : t('lst.title.inMy') })}/>
        <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1"/>
        <link rel="canonical" href={canonicalUrl}/>
        <link rel="preconnect" href="https://fonts.googleapis.com"/>
        <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet"/>
      </Helmet>

      <style>{`
        @keyframes cl-shimmer { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
        .cl-sidebar-scroll::-webkit-scrollbar { width:3px }
        .cl-sidebar-scroll::-webkit-scrollbar-thumb { background:#e5e7eb; border-radius:2px }
        .cl-brand-scroll::-webkit-scrollbar { display:none }
        .cl-chips-scroll::-webkit-scrollbar { display:none }
        .cl-drawer { position:fixed; top:0; right:0; bottom:0; width:400px; max-width:92vw; transform:translateX(100%); transition:transform .3s cubic-bezier(0.22,1,0.36,1), visibility 0s linear .3s }
        .cl-drawer.open { transform:none; transition:transform .3s cubic-bezier(0.22,1,0.36,1) }
        .cl-drawer-grab { display:none }
        @media(max-width:767px) {
          .cl-drawer { left:0; width:auto; max-width:none; top:44px; border-radius:22px 22px 0 0; transform:translateY(100%) }
          .cl-drawer-grab { display:block; width:38px; height:4px; border-radius:9px; background:var(--fp-muted); opacity:.35; margin:8px auto 0 }
        }
        @media (prefers-reduced-motion: reduce) { .cl-drawer, .cl-drawer.open { transition:none } }
        .cl-fab { display:none !important }
        .cl-phone-only { display:none !important }
        @media(max-width:767px) {
          .cl-phone-only { display:flex !important }
          .cl-desk-only { display:none !important }
          .cl-controls-hide { display:none !important }
          .cl-seg { margin-left:auto }
        }
        .cl-filter-btn-topbar { display:flex !important }
        @media(max-width:1024px) {
          .cl-fab { display:flex !important }
          .cl-sidebar-desktop { display:none !important }
          .cl-layout { flex-direction:column !important }
        }
        @media(max-width:640px) {
          .cl-topbar { flex-wrap:wrap !important }
          .cl-topbar-search { width:100% !important; flex:unset !important }
          /* Controls (sort + filters + save-search) drop to their own full-width
             row under the search and never wrap again — keeps the alert bell at
             the screen's right edge so its dropdown opens inward, not off-screen. */
          .cl-topbar-controls { width:100% !important; }
        }
      `}</style>

      {themeStyle && <style>{themeStyle}</style>}
      {!isMarketplace && <Suspense fallback={null}><Header /></Suspense>}

      {/* Drawer backdrop — above header (z-100) */}
      {drawerOpen && (
        <div onClick={()=>setDrawerOpen(false)} style={{ position:'fixed', inset:0, zIndex:1100, background:'rgba(0,0,0,0.4)', backdropFilter:'blur(4px)' }}/>
      )}

      {/* Filter drawer (2026-11-22 redesign): a bottom sheet on a phone, a side drawer on a tablet.
          The panel edits a DRAFT; the list loads once, on Search (owner: no work per tap). */}
      <div className={`cl-drawer${drawerOpen ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label={t('lst.filters')} aria-hidden={!drawerOpen}
        style={{ ...fpVars, zIndex:1110, background:'var(--fp-pg)', display:'flex', flexDirection:'column', fontFamily:"'Outfit',sans-serif", boxShadow: drawerOpen ? '0 -12px 40px rgba(0,0,0,0.18)' : 'none', visibility: drawerOpen ? 'visible' : 'hidden' }}>
        <div className="cl-drawer-grab" aria-hidden />
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 18px 12px' }}>
          <h2 style={{ margin:0, fontSize:'19px', fontWeight:'800', color:'var(--fp-text)', fontFamily:"'Outfit',sans-serif" }}>{t('lst.filters')}</h2>
          <button type="button" onClick={()=>setDrawerOpen(false)} aria-label={t('lst.closeFilters')} style={{ width:'34px', height:'34px', background:'var(--fp-row)', border:'none', cursor:'pointer', color:'var(--fp-text)', borderRadius:'999px', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <X size={17}/>
          </button>
        </div>
        <div className="cl-sidebar-scroll" style={{ flex:1, overflowY:'auto', overscrollBehavior:'contain', padding:'0 16px 8px' }}>
          {isMarketplace && (
            <button type="button" aria-pressed={!!draft.hot_deals} onClick={() => setDraftParam('hot_deals', draft.hot_deals ? '' : 'true')}
              style={{ ...chip(!!draft.hot_deals), marginBottom:'12px' }}>
              <Flame size={13} color={draft.hot_deals ? 'currentColor' : '#ea580c'}/> {t('lst.hotDeals')}
            </button>
          )}
          <FiltersPanel key={drawerSeq} {...filtersProps} wide={!isPhone}/>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:'10px', padding:'12px 16px calc(14px + env(safe-area-inset-bottom))', borderTop:'1px solid var(--fp-line)', background:'var(--fp-pg)' }}>
          <button type="button" onClick={resetAll} style={{ background:'none', border:'none', color:'var(--fp-text)', fontSize:'15px', fontWeight:'700', padding:'12px 10px', cursor:'pointer', textDecoration:'underline', textUnderlineOffset:'3px', fontFamily:"'Outfit',sans-serif" }}>
            {t('lst.reset')}
          </button>
          <button type="button" onClick={applyDraft} className={accentClass} style={{ flex:1, ...(accentFill || { background:'var(--xd-crimson)', color:'#fff', boxShadow:'var(--xd-crimson-shadow)' }), border:'none', fontSize:'16px', fontWeight:'800', borderRadius:'14px', padding:'14px', cursor:'pointer', fontFamily:"'Outfit',sans-serif", display:'flex', alignItems:'center', justifyContent:'center', gap:'8px' }}>
            <Search size={17}/> {t('lst.search')}
          </button>
        </div>
      </div>

      {isMarketplace ? (
        <main id="main-content" tabIndex={-1} style={{ background:T.pageBg, minHeight:'100vh', overflowX:'clip' }}>
          <a href="#main-content" className="shr-skip">{t('shell.skip')}</a>
          {heading}
          <div className="shr">
            {isPhone && (
              <div className="shr-top">
                <ShowroomLogo />
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <LanguageToggle />
                  <SectionBoundary silent><ShowroomActions /></SectionBoundary>
                </div>
              </div>
            )}
            <BodyRail
              isPhone={isPhone}
              picked={bodyType}
              onPick={(v) => applyPatch({ body_type: v })}
              showNew={newBrands.length > 0}
              newOpen={newOpen}
              onNew={() => setNewOpen((v) => !v)}
            />
            <div className="shr-panel">
              <div className="shr-search">
                <SearchAutocomplete
                  value={searchInput}
                  onChange={setSearchInput}
                  placeholder={t('shr.searchPh')}
                  inputStyle={{ fontSize: isPhone ? '16px' : '18px' }}
                  navigateTo={basePath}
                  onSubmit={commitSearch}
                />
                <button type="button" className="shr-go" onClick={() => commitSearch(searchInput)} aria-label={t('lst.search')}>
                  <Search size={22} aria-hidden="true" /> {t('lst.search')}
                </button>
                {!isPhone && <SectionBoundary silent><ShowroomActions /></SectionBoundary>}
              </div>
              <SectionBoundary>
                <FilterChips filters={filters} onApply={applyPatch} onMore={() => setDrawerOpen(true)}
                  moreCount={[mileageMax, state, area, fuelType, colour, sellerType, financing, drive, hotDeals, variant].filter(Boolean).length} />
              </SectionBoundary>
              {newOpen && <SectionBoundary silent><NewBrandRow brands={newBrands} /></SectionBoundary>}
              <div className="shr-bar">
                <p className="shr-count">
                  {loading ? '…' : totalCount.toLocaleString()} <span>{t('lst.carsForSale', { count: totalCount })}</span>
                </p>
                <div className="shr-tools">
                  {hasFilters && (
                    <PriceAlertButton
                      hasFilters={!(bodyType?.length > 1)}
                      filters={{ keyword:q||null, brand:brand||null, model:model||null, variant:variant||null, bodyType:bodyType?.[0]||null, state:state||null, condition:condition||null, maxPrice:maxPrice||null, minYear:yearFrom||null, maxYear:yearTo||null }}
                    />
                  )}
                  <div className="shr-sort">
                    <span>{t('shr.sortPrefix', { by: t(isPhone ? `lst.sortShort.${sort}` : `lst.sortBy.${sort}`) })}</span>
                    <ChevronDown size={16} aria-hidden="true" />
                    <Select value={sort} onChange={e=>setParam('sort',e.target.value)} aria-label={t('lst.sort')}
                      style={{ position:'absolute', inset:0, width:'100%', height:'100%', opacity:0, cursor:'pointer', border:'none', appearance:'none' }}>
                      {SORT_OPTIONS.map(o=><option key={o.value} value={o.value}>{t(`lst.sortBy.${o.value}`)}</option>)}
                    </Select>
                  </div>
                  <div role="group" aria-label={t('lst.showBy')} className="shr-seg">
                    {[['monthly',t('lst.monthly')],['price',t('lst.price')]].map(([v,label])=>(
                      <button key={v} type="button" aria-pressed={priceMode===v} onClick={()=>setPriceMode(v)}>{label}</button>
                    ))}
                  </div>
                  <button type="button" className="shr-phone shr-sort" aria-label={t(cardSize==='big' ? 'lst.grid' : 'lst.bigCards')}
                    onClick={()=>setCardSize(cardSize==='big' ? 'grid' : 'big')} style={{ background:'#fff', cursor:'pointer' }}>
                    {cardSize==='big' ? <LayoutGrid size={17}/> : <GalleryVerticalEnd size={17}/>}
                  </button>
                </div>
              </div>
              {appliedChips}
              {aiTeaser}
              {results}
            </div>
          </div>
        </main>
      ) : (
      <main id="main-content" tabIndex={-1} style={{ background:T.pageBg, minHeight:'100vh', overflowX:'clip', fontFamily:"'Outfit',sans-serif", paddingTop: dark ? '64px' : 0 }}>

        {/* ── Top block (owner, 2026-11-21: "blocky and messy") ── ONE glossy surface: search,
             sort, Monthly | Price. On a phone the search is an ICON that opens the field
             (`searchOpen`); a search in force keeps the field open with its words, so the buyer
             sees why the list is short. Desktop keeps the field open. On the subdomain the
             header is a floating fixed pill, so this block is in-flow; on the marketplace it
             sticks below the header at the height the header really occupies (--mh-h). */}
        <div className="cl-top" style={{ background:T.topBg, borderBottom:`1px solid ${T.topLine}`, position: dark ? 'static' : 'sticky', top: dark ? 'auto' : 'var(--mh-h, 64px)', transition:'top .28s ease', zIndex:20 }}>
          <div style={{ maxWidth:'1380px', margin:'0 auto', padding:'0 16px' }}>
            {/* Phone: the open field (tapped icon, or a search in force) */}
            {(searchOpen || q) && (
              <div className="cl-phone-only" style={{ display:'flex', alignItems:'center', gap:'10px', paddingTop:'10px' }}>
                <div style={{ flex:1, minWidth:0, display:'flex', alignItems:'center', gap:'6px', background: searchOpen ? T.ctl : T.field, borderRadius:'14px', boxShadow: searchOpen ? `0 0 0 2px ${T.ink}` : `0 0 0 1px ${T.ctlLine}` }}>
                  <SearchAutocomplete
                    value={searchInput}
                    onChange={setSearchInput}
                    dark={dark}
                    autoFocus={searchOpen}
                    placeholder={dark ? t('lst.searchPhDark') : t('lst.searchPh')}
                    wrapStyle={{ flex:1, minWidth:0 }}
                    formStyle={{ background:'transparent', border:'none', height:'44px' }}
                    inputStyle={{ fontSize:'16px', padding:'10px 8px 10px 4px' }}
                    navigateTo={basePath}
                    onSubmit={submitSearch}
                  />
                  {!searchOpen && q && (
                    <button type="button" onClick={()=>{ setSearchInput(''); commitSearch(''); }} aria-label={t('lst.clearSearch')}
                      style={{ flexShrink:0, width:'28px', height:'28px', marginRight:'8px', borderRadius:'999px', border:'none', background:T.ctlLine, color:T.text, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
                      <X size={14}/>
                    </button>
                  )}
                </div>
                {searchOpen && (
                  <button type="button" onClick={closeSearch}
                    style={{ flexShrink:0, background:'none', border:'none', padding:'10px 2px', color:T.text, fontSize:'14px', fontWeight:'700', cursor:'pointer', fontFamily:'inherit' }}>
                    {t('lst.cancel')}
                  </button>
                )}
              </div>
            )}

            <div className={`cl-controls${searchOpen ? ' cl-controls-hide' : ''}`} style={{ display:'flex', alignItems:'center', gap:'6px', padding:'10px 0 12px' }}>
              {/* Desktop: the field, always open */}
              <SearchAutocomplete
                value={searchInput}
                onChange={setSearchInput}
                dark={dark}
                placeholder={dark ? t('lst.searchPhDark') : t('lst.searchPh')}
                wrapClassName="cl-desk-only"
                wrapStyle={{ flex:'1 1 auto', maxWidth:'520px', marginRight:'auto' }}
                formStyle={{ background:T.field, border:'none', borderRadius:'14px', height:'46px', boxShadow:`inset 0 0 0 1px ${T.ctlLine}` }}
                inputStyle={{ fontSize:'14.5px' }}
                navigateTo={basePath}
                onSubmit={commitSearch}
              />
              {/* Phone: the icon */}
              {!q && (
                <button type="button" className="cl-phone-only" onClick={()=>setSearchOpen(true)} aria-label={t('lst.search')}
                  style={{ flexShrink:0, width:'40px', height:'40px', borderRadius:'12px', border:'none', background:T.field, color:T.text, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer' }}>
                  <Search size={18}/>
                </button>
              )}
              {/* Sort: a tight label + icon with a transparent native select laid over it */}
              <div style={{ position:'relative', flexShrink:1, minWidth:0, display:'inline-flex', alignItems:'center', gap:'6px', height:'40px', padding:'0 6px', cursor:'pointer' }}>
                <ArrowDownWideNarrow size={16} style={{ color:T.textMuted, flexShrink:0 }}/>
                <span style={{ fontSize:'13.5px', fontWeight:'700', color:T.text, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', minWidth:0 }}>{t(`lst.sortShort.${(SORT_OPTIONS.find(o=>o.value===sort)||SORT_OPTIONS[0]).value}`)}</span>
                <Select
                  value={sort}
                  onChange={e=>setParam('sort',e.target.value)}
                  aria-label={t('lst.sort')}
                  style={{ position:'absolute', inset:0, width:'100%', height:'100%', opacity:0, cursor:'pointer', border:'none', appearance:'none', fontFamily:"'Outfit',sans-serif" }}
                >
                  {SORT_OPTIONS.map(o=><option key={o.value} value={o.value}>{t(`lst.sortBy.${o.value}`)}</option>)}
                </Select>
              </div>
              <div role="group" aria-label={t('lst.showBy')} className="cl-seg" style={{ display:'inline-flex', flexShrink:0, padding:'3px', borderRadius:'999px', background:T.field }}>
                {[['monthly',t('lst.monthly')],['price',t('lst.price')]].map(([v,label])=>(
                  <button key={v} type="button" aria-pressed={priceMode===v} onClick={()=>setPriceMode(v)}
                    style={{ padding:'0 12px', height:'34px', borderRadius:'999px', border:'none', background:priceMode===v?T.ink:'transparent', color:priceMode===v?T.inkText:T.textMuted, fontSize:'12.5px', fontWeight:'700', cursor:'pointer', transition:'background-color 120ms var(--xd-ease-out), color 120ms var(--xd-ease-out)', fontFamily:'inherit' }}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ── Chips: the quick picks scroll; on phone + tablet the red Filters button is PINNED on the
            right edge (owner, 2026-12-02: "in mobile the button goes on the right"). It sits outside the
            scroller, so it never scrolls off-screen. Desktop has no button: the sidebar is open on the left. ── */}
        <div style={{ maxWidth:'1380px', margin:'0 auto', padding:'12px 16px 0' }}>
          <div style={{ display:'flex', alignItems:'center', gap:'6px' }}>
          <div className="cl-chips-scroll" style={{ flex:1, minWidth:0, display:'flex', alignItems:'center', gap:'6px', overflowX:'auto', padding:'2px 2px 4px', scrollbarWidth:'none' }}>
            <button type="button" aria-pressed={hotDeals} onClick={()=>setParam('hot_deals',hotDeals?'':'true')} style={chip(hotDeals)}>
              <Flame size={13} color={hotDeals ? 'currentColor' : '#ea580c'}/> {t('lst.hotDeals')}
            </button>
            {BODY_TYPES.map(bt=>(
              <button key={bt} type="button" aria-pressed={!!bodyType?.includes(bt)} onClick={()=>setParam('body_type',toggleBodyType(bodyType,bt))} style={chip(!!bodyType?.includes(bt))}>
                {valLabel('body', bt)}
              </button>
            ))}
          </div>
            {!isWide && <>
            <span aria-hidden style={{ width:'1px', alignSelf:'stretch', margin:'8px 2px 10px', background:T.ctlLine, flexShrink:0 }}/>
            <button type="button" onClick={()=>setDrawerOpen(true)} className={accentClass}
              style={{ ...chipBase, ...(accentFill || {}), border:'none', fontWeight:'700', gap:'6px', paddingLeft:'12px', flexShrink:0, marginBottom:'2px' }}>
              <SlidersHorizontal size={14}/> {t('lst.filters')}
              {filterChips.length > 0 && (
                <span style={{ minWidth:'18px', height:'18px', padding:'0 5px', borderRadius:'999px', background:'rgba(255,255,255,0.95)', color: dark ? `var(--sf-theme-accent, ${brandAccent})` : '#c0102f', fontSize:'11px', fontWeight:'800', display:'inline-flex', alignItems:'center', justifyContent:'center' }}>{filterChips.length}</span>
              )}
            </button>
            </>}
          </div>
        </div>

        {/* ── Main content ── */}
        <div style={{ maxWidth:'1380px', margin:'0 auto', padding:'16px 16px 80px' }}>

          {/* AI summary teaser — shows whenever a text search is active. Not built yet; this
              just sets the expectation instead of staying silent. Grey, no tint. */}
          {aiTeaser}

          {/* The page's one heading, for screen readers + search engines (visually hidden: the results row is the visible title). */}
          {heading}

          {/* Results: the count, then the filters in force (each with an x) */}
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'10px', margin:'0 0 10px' }}>
            <p style={{ margin:0, fontSize:'17px', fontWeight:'800', color:T.text, letterSpacing:'-0.01em' }}>
              {loading ? '…' : totalCount.toLocaleString()} <span style={{ fontSize:'14px', fontWeight:'600', color:T.textMuted }}>{t('lst.carsForSale', { count: totalCount })}</span>
            </p>
            {/* Grid | Big card */}
            <div role="group" aria-label={t('lst.cardSize')} style={{ display:'inline-flex', flexShrink:0, gap:'2px', padding:'3px', borderRadius:'11px', background:T.field }}>
              {[['grid', LayoutGrid, t('lst.grid')], ['big', GalleryVerticalEnd, t('lst.bigCards')]].map(([v, Icon, label]) => (
                <button key={v} type="button" aria-pressed={cardSize===v} aria-label={label} title={label} onClick={()=>setCardSize(v)}
                  style={{ width:'36px', height:'34px', borderRadius:'8px', border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', background: cardSize===v ? T.ctl : 'transparent', color: cardSize===v ? T.text : T.textMuted, boxShadow: cardSize===v ? '0 1px 2px rgba(15,23,42,0.14)' : 'none' }}>
                  <Icon size={17}/>
                </button>
              ))}
            </div>
          </div>
          {appliedChips}

          {/* ── Layout: grid LEFT + sidebar RIGHT ── */}
          <div className="cl-layout" style={{ display:'flex', gap:'24px', alignItems: isWide ? 'flex-start' : 'stretch', flexDirection: isWide ? 'row' : 'column' }}>

            {/* Car grid */}
            <div style={{ flex:1, minWidth:0 }}>
              {results}
            </div>

            {/* ── Filter sidebar — LEFT side (desktop only) ── */}
            {/* LEFT of the grid on desktop (owner, 2026-12-02; order:-1, it is still after the grid in the code). */}
            {isWide && <aside
              ref={sidebarRef}
              className="cl-sidebar-desktop cl-sidebar-scroll"
              style={{ ...fpVars, order:-1, width:'300px', flexShrink:0, background:'var(--fp-pg)', borderRadius:'18px', padding:'14px 12px 0', position:'sticky', top:'calc(var(--mh-h, 64px) + 88px)', transition:'top .28s ease', maxHeight:'calc(100vh - var(--mh-h, 64px) - 108px)', overflowY:'auto', boxShadow:'0 0 0 1px var(--fp-line)' }}
            >
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', margin:'0 4px 12px' }}>
                <h2 style={{ color:'var(--fp-text)', fontSize:'17px', fontWeight:'800', margin:0, fontFamily:"'Outfit',sans-serif" }}>{t('lst.filters')}</h2>
                {hasFilters && (
                  <button type="button" onClick={resetAll} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--fp-text)', fontSize:'13.5px', fontWeight:'700', textDecoration:'underline', textUnderlineOffset:'3px', fontFamily:"'Outfit',sans-serif", padding:0 }}>
                    {t('lst.reset')}
                  </button>
                )}
              </div>
              <FiltersPanel {...filtersProps} wide/>
              <div style={{ position:'sticky', bottom:0, background:'var(--fp-pg)', padding:'10px 0 12px', margin:'0 -2px' }}>
                <button type="button" onClick={applyDraft} disabled={!draftDirty} className={draftDirty ? accentClass : undefined}
                  style={{ width:'100%', ...(draftDirty ? (accentFill || { background:'var(--xd-crimson)', color:'#fff', boxShadow:'var(--xd-crimson-shadow)' }) : { background:'var(--fp-row)', color:'var(--fp-muted)' }), border:'none', fontSize:'15px', fontWeight:'800', borderRadius:'14px', padding:'13px', cursor: draftDirty ? 'pointer' : 'default', fontFamily:"'Outfit',sans-serif", display:'flex', alignItems:'center', justifyContent:'center', gap:'8px' }}>
                  <Search size={16}/> {t('lst.search')}
                </button>
              </div>
            </aside>}

          </div>
        </div>
      </main>
      )}

      <MarketplaceFooter />
      {!isMarketplace && <Suspense fallback={null}><StickyWhatsAppButton /></Suspense>}
    </>
  );
}
