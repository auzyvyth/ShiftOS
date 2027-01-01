import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { useAutoLoadMore } from '../hooks/useAutoLoadMore';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Helmet } from 'react-helmet';
import { useTranslation } from 'react-i18next';
import { valLabel } from '../utils/valLabel';
import { RotateCcw, Car, CarFront, Calculator, UserSearch, SlidersHorizontal, Search, ArrowRight, X, Check, Tag } from 'lucide-react';
import { useCompare } from '../hooks/useCompare';
import MarketplaceFooter from '../components/MarketplaceFooter';
import ShowroomCard, { ShowroomCardSkeleton } from '@/components/ShowroomCard';
import MarketplaceHeader from '../components/MarketplaceHeader';
import { useCTAContext } from '../hooks/useCTAContext';
import { supabase, publicClient, SUPABASE_URL } from '../supabaseClient';
import { trackEvent } from '../utils/analytics';
import { visitSource } from '../utils/refTracking';
import { chassisSearch } from '../utils/chassisCodes';
import { readCache, writeCache } from '../utils/localCache';
import { PRICE_STEPS } from '../components/PriceDrumPicker';
import SearchAutocomplete from '../components/SearchAutocomplete';
import BodyTypeCarousel from '../components/marketplace/BodyTypeCarousel';
import PopularModels from '../components/marketplace/PopularModels';
import { HomeCategories, HomeCarRow, HomeTrust, HomeGuides } from '../components/marketplace/HomeSections';
import { HomeBrands, HomeBodyTypes } from '../components/marketplace/SideMenuBrowse';
import '../components/marketplace/home.css';
import { useViewProgress } from '../hooks/useViewProgress';
import { clearCarProgress } from '../utils/viewProgress';
import BrandFeature from '../components/marketplace/BrandFeature';
import SectionBoundary from '../components/SectionBoundary';
import { useHasDeals } from '../components/marketplace/HeroDealsTab';
// FESTIVE: the CNY / Hari Raya hero, on only while ticked in the console (config/seasons.js).
import FestiveHomeHero from '../components/season/FestiveHomeHero';
import { useFestiveDark } from '../components/season/festiveParts';
import { WaveBottom } from '../components/season/motifs';
import { useSeason } from '../hooks/useSeason';
import { hubPath } from '../utils/brandHub';
import HeroSlides from '../components/marketplace/HeroSlides';
import { brandFeatureCards } from '../utils/brandFeature';
import { liveNewCarBrands } from '../utils/newCars';
import SkeletonCard from '../components/ui/SkeletonCard';
import useMarketplaceStats from '../hooks/useMarketplaceStats';
import useMarketplaceSettings from '../hooks/useMarketplaceSettings';
import SellerProofLine from '../components/SellerProofLine';
import AboutDrevo from '../components/AboutDrevo';
import StaleListingsNotice from '../components/StaleListingsNotice';
import { OG_IMAGES } from '../config/ogImages';
import {
  BRANDS, BODY_TYPES, TRANSMISSIONS, FINANCING_TYPES, SORT_OPTIONS,
  YEARS, MILEAGE_OPTIONS, CONDITION_OPTIONS, FUEL_TYPES, COLOURS,
  CAR_FIELDS, DEALER_JOIN, LIVE_CARS_CACHE_KEY, readLiveCarsFallback, withTimeout,
  dedupe, sanitizeBrand, sanitizeBodyType, sanitizeTransmission, sanitizeFinancing,
  sanitizeState, sanitizeYear, sanitizeQ, sanitizeCondition, sanitizeMileageMax,
  sanitizeFuelType, sanitizeColour, sanitizeSellerType, sanitizeStr,
} from '../config/marketplaceConfig';
import Select from '../components/popups/Select';

/* ── Constants ─────────────────────────────────────────────────────────────── */
// Loaded the first time it opens, then kept mounted (back-gesture handling
// unchanged). Not in the first download of the page.
const AdvancedSearchPanel = lazy(() => import('../components/search/AdvancedSearchPanel'));

// 50 at a time; the next 50 load by themselves near the bottom (owner, 2026-11-22).
const PER_PAGE = 50;

// Cars in each home row ("Baru disenaraikan", "Continue looking"): two rows of
// two on a phone, one row of four on a desktop.
const HOME_ROW_CARS = 4;
// The hero's car: a see-through cut-out on the drawn studio gradient (home.css).
const HERO_CAR = '/home/seal-hero.webp';
// The home rows are used + recon stock only. New-car advisor cards have their
// own way in (the New tab -> /new-cars/:brand/:model): left in, they filled every
// "All cars" slot (the newest 14 live listings were all model cards, 2026-10-22).
const notModelCard = (c) => !c.is_model_card;

/* sanitizePrice depends on PRICE_STEPS from PriceDrumPicker so lives here */
function sanitizePrice(val) {
  const n = parseInt(val, 10);
  const allowed = PRICE_STEPS.filter(s => s.value).map(s => parseInt(s.value, 10));
  return allowed.includes(n) ? n : null;
}

