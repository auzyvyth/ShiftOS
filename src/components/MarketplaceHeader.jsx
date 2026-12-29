// MarketplaceHeader: the white bar on top of every drevo.my marketplace page (showroom, car pages,
// Find me, articles, plans...). Not used on dealer subdomain sites (those use Header.jsx) or the
// seller mini pages (/s/<slug>, their own header in components/agent/site).
// Reads: `profiles` (the signed-in user's OWN row: role + plan columns to pick their home, plus
//        full_name + avatar_url for the round account icon), marketplace settings + stats hooks,
//        saved cars (device). Writes nothing.
// Children: HeaderAccountButton (signed-in picture), LanguageToggle, AnnouncementBar, SavedCarsPanel.
import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import LanguageToggle from './LanguageToggle';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  X, Flame, Menu, Heart, Search, ChevronDown, Car, Sparkles, RefreshCw, LayoutGrid,
  LayoutDashboard, Tag, Handshake, PlusCircle, BookOpen, FileCheck, FileText, GitCompare, ArrowUpRight,
  User,
  UserPlus,
  Bot,
  SlidersHorizontal,
} from 'lucide-react';
import { advFrom, countAdv } from '../utils/advancedSearch';
import { useSavedCars } from '../hooks/useSavedCars';
import { supabase } from '../supabaseClient';
import AnnouncementBar from './AnnouncementBar';
import HeaderAccountButton from './HeaderAccountButton';
import useMarketplaceSettings from '../hooks/useMarketplaceSettings';
import useMarketplaceStats from '../hooks/useMarketplaceStats';
import { routeForProfile, isSellerRole, ROUTE_PROFILE_COLUMNS } from '../hooks/useRoleRedirect';
import { useHideOnScroll } from '../hooks/useHideOnScroll';

// Loaded the first time it opens, then kept mounted (close animation and
// back-gesture handling unchanged). Not in the first download of the page.
const SavedCarsPanel = lazy(() => import('./SavedCarsPanel'));
const AdvancedSearchPanel = lazy(() => import('./search/AdvancedSearchPanel'));

