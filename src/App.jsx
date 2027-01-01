import React, { Suspense } from "react";
// Every route loads through lazyRetry: a failed code download is retried before the error screen (src/utils/lazyRetry.js).
import { lazyRetry as lazy } from "./utils/lazyRetry";
import { Route, Routes, BrowserRouter as Router, useLocation, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { useTranslation } from "react-i18next";
import SignInSheetHost from "./components/auth/SignInSheetHost";
import BuyerConsentHost from "./components/auth/BuyerConsentHost";
import SectionBoundary from "./components/SectionBoundary";
import { AI_FEATURES_ENABLED } from "./utils/aiFeatureFlag";
import GoogleOneTapSlot from "./components/GoogleOneTapSlot";
import SocialConsentHost from "./components/social/SocialConsentHost";
import UsageConsentHost from "./components/usage/UsageConsentHost";
import SurveyHost from "./components/survey/SurveyHost";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import * as Sentry from "@sentry/react";

const SentryRoutes = Sentry.withSentryReactRouterV7Routing(Routes);
import ScrollToTop from "./components/ScrollToTop";
import DialogHost from "./components/popups/DialogHost";
import FormHints from "./components/popups/FormHints";
import StayInApp from "./components/StayInApp";
import StaffAccessGate from "./components/StaffAccessGate";
import SellerAlertsGate from "./components/onboarding/SellerAlertsGate";
import ConsentBanner from "./components/ConsentBanner";
import InstallPrompt from "./components/InstallPrompt";
import OfflineBanner from "./components/OfflineBanner";
import { isSubdomain } from "./hooks/useTenant";
import { useIdleLogout } from "./hooks/useIdleLogout";
import { usePushHeal } from "./hooks/usePushHeal";
import { useInternalDeviceMark } from "./hooks/useInternalDeviceMark";
import UsageRecorder from "./hooks/useUsageRecorder";
import { useHomeScreenMark } from "./hooks/useHomeScreenMark";
import { useLanguageAccountSync } from "./hooks/useLanguageAccountSync";
import OnlineBeacon from "./components/OnlineBeacon";
import { supabase, publicClient } from "./supabaseClient";
import { installRealtimeIdle } from "./lib/realtimeIdle";
import { usePlatformSessionGuard } from "./hooks/usePlatformSessionGuard";
import "./i18n/config";

// Live updates pause on a screen hidden 2+ minutes and catch up on return (IO-6).
installRealtimeIdle(supabase);
installRealtimeIdle(publicClient);

// Eager — only true above-the-fold entry points. The public marketplace
// (drevo.my "/") is the highest-traffic page, so it lives in the entry bundle
// and paints with no extra lazy-chunk hop.
import MarketplacePage from "./pages/MarketplacePage";
// Eager — tiny, and must render instantly (no blank Suspense flash) on bad URLs
import NotFoundPage from "./pages/NotFoundPage";

// Lazy — /showroom & /cars are navigated to, never the landing page, so this
// heavy page (its own Header + the 3,700-line CarForm/@dnd-kit graph) must NOT
// ride in the marketplace entry bundle. It was eager before, which is what
// pulled the listing-form + drag-drop library onto the public landing page and
// jammed first paint. Sibling CarDetailPage is already lazy for the same reason.
const CarListingPage  = lazy(() => import("./pages/CarListingPage"));
const StoryPage       = lazy(() => import("./pages/StoryPage"));
const StoryConsentPage = lazy(() => import("./pages/StoryConsentPage"));
const UsedCarsHubPage = lazy(() => import("./pages/UsedCarsHubPage"));
const NewCarModelPage = lazy(() => import("./pages/NewCarModelPage"));
const DealsPage = lazy(() => import("./pages/deals/DealsPage"));
const BrandLoanPage = lazy(() => import("./pages/BrandLoanPage"));
const BrandHubPage = lazy(() => import("./pages/BrandHubPage"));
const AdvisorHubPage = lazy(() => import("./pages/AdvisorHubPage"));

// Lazy — the dealer subdomain storefront. Only <sub>.drevo.my visitors render
// it, so its storefront-only weight (HeroCarousel etc.) must stay OUT of the
// marketplace critical bundle. See RootRoute below.
const HomePage        = lazy(() => import("./pages/HomePage"));

// Lazy — navigated to, not landed on directly
const CarDetailPage   = lazy(() => import("./pages/CarDetailPage"));

// Lazy — everything else
const CalculatorPage     = lazy(() => import("./pages/CalculatorPage"));
const LoginPage          = lazy(() => import("./pages/LoginPage"));
const BuyerAuthPage      = lazy(() => import("./pages/BuyerAuthPage"));
const DashboardPage      = lazy(() => import("./pages/DashboardPage"));
const SalesmanPanel      = lazy(() => import("./pages/Salesmanpanel"));
const SalesmanLite       = lazy(() => import("./pages/SalesmanLite"));
const SalesmanPremium    = lazy(() => import("./pages/SalesmanPremium"));
const SalesmanOnboarding = lazy(() => import("./pages/SalesmanOnboarding"));
const DealerOnboarding   = lazy(() => import("./pages/DealerOnboarding"));
const AdminPanel         = lazy(() => import("./pages/AdminPanel"));
const AdminPage          = lazy(() => import("./pages/AdminPage"));
const ManagerPanel       = lazy(() => import("./pages/ManagerPanel"));
const AccountantPanel    = lazy(() => import("./pages/AccountantPanel"));
const FIPanel            = lazy(() => import("./pages/FIPanel"));
const AccountsPanel      = lazy(() => import("./pages/AccountsPanel"));
const ShiftOSPage        = lazy(() => import("./pages/ShiftOSPage"));
const SalesmanLiteLanding = lazy(() => import("./pages/SalesmanLiteLanding"));
const MindMapPage        = lazy(() => import("./pages/MindMapPage"));
const DealerSlugRedirect = lazy(() => import("./pages/DealerSlugRedirect"));
const SalesmanProfilePage= lazy(() => import("./pages/SalesmanProfilePage"));
const AuthConfirmPage    = lazy(() => import("./pages/AuthConfirmPage"));
const AuthCallbackPage   = lazy(() => import("./pages/AuthCallbackPage"));
const PlansPage          = lazy(() => import("./pages/PlansPage"));
const ResetPasswordPage  = lazy(() => import("./pages/ResetPasswordPage"));
const UnsubscribePage    = lazy(() => import("./pages/UnsubscribePage"));
const SalesmanSetup      = lazy(() => import("./pages/SalesmanSetup"));
const ImportStockPage    = lazy(() => import("./pages/ImportStockPage"));
const ComparePage        = lazy(() => import("./pages/ComparePage"));
const ComparePairPage    = lazy(() => import("./pages/ComparePairPage"));
const ComingSoonPage     = lazy(() => import("./pages/ComingSoonPage"));
const AccountPage        = lazy(() => import("./pages/AccountPage"));
const AccountMessagesPage = lazy(() => import("./pages/AccountMessagesPage"));
const SavedCarsPage      = lazy(() => import("./pages/SavedCarsPage"));
const FindMePage         = lazy(() => import("./pages/FindMePage"));
const LoanSharePage      = lazy(() => import("./pages/LoanSharePage"));
const LoanCheckLinkPage  = lazy(() => import("./pages/LoanCheckLinkPage"));
const QuotePage          = lazy(() => import("./pages/QuotePage"));
const FeaturePage        = lazy(() => import("./pages/FeaturePage"));
const SensusAiPage       = lazy(() => import("./pages/SensusAiPage"));
const GuidesPage         = lazy(() => import("./pages/GuidesPage"));
const WaitlistPage       = lazy(() => import("./pages/WaitlistPage"));
const TermsPage          = lazy(() => import("./pages/TermsPage"));
const PrivacyPage        = lazy(() => import("./pages/PrivacyPage"));
const BuyerProfilePage   = lazy(() => import("./pages/BuyerProfilePage"));
const DeleteAccountPage  = lazy(() => import("./pages/DeleteAccountPage"));
const DealPage           = lazy(() => import("./pages/DealPage"));
const StyleGuidePage     = lazy(() => import("./pages/StyleGuidePage"));
const ArticlesIndexPage  = lazy(() => import("./pages/ArticlesIndexPage"));
const PuspakomB5B7Article = lazy(() => import("./pages/articles/PuspakomB5B7Article"));
const MySikapArticle     = lazy(() => import("./pages/articles/MySikapArticle"));
const ReconArticle       = lazy(() => import("./pages/articles/ReconArticle"));
const AuctionSheetArticle = lazy(() => import("./pages/articles/AuctionSheetArticle"));
const PuspakomB2Article = lazy(() => import("./pages/articles/PuspakomB2Article"));
const RisikoKeretaMurahArticle = lazy(() => import("./pages/articles/RisikoKeretaMurahArticle"));
const HargaKeretaKecilArticle = lazy(() => import("./pages/articles/HargaKeretaKecilArticle"));
const AnsuranDsrArticle = lazy(() => import("./pages/articles/AnsuranDsrArticle"));
const ReconAtauTerpakaiArticle = lazy(() => import("./pages/articles/ReconAtauTerpakaiArticle"));
const CariTanpaListingArticle = lazy(() => import("./pages/articles/CariTanpaListingArticle"));
const MintaSalesmanArticle = lazy(() => import("./pages/articles/MintaSalesmanArticle"));
const RequestKeretaArticle = lazy(() => import("./pages/articles/RequestKeretaArticle"));
const FacebookVsRequestArticle = lazy(() => import("./pages/articles/FacebookVsRequestArticle"));
const UrusStokDigitalArticle = lazy(() => import("./pages/articles/UrusStokDigitalArticle"));
const AppTerbaikDealerArticle = lazy(() => import("./pages/articles/AppTerbaikDealerArticle"));
const KomisenSalesmanArticle = lazy(() => import("./pages/articles/KomisenSalesmanArticle"));
const ApaItuDmsArticle   = lazy(() => import("./pages/articles/ApaItuDmsArticle"));
const SalesAgreementArticle = lazy(() => import("./pages/articles/SalesAgreementArticle"));
const UrusDealershipArticle = lazy(() => import("./pages/articles/UrusDealershipArticle"));
const JadiSalesmanKeretaArticle = lazy(() => import("./pages/articles/JadiSalesmanKeretaArticle"));
const EvTerpakaiArticle = lazy(() => import("./pages/articles/EvTerpakaiArticle"));
const AktaSewaBeli2026Article = lazy(() => import("./pages/articles/AktaSewaBeli2026Article"));
const FlatRateVsEirArticle = lazy(() => import("./pages/articles/FlatRateVsEirArticle"));
const KiraLoanKeretaExcelArticle = lazy(() => import("./pages/articles/KiraLoanKeretaExcelArticle"));
const TemplateProspekSalesmanArticle = lazy(() => import("./pages/articles/TemplateProspekSalesmanArticle"));
const GambarKeretaJualanArticle = lazy(() => import("./pages/articles/GambarKeretaJualanArticle"));
const HargaAlphardReconArticle = lazy(() => import("./pages/articles/HargaAlphardReconArticle"));
const HargaHarrierReconArticle = lazy(() => import("./pages/articles/HargaHarrierReconArticle"));
const UpcomingCars2027Article = lazy(() => import("./pages/articles/UpcomingCars2027Article"));

// Lazy: it only shows once a car is added, and it is fixed to the screen edge,
// so loading it a moment later moves nothing.
const CompareBar = lazy(() => import("./components/CompareBar"));

const COMPARE_PATHS = ["/", "/cars", "/showroom", "/compare"];

// The Drevo DMS page moved from /shiftos to /dms. vercel.json forwards full page loads; this covers
// links followed inside the app and local dev.
function OldDmsLink() {
  const { search, hash } = useLocation();
  return <Navigate to={`/dms${search}${hash}`} replace />;
}

function CompareBarGate() {
  const { pathname } = useLocation();
  // NEWCAR-CMP: the new-car brand, model and deals pages add models to the same tray.
  const show = COMPARE_PATHS.includes(pathname) ||
    /^\/(en\/)?(new-cars|deals)(\/|$)/.test(pathname) ||
    pathname.startsWith("/compare/") ||
    pathname.startsWith("/cars/") ||
    pathname.startsWith("/showroom/");
  return show ? <Suspense fallback={null}><CompareBar /></Suspense> : null;
}

// Google One Tap: the pages a buyer browses (home, car list, car page). One mount
// for all of them, so moving between cars keeps the same pop-up and leaving closes
// it. GoogleOneTap itself skips signed-in people, dealer storefronts and in-app browsers.
const ONE_TAP_PATHS = /^\/(?:(?:showroom|cars)(?:\/[^/]+)?\/?)?$/;
function OneTapGate() {
  const { pathname } = useLocation();
  return ONE_TAP_PATHS.test(pathname) ? <GoogleOneTapSlot /> : null;
}

// "/marketplace" used to be its own page with no subdomain awareness — hitting
// it on a dealer's subdomain leaked the full unscoped multi-dealer marketplace
// instead of that dealer's storefront. The marketplace now lives at "/" only
// (HomePage renders it there when there's no tenant), so this just forwards
// old links/bookmarks, preserving any query string (e.g. ?hot_deals=true).
function MarketplaceRedirect() {
  const { search } = useLocation();
  return <Navigate to={`/${search}`} replace />;
}

// "/" serves two different surfaces depending on host. isSubdomain() is a
// SYNCHRONOUS hostname check (no auth/tenant round-trip), so we can pick the
// right component immediately instead of the old path where HomePage mounted,
// showed a loader while useTenant resolved, then handed off to a lazy
// MarketplacePage — a serial waterfall on the busiest page. Main domain
// (drevo.my) → the eager, self-contained MarketplacePage. A real dealer
// storefront (<sub>.drevo.my) → the lazy HomePage.
function RootRoute() {
  return isSubdomain() ? <HomePage /> : <MarketplacePage />;
}

function App() {
  const { t: tApp } = useTranslation();
  useIdleLogout(); // sign out after 24h of inactivity
  usePushHeal();   // silently re-register a push subscription the browser dropped
  useInternalDeviceMark(); // a seller/staff login keeps this device out of analytics
  useLanguageAccountSync(); // keeps the BM/EN pick on the buyer's or seller's account
  useHomeScreenMark(); // stamps "opened from the home screen" on the account (console > Accounts)
  usePlatformSessionGuard(); // the admin account only ever signs in at /platform
  return (
    <Router>
      <ScrollToTop />
      {/* USAGE-PAGE: counts page opens and tagged buttons for Console > Usage */}
      <UsageRecorder />
      {/* Installed app: our own pages open in the app, not Chrome's black-bar browser */}
      <StayInApp />
      {/* HARDEN: each pop-up below has its own boundary, so one that crashes disappears alone
          (components/SectionBoundary.jsx). StaffAccessGate stays unwrapped on purpose: it locks. */}
      {/* A staff member the owner switched off: one screen on every staff page (DASH-TEST 3) */}
      <StaffAccessGate />
      {/* A new seller with no push device: the required lead alerts screen over the dashboard (ALERTS-GATE) */}
      <SectionBoundary name="SellerAlertsGate" silent><SellerAlertsGate /></SectionBoundary>
      <Toaster
        position="bottom-right"
        containerAriaLabel={tApp("shell.toastRegion")}
        toastOptions={{
          style: {
            background: "#111118",
            border: "1px solid rgba(255,255,255,0.08)",
            color: "#fff",
            fontFamily: "system-ui,sans-serif",
          },
        }}
      />
      {/* Drevo's own alert/confirm/prompt and form hints, in place of the browser's */}
      <DialogHost />
      <FormHints />
      {/* In-page sign-in for chat / save (lib/buyerAuth.js requestBuyerSignIn) */}
      <SectionBoundary name="SignInSheetHost" silent><SignInSheetHost /></SectionBoundary>
      {/* A signed-in buyer with no recorded agreement to the Terms: ask once (PDPA) */}
      <SectionBoundary name="BuyerConsentHost" silent><BuyerConsentHost /></SectionBoundary>
      <SectionBoundary name="OneTapGate" silent><OneTapGate /></SectionBoundary>
      {/* One question after a seller submits a car: may Drevo feature it on its own pages? (SOCIAL-1) */}
      <SectionBoundary name="SocialConsentHost" silent><SocialConsentHost /></SectionBoundary>
      {/* One question to a seller: may Drevo count which features you use? (USAGE-1) */}
      <SectionBoundary name="UsageConsentHost" silent><UsageConsentHost /></SectionBoundary>
      <SectionBoundary name="SurveyHost" silent><SurveyHost /></SectionBoundary>
      <SectionBoundary name="CompareBarGate" silent><CompareBarGate /></SectionBoundary>
      <SectionBoundary name="ConsentBanner" silent><ConsentBanner /></SectionBoundary>
      <SectionBoundary name="InstallPrompt" silent><InstallPrompt /></SectionBoundary>
      {/* "Online now" for the platform console; presence only, no DB writes */}
      <SectionBoundary name="OnlineBeacon" silent><OnlineBeacon /></SectionBoundary>
      <SectionBoundary name="OfflineBanner" silent><OfflineBanner /></SectionBoundary>
      <Suspense fallback={null}>
        <SentryRoutes>
          {/* Public — Drevo */}
          <Route path="/" element={<RootRoute />} />
          <Route path="/marketplace" element={<MarketplaceRedirect />} />
          <Route path="/showroom" element={<CarListingPage />} />
          <Route path="/showroom/:slug" element={<CarDetailPage />} />
          {/* Brand/model landing pages — the indexable way to find a car by model */}
          <Route path="/used-cars" element={<UsedCarsHubPage />} />
          <Route path="/used-cars/:brand" element={<UsedCarsHubPage />} />
          <Route path="/used-cars/:brand/:model" element={<UsedCarsHubPage />} />
          <Route path="/new-cars/:brand" element={<BrandHubPage />} />
          <Route path="/new-cars/:brand/:model" element={<NewCarModelPage />} />
          {/* NEWCAR-SEO: the English address of a search-ready model page */}
          <Route path="/en/new-cars/:brand/:model" element={<NewCarModelPage />} />
          {/* SEO-HUBS: advisor hubs by brand > state > town (src/utils/advisorHubs.js; crawlers: api/og.js) */}
          <Route path="/sales-advisors" element={<AdvisorHubPage />} />
          <Route path="/sales-advisors/:brand" element={<AdvisorHubPage />} />
          <Route path="/sales-advisors/:brand/:state" element={<AdvisorHubPage />} />
          <Route path="/sales-advisors/:brand/:state/:city" element={<AdvisorHubPage />} />
          <Route path="/deals" element={<DealsPage />} />
          <Route path="/deals/:brand" element={<DealsPage />} />
          <Route path="/deals/:brand/:model" element={<DealsPage />} />
          <Route path="/cars" element={<CarListingPage />} />
          <Route path="/cars/:slug" element={<CarDetailPage />} />
          <Route path="/stories" element={<StoryPage />} />
          <Route path="/stories/:slug" element={<StoryPage />} />
          <Route path="/your-story" element={<StoryConsentPage />} />
          <Route path="/calculator" element={<CalculatorPage />} />
          <Route path="/kalkulator-loan/:brand" element={<BrandLoanPage />} />
          <Route path="/compare" element={<ComparePage />} />
          {/* CMP-PAIRS: one popular comparison per address, for search (config/comparePairs.js) */}
          <Route path="/compare/:pair" element={<ComparePairPage />} />
          {/* Sub-nav frame only (MarketplaceSubNav) — no functionality yet */}
          <Route path="/vehicle-services" element={<ComingSoonPage title="Vehicle Services" description="Servicing, inspections and maintenance booked straight from Drevo. We're building it — check back soon." />} />
          <Route path="/automotive-products" element={<ComingSoonPage title="Automotive Products" description="Parts, accessories and add-ons from trusted sellers. We're building it — check back soon." />} />
          <Route path="/saved" element={<SavedCarsPage />} />
          <Route path="/find-me" element={<FindMePage />} />
          <Route path="/find-me/:id" element={<FindMePage />} />
          {/* Buyer-facing loan document checklist, opened from a link the
              salesman sends. Public + token-gated (get_loan_share). */}
          <Route path="/loan/:token" element={<LoanSharePage />} />
          {/* LOANCHECK-1 v2: the buyer answers the loan check from a link the salesman
              sends. Public + token-gated (loan_check_link_get). */}
          <Route path="/semak-loan/:token" element={<LoanCheckLinkPage />} />
          {/* QUOTE-1: the monthly payment quote an advisor sends from the Quote tab.
              Public + token-gated (quote_open). */}
          <Route path="/q/:token" element={<QuotePage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/u/:handle" element={<BuyerProfilePage />} />
          <Route path="/account/messages" element={<AccountMessagesPage />} />
          <Route path="/guides/:slug" element={<GuidesPage />} />
          <Route path="/guides" element={<GuidesPage />} />
          <Route path="/articles" element={<ArticlesIndexPage />} />
          <Route path="/articles/apa-itu-puspakom-b5-b7" element={<PuspakomB5B7Article />} />
          <Route path="/articles/cara-pindah-milik-kereta-mysikap" element={<MySikapArticle />} />
          <Route path="/articles/beza-kereta-recon-dan-terpakai" element={<ReconArticle />} />
          <Route path="/articles/cara-baca-auction-sheet-jepun" element={<AuctionSheetArticle />} />
          <Route path="/articles/checklist-puspakom-b2-pembeli" element={<PuspakomB2Article />} />
          <Route path="/articles/risiko-beli-kereta-bawah-rm30000" element={<RisikoKeretaMurahArticle />} />
          <Route path="/articles/harga-axia-myvi-saga-bezza-terpakai" element={<HargaKeretaKecilArticle />} />
          <Route path="/articles/cara-kira-ansuran-kereta-dan-dsr" element={<AnsuranDsrArticle />} />
          <Route path="/articles/bila-patut-beli-recon-atau-terpakai" element={<ReconAtauTerpakaiArticle />} />
          <Route path="/articles/cari-kereta-tanpa-tengok-listing" element={<CariTanpaListingArticle />} />
          <Route path="/articles/cara-minta-salesman-cari-kereta" element={<MintaSalesmanArticle />} />
          <Route path="/articles/request-kereta-terpakai-malaysia" element={<RequestKeretaArticle />} />
          <Route path="/articles/facebook-group-vs-request-kereta" element={<FacebookVsRequestArticle />} />
          <Route path="/articles/cara-urus-stok-kereta-terpakai-sistem-digital" element={<UrusStokDigitalArticle />} />
          <Route path="/articles/app-terbaik-dealer-kereta-terpakai-malaysia" element={<AppTerbaikDealerArticle />} />
          <Route path="/articles/cara-kira-komisen-salesman-kereta" element={<KomisenSalesmanArticle />} />
          <Route path="/articles/apa-itu-dms-dealer-kereta" element={<ApaItuDmsArticle />} />
          <Route path="/articles/cara-buat-sales-agreement-kereta-terpakai" element={<SalesAgreementArticle />} />
          <Route path="/articles/cara-urus-dealership-kedai-kereta-terpakai" element={<UrusDealershipArticle />} />
          <Route path="/articles/cara-jadi-salesman-kereta-freelance" element={<JadiSalesmanKeretaArticle />} />
          <Route path="/articles/beli-kereta-ev-terpakai-apa-perlu-semak" element={<EvTerpakaiArticle />} />
          <Route path="/articles/harga-alphard-recon-malaysia" element={<HargaAlphardReconArticle />} />
          <Route path="/articles/harga-harrier-recon-malaysia" element={<HargaHarrierReconArticle />} />
          <Route path="/articles/akta-sewa-beli-2026-eir-pinjaman-kereta" element={<AktaSewaBeli2026Article />} />
          <Route path="/articles/car-loan-malaysia-flat-rate-vs-eir" element={<FlatRateVsEirArticle />} />
          <Route path="/articles/kereta-baru-malaysia-2027" element={<UpcomingCars2027Article />} />
          <Route path="/articles/cara-kira-loan-kereta-excel" element={<KiraLoanKeretaExcelArticle />} />
          <Route path="/articles/template-excel-rekod-prospek-salesman-kereta" element={<TemplateProspekSalesmanArticle />} />
          <Route path="/articles/cara-ambil-gambar-kereta-untuk-jual" element={<GambarKeretaJualanArticle />} />

          {/* Auth */}
          <Route path="/style-guide" element={<StyleGuidePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/buyer-login" element={<BuyerAuthPage />} />
          <Route path="/buyer-signup" element={<BuyerAuthPage />} />
          {/* "Create an account" now ASKS. These three all used to land straight
              in Salesman Lite signup, so the default outcome of tapping create-
              an-account was silently becoming a seller — which is how a buyer
              ended up in the Lite dashboard. /plans is the one place to pick. */}
          <Route path="/signup"             element={<Navigate to="/plans"                       replace />} />
          <Route path="/register"           element={<Navigate to="/plans"                       replace />} />
          <Route path="/onboarding"         element={<Navigate to="/plans"                       replace />} />
          <Route path="/onboarding/lite"    element={<Navigate to="/salesman-onboarding/lite"    replace />} />
          <Route path="/onboarding/premium" element={<Navigate to="/salesman-onboarding/premium" replace />} />
          <Route path="/onboarding/dealer"  element={<Navigate to="/dealer-onboarding/starter"   replace />} />
          <Route path="/onboarding/:plan"   element={<Navigate to="/salesman-onboarding/lite"    replace />} />
          <Route path="/salesman-onboarding" element={<SalesmanOnboarding />} />
          <Route path="/salesman-onboarding/:tier" element={<SalesmanOnboarding />} />
          <Route path="/dealer-onboarding" element={<DealerOnboarding />} />
          <Route path="/dealer-onboarding/:tier" element={<DealerOnboarding />} />
          <Route path="/plans" element={<PlansPage />} />
          {/* Same page. /choose-plan is where a Google sign-in that carried no
              plan lands; PlansPage notices the session and makes its exit line
              rewrite the seller stub to a real buyer instead of just browsing. */}
          <Route path="/choose-plan" element={<PlansPage />} />
          <Route path="/auth/confirm" element={<AuthConfirmPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/auth/reset" element={<ResetPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          {/* Linked from every notification email. Public on purpose: an
              unsubscribe that demands a sign-in becomes a spam report. */}
          <Route path="/unsubscribe" element={<UnsubscribePage />} />
          <Route path="/salesman-setup" element={<SalesmanSetup />} />

          {/* Protected — Drevo */}
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/dashboard/:tab" element={<DashboardPage />} />
          {/* AI import: closed until AI is paid for (utils/aiFeatureFlag.js) */}
          <Route path="/dashboard/import-stock" element={AI_FEATURES_ENABLED ? <ImportStockPage /> : <Navigate to="/dashboard/stock" replace />} />
          <Route path="/salesman" element={<SalesmanPanel />} />
          {/* ONE route with an optional :tab segment, not two separate Route
              entries for the same component. Two entries (one for the bare
              path, one for :tab) meant navigating from /salesman-lite to
              /salesman-lite/:tab crossed a route-id boundary and remounted
              SalesmanLite, wiping local state (tourStep). That looped the
              first-run intro: pick a language -> the tour's tab-switch effect
              fires -> remount -> mount effect sees onboarding_tour_done still
              false -> resets to the language chooser, forever. A single
              route (param changes, no remount) fixes it. Do NOT split this
              back into two Routes, and do NOT redirect the bare path with
              <Navigate> either — cross-subdomain login hands the session off
              via tokens in the URL HASH (src/lib/authHandoff.js) landing on
              this exact bare path, and Navigate's `to` does not carry the
              current hash over, which would silently break that handoff. */}
          <Route path="/salesman-lite/:tab?" element={<SalesmanLite />} />
          {/* Same single-route-with-optional-:tab pattern as /salesman-lite above,
              and for the same reason: two separate Route entries for bare path vs
              :tab would cross a route-id boundary on every tab switch and remount
              SalesmanPremium, wiping local state (tourStep, etc). */}
          <Route path="/salesman-premium/:tab?" element={<SalesmanPremium />} />
          <Route path="/manager" element={<ManagerPanel />} />
          <Route path="/accountant" element={<AccountantPanel />} />
          <Route path="/fi" element={<FIPanel />} />
          <Route path="/admin" element={<AdminPanel />} />
          <Route path="/accounts" element={<AccountsPanel />} />
          <Route path="/platform/:tab?" element={<AdminPage />} />

          {/* Public — ShiftOS marketing */}
          <Route path="/dms" element={<ShiftOSPage />} />
          <Route path="/shiftos" element={<OldDmsLink />} />
          <Route path="/features/:slug" element={<FeaturePage />} />
          <Route path="/for-salesmen" element={<SalesmanLiteLanding />} />
          <Route path="/mindmap" element={<MindMapPage />} />
          <Route path="/waitlist" element={<WaitlistPage />} />
          <Route path="/sensus-ai" element={<SensusAiPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          {/* Public deletion request page for the Play Store listing (READY-6). */}
          <Route path="/delete-account" element={<DeleteAccountPage />} />
          <Route path="/deal/:token" element={<DealPage />} />

          {/* Dealer slug catch-all */}
          <Route path="/s/:slug" element={<SalesmanProfilePage />} />
          <Route path="/:dealerSlug" element={<DealerSlugRedirect />} />
          <Route path="*" element={<NotFoundPage />} />
        </SentryRoutes>
      </Suspense>
      <Analytics />
      <SpeedInsights />
    </Router>
  );
}

export default App;