/* ── Main Component ─────────────────────────────────────────────────────────── */
export default function MarketplacePage() {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const ctaCtx = useCTAContext();
  const { settings: marketplaceSettings } = useMarketplaceSettings();
  const { addToCompare, removeFromCompare, isInCompare, compareIds } = useCompare();

  /* Filters from URL */
  const brand        = sanitizeBrand(searchParams.get('brand') || '');
  const bodyType     = sanitizeBodyType(searchParams.get('body_type') || '');
  const transmission = sanitizeTransmission(searchParams.get('transmission') || '');
  const state        = sanitizeState(searchParams.get('state') || '');
  const minPrice     = sanitizePrice(searchParams.get('min_price') || '');
  const maxPrice     = sanitizePrice(searchParams.get('max_price') || '');
  const financing    = sanitizeFinancing(searchParams.get('financing') || '');
  const yearFrom     = sanitizeYear(searchParams.get('year_from') || '');
  const yearTo       = sanitizeYear(searchParams.get('year_to') || '');
  const q            = sanitizeQ(searchParams.get('q') || '');
  const condition    = sanitizeCondition(searchParams.get('condition') || '');
  const mileageMax   = sanitizeMileageMax(searchParams.get('mileage_max') || '');
  const hotDeals     = searchParams.get('hot_deals') === 'true';
  const fuelType     = sanitizeFuelType(searchParams.get('fuel_type') || '');
  const colour       = sanitizeColour(searchParams.get('colour') || '');
  const sellerType   = sanitizeSellerType(searchParams.get('seller_type') || '');
  const model        = sanitizeStr(searchParams.get('model') || '');
  const variant      = sanitizeStr(searchParams.get('variant') || '');
  const sort         = ['newest','price_asc','price_desc'].includes(searchParams.get('sort')) ? searchParams.get('sort') : 'newest';

  const [searchInput, setSearchInput] = useState(q);
  useEffect(() => { setSearchInput(q); }, [q]);

  const [heroQ,        setHeroQ]        = useState('');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const advancedUsed = useRef(false);
  if (advancedOpen) advancedUsed.current = true;

  // Single nav path for every hero-search entry point (Enter, search icon,
  // Find Cars button). Budget and state used to ride along from two <select>
  // pills under the bar; those are gone, so the hero carries the query only and
  // every other filter is applied on /showroom, which has the full filter UI.
  const runHeroSearch = (val) => {
    const p = new URLSearchParams();
    const s = (val || '').trim();
    if (s) p.set('q', s);
    navigate(`/showroom${p.toString() ? `?${p}` : ''}`);
  };

  /* Stale-while-revalidate cache — only for the true default view (no filters,
     page 1, newest first): the most repeat-visited state, and small enough to
     be one cache key rather than one per filter combination. A background
     fetch always still runs and overwrites this the moment it lands — the
     cache only affects what paints before that first response arrives. */
  const CACHE_TTL = 30 * 60 * 1000; // 30 min
  const DEFAULT_GRID_CACHE_KEY = LIVE_CARS_CACHE_KEY;
  const isDefaultView = !brand && !bodyType && !transmission && !state && !minPrice && !maxPrice &&
    !financing && !yearFrom && !yearTo && !q && !condition && !mileageMax && !hotDeals &&
    !fuelType && !colour && !sellerType && !model && !variant && sort === 'newest';
  const initialCache = isDefaultView ? readCache(DEFAULT_GRID_CACHE_KEY, CACHE_TTL) : null;
  // Consumed by the first fetchCars() call only — skips forcing the loading
  // skeleton over cars we already painted instantly from cache.
  const hadCacheOnMount = useRef(!!initialCache);

  /* Data state */
  const [cars, setCars]           = useState(() => initialCache?.cars?.slice(0, PER_PAGE) || []);
  const [totalCount, setTotal]    = useState(() => initialCache?.totalCount || 0);
  const [loading, setLoading]     = useState(() => !initialCache);
  const [error, setError]         = useState(null);
  // True while the grid is showing the device's saved copy because the live
  // fetch failed -- drives StaleListingsNotice. Cleared by the next success.
  const [showingSaved, setShowingSaved] = useState(false);
  const [loadPage, setLoadPage]   = useState(1);
  const [moreError, setMoreError] = useState(false);
  // The first live answer has landed (the grid may first show the device's saved copy), so the
  // next batch never races the batch-1 refresh.
  const [liveReady, setLiveReady] = useState(false);

  /* Body-type carousels — lazy loaded when section enters viewport */
  const [bodyTypeCars, setBodyTypeCars] = useState({ Hatchback: [], Sedan: [], SUV: [], MPV: [] });
  const [bodyTypeLoading, setBodyTypeLoading] = useState(false);
  const carouselSectionRef = useRef(null);
  const carouselFetched = useRef(false);
  const heroSearchBarRef = useRef(null);

  /* Stats (fetched once, shared with the header and footer through a module
     cache, so the three of them run ONE get_marketplace_stats between them). */
  const { stats } = useMarketplaceStats();

  /* ── Analytics: fire store_visit once per session ── */
  useEffect(() => {
    const key = 'sv_fired_main';
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    trackEvent(supabase, 'store_visit', { dealer_id: null, metadata: { source: visitSource() } });
  }, []);

  /* ── Home rows: "Baru disenaraikan" (the newest live cars) and "Continue
     looking". Both render the ONE car card, ShowroomCard, so they read
     CAR_FIELDS. Fetched eagerly: they sit right under the hero. ── */
  // Start from the fresh saved list (the server puts one in the page,
  // src/utils/serverSeed.js): it is the same newest-first live cars, so the
  // row has photos on its first paint. The fetch below still runs and replaces it.
  // null = still loading (the row shows skeleton cards); [] = no cars (no row).
  const [newestPool, setNewestPool] = useState(() => {
    const seeded = (readCache(DEFAULT_GRID_CACHE_KEY, CACHE_TTL)?.cars || []).filter(notModelCard).slice(0, HOME_ROW_CARS);
    return seeded.length ? seeded : null;
  });
  /* "Continue looking" (REVISIT-1): the cars this buyer opened on this device,
     newest first, still for sale. Ids come from the device
     (src/utils/viewProgress.js); the cars are re-read live so a sold or
     removed car simply drops out. Empty = the row does not render. */
  const { list: viewed } = useViewProgress();
  const viewedKey = viewed.slice(0, HOME_ROW_CARS).map((e) => e.id).join(',');
  const [revisitPool, setRevisitPool] = useState([]);
  useEffect(() => {
    const ids = viewedKey ? viewedKey.split(',') : [];
    if (!ids.length) { setRevisitPool([]); return; }
    let alive = true;
    withTimeout(
      publicClient.from('public_car_listings')
        .select(CAR_FIELDS)
        .in('id', ids)
        .in('status', ['available', 'reserved']),
    )
      .then(({ data, error: err }) => {
        if (!alive || err) return;
        const rank = new Map(ids.map((id, i) => [id, i]));
        setRevisitPool((data || []).slice().sort((a, b) => rank.get(a.id) - rank.get(b.id)));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [viewedKey]);

  // Brands + models that have a live advisor card: the hero's New link and the
  // browse-by-brand list. Empty until loaded.
  const [newBrands, setNewBrands] = useState([]);
  const hasDeals = useHasDeals();
  // The festive hero talks about offers, so it only runs while there is at least one.
  const season = useSeason();
  const festive = hasDeals !== false ? season : null;
  const festiveDark = useFestiveDark();
  // "Explore your favourite brand" cards (BRAND-FEATURE), counted from the SAME read.
  const [featureCards, setFeatureCards] = useState([]);

  useEffect(() => {
    // On a failed or timed-out read, fill the row from the device's saved copy
    // of the live grid instead of leaving it empty during a database outage.
    withTimeout(
      publicClient.from('public_car_listings')
        .select(CAR_FIELDS)
        .in('status', ['available', 'reserved'])
        .eq('is_model_card', false)
        .order('created_at', { ascending: false })
        .limit(HOME_ROW_CARS),
    )
      .then(({ data, error: err }) => {
        if (err) throw err;
        setNewestPool(data || []);
      })
      .catch(() => setNewestPool((readLiveCarsFallback()?.cars || []).filter(notModelCard).slice(0, HOME_ROW_CARS)));

    // Three short columns over the live model cards, grouped by brand.
    withTimeout(
      publicClient.from('public_car_listings')
        .select('brand,model,selling_price,images,dealer_id,assigned_to')
        .in('status', ['available', 'reserved'])
        .eq('is_model_card', true)
        .limit(500),
    )
      .then(({ data, error: err }) => {
        if (err) return;
        setNewBrands(liveNewCarBrands(data));
        setFeatureCards(brandFeatureCards(data, SUPABASE_URL));
      })
      .catch(() => {});
  }, []);

  /* ── Fetch body type carousels — only when section enters viewport ── */
  useEffect(() => {
    const el = carouselSectionRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || carouselFetched.current) return;
      carouselFetched.current = true;
      setBodyTypeLoading(true);
      const types = ['Hatchback', 'Sedan', 'SUV', 'MPV'];
      Promise.all(
        types.map(type =>
          publicClient
            .from('public_car_listings')
            .select(CAR_FIELDS)
            .in('status', ['available', 'reserved'])
            .eq('is_model_card', false)
            .eq('body_type', type)
            .order('created_at', { ascending: false })
            .limit(10)
            .then(({ data }) => [type, data || []])
        )
      ).then(results => {
        const map = {};
        results.forEach(([type, data]) => { map[type] = data; });
        setBodyTypeCars(map);
        setBodyTypeLoading(false);
      }).catch(() => {
        setBodyTypeLoading(false);
      });
    }, { rootMargin: '200px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  /* ── Fetch cars (server-side, load-more) ── */
  const fetchCars = useCallback(async () => {
    // Consume the cache-hit flag once — the very first fetch after an instant
    // cached paint shouldn't flash the skeleton over cars already on screen.
    const usingCachedFallback = hadCacheOnMount.current;
    hadCacheOnMount.current = false;
    if (!usingCachedFallback) setLoading(true);
    if (loadPage === 1) setError(null);
    setMoreError(false);
    try {
      const from = (loadPage - 1) * PER_PAGE;
      const to   = from + PER_PAGE - 1;

      // Only run the exact COUNT on page 1. Every "load more" re-ran an exact
      // COUNT over the aggregate-heavy view, roughly doubling its cost per page;
      // the total result-set size doesn't change between pages, so page 1's
      // count stays valid for the whole scroll.
      let query = publicClient
        .from('public_car_listings')
        .select(`${CAR_FIELDS}, ${DEALER_JOIN}`, loadPage === 1 ? { count: 'exact' } : undefined)
        .in('status', ['available', 'reserved'])
        // New-car model cards live behind the hero's New pill only: every advisor has
        // one per model, so in this grid ten Proton advisors were ten identical Sagas.
        .eq('is_model_card', false);

      if (q) {
        const tokens = q.trim().split(/\s+/).filter(Boolean).slice(0, 6);
        tokens.forEach(t => {
          // Strip LIKE wildcards (% _ \) AND PostgREST filter delimiters ( , ( ) )
          // so a search token can't corrupt the .or() filter tree below.
          const s = t.replace(/[%_\\(),]/g, '');
          if (!s) return;
          // Match the token across name AND the free-text spec fields, so buyers
          // can search by feature ("bucket seats", "sunroof", "carbon pack") not
          // just brand/model/variant — the columns already hold this data.
          const parts = [
            `brand.ilike.%${s}%`, `model.ilike.%${s}%`, `variant.ilike.%${s}%`,
            `options.ilike.%${s}%`, `features.ilike.%${s}%`, `specs.ilike.%${s}%`,
          ];
          // If the token is a known chassis code (e.g. "g82"), also match the
          // brand+model it denotes — we don't store the code, so this expands the
          // query to the actual cars. and(...) keeps it precise (BMW AND an M4).
          const cc = chassisSearch(s);
          if (cc) {
            const ors = cc.models.flatMap(m => [`model.ilike.%${m}%`, `variant.ilike.%${m}%`]);
            parts.push(`and(brand.ilike.%${cc.brand}%,or(${ors.join(',')}))`);
          }
          query = query.or(parts.join(','));
        });
      }
      if (brand)        query = query.eq('brand', brand);
      if (bodyType)     query = query.eq('body_type', bodyType);
      if (state)        query = query.eq('state', state);
      if (minPrice)     query = query.gte('selling_price', minPrice);
      if (maxPrice)     query = query.lte('selling_price', maxPrice);
      if (financing)    query = query.eq('financing_type', financing);
      if (yearFrom)     query = query.gte('year', yearFrom);
      if (yearTo)       query = query.lte('year', yearTo);
      if (mileageMax)   query = query.lte('mileage', mileageMax);
      // is_hot_deal is a column on public_car_listings (migration 20260831h) --
      // the ONE definition, shared with the hero row below and with
      // get_marketplace_stats. It used to be `original_price > 0` here, which
      // called every car with a recorded list price a deal.
      if (hotDeals)     query = query.eq('is_hot_deal', true);
      if (condition)    query = query.eq('condition', condition);
      if (transmission) {
        const txVal = transmission === 'Auto' ? ['Auto','Automatic','AT'] : ['Manual','MT'];
        query = query.in('transmission', txVal);
      }
      if (fuelType)   query = query.eq('fuel_type', fuelType);
      if (colour)     query = query.ilike('colour', `%${colour}%`);
      if (model)      query = query.eq('model', model);
      if (variant)    query = query.ilike('variant', `%${variant}%`);
      // seller_role/seller_type come from public_car_listings (the listing
      // owner's profile). Mirror ShowroomCard's badge rule exactly: role
      // !== 'salesman' is "Dealer"; role === 'salesman' splits on seller_type
      // into "Private Seller" vs "Agent" (null seller_type treated as agent,
      // for standalone sellers who signed up before this field existed) — so
      // the filter and the badge can never disagree about what a card is.
      if (sellerType === 'agent') {
        query = query.eq('seller_role', 'salesman').or('seller_type.neq.private,seller_type.is.null');
      } else if (sellerType === 'private') {
        query = query.eq('seller_role', 'salesman').eq('seller_type', 'private');
      } else if (sellerType === 'dealer') {
        query = query.neq('seller_role', 'salesman');
      }

      if (sort === 'price_asc')  query = query.order('selling_price', { ascending: true });
      else if (sort === 'price_desc') query = query.order('selling_price', { ascending: false });
      else                        query = query.order('created_at',    { ascending: false });

      query = query.range(from, to);

      const { data, error: err, count } = await withTimeout(query);
      if (err) throw err;

      const rows = data || [];
      setShowingSaved(false);

      if (loadPage === 1) {
        const deduped = dedupe(rows);
        setCars(deduped);
        if (isDefaultView) {
          writeCache(DEFAULT_GRID_CACHE_KEY, { cars: deduped, totalCount: count || 0 });
          // The precacheImages() call that used to sit here wrote into an
          // 'mp-images-v1' Cache Storage bucket that nothing ever read back.
          // Car photos are cached by the service worker's runtime route now
          // (vite.config.js), which serves what the grid actually renders.
        }
      } else {
        setCars(prev => dedupe([...prev, ...rows]));
        // A short batch is the last one: the total follows what really arrived.
        if (rows.length < PER_PAGE) setTotal(t => Math.min(t, (loadPage - 1) * PER_PAGE + rows.length));
      }
      // count is only requested on page 1 (see above); don't clobber the total
      // with the null that later pages return, which would break the load-more
      // gate (cars.length >= totalCount).
      if (loadPage === 1) setTotal(count || 0);
    } catch (e) {
      console.error('[fetchCars]', e?.message || e?.code || e);
      // A failed NEXT batch keeps the cars on screen and offers a retry under them.
      if (loadPage > 1) { setMoreError(true); return; }
      // Database down or hanging. On the unfiltered first page, keep (or
      // bring back) the device's saved copy of the grid with a notice, rather
      // than an empty page. Any filtered view still gets the error: unfiltered
      // cars under an active filter would be wrong, not just stale.
      const saved = isDefaultView && loadPage === 1 && !usingCachedFallback ? readLiveCarsFallback() : null;
      if (usingCachedFallback || saved) {
        if (saved) { setCars(saved.cars); setTotal(saved.cars.length); }
        setShowingSaved(true);
      } else {
        setError('load');
      }
    } finally {
      setLoading(false);
      if (loadPage === 1) setLiveReady(true);
    }
  }, [loadPage, brand, bodyType, state, minPrice, maxPrice, transmission, financing, yearFrom, yearTo, q, condition, mileageMax, hotDeals, fuelType, colour, sellerType, model, variant, sort, isDefaultView]);

  /* Reset to page 1 whenever filter params change from outside (URL navigation) */
  useEffect(() => {
    setLoadPage(1);
  }, [brand, bodyType, state, minPrice, maxPrice, transmission, financing, yearFrom, yearTo, q, condition, mileageMax, hotDeals, fuelType, colour, sellerType, model, variant, sort]); // eslint-disable-line

  useEffect(() => {
    fetchCars();
  }, [fetchCars]);

  /* The next 50 load by themselves as the buyer nears the bottom (owner, 2026-11-22). It
     was a manual "See all" once because the footer kept running away; the end line under
     the grid ("That's all N cars") is where the footer comes back. */
  const hasMore = liveReady && !error && !showingSaved && !loading && cars.length > 0 && cars.length < totalCount;
  const moreRef = useAutoLoadMore({ hasMore: hasMore && !moreError, busy: loading, onLoadMore: () => setLoadPage((p) => p + 1) });

  /* ── Filter helpers ── */
  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
    setLoadPage(1);
  };

  const resetAll = () => { setSearchInput(''); setSearchParams({}, { replace: true }); setLoadPage(1); };

  const hasFilters = brand || bodyType || transmission || state || minPrice || maxPrice || financing || yearFrom || yearTo || q || condition || mileageMax || hotDeals || fuelType || colour || sellerType || model || variant;
  /* ── Active filter chips ── */
  const activeChips = [
    q            && { key: 'q',            label: `"${q}"` },
    brand        && { key: 'brand',        label: brand },
    bodyType     && { key: 'body_type',    label: valLabel('body', bodyType) },
    transmission && { key: 'transmission', label: valLabel('trans', transmission) },
    state        && { key: 'state',        label: state },
    (minPrice || maxPrice) && { key: 'price_range', label: `${minPrice ? PRICE_STEPS.find(s=>s.value===String(minPrice))?.label : t('lst.chip.any')} – ${maxPrice ? PRICE_STEPS.find(s=>s.value===String(maxPrice))?.label : t('lst.chip.any')}` },
    financing    && { key: 'financing',    label: financing === 'cash' ? t('lst.chip.cash') : financing === 'loan' ? t('lst.chip.loan') : '' },
    yearFrom     && { key: 'year_from',    label: t('lst.chip.from', { y: yearFrom }) },
    yearTo       && { key: 'year_to',      label: t('lst.chip.to', { y: yearTo }) },
    condition    && { key: 'condition',    label: condition === 'recon' ? t('lst.chip.recon') : condition === 'used' ? t('lst.chip.used') : condition },
    mileageMax   && { key: 'mileage_max', label: t('lst.chip.underKm', { n: Number(mileageMax).toLocaleString('en-MY') }) },
    hotDeals     && { key: 'hot_deals',   label: t('lst.chip.hotDeals') },
    fuelType     && { key: 'fuel_type',   label: valLabel('fuel', fuelType) },
    colour       && { key: 'colour',      label: valLabel('colour', colour) },
    sellerType   && { key: 'seller_type', label: sellerType === 'agent' ? t('lst.f.agent') : sellerType === 'private' ? t('lst.chip.privateSeller') : t('lst.f.dealer') },
    model        && { key: 'model',       label: model },
    variant      && { key: 'variant',     label: t('lst.chip.variant', { v: variant }) },
  ].filter(Boolean);

  /* ── Styles ── */
  const S = {
    page: {
      minHeight: '100vh',
      background: '#F7F6F2',
      fontFamily: "'Outfit', sans-serif",
      overflowX: 'hidden',
    },
    hero: {
      background: 'linear-gradient(160deg, #F2F0EC 0%, #EDE9E3 40%, #F2F0EC 100%)',
      borderBottom: '1px solid rgba(0,0,0,0.06)',
      padding: '72px 20px 48px',
      position: 'relative',
      overflow: 'hidden',
    },
    heroInner: {
      maxWidth: '860px',
      margin: '0 auto',
      textAlign: 'center',
      position: 'relative',
      zIndex: 1,
    },
    headline: {
      fontFamily: "'Bebas Neue', sans-serif",
      fontSize: 'clamp(48px, 8vw, 80px)',
      color: '#111827',
      lineHeight: '0.95',
      letterSpacing: '0.02em',
      margin: '0 0 18px',
    },
    headlineAccent: {
      color: '#dc2626',
    },
    subtitle: {
      fontSize: '17px',
      color: '#9ca3af',
      maxWidth: '560px',
      margin: '0 auto 40px',
      lineHeight: '1.6',
    },
    statsRow: {
      display: 'flex',
      gap: '12px',
      maxWidth: '680px',
      margin: '0 auto',
      flexWrap: 'wrap',
      justifyContent: 'center',
    },
    wrap: {
      maxWidth: '1360px',
      margin: '0 auto',
      padding: '0 clamp(20px, 4vw, 48px)',
    },
    brandRow: {
      padding: '24px 0',
      borderBottom: '1px solid rgba(0,0,0,0.06)',
    },
    brandScroll: {
      display: 'flex',
      gap: '8px',
      overflowX: 'auto',
      paddingBottom: '4px',
      scrollbarWidth: 'none',
    },
    filtersSection: {
      padding: '20px 0',
      borderBottom: '1px solid rgba(0,0,0,0.06)',
    },
    filterToggleBtn: {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      background: '#ffffff',
      border: '1px solid rgba(0,0,0,0.1)',
      color: '#111827',
      fontSize: '15px',
      fontWeight: '600',
      padding: '11px 20px',
      borderRadius: '10px',
      cursor: 'pointer',
      fontFamily: "'Outfit', sans-serif",
    },
    filterGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
      gap: '16px',
      marginTop: '16px',
    },
    label: {
      display: 'block',
      fontSize: '13px',
      fontWeight: '600',
      color: '#9ca3af',
      marginBottom: '8px',
      letterSpacing: '0.04em',
      textTransform: 'uppercase',
    },
    select: {
      width: '100%',
      background: '#ffffff',
      border: '1px solid rgba(0,0,0,0.1)',
      borderRadius: '10px',
      padding: '12px 16px',
      color: '#111827',
      fontSize: '15px',
      appearance: 'none',
      cursor: 'pointer',
      outline: 'none',
      fontFamily: "'Outfit', sans-serif",
    },
    chipsRow: {
      display: 'flex',
      gap: '8px',
      flexWrap: 'wrap',
      alignItems: 'center',
      padding: '14px 0 0',
    },
    chip: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: '6px',
      background: '#ECEAE4',
      border: '1px solid #E0DDD5',
      color: '#111827',
      fontSize: '13px',
      fontWeight: '600',
      padding: '5px 8px 5px 10px',
      borderRadius: '4px',
    },
    chipX: {
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      color: '#6b7280',
      padding: 0,
      display: 'flex',
      alignItems: 'center',
    },
    resultsHeader: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: '12px',
      padding: '24px 0 20px',
    },
    resultsCount: {
      fontSize: '18px',
      fontWeight: '700',
      color: '#111827',
    },
    emptyState: {
      textAlign: 'center',
      padding: '80px 20px',
      gridColumn: '1 / -1',
      maxWidth: '100%',
    },
    paginationWrap: {
      padding: '12px 0 60px',
    },
    resetBtn: {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      background: 'transparent',
      border: '1px solid rgba(0,0,0,0.1)',
      color: '#6b7280',
      fontSize: '14px',
      fontWeight: '600',
      padding: '10px 16px',
      borderRadius: '10px',
      cursor: 'pointer',
      fontFamily: "'Outfit', sans-serif",
    },
  };

  const pageTitle = (() => {
    if (hotDeals) return t('mkt.title.hot');
    const parts = [];
    if (condition === 'recon') parts.push(t('lst.title.recon'));
    else if (condition === 'local') parts.push(t('mkt.title.local'));
    if (brand) parts.push(brand);
    if (bodyType) parts.push(t('lst.title.plural', { bt: valLabel('body', bodyType) }));
    const carType = parts.length ? parts.join(' ') + ' ' : '';
    const loc = state ? t('lst.title.inState', { state }) : t('lst.title.inMy');
    return t('lst.title.base', { type: carType, loc });
  })();

  const pageDesc = (() => {
    const cnt = stats.listings ? `${stats.listings.toLocaleString()}+ ` : '';
    if (hotDeals) return t('mkt.desc.hot', { cnt });
    const parts = [];
    if (condition === 'recon') parts.push('recon');
    else if (condition === 'local') parts.push(t('mkt.title.local').toLowerCase());
    if (brand) parts.push(brand);
    if (bodyType) parts.push(valLabel('body', bodyType).toLowerCase());
    const carType = parts.length ? parts.join(' ') + ' ' : '';
    const loc = state ? `${state}, Malaysia` : 'Malaysia';
    return t('mkt.desc.base', { cnt, type: carType, loc });
  })();

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDesc} />
        <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
        <link rel="canonical" href="https://drevo.my" />
        <meta property="og:type"        content="website" />
        <meta property="og:url"         content="https://drevo.my" />
        <meta property="og:locale"      content={i18n.language === 'en' ? 'en_MY' : 'ms_MY'} />
        <meta property="og:site_name"   content="Drevo" />
        <meta property="og:title"       content={pageTitle} />
        <meta property="og:description" content={pageDesc} />
        <meta property="og:image"       content={OG_IMAGES.marketplace} />
        <meta name="twitter:card"        content="summary_large_image" />
        <meta name="twitter:title"       content={pageTitle} />
        <meta name="twitter:description" content={pageDesc} />
        <meta name="twitter:image"       content={OG_IMAGES.marketplace} />
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          "name": "Drevo",
          "url": "https://drevo.my",
          "description": t('mkt.siteDesc'),
          "potentialAction": {
            "@type": "SearchAction",
            "target": {
              "@type": "EntryPoint",
              "urlTemplate": "https://drevo.my?q={search_term_string}"
            },
            "query-input": "required name=search_term_string"
          }
        })}</script>
        {/* No font <link> here — index.html already preconnects and loads
            Bebas Neue + Outfit (300-900) asynchronously. A second stylesheet
            link in Helmet re-requests the same fonts and blocks render while
            it resolves. */}
      </Helmet>

      <style>{`
        /* ── Animations ── */
        @keyframes mp-shimmer     { 0%{background-position:-200% 0} 100%{background-position:200% 0} }
        @keyframes mp-fade-up     { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
        @keyframes mp-slide-right { from{opacity:0;transform:translateX(24px)} to{opacity:1;transform:translateX(0)} }
        @keyframes mp-pulse-ring  { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.3;transform:scale(0.6)} }

        /* ── Utility ── */
        /* .mp-brand-grid / .mp-brand-pill / .mp-brand-scroll lived here for a
           brand strip that no longer renders; nothing carried those classes.
           Removed with the footer's dead /showroom#brands link. */
        @media (hover:hover) and (pointer:fine) { .mp-reset-btn:hover { color:#111827 !important; border-color:rgba(0,0,0,.25) !important } }
        @media (hover:hover) and (pointer:fine) { .mp-chip-x:hover { opacity:.7 } }
        .mp-select:focus      { border-color:rgba(220,38,38,.5) !important; box-shadow:0 0 0 3px rgba(220,38,38,.12) }
        @media (hover:hover) and (pointer:fine) { .mp-filter-toggle:hover { background:rgba(0,0,0,.05) !important } }
        @media (hover:hover) and (pointer:fine) { .mp-next-prev:hover:not(:disabled) { background:rgba(0,0,0,.05) !important; color:#111827 !important } }
        @media (hover:hover) and (pointer:fine) { .mp-page-btn:hover { background:rgba(0,0,0,.05) !important } }
        .mp-pulse-dot         { width:7px;height:7px;border-radius:50%;background:#ef4444;display:inline-block;flex-shrink:0;animation:mp-pulse-ring 2s ease-in-out infinite }
        .mp-anim-fade         { animation:mp-fade-up .6s cubic-bezier(.22,1,.36,1) both }
        .mp-anim-d1           { animation-delay:.1s }
        .mp-anim-d2           { animation-delay:.22s }
        .mp-anim-d3           { animation-delay:.34s }
        .mp-card-slide        { animation:mp-slide-right .5s cubic-bezier(.22,1,.36,1) both }
        .mp-sidebar::-webkit-scrollbar { width:3px }
        .mp-sidebar::-webkit-scrollbar-thumb { background:#d1d0cc;border-radius:2px }
        .mp-adv-modal::-webkit-scrollbar { width:4px }
        .mp-adv-modal::-webkit-scrollbar-thumb { background:rgba(255,255,255,.15);border-radius:2px }

        /* Cars grid — showroom-style horizontal cards, two columns on desktop and
           a single column on phones (matches /showroom). */
        .mp-cars-grid > * { min-width: 0; }
        /* Small windows: three cars across instead of two very wide ones. */
        @media(min-width:641px) and (max-width:1023px) {
          .mp-cars-grid.sc-grid { grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr)); gap:16px; }
        }

        /* ── Featured cards ── */

        /* Quick filters: one segmented control per group, not a row of pills.
           Selected = ink fill; red stays reserved for the primary action. */
        .mp-seg { display:inline-flex; background:#fff; border:1px solid #E2DFD6; border-radius:8px; padding:2px; gap:2px; }
        .mp-seg-btn { font-family:'Outfit',sans-serif; font-size:12px; font-weight:600; color:#374151; background:transparent;
          border:none; border-radius:6px; padding:5px 11px; cursor:pointer; white-space:nowrap; transition:background .15s ease, color .15s ease; }
        @media (hover:hover) and (pointer:fine) { .mp-seg-btn:hover { background:#F1EFEA; color:#0f1115; } }
        .mp-seg-btn[aria-pressed="true"] { background:#0f1115; color:#fff; }
        .mp-seg-btn:focus-visible { outline:2px solid #0f1115; outline-offset:1px; }

        /* Results layout — column on mobile */
        .mp-filter-fab      { display: none; }
        .mp-desktop-sidebar { display: none; }
        .mp-cars-layout     { flex-direction: column; }
        .mp-featured-strip  { grid-template-columns: 1fr 1fr; }

        /* ── Desktop ≥900px ── */
        @media(min-width:900px) {
          .mp-filter-fab    { display: flex; }
          .mp-cars-layout   { flex-direction: row; }
        }

        /* ── Large desktop ≥1024px ── */
        @media(min-width:1024px) {
          .mp-filter-fab      { display: none; }
          .mp-desktop-sidebar { display: flex !important; }
        }

        @media(max-width:640px) {
          .mp-featured-strip { grid-template-columns:1fr !important; }
        }

        /* ── Agent band — the only seller-facing block on the buyer page.
              Sits below the results so it never competes with the search. ── */
        .mp-agent-band {
          background:#EDEAE3;
          border-top:1px solid rgba(0,0,0,0.06);
          padding:48px 0;
        }
        .mp-agent-wrap {
          max-width:1360px; margin:0 auto;
          padding:0 clamp(20px, 4vw, 48px);
          display:flex; align-items:center; justify-content:space-between;
          gap:32px; flex-wrap:wrap;
        }
        .mp-agent-copy   { flex:1 1 420px; min-width:0; }
        .mp-agent-eyebrow{
          font-family:'Outfit',sans-serif; font-size:11px; font-weight:700;
          text-transform:uppercase; letter-spacing:0.14em; color:#dc2626; margin:0 0 8px;
        }
        .mp-agent-h {
          font-family:'Bebas Neue',sans-serif; font-weight:700; font-size:clamp(22px,3vw,44px);
          line-height:1.0; letter-spacing:0.02em; color:#111827; margin:0 0 10px; overflow-wrap:anywhere;
        }
        .mp-agent-sub {
          font-family:'Outfit',sans-serif; font-size:15px; font-weight:400;
          line-height:1.5; color:#4b5563; margin:0; max-width:56ch; overflow-wrap:anywhere;
        }
        .mp-agent-actions{ flex:0 0 auto; display:flex; flex-direction:column; gap:10px; }
        .mp-agent-cta {
          display:inline-flex; align-items:center; justify-content:center; gap:8px;
          background:#dc2626; color:#fff; text-decoration:none;
          font-family:'Outfit',sans-serif; font-size:14px; font-weight:700;
          padding:13px 28px; border-radius:10px; text-align:center; max-width:100%; box-sizing:border-box;
          transition:background 0.15s ease;
        }
        @media (hover:hover) and (pointer:fine) { .mp-agent-cta:hover { background:#b91c1c; } }
        .mp-agent-trust {
          display:flex; gap:16px; flex-wrap:wrap; justify-content:center;
          font-family:'Outfit',sans-serif; font-size:12px; color:#6b7280; margin:0;
        }
        .mp-agent-trust span { display:inline-flex; align-items:center; gap:5px; }
        @media(max-width:720px) {
          .mp-agent-band    { padding:40px 0; }
          .mp-agent-wrap    { flex-direction:column; align-items:flex-start; justify-content:flex-start; gap:20px; }
          /* flex:1 1 420px on .mp-agent-copy sets a 420px *width* basis for the
             desktop row layout — once the wrap flips to column, flex-basis
             follows the main axis and that 420px becomes a forced *height*,
             leaving a huge empty gap below the copy before the CTA button. */
          .mp-agent-copy    { flex:1 1 auto; }
          .mp-agent-actions { width:100%; }
          .mp-agent-cta     { width:100%; }
          .mp-agent-trust   { justify-content:flex-start; }
        }
      `}</style>

      <MarketplaceHeader glass={!festive} />

      {advancedUsed.current && (
        <Suspense fallback={null}>
          <AdvancedSearchPanel
            open={advancedOpen}
            onClose={() => setAdvancedOpen(false)}
            text={heroQ}
            params={searchParams}
          />
        </Suspense>
      )}

      <main id="main-content" tabIndex={-1} style={S.page}>
        {/* ── Hero (owner's mockup, 2026-12-03, docs/mockups/marketplace-hero/):
              headline left, one car on a studio shadow gradient right, and a
              tabbed search card overlapping the bottom. Styles: home.css.
              HERO-SLIDES: offers picked in the console show first (HeroSlides.jsx). ── */}
        {/* HERO-SIDE: from 1280px the search card sits at the bottom right of the hero (home.css), so
              all of it is on screen on landing; narrower screens keep it under the hero. */}
        <div className={festive ? `fs fs--${festive}${festiveDark ? ' fs--dark' : ''} fs-home keep-alpha` : 'hh-top'}>
        {festive ? <SectionBoundary name="festive-hero"><FestiveHomeHero season={festive} /></SectionBoundary> : (
        <HeroSlides config={marketplaceSettings.home_hero}>
          <section className="hh">
            <div className="hh-stage" aria-hidden="true" />
            <div className="hh-slash" aria-hidden="true" />
            <div className="hh-inner">
              <div className="hh-copy">
                <h1 className="hh-h1">{t('mkt.h1a')}<span>{t('mkt.h1b')}</span></h1>
                <p className="hh-sub">{t('mkt.home.sub')}</p>
                <p className="hh-sub2">{t('mkt.home.sub2')}</p>
              </div>
              <div className="hh-car" aria-hidden="true">
                <img src={HERO_CAR} alt="" width="1904" height="958" fetchPriority="high" decoding="async" />
              </div>
            </div>
          </section>
        </HeroSlides>
        )}

        {/* Used & Recon search, with one link for new cars (owner, 2026-12-31: make the offers easy
            to find, so "New" and "Deals", which both opened /deals, are now one tab). It reads
            "New car offers" while offers are live, else "New" to a brand page. */}
        <div className="hh-search">
          <div className="hh-tabs" role="group" aria-label={t('mkt.condition')}>
            <button type="button" className="hh-tab" aria-pressed="true">
              <Car aria-hidden="true" /> {t('mkt.usedRecon')}
            </button>
            {hasDeals ? (
              <Link to="/deals" className="hh-tab hh-tab--deals" data-usage="hero_new_offers">
                <Tag aria-hidden="true" /> {t('mkt.newOffers')}
              </Link>
            ) : newBrands.length > 0 && (
              <Link to={hasDeals === false ? hubPath(newBrands[0].brand) : '/deals'} className="hh-tab" data-usage="hero_new_offers">
                <CarFront aria-hidden="true" /> {t('mkt.new')}
              </Link>
            )}
          </div>
          {/* No wrapping <form>: SearchAutocomplete has its own, and nested
              forms broke navigation. Every entry point goes through runHeroSearch. */}
          <div className="hh-card">
            <div ref={heroSearchBarRef} className="hh-field">
              <div className="hh-field-in">
                <SearchAutocomplete
                  value={heroQ}
                  onChange={setHeroQ}
                  placeholder={t('mkt.home.searchPh')}
                  navigateTo="/showroom"
                  onSubmit={val => runHeroSearch(val)}
                  formStyle={{ background:'transparent', border:'none', boxShadow:'none' }}
                  inputStyle={{ padding:'0', background:'transparent' }}
                  anchorRef={heroSearchBarRef}
                />
              </div>
            </div>
            {/* The way into the advanced search from the hero (the header search has its own). */}
            <button type="button" className="hh-adv" data-usage="hero_advanced" aria-haspopup="dialog" onClick={() => setAdvancedOpen(true)}>
              <SlidersHorizontal aria-hidden="true" /> {t('asx.title')}
            </button>
            <button type="button" className="hh-cta" data-usage="hero_search" onClick={() => runHeroSearch(heroQ)}>
              <Search aria-hidden="true" /> {t('mkt.home.findCars')}
            </button>
            <div className="hh-links">
              <Link to="/calculator"><Calculator aria-hidden="true" /> {t('mkt.home.calc')}</Link>
              <i aria-hidden="true" />
              <Link to="/find-me" className="hh-link--findme"><UserSearch aria-hidden="true" /> {t('mkt.findMe')}</Link>
            </div>
          </div>
        </div>
        {festive && <span className="fs-wave--page"><WaveBottom color="#fff" /></span>}
        </div>

        <div className="hm-wrap">
          <HomeCategories />
          <HomeBrands newBrands={newBrands} />
          <HomeBodyTypes />
          <HomeCarRow title={t('mkt.row.newest')} cars={newestPool} to="/showroom" underline ctaContext={ctaCtx} />
          <HomeTrust />
          <HomeGuides />
          {/* Under the guides (owner, 2026-12-03). */}
          {revisitPool.length > 0 && (
            <HomeCarRow
              title={t('mkt.home.resume')}
              cars={revisitPool}
              ctaContext={ctaCtx}
              action={(
                <button type="button" className="hm-all" onClick={clearCarProgress}>{t('mkt.row.clear')}</button>
              )}
            />
          )}
        </div>

        {/* ── Quick-filter strip — same #F7F6F2 the hero ramp ends on, so it reads
              as the continuation of the hero rather than a separate beige band
              bolted under a dark one. Same container/gutter token as the hero and
              trust strip so every left edge down the fold lines up. ── */}
        <section style={{ background: '#F7F6F2', padding: '16px 0', borderTop: '1px solid rgba(0,0,0,0.06)' }}>
          <div style={{ maxWidth: '1360px', margin: '0 auto', padding: '0 clamp(20px, 4vw, 48px)' }}>
            <div className="mp-quick">
              {[
                { groupLabel: t('mkt.grp.condition'), pills: [
                  { label: t('lst.chip.used'),          paramKey: 'condition', paramVal: 'used' },
                  { label: t('lst.chip.recon'),paramKey: 'condition', paramVal: 'recon' },
                ]},
                { groupLabel: t('mkt.grp.body'), pills: [
                  { label: valLabel('body','Sedan'),     paramKey: 'body_type', paramVal: 'Sedan' },
                  { label: 'SUV',       paramKey: 'body_type', paramVal: 'SUV' },
                  { label: valLabel('body','Hatchback'), paramKey: 'body_type', paramVal: 'Hatchback' },
                  { label: 'MPV',       paramKey: 'body_type', paramVal: 'MPV' },
                ]},
                { groupLabel: t('mkt.grp.gearbox'), pills: [
                  { label: valLabel('trans','Auto'),   paramKey: 'transmission', paramVal: 'Auto' },
                  { label: valLabel('trans','Manual'), paramKey: 'transmission', paramVal: 'Manual' },
                ]},
                // Budget = a max price, taken from PRICE_STEPS values so the
                // showroom's sanitizePrice accepts it. Brand = the biggest local brands.
                { groupLabel: t('mkt.grp.budget'), pills: [
                  { label: t('mkt.budget.u30'),  paramKey: 'max_price', paramVal: '30000' },
                  { label: t('mkt.budget.u60'),  paramKey: 'max_price', paramVal: '60000' },
                  { label: t('mkt.budget.u100'), paramKey: 'max_price', paramVal: '100000' },
                ]},
                { groupLabel: t('mkt.grp.brand'), pills: ['Perodua', 'Proton', 'Toyota', 'Honda'].map(b => (
                  { label: b, paramKey: 'brand', paramVal: b }
                )) },
              ].map(({ groupLabel, pills }) => (
                <div key={groupLabel} style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                  <span style={{ fontSize: '10px', fontWeight: '700', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.08em', fontFamily: "'Outfit',sans-serif", whiteSpace: 'nowrap' }}>{groupLabel}</span>
                  <div className="mp-seg" role="group" aria-label={groupLabel}>
                  {pills.map(({ label, paramKey, paramVal }) => {
                    const isActive = searchParams.get(paramKey) === paramVal;
                    return (
                      <button
                        key={label}
                        className="mp-seg-btn"
                        aria-pressed={isActive}
                        onClick={() => navigate(`/showroom?${paramKey}=${encodeURIComponent(paramVal)}`)}
                      >{label}</button>
                    );
                  })}
                  </div>
                </div>
              ))}
            </div>
            <PopularModels />
          </div>
        </section>

        {/* Brand cards (BRAND-FEATURE, owner 2026-12-09): right under the search + quick filters,
            above the car rows, so a new-car buyer sees them without scrolling past used stock and
            each brand hub gets a link from the home page. Hidden until a brand has a live advisor. */}
        <SectionBoundary name="brand-cards" silent><BrandFeature cards={featureCards} /></SectionBoundary>

        {/* No seam accent here any more. That red line existed only to soften the
            hard cut where a near-black hero met the light body — with the fold
            light end to end there is no cut to patch, and the line would just be
            decoration that encodes nothing. */}

        {/* ── Body Type Carousels — lazy loaded ── */}
        <section ref={carouselSectionRef} style={{ background: '#EDEAE3', padding: '48px 0', borderBottom: '1px solid rgba(0,0,0,0.06)' }}>
          <style>{`
            .btc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 32px 28px; }
            .btc-scroll::-webkit-scrollbar { display: none; }
            @media (max-width: 768px) {
              .btc-grid { grid-template-columns: 1fr !important; gap: 36px !important; }
              .btc-inner { padding: 0 8px !important; }
            }
          `}</style>
          <div className="btc-inner" style={{ maxWidth: 1360, margin: '0 auto', padding: '0 clamp(20px, 4vw, 48px)' }}>
            <div style={{ marginBottom: 24 }}>
              <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.14em', color: '#DC2626', fontFamily: "'Outfit',sans-serif" }}>{t('mkt.cat.eyebrow')}</p>
              <h2 style={{ margin: 0, fontSize: 'clamp(22px,3vw,32px)', fontWeight: 700, color: '#111827', fontFamily: "'Bebas Neue',sans-serif", letterSpacing: '0.02em' }}>{t('mkt.cat.title')}</h2>
            </div>
            <div className="btc-grid">
              <BodyTypeCarousel title={t('mkt.cat.hatchTitle')}  eyebrow={t('mkt.cat.hatchSub')}       bodyType="Hatchback" cars={bodyTypeCars.Hatchback} loading={bodyTypeLoading} ctaContext={ctaCtx} />
              <BodyTypeCarousel title={t('mkt.cat.sedanTitle')}         eyebrow={t('mkt.cat.sedanSub')}       bodyType="Sedan"     cars={bodyTypeCars.Sedan}    loading={bodyTypeLoading} ctaContext={ctaCtx} />
              {/* Thin divider between rows */}
              <div style={{ gridColumn: '1 / -1', borderTop: '1px solid rgba(0,0,0,0.09)', margin: '4px 0' }} />
              <BodyTypeCarousel title={t('mkt.cat.suvTitle')}           eyebrow={t('mkt.cat.suvSub')}     bodyType="SUV"       cars={bodyTypeCars.SUV}      loading={bodyTypeLoading} ctaContext={ctaCtx} />
              <BodyTypeCarousel title={t('mkt.cat.mpvTitle')}           eyebrow={t('mkt.cat.mpvSub')}   bodyType="MPV"       cars={bodyTypeCars.MPV}      loading={bodyTypeLoading} ctaContext={ctaCtx} />
            </div>
          </div>
        </section>

        <div style={S.wrap}>
          {/* Two-column layout */}
          <div className="mp-cars-layout" style={{ display:'flex', gap:'28px', alignItems:'flex-start', paddingTop:'40px' }}>

            {/* Left: results */}
            {/* width 100%: below 900px the layout is a COLUMN with align-items
                flex-start, so without it this box shrank to one 327px card and
                the grid sat in a narrow strip on the left (641-899px). */}
            <div id="mp-results" style={{ flex:1, minWidth:0, width:'100%' }}>
              {/* Active chips */}
              {activeChips.length > 0 && (
                <div style={{ ...S.chipsRow, paddingTop:0, marginBottom:'16px' }}>
                  <span style={{ fontSize:'13px', color:'#6b7280', marginRight:'4px' }}>{t('mkt.active')}</span>
                  {activeChips.map(chip => (
                    <span key={chip.key} style={S.chip}>
                      {chip.label}
                      <button className="mp-chip-x" style={S.chipX} onClick={() => {
                        if (chip.key === 'hot_deals') setParam('hot_deals', '');
                        else if (chip.key === 'price_range') { setParam('min_price', ''); setParam('max_price', ''); }
                        else setParam(chip.key, '');
                      }} aria-label={t('lst.removeFilter', { label: chip.label })}>
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                  <button className="mp-reset-btn" style={{ ...S.resetBtn, padding:'4px 10px', fontSize:'12px' }} onClick={resetAll}><RotateCcw size={11}/> {t('lst.clearAll')}</button>
                </div>
              )}

              {/* Results header */}
              <div style={S.resultsHeader}>
                <div style={S.resultsCount}>
                  {loading ? t('mkt.loading') : t('mkt.found', { count: totalCount, n: totalCount.toLocaleString() })}
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:'10px' }}>
                  <label htmlFor="sort-select" style={{ fontSize:'14px', color:'#374151', whiteSpace:'nowrap' }}>{t('mkt.sortBy')}</label>
                  <Select id="sort-select" className="mp-select" style={{ ...S.select, width:'auto', fontSize:'14px', padding:'9px 14px' }} value={sort} onChange={e => setParam('sort', e.target.value)}>
                    {SORT_OPTIONS.map(o => <option key={o.value} value={o.value} style={{ background:'#fff' }}>{t(`lst.sortBy.${o.value}`)}</option>)}
                  </Select>
                </div>
              </div>

              {showingSaved && !error && <StaleListingsNotice onRetry={fetchCars} />}

              {/* Error */}
              {error && (
                <div style={{ textAlign:'center', padding:'60px 20px' }}>
                  <p style={{ color:'#f87171', fontSize:'17px', marginBottom:'20px' }}>{t('lst.loadFailed')}</p>
                  <button onClick={fetchCars} style={{ background:'#dc2626', color:'#fff', border:'none', padding:'14px 28px', borderRadius:'10px', fontSize:'16px', fontWeight:'700', cursor:'pointer', fontFamily:"'Outfit',sans-serif" }}>{t('lst.tryAgain')}</button>
                </div>
              )}

              {/* Cars grid */}
              {!error && (
                <div className="mp-cars-grid sc-grid" style={{ paddingBottom: 48 }}>
                  {loading && loadPage === 1
                    ? Array.from({ length: PER_PAGE }).map((_, i) => <ShowroomCardSkeleton key={i} />)
                    : cars.length === 0
                      ? (
                        <div style={S.emptyState}>
                          <Car size={56} color="#374151" style={{ marginBottom:'20px' }} />
                          <p style={{ color:'#6b7280', fontSize:'19px', fontWeight:'600', marginBottom:'12px' }}>{t('lst.noMatch')}</p>
                          <p style={{ color:'#4b5563', fontSize:'16px', marginBottom:'28px' }}>{t('mkt.emptyHint')}</p>
                          <button onClick={resetAll} style={{ background:'#dc2626', color:'#fff', border:'none', padding:'14px 32px', borderRadius:'10px', fontSize:'16px', fontWeight:'700', cursor:'pointer', fontFamily:"'Outfit',sans-serif" }}>{t('mkt.browseAll')}</button>
                        </div>
                      )
                      : cars.map((car, i) => {
                          const inCompare = isInCompare(car.id);
                          const compareFull = compareIds.length >= 4 && !inCompare;
                          // ShowroomCard renders its own seller (Agent/Dealer) badge and
                          // compare control, so no wrapping overlays are needed here.
                          return (
                            <ShowroomCard
                              key={car.id}
                              car={car}
                              ctaContext={ctaCtx}
                              inCompare={inCompare}
                              compareFull={compareFull}
                              onCompare={() => { inCompare ? removeFromCompare(car.id) : addToCompare(car.id); }}
                              priority={i === 0}
                            />
                          );
                        })
                  }
                </div>
              )}

              {/* Next 50 load by themselves; the line says so when it truly ends. */}
              {!error && !showingSaved && cars.length > 0 && !(loading && loadPage === 1) && (
                <div ref={moreRef} style={{ textAlign:'center', padding:'4px 0 56px', fontFamily:"'Outfit',sans-serif", fontSize:'13px', fontWeight:600, color:'#6b7280' }}>
                  {moreError ? (
                    <button type="button" onClick={fetchCars} style={{ background:'none', border:'none', color:'#111827', font:'inherit', fontWeight:700, cursor:'pointer', minHeight:'40px' }}>
                      {t('lst.moreFailed')}
                    </button>
                  ) : cars.length < totalCount ? (
                    <span aria-live="polite">{loading ? t('lst.loadingMore') : t('lst.shownOf', { n: cars.length, total: totalCount.toLocaleString() })}</span>
                  ) : (
                    <span>{t('lst.thatsAll', { count: totalCount, total: totalCount.toLocaleString(), suffix: hasFilters ? t('lst.forThisSearch') : '' })}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* ── Agent band ──────────────────────────────────────────────────────
          The marketplace had no route to Salesman Lite anywhere in its body —
          every loud CTA pointed at the RM299 dealer plan, so the free product
          we actually market was invisible on our highest-traffic page. Placed
          below the results deliberately: the buyer's job is done by the time
          they reach it, so it recruits sellers without taxing the search. */}
      <section className="mp-agent-band">
        <div className="mp-agent-wrap">
          <div className="mp-agent-copy">
            <p className="mp-agent-eyebrow">{t('mkt.agent.eyebrow')}</p>
            <h2 className="mp-agent-h">{t('mkt.agent.h')}</h2>
            <p className="mp-agent-sub">
              {t('mkt.agent.sub')}
            </p>
            <SellerProofLine className="mp-agent-sub" style={{ fontWeight: 700 }} />
          </div>
          <div className="mp-agent-actions">
            {/* Deliberately un-instrumented: analytics_events.event_type has a
                CHECK that would silently reject a new 'agent_band_cta' value,
                and tagging the link ?src= would overwrite the visitor's real
                acquisition channel (refTracking.js:17 — an explicit src wins).
                Measuring this band needs its own CHECK migration. */}
            <Link to="/for-salesmen" className="mp-agent-cta xd-crimson-fill">
              {t('mkt.agent.cta')} <ArrowRight size={15} />
            </Link>
            <p className="mp-agent-trust">
              <span><Check size={13} /> {t('mkt.agent.free')}</span>
              <span><Check size={13} /> {t('mkt.agent.noCard')}</span>
            </p>
          </div>
        </div>
      </section>

      <AboutDrevo />

      <MarketplaceFooter />
    </>
  );
}