export default function MarketplaceHeader({ hideAnnouncement = false, glass = false }) {
  const { t } = useTranslation();
  const [scrolled, setScrolled]     = useState(false);
  const [menuOpen, setMenuOpen]     = useState(false);
  const [mSection, setMSection]     = useState(null);   // mobile accordion open section
  // Which desktop mega panel is pinned open. The panels used to open on hover
  // ONLY, so between 980px (where the mobile sheet stops) and a mouse they were
  // unreachable — a tablet in landscape got the desktop nav with no hover, and
  // keyboard users could never open them at all. Hover still works; this adds
  // click and focus.
  const [megaOpen, setMegaOpen]     = useState(null);
  const [savedOpen, setSavedOpen]   = useState(false);
  const savedUsed = useRef(false);
  if (savedOpen) savedUsed.current = true;
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ]                   = useState('');
  // Advanced search, hung under the search row. It lives only as long as that row is open.
  const [advOpen, setAdvOpen]       = useState(false);
  const [advPicked, setAdvPicked]   = useState(null); // the panel's own count while it is open
  const advUsed = useRef(false);
  if (advOpen) advUsed.current = true;
  useEffect(() => { if (!searchOpen) setAdvOpen(false); }, [searchOpen]);
  const { savedIds }                = useSavedCars();
  const { settings }                = useMarketplaceSettings();
  // Hot Deals is only a nav entry when there is something behind it. The hero
  // shelf on the marketplace has always been gated this way; the header and
  // footer were not, so with an empty shelf every "Hot Deals" tap in the site
  // chrome landed on "No cars match your filters".
  const { stats }                   = useMarketplaceStats();
  const hasHotDeals                 = stats.hotDeals > 0;
  // Auth-aware header link. Signed-out → "Sign In". A business user (dealer/
  // salesman/…) → "Dashboard" to their panel. A buyer (session, no business role)
  // → "My Account" (/account). null = not logged in.
  // It also carries the user's own picture + name for the round account icon
  // (HeaderAccountButton): read from the same profiles row, no extra query.
  const [authLink, setAuthLink]     = useState(null);
  // Auto-hiding chrome: the bar gives its 70px back while you read down the
  // page and returns the moment you scroll up. Sticky already worked (.mh-root
  // below) — what was missing is that it never got out of the way.
  //
  // Pinned visible whenever something that LIVES IN the bar is open: the mobile
  // sheet, the saved-cars panel, the search field, a click-pinned mega panel.
  // Every one of those renders from inside .mh-root, so translating the bar
  // off-screen would take the panel and its close button with it. The mobile
  // sheet also scroll-locks the body, and a locked page must not move the bar.
  //
  // offset 90 > the 70px bar: the announcement strip scrolls away first, so
  // nothing hides until the header is genuinely stuck to the top.
  const headerVisible = useHideOnScroll({
    offset: 90,
    locked: menuOpen || savedOpen || searchOpen || megaOpen !== null,
  });

  const rootRef = useRef(null);
  const barRef = useRef(null);
  const searchInputRef = useRef(null);
  const navigate = useNavigate();
  const { search, pathname } = useLocation();
  // /showroom has its own search in its top block: one search icon per screen, not two.
  const pageHasSearch = /^\/showroom\/?$/.test(pathname);
  const isHotDeals = new URLSearchParams(search).get('hot_deals') === 'true';

  const partnerWa = `https://wa.me/${settings.support_whatsapp}?text=${encodeURIComponent("Hi! I'm interested in partnering with Drevo / DrevoOS for my dealership. Can we discuss?")}`;

  const BROWSE = [
    { to: '/showroom',                  Icon: LayoutGrid, label: t('shell.allCars'),       desc: t('shell.allCarsDesc') },
    { to: '/showroom?condition=used',   Icon: Car,        label: t('shell.usedCars'),      desc: t('shell.usedCarsDesc') },
    { to: '/showroom',                  Icon: Sparkles,   label: t('shell.newCars'),       desc: t('shell.newCarsDesc') },
    { to: '/showroom?condition=recon',  Icon: RefreshCw,  label: t('shell.reconImport'), desc: t('shell.reconImportDesc') },
    // Not a filtered view (it holds the post form), so it is never a dead end
    // and needs no has-rows gate.
    { to: '/find-me',                   Icon: Search,     label: t('shell.findMe'),  desc: t('shell.findMeDesc') },
  ];
  const DEALERS = [
    { to: '/shiftos#features', Icon: PlusCircle,      label: t('shell.listStock'), desc: t('shell.listStockDesc') },
    { to: '/shiftos',          Icon: LayoutDashboard, label: t('shell.drevoOs'),         desc: t('shell.drevoOsDesc') },
    { to: '/shiftos#pricing',  Icon: Tag,             label: t('shell.dealerPricing'),      desc: t('shell.dealerPricingDesc') },
    // SENSUS-1: owner's call (2026-10-17) to list the Sensus AI page here.
    { to: '/sensus-ai',        Icon: Bot,             label: t('shell.aiAgent'), desc: t('shell.aiAgentDesc') },
    { href: partnerWa,         Icon: Handshake,       label: t('shell.partner'), desc: t('shell.partnerDesc') },
  ];
  const GUIDES = [
    { to: '/articles',                                  Icon: BookOpen,  label: t('shell.guidesAll'),            desc: t('shell.guidesAllDesc') },
    { to: '/articles/apa-itu-puspakom-b5-b7',           Icon: FileCheck, label: 'Puspakom B5 & B7 Untuk Apa?', desc: t('shell.guidesPuspakomDesc') },
    { to: '/articles/cara-pindah-milik-kereta-mysikap', Icon: FileText,  label: 'Cara Pindah Milik MySikap', desc: t('shell.guidesMysikapDesc') },
    { to: '/articles/beza-kereta-recon-dan-terpakai',   Icon: GitCompare,label: 'Kereta Recon vs Terpakai',  desc: t('shell.guidesReconDesc') },
  ];
  // Mobile sheet only: Browse folds in Hot Deals + Compare so they're not
  // separate top-level rows competing with the CTAs for space. Desktop keeps
  // its own top-nav links for these — different constraint, more room.
  // `to`, never `href`: the sheet renders any href item as
  // <a target="_blank" rel="noopener noreferrer"> (that branch exists for the
  // wa.me partner link), so "Hot Deals" was opening drevo.my in a SECOND TAB.
  const BROWSE_MOBILE = [
    ...BROWSE,
    ...(hasHotDeals ? [{ to: '/showroom?hot_deals=true', Icon: Flame, label: t('shell.hotDeals') }] : []),
    { to: '/compare',           Icon: GitCompare, label: t('shell.compareCars') },
  ];

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // ── The header publishes how much room it is ACTUALLY taking right now ──
  // Anything that sticks below this bar has to clear it, and every one of those
  // places used to hardcode the number. That was already wrong by 6px on
  // desktop (the bar is 70px, they all said 64px), and it broke outright once
  // the bar started auto-hiding: the bar slid away and the sticky thing under
  // it stayed pinned 64px down, leaving a band of page scrolling past above it.
  // It reads as an empty slot where the header should be, and it only heals
  // when you scroll up and the header comes back to fill it.
  //
  // So: --mh-h is the bar's measured height while visible and 0 while hidden.
  // Consumers stick at `var(--mh-h, <px>)` and follow it up and down. The
  // fallback keeps every surface that does NOT mount this header (the dealer
  // dashboard, the car page) on exactly the number it has today.
  //
  // Measured, not a constant, because the bar is 70px above 980px wide and
  // 64px below it — a constant would just re-create the drift one breakpoint
  // over. The ResizeObserver is what tracks that across a window resize.
  //
  // We measure .mh-bar and not <header>: the search drawer expands the header
  // by 90px, but it is a transient overlay painted above these consumers
  // (z-index 100 vs 20/40), so pushing them down for it would be movement for
  // nothing.
  useEffect(() => {
    const root = document.documentElement;
    const write = () => {
      const h = headerVisible ? (barRef.current?.offsetHeight || 70) : 0;
      root.style.setProperty('--mh-h', `${h}px`);
    };
    write();
    const el = barRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(write);
    ro.observe(el);
    return () => ro.disconnect();
  }, [headerVisible]);

  // Separate, mount-scoped: drop the property when this header leaves, or a
  // page that never had it inherits the last value written — a dashboard
  // rendered after the marketplace would read --mh-h: 0px and pull its own
  // sticky panels to the top of the window.
  useEffect(() => () => {
    document.documentElement.style.removeProperty('--mh-h');
  }, []);

  useEffect(() => {
    let active = true;
    const resolve = async (session) => {
      if (!session?.user?.id) { if (active) setAuthLink(null); return; }
      const { data: profile } = await supabase
        // dealer_id + plan: a standalone salesman's home is /salesman-lite or
        // /salesman-premium, and the role on its own cannot tell you which.
        // full_name + avatar_url: the round account icon in the bar (HeaderAccountButton).
        .from('profiles').select(`${ROUTE_PROFILE_COLUMNS}, full_name, avatar_url`).eq('id', session.user.id).maybeSingle();
      if (!active) return;
      // One shared resolver decides the destination; only the WORDING differs
      // here. A buyer's home is /account and reads "My Account"; every business
      // role gets "Dashboard" to its own panel.
      // Picture: the profile photo first; a buyer who signed in with Google and
      // has no saved photo yet falls back to the Google picture on the session.
      const meta = session.user.user_metadata || {};
      setAuthLink({
        to: routeForProfile(profile),
        kind: isSellerRole(profile?.role) ? 'seller' : 'buyer',
        avatarUrl: (profile?.avatar_url || meta.avatar_url || meta.picture || '').toString().trim(),
        name: profile?.full_name || meta.full_name || meta.name || '',
        email: session.user.email || '',
      });
    };
    supabase.auth.getSession().then(({ data }) => resolve(data.session));
    // Braces, not `=> resolve(s)`: never RETURN the promise to supabase. It
    // awaits this callback while holding the auth lock, and resolve() runs a
    // query that needs that lock -- so on a background token refresh the tab
    // deadlocked and every later request (showroom search included) never
    // left the browser. The query runs after the callback returns instead.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, s) => { resolve(s); });
    // One Tap corrects a fresh signup's role AFTER SIGNED_IN fires; it dispatches
    // this once the profile is a real 'buyer' so the link flips from the stale
    // "Dashboard" to "My Account" without a page reload.
    const reResolve = () => supabase.auth.getSession().then(({ data }) => resolve(data.session));
    window.addEventListener('drevo:auth-refreshed', reResolve);
    return () => { active = false; subscription.unsubscribe(); window.removeEventListener('drevo:auth-refreshed', reResolve); };
  }, []);

  useEffect(() => {
    // The advanced panel and its dropdowns live outside the header (portals): not "outside".
    if (advOpen || (!menuOpen && !searchOpen && !megaOpen)) return;
    const h = e => { if (rootRef.current && !rootRef.current.contains(e.target)) { setMenuOpen(false); setSearchOpen(false); setMegaOpen(null); } };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [menuOpen, searchOpen, megaOpen, advOpen]);

  useEffect(() => {
    if (!megaOpen) return;
    const onKey = e => { if (e.key === 'Escape') setMegaOpen(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [megaOpen]);

  useEffect(() => { if (searchOpen) searchInputRef.current?.focus(); }, [searchOpen]);

  // HEADER-GLASS: dark glass while an offer slide (HeroSlides data-dark) is under the bar, white
  // otherwise. A DOM attribute, not state: the 2s carousel must not re-render this header, because
  // MegaNav is redefined on every render and would drop keyboard focus.
  useEffect(() => {
    const el = rootRef.current;
    if (!glass || !el) return;
    const sync = () => {
      const hero = document.querySelector('.hh-top .hhs[data-dark="true"]');
      el.toggleAttribute('data-ondark', !menuOpen && !searchOpen && !!hero && hero.getBoundingClientRect().bottom > 40);
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.getElementById('main-content') || document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-dark'] });
    window.addEventListener('scroll', sync, { passive: true });
    return () => { mo.disconnect(); window.removeEventListener('scroll', sync); };
  }, [glass, menuOpen, searchOpen]);

  // Lock the page behind the open mobile menu so it can't scroll away (which,
  // with the menu living inside the sticky header, made the whole sheet ride up
  // and reveal the hero). Restored on close.
  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [menuOpen]);

  const submitSearch = (e) => {
    e?.preventDefault();
    const s = q.trim();
    navigate(`/showroom${s ? `?q=${encodeURIComponent(s)}` : ''}`);
    setSearchOpen(false); setMenuOpen(false);
  };

  const ItemRow = ({ Icon, label, desc, to, href, onNavigate }) => {
    const inner = (
      <>
        <span className="mh-row-ico"><Icon size={19} /></span>
        <span style={{ minWidth: 0, flex: 1 }}>
          <span className="mh-row-tt">{label}</span>
          <span className="mh-row-ds">{desc}</span>
        </span>
        <ArrowUpRight size={15} className="mh-row-arrow" />
      </>
    );
    return href
      ? <a href={href} target="_blank" rel="noopener noreferrer" className="mh-row" onClick={onNavigate}>{inner}</a>
      : <Link to={to} className="mh-row" onClick={onNavigate}>{inner}</Link>;
  };

  const MegaNav = ({ id, label, items, accent, align = 'left' }) => {
    const open = megaOpen === id;
    const close = () => setMegaOpen(null);
    return (
      <div className={`mh-nav-item${open ? ' mh-open' : ''}`}>
        <button
          className="mh-nav-trigger"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => setMegaOpen(o => (o === id ? null : id))}
        >{label} <ChevronDown size={14} className="mh-chev" /></button>
        <div className={`mh-menu${align === 'right' ? ' mh-menu-r' : ''}`}>
          <div className="mh-mega">
            <div className="mh-mega-grid">
              {items.map(it => <ItemRow key={it.label} {...it} onNavigate={close} />)}
            </div>
            {accent && (
              <div className="mh-mega-promo">
                <p className="mh-promo-eyebrow">{accent.eyebrow}</p>
                <p className="mh-promo-title">{accent.title}</p>
                <p className="mh-promo-sub">{accent.sub}</p>
                <Link to={accent.to} className="mh-promo-cta" onClick={close}>{accent.cta} <ArrowUpRight size={14} /></Link>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {!hideAnnouncement && <AnnouncementBar />}
      <style>{`
        /* GLOSSY WHITE bar (owner, 2026-11-16; it was near-black #0f1115). OPAQUE
           on purpose: body is #080C14, so a translucent bar would composite
           over near-black at the top of the page. The gloss is a white-to-grey
           gradient plus a sheen on the top half (::before), not transparency.
           On top: a faint red glow from the left edge and a fine grain (an SVG
           noise tile, ~9% black), both drawn as background layers so they sit
           UNDER the logo and links. */
        .mh-root { position:sticky; top:0; z-index:100; background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"), radial-gradient(ellipse 420px 140px at 0% 50%,rgba(220,38,38,.10),rgba(220,38,38,0) 70%), linear-gradient(180deg,#ffffff 0%,#ffffff 46%,#f3f4f7 100%); background-size:160px 160px,auto,auto; border-bottom:1px solid rgba(15,23,42,.08); box-shadow:inset 0 1px 0 #ffffff, 0 1px 2px rgba(15,23,42,.04); transition:box-shadow .25s,border-color .25s,transform .28s ease; font-family:'Outfit',sans-serif; }
        /* translateY, never display/height: taking a sticky bar out of layout
           makes the page jump under the reader's finger.
           Deliberately NO will-change:transform here. It would buy a compositor
           layer this bar does not need, and it establishes a containing block
           for position:fixed DESCENDANTS even while transform is none — so the
           day someone renders a fixed overlay inside <header> it would silently
           anchor to a 70px box instead of the viewport. SavedCarsPanel is fixed
           and is a SIBLING of the header for exactly this reason; keep it that
           way. */
        .mh-root.mh-hidden { transform:translateY(-100%); }
        /* A bar that is off-screen must still come back for the keyboard, or
           tabbing into the nav moves focus somewhere the user cannot see. */
        .mh-root:focus-within { transform:none; }
        @media (prefers-reduced-motion: reduce) {
          .mh-root { transition:box-shadow .25s,border-color .25s; }
        }
        .mh-root.scrolled { box-shadow:inset 0 1px 0 #ffffff, 0 8px 24px rgba(15,23,42,.08); border-bottom-color:rgba(15,23,42,.1); }
        /* The gloss: a soft white sheen over the top half, like light on lacquer. */
        .mh-root::before { content:''; position:absolute; top:0; left:0; right:0; height:34px; background:linear-gradient(180deg,rgba(255,255,255,.9),rgba(255,255,255,0)); pointer-events:none; }
        .mh-bar, .mh-search-drawer, .mh-mobile { position:relative; }
        .mh-bar { max-width:1400px; margin:0 auto; padding:0 clamp(16px,3.5vw,44px); height:70px; display:flex; align-items:center; gap:clamp(14px,2.4vw,30px); }

        .mh-logo { text-decoration:none; display:flex; align-items:center; flex-shrink:0; }
        /* drevo-logo.svg: the wordmark traced from drevo-logo-dark.png (same
           688x120 box, same red), so it stays sharp at any zoom. width:auto off
           a fixed height keeps the ratio; the width/height ATTRIBUTES on the tag
           reserve the box before the file loads so the nav does not jump. */
        .mh-logo-img { height:21px; width:auto; display:block; }

        /* left nav */
        /* The mega panel anchors to this row, NOT to the trigger that opens it
           (hence position:static on .mh-nav-item below). The panel is ~744px
           wide, and a trigger sitting mid-nav has nowhere near that much room
           to hang one off its own edge: "For Dealers" is the 4th item, so
           right-anchoring it to itself put the panel's left edge at -75px and
           the first column of links was cut off by the viewport at every
           desktop width up to ~1500px. Anchored to the nav row, left-aligned
           menus open from the row's left edge and right-aligned ones from its
           right edge, both of which are on-screen by construction. */
        .mh-nav { display:flex; align-items:center; gap:2px; position:relative; }
        .mh-nav-item { position:static; }
        .mh-nav-link, .mh-nav-trigger { display:flex; align-items:center; gap:6px; color:#3f4652; font-size:14px; font-weight:600; text-decoration:none; padding:9px 13px; border-radius:10px; background:none; border:none; cursor:pointer; font-family:inherit; white-space:nowrap; transition:background .14s,color .14s; }
        .mh-nav-item.mh-open .mh-nav-trigger { background:rgba(15,23,42,.05); color:#0f1115; }
        @media (hover:hover) and (pointer:fine) { .mh-nav-link:hover, .mh-nav-trigger:hover, .mh-nav-item:hover .mh-nav-trigger { background:rgba(15,23,42,.05); color:#0f1115; } }
        /* orange-600 was picked for white; it fails on the near-black bar. */
        .mh-nav-link.hot { color:#c2410c; }
        .mh-nav-link.hot.active { background:rgba(234,88,12,.08); color:#9a3412; }
        @media (hover:hover) and (pointer:fine) { .mh-nav-link.hot:hover { background:rgba(234,88,12,.08); color:#9a3412; } }
        .mh-chev { transition:transform .2s; }
        .mh-nav-item.mh-open .mh-chev { transform:rotate(180deg); }
        @media (hover:hover) and (pointer:fine) { .mh-nav-item:hover .mh-chev { transform:rotate(180deg); } }

        /* mega */
        .mh-menu { position:absolute; top:100%; left:0; padding-top:13px; display:none; z-index:200; }
        /* Right-hand triggers open from the nav row's right edge */
        .mh-menu-r { left:auto; right:0; }
        /* Below 1560px the nav row is too short for a 784px panel to hang off its
           right edge: it ran off the left of the screen (-34px in Malay, -65px in
           English at 1280). Open from the row's left edge there. */
        @media (max-width:1560px) { .mh-menu-r { left:0; right:auto; } }
        /* Three ways in, not one: hover (mouse), .mh-open (tap/click — the only
           way on a hoverless tablet above the 980px mobile breakpoint), and
           focus-within (keyboard tabbing). */
        .mh-nav-item:focus-within .mh-menu,
        .mh-nav-item.mh-open .mh-menu { display:block; }
        /* Hover only for a real mouse: on a touch tablet the tap left :hover
           stuck, so tapping the trigger again to close did nothing. */
        @media (hover:hover) and (pointer:fine) { .mh-nav-item:hover .mh-menu { display:block; } }
        .mh-mega { background:#fff; border:1px solid #ECEAE3; border-radius:20px; box-shadow:0 26px 70px rgba(15,23,42,.2); padding:14px; display:flex; gap:12px; animation:mhFade 180ms var(--xd-ease-out); }
        @keyframes mhFade { from{opacity:0;transform:translateY(-7px);} to{opacity:1;transform:none;} }
        .mh-mega-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:4px; width:560px; min-width:0; }
        .mh-row { display:flex; align-items:center; gap:13px; min-width:0; padding:13px 14px; border-radius:14px; text-decoration:none; transition:background .13s; position:relative; }
        @media (hover:hover) and (pointer:fine) { .mh-row:hover { background:#F7F5F0; } }
        .mh-row-ico { width:42px; height:42px; border-radius:13px; background:#FEF2F2; color:#dc2626; display:flex; align-items:center; justify-content:center; flex-shrink:0; transition:transform .14s,background .14s; }
        @media (hover:hover) and (pointer:fine) { .mh-row:hover .mh-row-ico { background:#dc2626; color:#fff; transform:scale(1.06) rotate(-3deg); } }
        .mh-row-tt { display:block; color:#0f1115; font-size:14px; font-weight:700; line-height:1.2; overflow-wrap:anywhere; }
        .mh-row-ds { display:block; color:#6b7280; font-size:12px; font-weight:500; margin-top:3px; line-height:1.3; overflow:hidden; overflow-wrap:anywhere; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
        .mh-row-arrow { color:#cbd0d6; margin-left:auto; flex-shrink:0; opacity:0; transform:translate(-4px,4px); transition:opacity .14s,transform .14s; }
        @media (hover:hover) and (pointer:fine) { .mh-row:hover .mh-row-arrow { opacity:1; transform:none; color:#dc2626; } }
        .mh-mega-promo { width:182px; flex-shrink:0; min-width:0; overflow-wrap:anywhere; border-radius:16px; padding:15px; background:linear-gradient(150deg,#15171c,#0f1115); display:flex; flex-direction:column; }
        .mh-promo-eyebrow { font-size:9.5px; font-weight:800; letter-spacing:.12em; text-transform:uppercase; color:#f87171; margin:0 0 7px; }
        .mh-promo-title { font-size:15.5px; font-weight:800; color:#fff; line-height:1.24; margin:0 0 6px; }
        .mh-promo-sub { font-size:11.5px; color:#9ca3af; line-height:1.45; margin:0 0 auto; }
        .mh-promo-cta { display:inline-flex; align-items:center; gap:5px; margin-top:14px; background:#dc2626; background-image:var(--xd-crimson); color:#fff; font-size:12px; font-weight:700; padding:8px 13px; border-radius:9px; text-decoration:none; align-self:flex-start; transition:background .14s,transform .12s; }
        @media (hover:hover) and (pointer:fine) { .mh-promo-cta:hover { background:#ef4444; transform:translateY(-1px); } }

        /* right cluster */
        .mh-lang { display:inline-flex; align-items:center; background:rgba(15,23,42,.05); border:1px solid rgba(15,23,42,.1); border-radius:9px; padding:2px; margin-right:4px; }
        .mh-lang-btn { min-width:36px; min-height:30px; padding:0 9px; border:none; border-radius:7px; background:transparent; color:#5b6472; font:700 12px/1 inherit; font-family:inherit; letter-spacing:.04em; cursor:pointer; transition:background .14s,color .14s; }
        .mh-lang-btn.on { background:#0f1115; color:#fff; }
        @media (hover:hover) and (pointer:fine) { .mh-lang-btn:not(.on):hover { color:#0f1115; background:rgba(15,23,42,.06); } }
        .mh-lang-btn:focus-visible { outline:2px solid #dc2626; outline-offset:1px; }
        .mh-m-lang { margin-top:12px; display:flex; justify-content:center; }
        .mh-m-lang .mh-lang { margin-right:0; }
        .mh-m-lang .mh-lang-btn { min-width:64px; min-height:40px; font-size:13px; }
        @media (max-width:1240px) { .mh-lang-desktop { display:none; } }
        .mh-right { display:flex; align-items:center; gap:4px; margin-left:auto; flex-shrink:0; }
        .mh-icon-btn { position:relative; width:42px; height:42px; border-radius:11px; background:none; border:none; cursor:pointer; color:#3f4652; display:flex; align-items:center; justify-content:center; transition:background .14s,color .14s; }
        @media (hover:hover) and (pointer:fine) { .mh-icon-btn:hover { background:rgba(15,23,42,.05); color:#0f1115; } }
        .mh-badge { position:absolute; top:5px; right:5px; background:#dc2626; color:#fff; font-size:9px; font-weight:800; border-radius:20px; min-width:15px; height:15px; display:flex; align-items:center; justify-content:center; padding:0 4px; line-height:1; }
        .mh-vsep { width:1px; height:26px; background:rgba(15,23,42,.12); margin:0 8px; }
        .mh-signin { color:#0f1115; font-size:14px; font-weight:600; text-decoration:none; padding:9px 6px; position:relative; font-family:inherit; }
        .mh-signin::after { content:''; position:absolute; left:6px; right:6px; bottom:3px; height:2px; background:#dc2626; border-radius:2px; transform:scaleX(0); transform-origin:left; transition:transform .2s; }
        @media (hover:hover) and (pointer:fine) { .mh-signin:hover::after { transform:scaleX(1); } }
        /* Signed-in account icon (HeaderAccountButton.jsx). White circle, the
           colour on the ring only (owner: no tints, no pills, no badges). */
        .mh-acct { display:inline-flex; align-items:center; gap:9px; min-height:42px; padding:0 4px; border-radius:11px; text-decoration:none; color:#0f1115; font-size:14px; font-weight:600; font-family:inherit; }
        .mh-acct-ring { width:34px; height:34px; border-radius:50%; background:#ffffff; border:2px solid #dc2626; color:#0f1115; display:flex; align-items:center; justify-content:center; overflow:hidden; flex-shrink:0; box-sizing:border-box; transition:border-color .14s; }
        .mh-acct-ring img { width:100%; height:100%; object-fit:cover; display:block; }
        .mh-acct-initial { font-size:14px; font-weight:700; line-height:1; }
        .mh-acct-label { white-space:nowrap; }
        @media (hover:hover) and (pointer:fine) { .mh-acct:hover .mh-acct-ring { border-color:#b91c1c; } }
        .mh-acct:focus-visible { outline:2px solid #dc2626; outline-offset:2px; }
        .mh-signin-menu { position:absolute; top:calc(100% + 12px); right:0; width:248px; background:#fff; border:1px solid #e5e7eb; border-radius:14px; box-shadow:0 16px 40px rgba(15,23,42,0.16); padding:6px; display:flex; flex-direction:column; gap:2px; z-index:1000; }
        .mh-signin-item { display:flex; align-items:center; gap:11px; padding:10px 11px; border-radius:10px; text-decoration:none; transition:background .14s; }
        @media (hover:hover) and (pointer:fine) { .mh-signin-item:hover { background:#f5f6f8; } }
        .mh-signin-item-t { display:block; font-size:13px; font-weight:700; color:#0f1115; }
        .mh-signin-item-s { display:block; font-size:11px; color:#6b7280; margin-top:1px; }
        /* Was #0f1115, i.e. all-but-invisible against a dark bar. The primary
           action takes the accent instead. */
        .mh-getstarted { display:flex; align-items:center; gap:6px; background:#dc2626; color:#fff; font-size:13.5px; font-weight:700; padding:11px 18px; border-radius:11px; text-decoration:none; white-space:nowrap; transition:background .15s,transform .12s,box-shadow .15s; box-shadow:inset 0 1px 0 rgba(255,255,255,.25), 0 1px 2px rgba(220,38,38,.25); }
        @media (hover:hover) and (pointer:fine) { .mh-getstarted:hover { background:#b91c1c; transform:translateY(-1px); box-shadow:0 8px 22px rgba(220,38,38,.3); } }

        /* search drawer */
        .mh-search-drawer { max-height:0; overflow:hidden; transition:max-height .28s ease; border-top:0 solid rgba(15,23,42,.08); }
        .mh-search-drawer.open { max-height:90px; border-top:1px solid rgba(15,23,42,.08); }
        .mh-search-form { max-width:1400px; margin:0 auto; padding:14px clamp(16px,3.5vw,44px); display:flex; gap:10px; box-sizing:border-box; width:100%; }
        .mh-search-field { flex:1; min-width:0; box-sizing:border-box; display:flex; align-items:center; gap:10px; background:#ffffff; border:1.5px solid rgba(15,23,42,.12); border-radius:13px; padding:0 14px; height:50px; transition:border-color .15s,box-shadow .15s,background .15s; }
        .mh-search-field:focus-within { background:#ffffff; border-color:#dc2626; box-shadow:0 0 0 4px rgba(220,38,38,.18); }
        .mh-search-field input { flex:1; min-width:0; border:none; background:none; outline:none; font-family:inherit; font-size:15px; color:#0f1115; }
        /* An unstyled placeholder inherits the browser's dark-on-light default and
           is unreadable here. */
        .mh-search-field input::placeholder { color:#9aa1ab; }
        .mh-search-adv { position:relative; flex-shrink:0; display:flex; align-items:center; justify-content:center; gap:10px; height:50px; padding:0 22px; background:#fff; color:#0f1115; border:1.5px solid rgba(15,23,42,.12); border-radius:13px; font-family:inherit; font-size:14px; font-weight:700; cursor:pointer; }
        .mh-search-adv.is-set, .mh-search-adv[aria-expanded="true"] { border-color:#0f1115; }
        .mh-search-adv b { display:grid; place-items:center; min-width:19px; height:19px; padding:0 5px; border-radius:10px; background:#dc2626; color:#fff; font-size:11px; font-weight:700; }
        @media (max-width:767px) { .mh-search-adv { width:50px; padding:0; } .mh-search-adv span { display:none; } .mh-search-adv b { position:absolute; top:-6px; right:-6px; } .mh-search-form { gap:8px; } }
        .mh-search-go { flex-shrink:0; background:#dc2626; background-image:var(--xd-crimson); color:#fff; border:none; border-radius:12px; padding:0 24px; font-family:inherit; font-size:14px; font-weight:700; cursor:pointer; }

        /* mobile */
        .mh-burger { display:none; background:#ffffff; border:1px solid rgba(15,23,42,.12); color:#0f1115; border-radius:11px; padding:9px; cursor:pointer; align-items:center; justify-content:center; }
        /* Full-height solid sheet so the page can never show through/below it.
           Body scroll is locked while it's open (see effect), so it stays put.
           It is the bar's own colour — a white sheet dropping out of a black bar
           was the loudest palette break on mobile. */
        .mh-mobile { display:none; flex-direction:column; padding:14px 18px 22px; border-top:1px solid rgba(15,23,42,.08); background:#ffffff; gap:2px; height:calc(100dvh - 64px); overflow-y:auto; -webkit-overflow-scrolling:touch; }
        .mh-m-link, .mh-m-acc { color:#1f2530; font-size:15px; font-weight:600; text-decoration:none; padding:13px 6px; border-bottom:1px solid rgba(15,23,42,.07); display:flex; align-items:center; gap:10px; justify-content:space-between; background:none; border-left:none; border-right:none; border-top:none; cursor:pointer; width:100%; font-family:inherit; }
        .mh-m-sub { display:flex; flex-direction:column; padding:2px 0 10px 16px; }
        .mh-m-sub a { color:#5b6270; font-size:13.5px; font-weight:500; text-decoration:none; padding:10px 0; display:flex; align-items:center; gap:9px; }
        .mh-m-cta { margin-top:12px; display:flex; align-items:center; justify-content:center; gap:7px; background:#dc2626; color:#fff; font-size:15px; font-weight:700; padding:14px; border-radius:12px; text-decoration:none; }
        .mh-m-cta-alt { margin-top:8px; display:flex; align-items:center; justify-content:center; gap:6px; background:transparent; color:#0f1115; border:1.5px solid rgba(15,23,42,.15); font-size:14px; font-weight:600; padding:13px; border-radius:12px; text-decoration:none; }
        .mh-m-buyer { margin-top:12px; display:flex; align-items:center; justify-content:center; gap:8px; background:#fff; color:#0f1115; border:2px solid #dc2626; font-size:15px; font-weight:700; padding:13px; border-radius:12px; text-decoration:none; }
        .mh-m-signin { margin-top:8px; text-align:center; color:#0f1115; font-weight:600; text-decoration:none; padding:12px; }

        /* keep mega panels inside the viewport on mid-size screens */
        /* Malay labels are longer ("Layari Kereta", "Untuk Salesman", "Mula Sekarang"): the bar overflowed
           the screen at 1440 and below. Tighten the nav in steps so the right-hand side always fits. */
        .mh-nav { min-width:0; }
        .mh-bar > * { min-width:0; }
        @media (max-width:1560px) { .mh-bar { gap:clamp(10px,1.4vw,22px); } .mh-nav-link, .mh-nav-trigger { padding:9px 10px; font-size:13.5px; } .mh-getstarted { padding:10px 14px; } }
        @media (max-width:1320px) { .mh-nav-link, .mh-nav-trigger { padding:9px 8px; font-size:13px; gap:4px; } .mh-vsep { margin:0 4px; } }
        @media (max-width:1240px) { .mh-mega-promo { display:none; } }
        @media (max-width:1100px) { .mh-mega-grid { grid-template-columns:minmax(0,1fr); width:300px; } }
        /* The full nav needs about 1240px in Malay; below that the phone menu takes over (was 980; the 981-1240 band now shows the burger). */
        @media (max-width:1240px) {
          .mh-nav, .mh-vsep, .mh-getstarted { display:none!important; }
          /* BUYER-ENTRY: signed out, "Log Masuk" stays in the bar on phones (it was
             only inside the menu). White fill, red border, not a pill. */
          .mh-signin { display:inline-flex; align-items:center; min-height:38px; padding:0 11px; margin-right:2px; border:1.5px solid #dc2626; border-radius:9px; background:#fff; font-size:13.5px; white-space:nowrap; }
          .mh-signin::after { display:none; }
          /* Phone + tablet: the account icon stays, its word goes (the menu sheet carries it). */
          .mh-acct-label { display:none; }
          .mh-acct { padding:0 4px; margin-right:2px; }
          .mh-burger { display:flex!important; }
          .mh-mobile.open { display:flex!important; }
        }
        @media (max-width:980px) {
          .mh-bar { height:64px; }
          .mh-logo-img { height:18px; }
        }
        @media (max-width:420px) { .mh-search-go { padding:0 16px; } .mh-bar { padding:0 12px; gap:8px; } .mh-right { gap:2px; } .mh-icon-btn { width:38px; height:38px; } }
        @media (max-width:360px) { .mh-logo-img { height:15px; } .mh-icon-btn { width:34px; } .mh-signin { padding:0 8px; font-size:12.5px; } }

        /* HEADER-GLASS (owner, 2026-12-26): home page only, computers only (1024px up). Frosted glass with the same grain; the
           hero runs up under the bar (home.css starts its content lower). White glass over the white
           headline, dark glass over an offer slide (data-ondark). Menu and search drawer go solid. */
        @media (min-width:1024px) {
          .mh-root.mh-glass { margin-bottom:-71px; background-color:rgba(255,255,255,.66); background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"), radial-gradient(ellipse 420px 140px at 0% 50%,rgba(220,38,38,.10),rgba(220,38,38,0) 70%); background-size:160px 160px,auto; -webkit-backdrop-filter:blur(18px) saturate(1.5); backdrop-filter:blur(18px) saturate(1.5); transition:background-color .35s,border-color .35s,box-shadow .25s,transform .28s ease; }
          .mh-root.mh-glass::before { opacity:.35; }
          .mh-root.mh-glass.mh-solid { background-color:#fff; }
          .mh-root.mh-glass[data-ondark] { background-color:rgba(8,12,20,.55); background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"), radial-gradient(ellipse 420px 140px at 0% 50%,rgba(220,38,38,.18),rgba(220,38,38,0) 70%); border-bottom-color:rgba(255,255,255,.12); box-shadow:none; }
          .mh-root.mh-glass[data-ondark]::before { opacity:0; }
          .mh-root[data-ondark] .mh-nav-link, .mh-root[data-ondark] .mh-nav-trigger, .mh-root[data-ondark] .mh-nav-item:hover .mh-nav-trigger,
          .mh-root[data-ondark] .mh-nav-item.mh-open .mh-nav-trigger, .mh-root[data-ondark] .mh-icon-btn, .mh-root[data-ondark] .mh-signin,
          .mh-root[data-ondark] .mh-acct { color:#fff; }
          .mh-root[data-ondark] .mh-nav-link.hot { color:#fb923c; }
          @media (hover:hover) and (pointer:fine) { .mh-root[data-ondark] .mh-nav-link:hover, .mh-root[data-ondark] .mh-nav-trigger:hover, .mh-root[data-ondark] .mh-nav-item:hover .mh-nav-trigger, .mh-root[data-ondark] .mh-icon-btn:hover { background:rgba(255,255,255,.12); color:#fff; } }
          .mh-root[data-ondark] .mh-lang { background:rgba(255,255,255,.08); border-color:rgba(255,255,255,.2); }
          .mh-root[data-ondark] .mh-lang-btn:not(.on) { color:#d5dae3; }
          .mh-root[data-ondark] .mh-lang-btn.on { background:#fff; color:#0f1115; }
          .mh-root[data-ondark] .mh-vsep { background:rgba(255,255,255,.22); }
          .mh-root[data-ondark] .mh-burger { background:rgba(255,255,255,.08); border-color:rgba(255,255,255,.22); color:#fff; }
          @media (max-width:1240px) { .mh-root[data-ondark] .mh-signin { background:rgba(255,255,255,.08); } }
        }

        /* Off-screen until focused, then a normal visible button. Not
           display:none — that would remove it from the tab order entirely,
           which defeats the point. */
        .mh-skip {
          position:absolute; left:-9999px; top:0; z-index:200;
          background:#dc2626; color:#fff; padding:10px 16px; border-radius:0 0 8px 0;
          font-size:13px; font-weight:700; text-decoration:none;
        }
        .mh-skip:focus { left:0; outline:2px solid #0f1115; outline-offset:-4px; }
      `}</style>

      {/* Skip link — the first thing a keyboard/screen-reader user reaches.
          Without it they tab through the whole nav (logo, every mega-menu link,
          search, account) on every page before reaching a single car. Visually
          hidden until focused. */}
      <a href="#main-content" className="mh-skip">{t('shell.skip')}</a>

      <header className={`mh-root${scrolled ? ' scrolled' : ''}${headerVisible ? '' : ' mh-hidden'}${glass ? ' mh-glass' : ''}${glass && (menuOpen || searchOpen) ? ' mh-solid' : ''}`} ref={rootRef}>
        <div className="mh-bar" ref={barRef}>
          <Link to="/" className="mh-logo" aria-label={t('shell.homeAria')}>
            <img src="/drevo-logo.svg" alt="Drevo" className="mh-logo-img" width="688" height="120" />
          </Link>

          {/* LEFT — links + mega dropdowns */}
          <nav className="mh-nav">
            <MegaNav id="browse" label={t('shell.browseCars')} items={BROWSE} accent={{ eyebrow:'Drevo', title: stats.listings ? t('shell.carsOnePlace', { count: stats.listings.toLocaleString() }) : t('shell.everyCarOnePlace'), sub:t('shell.browseSub'), to:'/showroom', cta:t('shell.browseAll') }} />
            {hasHotDeals && (
              /* <Link>, not <a href>: an <a> to an in-app route reloads the
                 whole SPA. */
              <Link to="/showroom?hot_deals=true" className={`mh-nav-link hot${isHotDeals ? ' active' : ''}`}><Flame size={15} /> {t('shell.hotDeals')}</Link>
            )}
            <Link to="/compare" className="mh-nav-link"><GitCompare size={15} /> {t('shell.compare')}</Link>
            <Link to="/for-salesmen" className="mh-nav-link">{t('shell.forSalesmen')}</Link>
            <MegaNav id="dealers" label={t('shell.forDealers')} align="right" items={DEALERS} accent={{ eyebrow:t('shell.dealerSoftware'), title:t('shell.runDealership'), sub:t('shell.dealersSub'), to:'/shiftos', cta:t('shell.startTrial') }} />
            <MegaNav id="guides" label={t('shell.guidesLabel')} align="right" items={GUIDES} />
          </nav>

          {/* RIGHT — search, saved, auth */}
          <div className="mh-right">
            {!pageHasSearch && (
              <button className="mh-icon-btn" aria-label={t('shell.search')} onClick={() => setSearchOpen(o => !o)}>
                {searchOpen ? <X size={19} /> : <Search size={19} />}
              </button>
            )}
            <button className="mh-icon-btn" aria-label={t('shell.savedAria')} onClick={() => setSavedOpen(true)}>
              <Heart size={19} fill={savedIds.size > 0 ? '#dc2626' : 'none'} stroke={savedIds.size > 0 ? '#dc2626' : 'currentColor'} strokeWidth={2} />
              {savedIds.size > 0 && <span className="mh-badge">{savedIds.size}</span>}
            </button>
            <LanguageToggle className="mh-lang-desktop" />
            <span className="mh-vsep" />
            {authLink ? (
              /* Signed in: the user's own round picture, at every width (the old
                 text link hid below 1240px, so a phone showed no sign of being
                 signed in). Desktop keeps the word beside it. */
              <HeaderAccountButton
                to={authLink.to}
                label={authLink.kind === 'seller' ? t('shell.dashboard') : t('shell.myAccount')}
                avatarUrl={authLink.avatarUrl}
                name={authLink.name}
                email={authLink.email}
              />
            ) : (
              /* ONE sign-in door. This used to be a dropdown asking "I'm a
                 Buyer" vs "I'm a Seller / Dealer" before anyone was identified —
                 but both items ran the same Google OAuth, and an account's role
                 already decides where it lands, so the question bought nothing
                 and mis-sorted real people. Sign in first; the role routes you. */
              <a href="/login" className="mh-signin">{t('shell.signIn')}</a>
            )}
            {/* ONE "Get Started". This was a dropdown asking "I'm a car agent"
                vs "I run a dealership" — the same which-one-am-I fork the sign-in
                control had, and it sent the two answers to two different pages
                (/for-salesmen and /shiftos#pricing) where only half the plans
                existed. /plans shows every seller plan on one page, so the
                question does not need asking before the click. */}
            <Link to="/plans" className="mh-getstarted xd-crimson-fill">{t('shell.getStarted')}</Link>
            <button className="mh-burger" aria-label={t('shell.menu')} aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)}>
              {menuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>

        {/* Search drawer */}
        <div className={`mh-search-drawer${searchOpen ? ' open' : ''}`}>
          <form className="mh-search-form" onSubmit={submitSearch} role="search">
            <div className="mh-search-field">
              <Search size={18} style={{ color:'#9aa1ab', flexShrink:0 }} />
              <input ref={searchInputRef} value={q} onChange={e => setQ(e.target.value)} placeholder={t('shell.searchPlaceholder')} aria-label={t('shell.searchCars')} />
            </div>
            {(() => {
              const n = advPicked ?? countAdv(advFrom(new URLSearchParams(search)));
              return (
                <button type="button" className={`mh-search-adv${n ? ' is-set' : ''}`} aria-label={t('asx.title')} title={t('asx.title')}
                  aria-haspopup="dialog" aria-expanded={advOpen} onClick={() => { setMenuOpen(false); setMegaOpen(null); setAdvOpen((o) => !o); }}>
                  <SlidersHorizontal size={18} /><span>{t('asx.title')}</span>{n > 0 && <b>{n}</b>}
                </button>
              );
            })()}
            <button type="submit" className="mh-search-go">{t('shell.search')}</button>
          </form>
        </div>

        {/* Mobile sheet. Search and Saved Cars are deliberately NOT duplicated
            here — both icon buttons stay visible in the header bar itself
            (mh-icon-btn isn't hidden at the mobile breakpoint), so repeating
            them inside the sheet was two ways to do the same thing. */}
        <div className={`mh-mobile${menuOpen ? ' open' : ''}`}>
          {[
            { id:'browse',  label:t('shell.browseCars'), Icon:Car,             items:BROWSE_MOBILE },
            { id:'dealers', label:t('shell.forDealers'), Icon:LayoutDashboard, items:DEALERS },
          ].map(({ id, label, Icon, items }) => (
            <React.Fragment key={id}>
              <button className="mh-m-acc" onClick={() => setMSection(s => s === id ? null : id)}>
                <span style={{ display:'flex', alignItems:'center', gap:10 }}><Icon size={17} /> {label}</span>
                <ChevronDown size={16} style={{ transform: mSection === id ? 'rotate(180deg)' : 'none', transition:'transform .2s' }} />
              </button>
              {mSection === id && (
                <div className="mh-m-sub">
                  {items.map(it => it.href
                    ? <a key={it.label} href={it.href} target="_blank" rel="noopener noreferrer" onClick={() => setMenuOpen(false)}><it.Icon size={15} /> {it.label}</a>
                    : <Link key={it.label} to={it.to} onClick={() => setMenuOpen(false)}><it.Icon size={15} /> {it.label}</Link>
                  )}
                </div>
              )}
            </React.Fragment>
          ))}

          {/* Desktop has this as a top-level nav link and the mobile sheet did
              not have it at all, so on a phone there was no way from the
              marketplace to /for-salesmen — the entry point for every agent
              who is not a dealership. A plain row, not an accordion: it is one
              destination, and it pairs with For Dealers directly above. */}
          <Link to="/for-salesmen" className="mh-m-link" onClick={() => setMenuOpen(false)}>
            <span style={{ display:'flex', alignItems:'center', gap:10 }}><User size={17} /> {t('shell.forSalesmen')}</span>
          </Link>

          {/* Guides collapsed to one link instead of its own accordion — the
              /articles index is the real browse surface for these, a nested
              4-item accordion here was extra depth for content that isn't
              part of the core buy/sell flow. */}
          <Link to="/articles" className="mh-m-link" onClick={() => setMenuOpen(false)}>
            <span style={{ display:'flex', alignItems:'center', gap:10 }}><BookOpen size={17} /> {t('shell.guidesLabel')}</span>
          </Link>

          <div className="mh-m-lang"><LanguageToggle /></div>
          {!authLink && (
            <a href="/buyer-signup" className="mh-m-buyer" onClick={() => setMenuOpen(false)}>
              <UserPlus size={17} /> {t('shell.signUpBuyer')}
            </a>
          )}
          <Link to="/plans" className="mh-m-cta xd-crimson-fill" onClick={() => setMenuOpen(false)}>
            {t('shell.getStartedSell')} <ArrowUpRight size={15} />
          </Link>
          {authLink ? (
            <a href={authLink.to} className="mh-m-signin" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7 }} onClick={() => setMenuOpen(false)}>
              <LayoutDashboard size={16} /> {authLink.kind === 'seller' ? t('shell.dashboard') : t('shell.myAccount')}
            </a>
          ) : (
            /* One door on mobile too — see the desktop control above. */
            <a href="/login" className="mh-m-signin" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7 }} onClick={() => setMenuOpen(false)}>
              <User size={16} /> {t('shell.signIn')}
            </a>
          )}
        </div>
      </header>
      {advUsed.current && (
        <Suspense fallback={null}>
          <AdvancedSearchPanel variant="drop" open={advOpen} onClose={() => setAdvOpen(false)} anchorRef={rootRef}
            text={q} params={new URLSearchParams(search)} onCount={setAdvPicked}
            onApply={() => { setSearchOpen(false); setMenuOpen(false); }} />
        </Suspense>
      )}
      {savedUsed.current && <Suspense fallback={null}><SavedCarsPanel open={savedOpen} onClose={() => setSavedOpen(false)} /></Suspense>}
    </>
  );
}
