/*
 * SalesmanPremium.jsx — the paid seller panel (route /salesman-premium/:tab), also used by salesmen
 * linked to a dealer. Tabs live partly here and partly in src/pages/salesmanPremium/ (Listings, Quote,
 * Analytics, Sold customers) and src/components/premium/, src/components/salesman/.
 * Reads/writes: leads, lead_activities, appointments, car_listings, salesman_listings, loan_checks,
 *   loan_applications, customers, deal_products, dealer_products, salesman_notifications, profiles;
 *   analytics_events (utils/pageVisits.js, utils/pageTaps.js).
 * DB functions: update_listing_status, close_deal_at_price, set_my_pinned_listings, redeem_invite /
 *   use_dealer_invite, get_salesman_analytics and other get_salesman_* stats, AI quota.
 * Server: /api/booking; edge functions ai-proxy, send-telegram, delete-account.
 * Renders CarForm (listing form) and TikTokStudioV3 (posters). Plan rules: src/utils/plans.js.
 * Map: docs/HANDOVER.md, tables: docs/DATABASE_MAP.md.
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, Suspense } from "react";
// Every tab and sheet loads through lazyRetry: a failed code download is retried before the error screen (2026-12-16).
import { lazyRetry } from "../utils/lazyRetry";
import { useVariantNames } from "../hooks/useVariantNames";
import LocationGate, { needsLocation } from "../components/onboarding/LocationGate";
import { colourSwatch, PRICE_ZONES, zoneForState } from "../utils/newCars";
import { useModalHistory } from '../hooks/useModalHistory';
import { createPortal } from "react-dom";
import { AreaChart, Area, ResponsiveContainer, Tooltip as RTooltip, XAxis } from "recharts";
import { Helmet } from "react-helmet";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useLeadParam } from "../hooks/useLeadParam";
import { usePosterParam } from "../hooks/usePosterParam";
import { useDealerStockCars } from "../hooks/useDealerStockCars";
import { useSlugCarStats } from "../hooks/useSlugCarStats";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { saveReason } from "../utils/saveReason";
import ReferralCard from "../components/referral/ReferralCard";
import ChangePasswordCard from "../components/account/ChangePasswordCard";
import MyNewModels from "../components/newcar/MyNewModels";
import { claimStoredInvite } from "../utils/invite";
import { isWonDealBlock, offerUndoSale, relistCar, reopenWonLeads } from "../utils/undoSale";
import { supabase } from "../supabaseClient";
import { canBookCar } from "../utils/bookingLead.js";
import { getDealerIdFromProfile } from "../hooks/useProfile";
import { routeForRole } from "../hooks/useRoleRedirect";
import useHandover from "../hooks/useHandover";
import { useSellerFeedback } from "../hooks/useSellerFeedback";
import { carNextStep, pickSilentCar } from "../utils/carCoach";
import ShareTour from "../components/coach/ShareTour";
import { PRIVATE_CAR_LIMIT, isPrivateLimitError, statusAfterWrite, photosShortToPublish } from "../utils/privateCars";
import { useHideOnScroll } from "../hooks/useHideOnScroll";
import { placeTourCard } from "../utils/tourPlacement";
import { isCovered, firstVisible } from "../utils/tourCover";
import { useTrackedRect } from "../hooks/useTrackedRect";
import { warmChunks } from "../utils/warmChunks";
import { mergePendingTag } from "../utils/pendingTag";
import { normalizePhone, toPlus60, isValidMyPhone, MY_PHONE_ERROR } from "../lib/phone";
import PhoneInput from "../components/ui/PhoneInput";
import { showProblem } from "../utils/showProblem";
import SuspendedBanner from "../components/SuspendedBanner";
import { PremiumDueBanner } from "../components/premium/PremiumStatusBanner";
import SellerIdCard from "../components/kyc/SellerIdCard";
import WonVariantPick from "../components/newcar/WonVariantPick";
import { isModelCard, VariantSheet, LeadVariantField, LeadRebateField, ModelCarText } from "../components/newcar/LeadVariantPick";
import LeadQuoteBlock from "../components/quote/LeadQuoteBlock";
import { repriceCheck, netOfRebate } from "../utils/loanLinkSubmit";
import WhoBoughtSheet, { CarSoldLine } from "../components/sold/WhoBoughtSheet";
import CarPickerSheet from "../components/leads/CarPickerSheet";
import { carSoldToOther, openLeadsOnCar, CAR_SOLD_REASON, offerAnotherCarMessage } from "../utils/carBuyers";
import AgentSearchPreview from "../components/AgentSearchPreview";
import NicknameField from "../components/profile/NicknameField";
import { readHandoffTokens, clearHandoffTokens } from "../lib/authHandoff";
import { compressImageFile } from "../utils/compressImage";
import CoverAdjuster from "../components/premium/CoverAdjuster";
import { StepHead, StepNav, NextButton, TipRow, StepPanel, StepTabsProvider, useStepTabs, FIELD_STEP } from "../components/premium/ProfileSteps"; // PROFILE-STEPS
import LinkPicturePreview from "../components/premium/LinkPicturePreview";
import AvatarCropper from "../components/premium/AvatarCropper";
import { chosenPageColor, pagePalette, cleanHex, PAGE_COLOR_DEFAULT } from "../utils/pageAccent";
import PremiumLookNews from "../components/news/PremiumLookNews";
import { seedBrandCards } from "../utils/seedBrandCards";
import MotionPosterNews from "../components/news/MotionPosterNews";
import LoanCheckNews from "../components/news/LoanCheckNews";
import ProfileFieldsAsk from "../components/news/ProfileFieldsAsk"; // PROFILE-ASK: missing fields, after 2 min on the Dashboard
import { markPopupShown } from "../components/news/visitPopups";
import FirstLoginWelcome from "../components/onboarding/FirstLoginWelcome";
import { expiredPractice, practiceStageAfterSend } from "../utils/loanCheckNews";
import MotionPosterGuide from "../components/news/MotionPosterGuide";
import HeroPhotoCard from "../components/premium/HeroPhotoCard";
import PageSiteCard from "../components/premium/PageSiteCard";
import PageColorPicker from "../components/premium/PageColorPicker";
import PhotoLogoCard from "../components/premium/PhotoLogoCard";
import { ABOUT_LANGUAGES, ABOUT_LIMITS, aboutPayload, aboutForm as toAboutForm } from "../utils/agentAbout";
import { COVER_FOCUS_DEFAULT, coverFocusY, coverObjectPosition, withCoverFocus } from "../utils/coverFocus";
import VerifyIdentity from "../components/kyc/VerifyIdentity";
// Raised red keys, shared with Lite (owner, 2026-11-01: every red button in Premium).
import "./salesmanLite/keys.css";
import "../theme/proSkin.css";
import "../theme/drawerAnim.css";
import ProSidebar from "../components/pro/ProSidebar";
import { pageVisits30 } from "../utils/pageVisits";
import { pageTaps30 } from "../utils/pageTaps";
import SectionBoundary, { Deferred } from "../components/SectionBoundary";
import { buildListingFacts } from "../utils/listingCopy";
import { copyListingCaption } from "../utils/copyListingCaption";
import { SITE_URL, loginUrl } from "../config/site";
// The add/edit form (with photo drag-and-drop and the chassis decoder) loads
// when it opens, not with the dashboard.
const CarForm = lazyRetry(() => import("../components/CarForm"));
// SELLER-SOCIAL step 1: the seller's own Facebook Page / Instagram / TikTok (Settings > Media sosial).
// Shown only when the zernio-seller edge function allows this login (useSellerSocial).
const SellerSocialSettings = lazyRetry(() => import("../components/autopost/SellerSocialSettings"));
const ApexEnded = lazyRetry(() => import("../components/autopost/ApexEnded"));
// SELLER-SOCIAL step 3 (Pro): which platform brought each car's views, in the car pop-up.
const CarPlatformViews = lazyRetry(() => import("../components/pro/CarPlatformViews"));
import { useSellerSocial } from "../components/autopost/sellerZernioApi";
import DealerPendingApproval from "../components/DealerPendingApproval";
import AvailabilityEditor from "../components/AvailabilityEditor";
import BookingWeekCalendar from "../components/bookings/BookingWeekCalendar";
// Lazy — each of these is a self-contained tab/section that shouldn't ship in
// the initial SalesmanPremium chunk. See src/pages/salesmanPremium/ for the
// tab-by-tab split (Dashboard/Listings/Analytics so far).
const loadPostSaleBoard = () => import("../components/postsale/PostSaleBoard");
const PostSaleBoard = lazyRetry(loadPostSaleBoard);
const loadDashboardTab = () => import("./salesmanPremium/DashboardTab");
const DashboardTab = lazyRetry(loadDashboardTab);
// PRO-DASH: the Seller Pro dashboard, loaded only for a login that may use Pro.
const ProDashboardTab = lazyRetry(() => import("./salesmanPremium/ProDashboardTab"));
const LISTING_SELECT = "id, slug, year, brand, model, variant, selling_price, original_price, base_price, purchase_price, status, images, colour, mileage, transmission, fuel_type, body_type, features, options, specs, city, state, condition, engine_cc, horsepower, cylinders, doors, seats, fuel_consumption, created_at, included_services, included_services_cost, recon_cost, sold_at, commission_amount, rejection_reason, is_recon, auction_grade, interior_grade, import_country, auction_house, local_reg_date, chassis_status, damage_map, video_url, car_documents, registration_date, plate_number, vin_number, previous_owners, road_tax_expiry, loan_eligible, payment_type, warranty_months, deposit_amount, new_car_model_id, new_car_unit";
const loadListingsTab = () => import("./salesmanPremium/ListingsTab");
const ListingsTab = lazyRetry(loadListingsTab);
// Shared with SalesmanLite — see src/components/CarDetailPopup.jsx.
const CarDetailPopup = lazyRetry(() => import("../components/CarDetailPopup"));
const loadAnalyticsTab = () => import("./salesmanPremium/AnalyticsTab");
// QUOTE-1: the Quote tab (monthly payment link for one buyer), hidden until DB_QUOTES.
const QuoteTab = lazyRetry(() => import("./salesmanPremium/QuoteTab"));
const AnalyticsTab = lazyRetry(loadAnalyticsTab);
const SellerFeedbackTab = lazyRetry(() => import("../components/feedback/SellerFeedbackTab"));
const BrokerStock = lazyRetry(() => import("../components/brokers/BrokerStock"));
// BROKER-2: the same "Register a buyer" pop-up, opened from a lead's "Link a car" picker.
const BrokerRegisterSheet = lazyRetry(() => import("../components/brokers/BrokerStock").then((m) => ({ default: m.RegisterSheet })));
// LINKED-PREMIUM dealer connections (only rendered for a salesman under a dealer)
const DealerInventory = lazyRetry(() => import("../components/linked/DealerInventory"));
const IncomingLeads = lazyRetry(() => import("../components/linked/IncomingLeads"));
const TeamBoard = lazyRetry(() => import("../components/linked/TeamBoard"));
import {
 LogOut,
 Copy,
 Check,
 Car,
 Plus,
 User,
 Phone,
 X,
 Menu,
 LayoutGrid,
 Users,
 MessageSquare,
 Megaphone,
 AlertCircle,
 CheckCircle2,
 Trash2,
 Send,
 Pencil,
 Settings,
 Bell,
 MessageSquareText,
 TrendingUp,
 Banknote,
 Calendar,
 ChevronDown,
 ChevronUp,
 ArrowUpDown,
 ZoomIn,
 ChevronLeft,
 ChevronRight,
 MapPin,
 Droplets,
 Palette,
 Gauge,
 Sparkles,
 Eye,
 Flame,
 Snowflake,
 BarChart2,
 PhoneOff,
 RefreshCw,
 Voicemail,
 CheckCircle,
 Pin,
 PhoneCall,
 History,
 Search,
 DollarSign,
 Globe,
 ThumbsUp,
 ThumbsDown,
 Clock,
 Package,
 ExternalLink,
 Store,
 Camera,
 Zap,
 MessageCircle,
 ClipboardList,
  Mail,
 Gift,
 CarFront,
 Lock,
 PartyPopper,
 Calculator,
 Download,
 Star,
 Move,
 Inbox,
 Share2,
} from "lucide-react";
import { liveChannel } from "../lib/liveChannel";
import { callClaude } from "../lib/callClaude";
const loadOutreachHub = () => import("../components/crm/OutreachHub");
const OutreachHub = lazyRetry(loadOutreachHub);
import ThisWeek from "../components/crm/ThisWeek";
import LeadNextStep from "../components/crm/LeadNextStep";
import { viewingFor, fmtDay, fmtDayYear, fmtTime } from "../utils/leadDates";
import { buildThisWeek } from "../utils/thisWeek";
import AssistantPeek from "../components/assistant/AssistantPeek";
import AssistantFab from "../components/assistant/AssistantFab";
import { readLastLive } from "../utils/lastLive";
import { useFindMeMatches } from "../components/findme/FindMeMatchesCard";
import FindMeActive from "../components/findme/FindMeActive";
import { useFindMeActive } from "../hooks/useFindMeActive";
import { buildAssistantCards, buildFollowUps, hasQuietDot, readStore as readAssistantStore, writeStore as writeAssistantStore, quietCar, unquietCar, addDone } from "../components/assistant/assistantRules";
import { copyFor as assistantCopyFor, carName as assistantCarName } from "../components/assistant/assistantCopy";
import NotificationPanel from "../components/notifications/NotificationPanel";
import SoldCustomers, { ComingUp } from "./salesmanPremium/SoldCustomers";
import { useServicePackages } from "../hooks/useServicePackages";
import { useNudges } from "../hooks/useNudges";
const loadSellerInbox = () => import("../components/chat/SellerInbox");
const SellerInbox = lazyRetry(loadSellerInbox);
const ChatSheet = lazyRetry(() => import("../components/chat/ChatSheet"));
// DrevoOS Studio (TikTok poster editor), opened from a car card's ··· menu.
const TikTokStudioV3 = lazyRetry(() => import("../components/TikTokStudioV3"));
const LoanPosterSheet = lazyRetry(() => import("../components/poster/LoanPosterSheet"));
const OfferWizard = lazyRetry(() => import("../components/offers/OfferWizard")); // BRAND-DEALS-WIZARD: walks a new-car advisor through an offer per model, every visit until done
const Concierge = lazyRetry(() => import("../components/assistant/Concierge"));
const MotionPosterSheet = lazyRetry(() => import("../components/poster/MotionPosterSheet"));
import { useChatThreads } from "../hooks/useChat";
import UpgradeBanner from "../components/ai/UpgradeBanner";
import AiLoadingState from "../components/ai/AiLoadingState";
import AiQuotaBadge from "../components/ai/AiQuotaBadge";
import PushToggle from "../components/PushToggle";
import { AI_FEATURES_ENABLED } from "../utils/aiFeatureFlag";
import { markStarterTask } from "../utils/starterTasks";
import { starterTasksAllDone, hasBioLinkVisit } from "../components/onboarding/StarterTasks";
const ServicesAddonsTab = lazyRetry(() => import("../components/salesman/ServicesAddonsTab"));
import { applicationForCheck } from "../components/loans/checkApplication";
const loadLoanDesk = () => import("../components/loans/LoanDesk");
const LoanDesk = lazyRetry(loadLoanDesk);
const loadLoanCheck = () => import("../components/loans/LoanCheck");
const LoanCheck = lazyRetry(loadLoanCheck);
import { loanCheckCopy } from "../components/loans/loanCheckCopy";
import { LoanCardBlock, LoanLinkPanel } from "../components/loans/LoanLinkBlocks";
import { loanLinkState, loanUrgencyRank, matchesLoanFilter, LOAN_FILTERS } from "../utils/loanLinkState";
// Tab code downloaded in the background once the first screen is up, most-used
// first, one file at a time (src/utils/warmChunks.js). Same loaders as the
// React.lazy calls above, so a warmed tab opens with no spinner, and offline.
const WARM_TABS = [
 loadDashboardTab, loadListingsTab, loadPostSaleBoard, loadSellerInbox,
 loadLoanDesk, loadAnalyticsTab, loadOutreachHub,
];
// Every query that loads a lead uses this. The lead drawer renders the linked
// car in full, so the join has to carry the display fields up front (overlay
// rule 4) — and there are five call sites, which is exactly how many places a
// missing field would have had to be added by hand.
const LEAD_SELECT = "*, car_listings(id, slug, brand, model, year, variant, selling_price, images, mileage, transmission, colour, status, sold_at)";
import ChannelBreakdown from "../components/ChannelBreakdown";
import { getPageCars, refreshPageCars, subscribePageCars, myRegistrations as myBrokerRegs, shortDate as brokerDate, money as brokerMoney, removeFromPage as removeBrokerCar, applyPageCar as applyBrokerPageCar, brokerError, confirmReceived as confirmBrokerReceived } from "../lib/brokerApi";
import ShareMenu from "../components/ShareMenu";
import SilentCarCard from "../components/coach/SilentCarCard";
import { panel as C, panelType as T, panelRadius as R, panelStageHue, withAlpha, premiumDark as PD } from "../theme/tokens";
// Static, unlike SellerInbox/ChatSheet above: this is a one-line strip that has
// to render on first paint, and it pulls no chat code with it.
import PushPromptStrip, { PANEL_THEME } from "../components/chat/PushPromptStrip";
import { compareFollowUp, followUpStatus, isLeadStale, lastTouch } from "../lib/leadsHelpers";
import { HIGH_VALUE_THRESHOLD } from "../utils/financing";
import { hydrateLeadInto } from "../utils/leadHydrate";
import { isPremiumSalesman, linkedPremiumOptedIn } from "../utils/salesmanPlan";
import { DB_QUOTES, quoteSeenAt, markQuotesSeen } from "../utils/quoteMaths";
import { usePermissions } from "../hooks/usePermissions";
import {
  readCache,
  writeCache,
  redactLeadsForCache,
  redactProfileForCache,
  clearPanelDataCache,
  rememberPanelUid,
  seedPanelCache,
} from "../utils/panelCache";
import { refreshListingFromNotice } from "../utils/listingNotice";
import { usePersistentState } from "../hooks/usePersistentState";
import { redactForAI } from "../utils/redactForAI";
// Style tokens, formatters, and small shared components (SOFT/CARD/STAGE_COLOR/
// SubTabs/etc.) live here so DashboardTab/ListingsTab/AnalyticsTab
// (and the shell below) import the same definitions instead of duplicating them.
import { hasUnreadRejection } from "../utils/listingReview";
import {
 priceStyle, SOFT, CARD, CARD_HEADER, ROW_LINE, EYEBROW, STAT,
 timeAgo, preciseAgo, preciseUntil, timeLabels, STAGE_NEUTRAL, STATUS_LABEL,
 LEAD_STAGES, STAGE_COLOR, STAGE_WEIGHT, getHeatScore, LOST_REASONS, SubTabs,
 ListingFormModal, stageLabel,
} from "./salesmanPremium/shared";
import ProfileLoadError from "../components/ProfileLoadError";
import AppLoader from "../components/AppLoader";
import { isAuthRejected, recoverRejectedSession } from "../utils/sessionRecovery";
import LeadFindMePin from "../components/chat/LeadFindMePin";
import NetworkLogo from "../components/chat/social/NetworkLogo";
import { quietForOpenChat } from "../components/chat/openChat";
import useSocialChats, { useHasSocialChat } from "../components/chat/social/useSocialChats";
import DateField from '../components/popups/DateField';
import Select from '../components/popups/Select';
import { showCopyText } from '../components/popups/dialog';
import { pinsFirst } from '../utils/liveMaths';
import { openWhatsApp } from "../utils/openWhatsApp";

// Cache namespace for this panel (keys look like `sp_leads_<uid>`).
const PANEL_CACHE_KEY = "sp";

// Shared fallback for every lazy-loaded tab/section below — keeps the loading
// state visually consistent instead of each Suspense boundary inventing its own.
const TabLoadingFallback = () => {
 const { t } = useTranslation();
 return <div style={{ padding: 40, textAlign: "center", color: "var(--sp-muted,#6b7280)", fontSize: 13 }}>{t("salesmanPremium.common.loading")}</div>;
};

function useWindowSize() {
 const [w, setW] = useState(window.innerWidth);
 useEffect(() => {
 const h = () => setW(window.innerWidth);
 window.addEventListener("resize", h);
 return () => window.removeEventListener("resize", h);
 }, []);
 return w;
}

// Top-level Premium tabs, each backed by its own /salesman-premium/:tab route.
// Anything not in this list falls back to the dashboard.
const VALID_PREMIUM_TABS = ["dashboard", "listings", "leads", "enquiries", "bookings", "leadhistory", "analytics", "loans", "outreach", "chat", "feedback", "sold", "customers", "handover", "merge", "settings", "incoming", "inventory", "team", "brokers"];

// Tabs that no longer own a slot in the nav. Their routes still resolve, so old
// links, in-app deep links (switchTab) and the tour all keep working — they just
// land on the tab that now hosts them, pre-selecting the right sub-view or
// scrolling to the right section.
const TAB_ALIASES = {
 bookings: { tab: "enquiries", sub: "bookings" },
 leadhistory: { tab: "enquiries", sub: "enquiries" },
 // Handover and Customers are one job — what happens after a deal is won —
 // split across two destinations nobody found. They are now two halves of the
 // Sold tab. Both old routes still resolve so existing deep links (?deal=, ?c=)
 // and anything that links to them keep working.
 handover: { tab: "sold", sub: "handover" },
 customers: { tab: "sold", sub: "customers" },
 merge: { tab: "settings", section: "dealership" },
 // SELLER-SOCIAL: Zernio's hosted sign-in sends the seller back here.
 socials: { tab: "settings", section: "socials" },
};

// Settings sections, grouped by concern — the left rail on desktop and the
// drill-in menu on mobile both render this one list. Mirrors the dealer
// dashboard's settingsNavGroups (DashboardPage.jsx:1587) so the two panels are
// the same screen with different fields.
const SETTINGS_GROUPS = [
 { group: "Profile", items: [
 { key: "profile", icon: User, label: "Public Profile", desc: "Get verified, photo, bio & tags" },
 { key: "contact", icon: Phone, label: "Contact & Location", desc: "WhatsApp, address & socials" },
 ]},
 { group: "Selling", items: [
 { key: "availability", icon: Clock, label: "Viewing Hours", desc: "When buyers can book you" },
 { key: "terms", icon: DollarSign, label: "Selling Terms", desc: "Deposit policy & your fees" },
 { key: "newcars", icon: CarFront, label: "New Cars", desc: "Proton, Perodua, Toyota, BYD & Honda prices" },
 // SELLER-SOCIAL: hidden unless zernio-seller allows this login (filtered where settingsGroups is built).
 { key: "socials", icon: Share2, label: "Social media", desc: "Facebook Page, Instagram & TikTok" },
 ]},
 { group: "Notifications", items: [
 { key: "alerts", icon: Bell, label: "Alerts", desc: "Push & Telegram" },
 ]},
 { group: "Account", items: [
 { key: "password", icon: Lock, label: "Password", desc: "Change your password" },
 { key: "refer", icon: Gift, label: "Refer a Seller", desc: "Earn free Drive months" },
 { key: "dealership", icon: Store, label: "Join a Dealership", desc: "Link up with a dealer" },
 // Premium had no language control anywhere, so a seller who picked Malay in
 // Lite found no way to change it back (or set it at all) on this panel.
 // Labels in this list are still English like its siblings — the list is
 // module scope, so translating it means making it a function of `t`
 // (PREM-I18N-2).
 { key: "language", icon: Globe, label: "Language", desc: "Panel display language" },
 { key: "help", icon: Sparkles, label: "Product Tour", desc: "Replay the walkthrough" },
 { key: "danger", icon: Trash2, label: "Delete Account", desc: "Close your account" },
 ]},
];

// Which tab each tour step rings: `tourTabs` in the component, built from
// navTabs (all eleven links). Step 0 is the welcome card and rings nothing. SAME ORDER AS TABS_DESKTOP: Chat sat 3rd in
// the sidebar but was introduced 9th, so the ring jumped back up the menu. One step per sidebar link — exactly the
// 10 tabs in TABS_DESKTOP, nothing past the nav. The tour never navigates
// anymore (see the tourStep effect): it opens the nav (the drawer on
// mobile, always-visible on desktop) once and rings each link where it
// already sits, so there's no separate TOUR_HIGHLIGHT/TOUR_IN_CONTENT
// distinction to maintain the way there was when steps pointed at things
// buried inside page content (sub-tab pills, the invite box).

// The same-session backup for profiles.onboarding_tour_done. It lived in
// localStorage, which never clears, so resetting the DB flag (a console-made
// account handed over, or the owner re-testing their own intro, 2026-10-18)
// never reached a device that had seen the tour once. sessionStorage is what
// "same session" meant all along.
const tourSeenKey = (uid) => `sp_tour_seen_${uid}`;
const tourSeenThisSession = (uid) => {
 try { return !!sessionStorage.getItem(tourSeenKey(uid)); } catch { return false; }
};
const markTourSeenThisSession = (uid) => {
 try { sessionStorage.setItem(tourSeenKey(uid), "1"); localStorage.removeItem(tourSeenKey(uid)); } catch { /* storage blocked */ }
};

// The tour's Back / Skip / Next live in ONE bar pinned to the bottom of the
// screen, apart from the bubble (owner, 2026-10-18): when Next rode inside the
// bubble, it jumped to a new spot on every step and the thumb had to chase it.
// Height reserved for that bar (incl. its margin), so the bubble and the ringed
// link are kept above it.
const TOUR_BAR_H = 84;

// Per-tab intros (INTRO-2, 2026-10-18): the first visit to a complex tab plays
// a few steps that ring the tab's own controls, in the same bubble + pinned bar
// as the sidebar tour. "Seen" lives in profiles.starter_tasks (intro_<tab>),
// the first-run bag /salesman-setup already resets on a console handover, so no
// new column and no extra reset path. sessionStorage is the same-session backup.
const TAB_INTRO_TABS = ["listings", "leads", "sold", "loans", "outreach"];
const introSeenKey = (uid, tab) => `sp_intro_seen_${uid}_${tab}`;
const introSeenThisSession = (uid, tab) => {
 try { return !!sessionStorage.getItem(introSeenKey(uid, tab)); } catch { return false; }
};
const markIntroSeenThisSession = (uid, tab) => {
 try { sessionStorage.setItem(introSeenKey(uid, tab), "1"); } catch { /* storage blocked */ }
};




export default function SalesmanPremium() {
 const navigate = useNavigate();
 // Premium shipped with NO i18n wiring at all — no useTranslation, no language
 // switcher, and no `salesmanPremium` namespace to translate into — while Lite
 // was fully wired. So the toggle a seller set in Lite appeared to do nothing
 // here. The nav and the switcher are translated; the rest of the file is still
 // hardcoded English (PREM-I18N-2).
 const { t, i18n } = useTranslation();
 // Seller-facing dates follow the panel language. Buyer-facing message
 // templates keep their own wording and locale.
 const dateLocale = i18n.language?.startsWith("ms") ? "ms-MY" : "en-MY";
 const isMobile = useWindowSize() < 768;

 // First-frame cache seed. Everything below initialises from what this device
 // already knows about the last signed-in user, so the panel paints on frame 1
 // instead of after getSession() -> profiles.select() -> the data queries (three
 // serial round trips to ap-southeast-2 before a single pixel). The live
 // bootstrap below overwrites all of it, and clears it if the real uid differs.
 const [seed] = useState(() => seedPanelCache(PANEL_CACHE_KEY));

 const [profile, setProfile] = useState(seed.profile);
 // A seller who signed up through someone's invite link (?invite=) gets it
 // attached once the panel knows who they are. claim_referral decides if it
 // counts; nothing here can set referred_by directly (src/utils/invite.js).
 useEffect(() => { if (profile?.id) claimStoredInvite(); }, [profile?.id]);
 const [userId, setUserId] = useState(seed.uid);
 // A cached profile is enough to render the panel; the fresh one lands moments
 // later and every access gate below (pending pay / wrong role)
 // re-runs against it. Without a cached profile this is the old blocking spinner.
 const [loading, setLoading] = useState(!seed.profile);
 // A failed read of our own profile (DB stall) shows ProfileLoadError, not /login.
 const [profileLoadFailed, setProfileLoadFailed] = useState(false);
 // Once the first screen and its data are up, fetch the other tabs' code in the
 // background so their first tap is instant and works offline.
 useEffect(() => (loading ? undefined : warmChunks(WARM_TABS)), [loading]);
 const [pendingPay, setPendingPay] = useState(false);
 // LINKED-PREMIUM: true for a salesman under a dealer (opt-in, see salesmanPlan.js). A ref so
 // the bootstrap closures and refreshSales read the current value without re-creating.
 const linkedRef = useRef(false);
 const isLinked = !!profile?.dealer_id; // the gate only lets a linked salesman in when opted in
 // SELLER-SOCIAL: { allowed, accounts[] } from zernio-seller; null while loading. Linked salesmen never ask.
 const [socialAccess, reloadSocial] = useSellerSocial(!!profile?.id && !isLinked);
 // PRO-DASH: which dashboard to draw. The last answer is kept on the device so a Pro
 // seller does not see the Premium one flash by while `zernio-seller` is still replying.
 const proKey = profile?.id ? `sp_pro:${profile.id}` : null;
 const proKnown = socialAccess && !socialAccess.failed;
 useEffect(() => {
 if (proKey && proKnown) { try { localStorage.setItem(proKey, socialAccess.allowed ? "1" : "0"); } catch { /* private mode */ } }
 }, [proKey, proKnown, socialAccess]);
 let proCached = false;
 try { proCached = !!proKey && localStorage.getItem(proKey) === "1"; } catch { /* private mode */ }
 const proDash = !isLinked && (proKnown ? !!socialAccess.allowed : proCached);
 // Seller Pro's warm colours on every tab (theme/proSkin.css). APEX-END: a lapsed
 // seller keeps them while the ended screen shows, so it matches their dashboard.
 const proLook = proDash || (!isLinked && !!socialAccess?.ended);
 useEffect(() => {
   if (!proLook) return undefined;
   document.documentElement.classList.add("sp-pro");
   return () => document.documentElement.classList.remove("sp-pro");
 }, [proLook]);
 const [incomingCount, setIncomingCount] = useState(0);
 // The dealer decides whether a linked salesman sees commission (view_commission),
 // as in the old dealer panel. A solo seller always does.
 const { can: canPerm } = usePermissions(isLinked ? profile : null);
 const canSeeCommission = !isLinked || canPerm("view_commission");
 const isPremium = isPremiumSalesman(profile);
 // Premium ends by itself when plan_expires_at passes (PREM-LAPSE). The plan
 // check in the bootstrap runs once, so a dashboard left open stayed on Premium
 // and its tools failed on RLS with no reason given. Re-check the moment it ends
 // and whenever the tab comes back (a sleeping phone delays timers). Lite
 // re-reads the profile and sends a seller who has renewed straight back here.
 useEffect(() => {
 if (!profile || profile.dealer_id || profile.payment_status === "received" ||!profile.plan_expires_at) return undefined;
 const check = () => {
 if (document.visibilityState === "visible" &&!isPremiumSalesman(profile)) navigate("/salesman-lite", { replace: true });
 };
 const ms = new Date(profile.plan_expires_at).getTime() - Date.now();
 const timer = ms > 0 && ms < 2147483647? setTimeout(check, ms + 1000) : null;
 document.addEventListener("visibilitychange", check);
 return () => {
 if (timer) clearTimeout(timer);
 document.removeEventListener("visibilitychange", check);
 };
 }, [profile, navigate]);
 // Unread buyer-chat count for the nav badge. Its own hook instance, separate
 // from the one inside SellerInbox (each gets a distinct realtime channel).
 const { threads: chatThreads, totalUnread: chatUnread } = useChatThreads({ salesmanId: userId });
 // chat_threads.lead_id is written by the DB trigger when a buyer's first
 // message creates the lead, so this map answers "does this lead have a live
 // conversation, and is anything unread" for the whole pipeline with NO extra
 // query — these rows are already loaded for the nav badge above.
 const threadByLead = new Map();
 // One lead can have MORE than one thread — a buyer who chats about a second
 // car gets a second thread that dedups onto the same lead. These rows arrive
 // ordered by last_message_at desc, so the first one seen is the live one.
 chatThreads.forEach((th) => { if (th.lead_id && !threadByLead.has(th.lead_id)) threadByLead.set(th.lead_id, th); });
 // FINDME-8: leads whose buyer's Find me request is still open get the active icon on their
 // Enquiries card (renderLeadCard). Rule in RPC find_me_my_threads (src/hooks/useFindMeActive.js);
 // re-read when the number of chats changes, since a Find me lead starts with a chat.
 const findMeActive = useFindMeActive(!!userId, chatThreads.length);
 const [chatSheet, setChatSheet] = useState(null);
 const [studioCar, setStudioCar] = useState(null); // DrevoOS Studio target listing
 const [shareTourCar, setShareTourCar] = useState(null); // COACH-1 share tour target
 const [posterCar, setPosterCar] = useState(null); // Loan poster sheet target
 const [posterInit, setPosterInit] = useState(null); // QUOTE-FROM-LEAD: the Live figures it starts on
 const [motionCar, setMotionCar] = useState(null); // Moving poster sheet target (IDEA-29)
 const [posterGuide, setPosterGuide] = useState(false); // "Show me" walkthrough (NEWS-2)
 // Due follow-up reminders feed the "This week" list on the dashboard. They
 // used to load only inside OutreachHub, so a reminder you had set was
 // invisible unless you happened to open that tab.
 const { due: dueNudges, closeNudge } = useNudges(userId, getDealerIdFromProfile(profile));
 // Premium is solo-only — the redirect guard above sends any salesman with
 // dealer_id set to /salesman before this ever renders, so there is no dealer
 // to grant the ROLE_EXTRAS permission Outreach normally requires. Include it
 // outright rather than gating it on a permission designed for dealer-managed
 // team members.
 const showOutreach = true;
 // QUOTE-1: Premium only (this page already sends a non-Premium seller to Lite), and only once
 // migration 20261216c is applied (DB_QUOTES). Not in VALID_PREMIUM_TABS so the route only exists
 // while the tab does.
 const showQuote = DB_QUOTES && isPremium;
 // Each Premium tab is its own route (/salesman-premium/:tab) so tab switches
 // push browser history — the phone Back button / swipe-back returns to the
 // previous tab instead of exiting the whole app and landing on sign-in.
 const { tab: routeTab } = useParams();
 const resolvedTab = VALID_PREMIUM_TABS.includes(routeTab) || (showQuote && routeTab === "quote") ? routeTab : "dashboard";
 const activeTab = TAB_ALIASES[resolvedTab]?.tab || resolvedTab;
 // SOCIAL-REPEAT: the lead cards' Facebook / Instagram chats, so a buyer who writes again shows
 // "New message" whatever the lead's stage. Newest first, so the first one per lead is the live one.
 const { threads: socialThreads } = useSocialChats(activeTab === "leads" ? userId : null);
 const socialByLead = new Map();
 socialThreads.forEach((th) => { if (!socialByLead.has(th.lead_id)) socialByLead.set(th.lead_id, th); });
 const setActiveTab = (tab, opts) => navigate(`/salesman-premium/${tab}`, opts);
 // Bookings is a sub-view of Enquiries now; Lead History is the other half.
 const [inboxSubTab, setInboxSubTab] = useState("bookings");
 // Bookings layout: the week calendar or the original list. A per-device
 // preference only, so localStorage (wrapped: private mode can throw).
 const [bookingView, setBookingViewState] = useState(() => {
 try { return localStorage.getItem("sp_booking_view") === "list" ? "list" : "week"; } catch { return "week"; }
 });
 const setBookingView = (v) => { setBookingViewState(v); try { localStorage.setItem("sp_booking_view", v); } catch { /* ignore */ } };
 // The same hours buyers book inside (booking_availability, AvailabilityEditor).
 // null = never set, which the calendar shows as the buyer-side fallback.
 const [bookingHours, setBookingHours] = useState(null);
 // Read on arriving at the Inbox, so hours edited in Settings show on return.
 // A failed read keeps the last value; the calendar still works without it.
 useEffect(() => {
 if (!userId || activeTab !== "enquiries") return;
 let live = true;
 supabase.from("booking_availability")
 .select("weekdays, start_hour, end_hour, slot_minutes, is_active")
 .eq("owner_id", userId).maybeSingle()
 .then(({ data, error }) => {
 if (!live || error) return;
 setBookingHours(data && data.is_active !== false && Array.isArray(data.weekdays) ? data : null);
 });
 return () => { live = false; };
 }, [userId, activeTab]);
 // Listings hosts both halves of "things I sell": the cars, and the paid
 // add-on catalogue those cars get sold with. Same table the deal-add-on
 // picker in the lead drawer reads (dealer_products).
 const [listingsSubTab, setListingsSubTab] = useState("cars");
 // Sold hosts both halves of "after the deal is won": the handover checklist
 // and the buyers those handovers produced.
 const [soldSubTab, setSoldSubTab] = useState("handover");
 // Which Settings section is open. null = the mobile menu (desktop falls back
 // to "profile"), so a phone lands on the list rather than mid-form.
 const [settingsNav, setSettingsNav] = useState(null);
 const stepTabs = useStepTabs(); // PROFILE-STEPS: which of the six profile tabs is open


 // "Show me" on the Moving poster pop-up. The walkthrough needs a live car
 // with photos; without one, send them to add it first.
 function showMotionPoster() {
 const ready = myListings.some((car) => (!car.status || car.status === "active" || car.status === "available") && car.images?.length > 0);
 switchTab("listings");
 setListingsSubTab("cars");
 setFilterStatus("available");
 setActionMenuCarId(null);
 if (!ready) {
 toast.info(String(i18n.language || "").startsWith("ms") ? "Tambah kereta dengan gambar dahulu." : "Add a car with photos first.");
 setTimeout(() => setShowAddForm(true), 100);
 return;
 }
 setPosterGuide(true);
 }

 // opts is passed straight to navigate(): the tour uses { replace: true } so a
 // 14-step run does not leave 13 history entries for the back gesture to walk.
 function switchTab(tab, opts) {
 setActiveTab(tab, opts);
 }

 // Anything that sends someone to a specific settings section goes through
 // here. Deep links used to land on the top of one long column and leave the
 // reader to scroll for the field they were sent to.
 const openSettings = (section, step) => {
  if (step) stepTabs.show(step);
 setSettingsNav(section || null);
 switchTab("settings");
 };

 // PROFILE-STEPS: leaving the profile screen forgets the tabs already built, so coming back loads only one.
 const trimSteps = stepTabs.trim;
 useEffect(() => {
 if (activeTab !== "settings" || (settingsNav && settingsNav !== "profile" && settingsNav !== "verify")) trimSteps();
 }, [activeTab, settingsNav, trimSteps]);

 // PROFILE-STEPS: the Delivered tick before that tab has been opened (the tab reports it from then on).
 useEffect(() => {
 if (!userId || activeTab !== "settings") return undefined;
 let off = false;
 Promise.all([
 supabase.from("profiles").select("page_site").eq("id", userId).maybeSingle(),
 supabase.from("agent_handover_photos").select("id").eq("seller_id", userId).limit(1),
 ]).then(([site, photos]) => {
 if (!off && (site.data?.page_site?.handover?.length || photos.data?.length)) setDeliveredDone(true);
 }, () => {});
 return () => { off = true; };
 }, [userId, activeTab]);

 // Land an aliased route on the right sub-view / section of its host tab.
 useEffect(() => {
 const alias = TAB_ALIASES[resolvedTab];
 if (!alias) return;
 if (alias.sub) (alias.tab === "sold" ? setSoldSubTab : setInboxSubTab)(alias.sub);
 if (alias.section) setSettingsNav(alias.section);
 }, [resolvedTab]);

 // listings
 const [myListings, setMyListings] = useState(seed.listings);
 // id -> car, so a lead can tell its car was just sold (SOLD-1) without a refetch.
 const carsById = useMemo(() => Object.fromEntries((myListings || []).map((c) => [c.id, c])), [myListings]);
 const [listingCopied, setListingCopied] = useState({});
 const [showAddForm, setShowAddForm] = useState(false);
 // LINKED-PREMIUM: "Add car" for a salesman under a dealer DRAFTS a dealer car (DRAFTS-1, owner
 // 2026-11-14): no buy price, it waits for the owner (or a manager with "Approve listings").

 // leads
 const [leads, setLeads] = useState(seed.leads || []);
 // NEWCAR-PICK: names for the variant a buyer picked on a new-car model page.
 const pickedVariantNames = useVariantNames(leads.map((l) => l.new_car_model_id));
 const [staleLeads, setStaleLeads] = useState([]);
 // "reward the comeback" greeting + Monthly Goal card (ported from Lite)
 const [isReturning, setIsReturning] = useState(false);
 // FIRST-LOGIN (2026-12-19): the one welcome card that leads with the loan check, in place of the auto tour.
 const [firstWelcome, setFirstWelcome] = useState(false);
 const [goal, setGoal] = useState({ target: 0, focusCarId: null });
 const [goalEditing, setGoalEditing] = useState(false);
 const [goalDraft, setGoalDraft] = useState(0);
 const [showPrevMonth, setShowPrevMonth] = useState(false);
 const saveGoal = (patch) => {
 const next = { ...goal, ...patch };
 setGoal(next);
 if (!userId) return;
 localStorage.setItem(`sp_goal_${userId}`, JSON.stringify(next));
 supabase.from("profiles").update({ lite_goal: next }).eq("id", userId).then(({ error }) => {
 if (error) console.error("saveGoal:", error);
 });
 };
 // Row glow — when a jump lands the user on the Leads tab from somewhere else
 // (a follow-up nudge, the stale-leads KPI), pulse the exact cards that
 // prompted the jump so the eye lands on them instead of "somewhere in this
 // list". Purely visual; clears itself after 1s.
 const [glowLeadIds, setGlowLeadIds] = useState(() => new Set());
 const glowTimeoutRef = useRef(null);
 const triggerGlow = (ids) => {
 if (!ids || ids.length === 0) return;
 if (glowTimeoutRef.current) clearTimeout(glowTimeoutRef.current);
 setGlowLeadIds(new Set(ids));
 glowTimeoutRef.current = setTimeout(() => setGlowLeadIds(new Set()), 1000);
 };
 useEffect(() => () => { if (glowTimeoutRef.current) clearTimeout(glowTimeoutRef.current); }, []);
 const jumpToLead = (lead) => { switchTab("leads"); triggerGlow([lead.id]); };
 const [leadsLoading, setLeadsLoading] = useState(!seed.leads);
 const [lostOpen, setLostOpen] = useState(false);
 const [showAddLead, setShowAddLead] = useState(false);
 const [addLeadForm, setAddLeadForm] = useState({
 buyer_name: "",
 phone: "",
 notes: "",
 car_listing_id: "",
 stage: "new",
 buyer_state: "",
 });
 const [addLeadSaving, setAddLeadSaving] = useState(false);
 const [deleteConfirmId, setDeleteConfirmId] = useState(null);
 const [lostPromptId, setLostPromptId] = useState(null);
 const [waModalLead, setWaModalLead] = useState(null);
 const [waModalMsg, setWaModalMessage] = useState("");
 const [drawerLeadId, setDrawerLeadId] = useState(null);
 const drawerHasSocial = useHasSocialChat(drawerLeadId); // OMNICHAT
 useLeadParam(setDrawerLeadId); // WA-LINK-1: ?lead= from the Drevo link in WhatsApp
 usePosterParam(myListings, setPosterCar); // IDEA-62: ?poster= from the Live report
 // Deal add-ons — attach a product from the salesman's own catalogue
 // (Listings > Add-ons, dealer_products) to this lead as a paid upsell,
 // tracked in deal_products. Distinct from included_services on a car
 // listing, which is a free perk bundled into the sale — this is the paid
 // counterpart, and what RevOps reads as back-end gross.
 const [dealAddons, setDealAddons] = useState([]);
 // Lead ids with at least one deal_products row — powers the small "Add-on"
 // badge on the pipeline card. Fetched once alongside leads rather than
 // per-card, which would be N+1.
 const [leadIdsWithAddons, setLeadIdsWithAddons] = useState(() => new Set());
 const [addonCatalogue, setAddonCatalogue] = useState([]);
 const [addonsLoading, setAddonsLoading] = useState(false);
 const [showAttachAddon, setShowAttachAddon] = useState(false);
 const [addonForm, setAddonForm] = useState({ product_id: "", sold_price: "" });
 const [attachingAddon, setAttachingAddon] = useState(false);
 useEffect(() => {
 if (!drawerLeadId) { setDealAddons([]); setAddonCatalogue([]); setShowAttachAddon(false); return; }
 const dealerId = getDealerIdFromProfile(profile);
 if (!dealerId) return;
 setAddonsLoading(true);
 Promise.all([
 supabase.from("dealer_products").select("id, name, category, selling_price").eq("dealer_id", dealerId).eq("is_active", true).order("name"),
 supabase.from("deal_products").select("id, sold_price, product_id, dealer_products(name, category)").eq("lead_id", drawerLeadId),
 ]).then(([catRes, dealRes]) => {
 if (catRes.error) console.error("addonCatalogue:", catRes.error);
 if (dealRes.error) console.error("dealAddons:", dealRes.error);
 setAddonCatalogue(catRes.data || []);
 setDealAddons(dealRes.data || []);
 setAddonsLoading(false);
 });
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [drawerLeadId]);
 const handleAttachAddon = async () => {
 if (!drawerLeadId || !addonForm.product_id || !addonForm.sold_price) return;
 const pl = leads.find((l) => l.id === drawerLeadId);
 setAttachingAddon(true);
 const { data, error } = await supabase
 .from("deal_products")
 .insert({
 dealer_id: getDealerIdFromProfile(profile),
 lead_id: drawerLeadId,
 listing_id: pl?.car_listing_id || null,
 product_id: addonForm.product_id,
 sold_price: Number(addonForm.sold_price),
 })
 .select("id, sold_price, product_id, dealer_products(name, category)")
 .single();
 setAttachingAddon(false);
 if (error) { console.error("handleAttachAddon:", error); toast.error(t("salesmanPremium.addons.attachFailed")); return; }
 if (data) setDealAddons((p) => [...p, data]);
 setAddonForm({ product_id: "", sold_price: "" });
 setShowAttachAddon(false);
 toast.success(t("salesmanPremium.addons.attached"));
 setLeadIdsWithAddons((p) => new Set(p).add(drawerLeadId));
 };
 const handleRemoveAddon = async (id) => {
 const { error } = await supabase.from("deal_products").delete().eq("id", id);
 if (error) { console.error("handleRemoveAddon:", error); toast.error(t("salesmanPremium.addons.removeFailed")); return; }
 setDealAddons((p) => {
 const next = p.filter((a) => a.id!== id);
 // Last add-on on this lead just went — drop the pipeline badge too.
 if (next.length === 0 && drawerLeadId) {
 setLeadIdsWithAddons((sIds) => { const n = new Set(sIds); n.delete(drawerLeadId); return n; });
 }
 return next;
 });
 };
 const [deletingLeadId, setDeletingLeadId] = useState(null);
 const [lostSavingId, setLostSavingId] = useState(null);
 const [stageSavingId, setStageSavingId] = useState(null);
 const [editingNoteId, setEditingNoteId] = useState(null);
 const [editNoteVal, setEditNoteVal] = useState("");
 const [notesSavingId, setNotesSavingId] = useState(null);
 const [editPhoneLeadId, setEditPhoneLeadId] = useState(null);
 const [editPhoneVal, setEditPhoneVal] = useState("");
 const [phoneSavingId, setPhoneSavingId] = useState(null);
 const [leadActivities, setLeadActivities] = useState({});
 const [expandedActivityLeadId, setExpandedActivityLeadId] = useState(null);
 const [activitiesLoadingId, setActivitiesLoadingId] = useState(null);
 const [leadSearch, setLeadSearch] = useState("");
 // LOANCHECK-1 v2: leads filtered by their loan check state (loanLinkState.js).
 const [loanFilter, setLoanFilter] = useState("all");
 const [logCallLeadId, setLogCallLeadId] = useState(null);
 const [callOutcome, setCallOutcome] = useState("answered");
 const [callNote, setCallNote] = useState("");
 const [callSaving, setCallSaving] = useState(false);
 const [followUpModalLead, setFollowUpModalLead] = useState(null);
 const [followUpDate, setFollowUpDate] = useState("");
 const [followUpSaving, setFollowUpSaving] = useState(false);
 const [testDriveConfirm, setTestDriveConfirm] = useState(null);
 const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
 const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
 const [deleteConfirmText, setDeleteConfirmText] = useState("");
 const [deleting, setDeleting] = useState(false);
 const [linkCarLeadId, setLinkCarLeadId] = useState(null);
 // LEAD-VARIANT: a model card picked for a lead waits here for its variant.
 const [variantPick, setVariantPick] = useState(null);
 const [variantSaving, setVariantSaving] = useState(null);
 const [rebateSaving, setRebateSaving] = useState(null);
 // "link" = attach a car; "offer" = SOLD-1 offer another car, then a WhatsApp draft.
 const [linkCarMode, setLinkCarMode] = useState("link");
 // BROKER-2: a broker (standalone seller working a dealer's stock). brokerCars = the dealer cars
 // on their page, for the picker; brokerRegs = their registered buyers, to name the dealer car on
 // a lead; dealerPick = the dealer car just picked for a lead (opens the register step).
 const isBroker = !profile?.dealer_id && profile?.seller_type === "broker";
 const [brokerCars, setBrokerCars] = useState(() => getPageCars());
 // The same cars as full rows, for the Listings tab and the poster sheets.
 const dealerStockCars = useDealerStockCars(userId, isBroker ? brokerCars : null);
 const [dealerPick, setDealerPick] = useState(null);
 const [brokerRegs, setBrokerRegs] = useState([]);
 const loadBrokerRegs = useCallback(() => { myBrokerRegs().then((r) => { if (!r.error) setBrokerRegs(r.rows); }); }, []);
 // BROKER-3: the broker answers the dealer's "paid". The dealer is told; "not received" never erases their record.
 const handleBrokerReceived = useCallback(async (reg, received) => {
   const res = await confirmBrokerReceived(reg.id, received);
   if (!res.ok) { toast.error(brokerError(res.reason)); return false; }
   toast.success(received ? "Thanks. Marked as received." : "The dealer was told it has not arrived.");
   loadBrokerRegs();
   return true;
 }, [loadBrokerRegs]);
 // Loaded up front and kept live, so "Dealer stock" in Link a car is there the moment it opens.
 useEffect(() => {
 if (!isBroker) return undefined;
 loadBrokerRegs();
 refreshPageCars();
 return subscribePageCars(setBrokerCars);
 }, [isBroker, loadBrokerRegs]);
 // A quiet refresh each time the picker opens, in case a connection changed elsewhere.
 useEffect(() => { if (isBroker && linkCarLeadId) refreshPageCars(); }, [isBroker, linkCarLeadId]);
 // A lead's registration: the one filed against it, else (only for a lead with no car of its own) one
 // for the same number (a sale, or a live hold). The phone match used to pull an old approved sale onto
 // ANY lead from that buyer, e.g. a WhatsApp lead on the seller's own new-car card (2026-11-22).
 const brokerRegForLead = useCallback((lead) => {
 if (!lead || !brokerRegs.length) return null;
 const linked = brokerRegs.find((r) => r.broker_lead_id && r.broker_lead_id === lead.id);
 if (linked) return linked;
 if (lead.car_listing_id) return null;
 const digits = String(lead.phone || "").replace(/\D/g, "");
 return (digits ? brokerRegs.find((r) => r.buyer_phone === digits && (r.status === "sold" || (r.status === "registered" && new Date(r.hold_until) > new Date()))) : null) || null;
 }, [brokerRegs]);
 // The dealer car a buyer is registered on, shaped like a car row so the lead panel, the loan check
 // and the Won confirm can use it. The car itself is never linked to the lead (the database refuses
 // another dealer's car on a lead); the registration is the link. Falls back to the label alone when
 // the car has left the broker's page.
 const dealerSaleFor = useCallback((lead) => {
 const reg = brokerRegForLead(lead);
 // No registration (a buyer from the page who typed no phone): the lead itself names the dealer car.
 if (!reg && !lead?.dealer_car_id) return null;
 const c = (brokerCars || []).find((x) => (reg ? ((reg.listing_id && x.id === reg.listing_id) || x.title === reg.car_label) : x.id === lead.dealer_car_id));
 if (!reg && !c) return null;
 const car = c
 ? { id: c.id, brand: c.brand, model: c.model, year: c.year, variant: c.variant, selling_price: c.selling_price,
 mileage: c.mileage, transmission: c.transmission, images: c.image ? [c.image] : [], status: "available", _dealer: true, _dealerName: c.dealerName }
 : { _label: reg.car_label, _dealer: true };
 return { reg, car };
 }, [brokerRegForLead, brokerCars]);
 // PIN-1: up to 4 cars the seller keeps FIRST on their mini page (own cars and dealer cars alike).
 // Saved by set_my_pinned_listings (profiles.pinned_listing_ids); a failed save puts the pin back.
 const [pinnedIds, setPinnedIds] = useState([]);
 useEffect(() => { setPinnedIds(Array.isArray(profile?.pinned_listing_ids) ? profile.pinned_listing_ids : []); }, [profile?.pinned_listing_ids]);
 const togglePin = useCallback(async (carId) => {
 const on = pinnedIds.includes(carId);
 if (!on && pinnedIds.length >= 4) { toast.error(t("salesmanPremium.pin.max")); return; }
 const prev = pinnedIds;
 const next = on ? pinnedIds.filter((x) => x !== carId) : [...pinnedIds, carId];
 setPinnedIds(next);
 const { data, error } = await supabase.rpc("set_my_pinned_listings", { p_ids: next });
 if (error || !data?.ok) { setPinnedIds(prev); toast.error(t("salesmanPremium.pin.saveFailed")); return; }
 // A seller who arranged their cars has a saved order, which the page applies over the pins:
 // move the pinned cars to the front of it too, or the new pin would not show.
 if (!on && profile?.slug) {
 const { data: order } = await supabase.rpc("get_agent_car_order", { p_slug: profile.slug });
 const ids = pinsFirst(order, next);
 if (ids.length) {
 const res = await supabase.rpc("set_my_car_order", { p_ids: ids });
 if (res.error || !res.data?.ok) { toast.error(t("salesmanPremium.pin.saveFailed")); return; }
 }
 }
 toast.success(on ? "Unpinned." : "Pinned to the top of your page.");
 }, [pinnedIds, profile?.slug]);
 // A dealer car comes off the broker's page from the Listings tab too (the same call as Dealer stock).
 const removeDealerCar = useCallback(async (car) => {
 const res = await removeBrokerCar(car.id);
 if (!res.ok) { toast.error(brokerError(res.reason)); return; }
 applyBrokerPageCar(car, car.dealerId, car.dealerName, false);
 setPinnedIds((p) => p.filter((x) => x !== car.id));
 toast.success(t("salesmanPremium.pin.removedFromPage"));
 }, []);
 const linkSaving = useRef(new Set()); // leads with a car link save in flight
 const [batchWALeads, setBatchWALeads] = useState(null);
 const [batchWAIdx, setBatchWAIdx] = useState(0);
 const [activeLeadStage, setActiveLeadStage] = useState("new");
 const [playbookLeadId, setPlaybookLeadId] = useState(null);
 const [copiedScriptLine, setCopiedScriptLine] = useState(null);
 // browser notification banner (Follow-up Needed card) — ported from Lite
 const [browserNotifPerm, setBrowserNotifPerm] = useState(() =>
 typeof Notification !== 'undefined'? Notification.permission : 'unsupported'
 );
 const [notifBannerDismissed, setNotifBannerDismissed] = useState(() =>
 localStorage.getItem('sp_notif_banner_dismissed') === '1'
 );

 // Starter tasks. Session-only hide: the card renders its own finished state
 // once all three are done, so it does not need a persisted dismissal.
 const [listingsLoaded, setListingsLoaded] = useState(false);
 const [lookNewsOpen, setLookNewsOpen] = useState(false);
  const [posterNewsOpen, setPosterNewsOpen] = useState(false);
 // POPUP-ORDER (owner, 2026-12-16): the Dashboard's pop-ups go loan check, then brand deals, then the rest.
 // "Pending" = it wants to open on this visit but has not yet (its short delay, or it waits for another).
 const [loanNewsPending, setLoanNewsPending] = useState(false);
 const [offerWizOpen, setOfferWizOpen] = useState(false);
 const [offerWizPending, setOfferWizPending] = useState(false);
 // Loan check or brand deals showed on this visit: the lesser Dashboard pop-ups (the new look) wait for another visit.
 const [bigNewsThisVisit, setBigNewsThisVisit] = useState(false);
 // FIRST-LOGIN (2026-12-19): the renewal sheet (last 3 days of a plan, once a day) goes before
 // the dashboard pop-ups and takes the visit's one big pop-up, so it never opens on top of
 // brand deals. renewPending: it wants to open; renewOpen: it is on screen.
 const [renewPending, setRenewPending] = useState(false);
 const [renewOpen, setRenewOpen] = useState(false);
 const [renewShown, setRenewShown] = useState(false);
 useEffect(() => { if (renewOpen) setRenewShown(true); }, [renewOpen]);
 // PROFILE-ASK (owner, 2026-12-20): the missing fields pop-up (ProfileFieldsAsk, 2 minutes on the Dashboard).
 // Once it has shown, every other pop-up waits for the next visit ("never two pop-ups in one visit").
 const [fieldsAskOpen, setFieldsAskOpen] = useState(false);
 const [fieldsAskShown, setFieldsAskShown] = useState(false);
 useEffect(() => { if (fieldsAskOpen) setFieldsAskShown(true); }, [fieldsAskOpen]);
 // NEWS-4: the Loan check link pop-up + walkthrough, and its practice lead.
 const [loanNewsOpen, setLoanNewsOpen] = useState(false);
 const [practiceLeadId, setPracticeLeadId] = useState(null);
 const [practiceUrl, setPracticeUrl] = useState(null);
 // The practice lead stays in Leads after the walkthrough (owner, 2026-12-13). This device
 // remembers which leads are practice ({ id: createdAtMs }): Practice pill, out of the
 // Dashboard + Analytics numbers, deleted after 7 days (rules: utils/loanCheckNews.js).
 const practiceKey = userId ? `xd_practice_leads_${userId}` : null;
 const [practiceReg, setPracticeRegState] = useState({});
 useEffect(() => {
 if (!practiceKey) return;
 try { setPracticeRegState(JSON.parse(localStorage.getItem(practiceKey) || "{}") || {}); } catch { setPracticeRegState({}); }
 }, [practiceKey]);
 const setPracticeReg = (fn) => setPracticeRegState((prev) => {
 const next = fn(prev);
 try { if (practiceKey) localStorage.setItem(practiceKey, JSON.stringify(next)); } catch { /* storage blocked */ }
 return next;
 });
 const practiceIds = useMemo(() => new Set(Object.keys(practiceReg)), [practiceReg]);
 const statsLeads = useMemo(() => (practiceIds.size ? leads.filter((l) => !practiceIds.has(l.id)) : leads), [leads, practiceIds]);
 const [starterHidden, setStarterHidden] = useState(false);

 // Same bug Lite had (LITE-STARTER-1): starterHidden was component state with
 // nothing written anywhere, so the card returned on every login regardless of
 // what the seller had finished or dismissed. Persisted to
 // profiles.starter_tasks, where minipage_visited already lives.
 const dismissStarterTasks = () => {
 setStarterHidden(true);
 markStarterTask(userId, "dismissed", profile?.starter_tasks);
 };


 // Opening your own mini page is the one starter task no other data can prove
 // (analytics_events counts buyer views too), so the click records it.
 const openMyMinipage = async () => {
 if (profile?.slug) window.open(`/s/${profile.slug}`, "_blank", "noopener,noreferrer");
 const next = await markStarterTask(userId, "minipage_visited", profile?.starter_tasks);
 setProfile((p) => (p ? { ...p, starter_tasks: next } : p));
 };

 // settings
 const [settingsForm, setSettingsForm] = useState({
 full_name: "",
 nickname: "",
 job_title: "",
 whatsapp_number: "",
 telegram_chat_id: "",
 city: "",
 state: "",
 location: "",
 instagram: "",
 tiktok: "",
 facebook: "",
 website: "",
 // Public-profile extras — a Premium-only addition over Lite (which has no
 // editor for these at all yet; only the linked-salesman panel does).
 bio: "",
 specializations: [],
 // Selling terms buyers see on every listing this agent owns.
 deposit_policy: "",
 deposit_terms: "",
 processing_fee: "",
 });
 const [settingsSaving, setSettingsSaving] = useState(false);
 const [tgTesting, setTgTesting] = useState(false);
 const [tagInput, setTagInput] = useState("");
 const [avatarUrl, setAvatarUrl] = useState("");
 const [avatarUploading, setAvatarUploading] = useState(false);
 const [avatarCrop, setAvatarCrop] = useState(null); // the picked File while the cropper is open
 const avatarInputRef = useRef(null);
 const [coverUrl, setCoverUrl] = useState("");
 const [coverUploading, setCoverUploading] = useState(false);
 // BANNER-FOCUS: the cover waiting in the adjuster. { file?, src, y } — a new
 // file is uploaded only on Apply; without a file, Apply re-frames the saved one.
 const [coverAdjust, setCoverAdjust] = useState(null);
 const [pageColorSaving, setPageColorSaving] = useState(false);
 // PAGE-PRO 2: the "About me" answers. Loaded in their OWN query: the columns
 // arrive with migration 20261101a, and asking for a missing column in the main
 // profile load would fail it for every Premium seller. aboutReady: null = still
 // loading, false = not there yet (fields shown disabled), true = editable.
 const [aboutFields, setAboutFields] = useState(() => toAboutForm(null));
 const [deliveredDone, setDeliveredDone] = useState(false); // PROFILE-STEPS: step 5 has a list or a photo (from PageSiteCard)
 const [aboutReady, setAboutReady] = useState(null);
 const coverInputRef = useRef(null);
 const [editingReminder, setEditingReminder] = useState(null);
 const [reminderMsg, setReminderMsg] = useState("");

 // ── booking lifecycle (ported from Lite) ───────────────────────────────────
 // Premium previously had only a raw status flip (confirm/cancel/"reschedule"
 // with no date picker). These back the full flow: confirm + WhatsApp, move to
 // pipeline, reschedule to a real slot, Telegram reminder scheduling, cancel
 // confirmation, and a per-booking detail sheet.
 const [confirmBookingApt, setConfirmBookingApt] = useState(null);
 const [confirmBookingMsg, setConfirmBookingMsg] = useState("");
 const [reschedulingAptId, setReschedulingAptId] = useState(null);
 const [rescheduleDate, setRescheduleDate] = useState("");
 const [reminderPickerAptId, setReminderPickerAptId] = useState(null);
 const [selectedRemindAt, setSelectedRemindAt] = useState(null);
 const [reminderSaving, setReminderSaving] = useState(false);
 const [cancelConfirmId, setCancelConfirmId] = useState(null);
 const [bookingDetailId, setBookingDetailId] = useState(null);
 const [pastOpen, setPastOpen] = useState(false);
 // Seller-initiated booking: moving a lead into the booking stage asks for a
 // slot up front and creates a CONFIRMED appointment (the seller set it up, so
 // it skips "Awaiting Confirmation").
 const [sellerBookingLead, setSellerBookingLead] = useState(null);
 const [sellerBookingDate, setSellerBookingDate] = useState("");
 const [sellerBookingSaving, setSellerBookingSaving] = useState(false);
 // Won flow — a confirm step instead of the silent undo-timer, so the sale
 // price/car flip is deliberate. See handleMarkWon.
 const [wonPrompt, setWonPrompt] = useState(null);
 // Only a buyer REGISTERED with the dealer files a sale claim on a Won; a page lead with no phone has none.
 const wonDealerSale = (() => { const s = wonPrompt && !wonPrompt.lead?.car_listing_id ? dealerSaleFor(wonPrompt.lead) : null; return s?.reg ? s : null; })();
 // SOLD-1: "Sold" from a car's status menu asks who bought it first.
 const [soldPickCar, setSoldPickCar] = useState(null);
 const [wonSaving, setWonSaving] = useState(false);
 const [commissionData, setCommissionData] = useState({ total: 0, revenue: 0, count: 0 });
 // Re-render tick so "is this booking still in the future" stays honest on a
 // long-open tab (drives the confirm button's availability).
 const [nowTick, setNowTick] = useState(() => Date.now());
 useEffect(() => {
 const id = setInterval(() => setNowTick(Date.now()), 60000);
 return () => clearInterval(id);
 }, []);

 // notifications
 const [notifications, setNotifications] = useState([]);
 // SEEN-TICKS: a Facebook / Instagram chat opened anywhere (Chat tab, lead drawer) answers its own
 // alerts: useSocialThread marks the rows read and says so here, so the bell and the Assistant clear now.
 useEffect(() => {
 const clear = (e) => {
 const { type, refId } = e.detail || {};
 if (type && refId) setNotifications((p) => p.map((n) => (n.type === type && n.ref_id === refId && !n.is_read ? { ...n, is_read: true } : n)));
 };
 window.addEventListener("drevo:notifs-read", clear);
 return () => window.removeEventListener("drevo:notifs-read", clear);
 }, []);
 // QUOTE-1: when this seller last looked at the Quote tab (this device), for its nav badge.
 const [quoteSeen, setQuoteSeen] = useState("");
 useEffect(() => { if (userId) setQuoteSeen(quoteSeenAt(userId)); }, [userId]);
 useEffect(() => {
 if (activeTab !== "quote" || !userId) return;
 const now = new Date().toISOString();
 markQuotesSeen(userId, now);
 setQuoteSeen(now);
 }, [activeTab, userId, notifications]);
 const quoteOpens = showQuote ? notifications.filter((n) => n.type === "quote_opened") : [];
 const quoteOpenedCount = activeTab === "quote" ? 0 : quoteOpens.filter((n) => (Date.parse(n.created_at) || 0) > (Date.parse(quoteSeen) || 0)).length;
 // Changes when a new "opened" alert arrives, so the open Quote tab re-reads its list.
 const quoteNotifKey = `${quoteOpens.length}:${quoteOpens[0]?.id || ""}`;
 const [notifOpen, setNotifOpen] = useState(false);
 // ASSIST-1 / CONCIERGE-1: the Assistant (Premium, the floating square). Keep / Snooze are remembered on this device only.
 const [assistantOpen, setAssistantOpen] = useState(false);
 const [assistantStore, setAssistantStore] = useState({ quiet: {}, done: [] });
 useEffect(() => { if (profile?.id) setAssistantStore(readAssistantStore(profile.id)); }, [profile?.id]);
 // FINDME-8: buyers' open Find me requests, the Assistant's first section (they left the dashboard).
 // Same gate as showAssistant below; one RPC (find_me_my_matches) per visit.
 const findMeRows = useFindMeMatches(isPremium && !isLinked);
 // The list defaults to Available, so a rejected car looked like it had
 // vanished. While a rejection is unread, open Listings on Rejected instead
 // (once per session — after that the seller's own tab choice wins).
 const rejectionLanded = useRef(false);
 useEffect(() => {
 if (rejectionLanded.current || activeTab !== "listings" || !listingsLoaded) return;
 if (hasUnreadRejection(notifications, myListings)) {
 rejectionLanded.current = true;
 setFilterStatus("rejected");
 }
 }, [activeTab, listingsLoaded, notifications, myListings]); // eslint-disable-line react-hooks/exhaustive-deps

 // enquiry templates
 const [openTemplateId, setOpenTemplateId] = useState(null);
 const [expandedEnqId, setExpandedEnqId] = useState(null);

 // listings sort/filter
 const [sortBy, setSortBy] = useState("newest");
 const [filterStatus, setFilterStatus] = useState("available");
 // listing card: status-change dropdown, overflow (···) menu, delete confirm
 const [statusMenuCarId, setStatusMenuCarId] = useState(null);
 const [actionMenuCarId, setActionMenuCarId] = useState(null);
 const [confirmDeleteId, setConfirmDeleteId] = useState(null);

 // per-listing analytics (carStatsMap)
 // Saved on the device (like the other tabs, PERF-LOAD) so the dashboard's
 // numbers paint instantly; they were plain state, so every open showed 0
 // views / 0 visits / 0 taps until three requests came back one by one.
 const [carStatsMap, setCarStatsMap, carStatsCached] = usePersistentState(userId ? `sp_carstats:${userId}` : null, {});
 // per-car share-channel breakdown (which platform each view/enquiry came from)
 const [channelMap, setChannelMap] = useState({});
 // mini-page (drevo.my/s/slug) visits + card clicks, broken down by platform
 const [minipageStats, setMinipageStats, minipageCached] = usePersistentState(
 userId ? `sp_minipage:${userId}` : null, { visits30: 0, cardClicks: 0, byChannel: [], daily: [] },
 );

 // Finishing the setup list retires it for good (here, below minipageStats,
 // because the bio-link step reads it). Does not write back to local
 // `profile`, so the seller still sees the "you're set up" state they earned;
 // it is gone on the next load.
 useEffect(() => {
 if (!userId || !listingsLoaded) return;
 if (profile?.starter_tasks?.dismissed) return;
 if (!starterTasksAllDone({ profile, listingCount: myListings.length, premium: true, bioLinkSeen: hasBioLinkVisit(minipageStats.byChannel) })) return;
 markStarterTask(userId, "dismissed", profile?.starter_tasks);
 }, [userId, listingsLoaded, profile, myListings.length, minipageStats.byChannel]);
 // The traffic numbers show together: the saved copy if there is one, else
 // placeholders until every request behind them has answered (trafficFetched).
 const [trafficFetched, setTrafficFetched] = useState(false);
 const trafficReady = trafficFetched || (carStatsCached && minipageCached);

 // car detail popup
 const [selectedCar, setSelectedCar] = useState(null);
 const [carDetailImgIdx, setCarDetailImgIdx] = useState(0);
 const [carDetailTab, setCarDetailTab] = useState("specs");
 const [carDetailLbOpen, setCarDetailLbOpen] = useState(false);
 const [editListing, setEditListing] = useState(null);
 // LINKED-PREMIUM: a dealer car is edited by the dealer, not the salesman.
 useEffect(() => {
 if (isLinked && editListing) { setEditListing(null); toast.error(t("salesmanPremium.linked.onlyDealerEdit")); }
 }, [isLinked, editListing]);

 // tour
 const [tourStep, setTourStep] = useState(null);
 // "main" = the sidebar walkthrough; a tab key = that tab's own intro, whose
 // steps (only the ones whose target is on screen) sit in introSteps.
 const [tourMode, setTourMode] = useState(null);
 // An intro whose control is under a pop-up / the side menu hides itself and comes back when it clears.
 const [tourHidden, setTourHidden] = useState(false);
 const [tourScrolling, setTourScrolling] = useState(false); // hidden while the seller scrolls, back when they stop
 const [introSteps, setIntroSteps] = useState([]);
 // The card's real height, measured after render. It used to be a hardcoded
 // 220px guess used to pick above-vs-below, so a long step ran off screen and
 // the desktop clamp could cut off the Next button.
 const tourCardRef = useRef(null);
 const [tourCardH, setTourCardH] = useState(240);
 // Tab the user was on when the tour started, so finishing puts them back.
 const tourReturnTab = useRef("dashboard");
 // Which control the ring is on (a CSS selector). The ring's box is tracked every
 // frame by useTrackedRect, so it follows scrolls, sliding drawers and layout shifts.
 const [ringSel, setRingSel] = useState(null);
 const tourTarget = useTrackedRect(ringSel, tourStep !== null);
 // The auto-start below must fire ONCE per mount. Without this guard anything
 // that re-runs the bootstrap effect drags the tour back to step 0.
 const tourAutoStarted = useRef(false);

 // Mobile nav — a slide-out drawer (replaces the old fixed bottom bar, which
 // had grown to 10 flex:1 buttons in a 60px strip). See anyOverlayOpen below
 // for the scroll-lock and the tour-target effect for the auto-open-during-
 // tour behaviour (a nav-anchored tour step has to make the real button
 // visible, not ring something hidden inside a closed drawer).
 const [mobileNavOpen, setMobileNavOpen] = useState(false);

 // broadcast
 const [broadcastCar, setBroadcastCar] = useState(null);
 const [broadcastMsg, setBroadcastMsg] = useState("");
 const [broadcastProgress, setBroadcastProgress] = useState(null);
 const [broadcastDone, setBroadcastDone] = useState(false);

 // AI caption
 const [aiCaptionCar, setAiCaptionCar] = useState(null);
 const [aiCaptions, setAiCaptions] = useState({});
 const [aiCaptionLoading, setAiCaptionLoading] = useState(false);
 const [aiCaptionTab, setAiCaptionTab] = useState("wa");
 const [captionCopied, setCaptionCopied] = useState(false);

 // Body scroll lock for every full-screen overlay in this file (overlay rule
 // 2 — none of them locked scroll before, so the page kept scrolling behind
 // an open sheet). One combined effect instead of one per modal.
 const anyOverlayOpen = !!(
 showAddLead || waModalLead || bookingDetailId || notifOpen ||
 testDriveConfirm || broadcastCar || aiCaptionCar ||
 confirmBookingApt || sellerBookingLead || mobileNavOpen ||
 drawerLeadId || linkCarLeadId || variantPick || logoutConfirmOpen || followUpModalLead ||
 deleteConfirmOpen || firstWelcome
 );
 useEffect(() => {
 document.body.style.overflow = anyOverlayOpen? "hidden" : "";
 return () => { document.body.style.overflow = ""; };
 }, [anyOverlayOpen]);

 // Back gesture closes the open overlay instead of switching tab under it
 // (useModalHistory, one shared stack). Same list as anyOverlayOpen; the
 // shared sheets (studio, loan poster, chat, listing form) register inside
 // their own components.
 useModalHistory(showAddLead, () => setShowAddLead(false), {
 isDirty: () => !!(addLeadForm.buyer_name.trim() || addLeadForm.phone.trim() || addLeadForm.notes.trim()),
 });
 useModalHistory(!!waModalLead, () => setWaModalLead(null));
 useModalHistory(!!bookingDetailId, () => setBookingDetailId(null));
 useModalHistory(notifOpen, () => setNotifOpen(false));
 useModalHistory(!!testDriveConfirm, () => setTestDriveConfirm(null));
 useModalHistory(!!broadcastCar, () => setBroadcastCar(null));
 useModalHistory(!!aiCaptionCar, () => setAiCaptionCar(null));
 useModalHistory(!!confirmBookingApt, () => { setConfirmBookingApt(null); setConfirmBookingMsg(""); });
 useModalHistory(!!sellerBookingLead, () => { setSellerBookingLead(null); setSellerBookingDate(""); });
 useModalHistory(mobileNavOpen, () => setMobileNavOpen(false));
 useModalHistory(!!drawerLeadId, () => setDrawerLeadId(null));
 // The link-car picker (CarPickerSheet) registers its own Back entry.
 useModalHistory(logoutConfirmOpen, () => setLogoutConfirmOpen(false));
 useModalHistory(!!followUpModalLead, () => setFollowUpModalLead(null));
 useModalHistory(deleteConfirmOpen, () => setDeleteConfirmOpen(false));
 useModalHistory(!!wonPrompt, () => setWonPrompt(null));

 // UX-1 — the topbar gets out of the way while reading a long list. Locked
 // open whenever an overlay or the tour is up: the mobile nav trigger lives
 // in that bar, and scrolling behind a locked overlay must not move it.
 const [scrollEl, setScrollEl] = useState(null);
 const headerVisible = useHideOnScroll({ target: scrollEl, locked: anyOverlayOpen || tourStep !== null });

 // merge
 const [mergeCode, setMergeCode] = useState("");
 const [mergeStatus, setMergeStatus] = useState("idle");
 const [mergeMsg, setMergeMsg] = useState("");

 // premium — commission + sales
 const [soldCount, setSoldCount] = useState(0);
 const [commission, setCommission] = useState(null);
 const [thisMonthSales, setThisMonthSales] = useState(0);
 const [commissionDetails, setCommissionDetails] = useState([]);

 // premium — AI lead scoring
 const [leadScores, setLeadScores] = useState({});
 const [scoreLoading, setScoreLoading] = useState(false);

 // AI follow-up suggestions
 // AI WA reply per lead
 const [aiWaReplies, setAiWaReplies] = useState({});
 const [waReplyLoading, setWaReplyLoading] = useState({});
 const [waReplyCopied, setWaReplyCopied] = useState({});
 // AI caption platform
 const [captionPlatform, setCaptionPlatform] = useState("whatsapp");
 const [captionQuotaOk, setCaptionQuotaOk] = useState(true);

 // premium — loans
 const [loanApplications, setLoanApplications] = useState([]);
 // Loan check (IDEA-23): one row per lead, read by the lead card, the lead
 // panel and the Loans tab. loanCheck = the open check: { lead, existing }.
 const [loanChecks, setLoanChecks] = useState([]);
 const [loanCheck, setLoanCheck] = useState(null);
 const checkByLead = new Map(loanChecks.filter((c) => c.lead_id).map((c) => [c.lead_id, c]));
 const lc = loanCheckCopy(i18n.language);
 const openLoanCheck = (lead) => setLoanCheck({ lead: lead || null, existing: lead ? checkByLead.get(lead.id) || null : null });
 // A check the seller chose to send to a bank: the Loans tab opens its
 // application with the check's answers (LoanDesk ApplyFromCheck).
 const [applyFrom, setApplyFrom] = useState(null);
 // The application to unfold on the Loans tab ({ id, at }; a check already sent to a bank opens it).
 const [loanFocusId, setLoanFocusId] = useState(null);
 // A check already sent to a bank opens that application (its banks and
 // documents), never a blank second one. Shared by the lead drawer's button
 // and the loan check sheet, so the two cannot drift.
 const appForCheck = (row) => (row ? applicationForCheck(row, loanApplications) : null);
 const applyOrOpen = (row, lead) => {
 const sent = appForCheck(row);
 if (sent) { setApplyFrom(null); setLoanFocusId({ id: sent.id, at: Date.now() }); } else setApplyFrom({ check: row, lead });
 switchTab("loans");
 };
 const onLoanCheckSaved = (row) => {
 setLoanChecks((p) => [row, ...p.filter((c) => c.id !== row.id)]);
 // Edited from the application screen: keep that screen on the new answers.
 setApplyFrom((p) => (p && p.check?.id === row.id ? { ...p, check: row } : p));
 };
 // Persisted (IC stripped) so Customers paints instantly; refreshCustomers
 // and the bootstrap fetch still replace it. Loading = nothing to show yet.
 const [customers, setCustomers, customersCached] = usePersistentState(
 userId ? `sp_customers:${userId}` : null, [],
 { redact: (rows) => (rows || []).map(({ ic_number, ...rest }) => rest) },
 );
 const [customersFetching, setCustomersLoading] = useState(true);
 const customersLoading = customersFetching && !customersCached;
 // Coming up -> Customers: which buyer card to open, and at which stage.
 const [soldFocus, setSoldFocus] = useState(null);
 // Prepaid service packages + their visits. Owned by useServicePackages so the
 // dealer Customers tab and this one share one implementation — they used to
 // carry two near-identical copies of add-package / log-visit.
 const {
 packages: packagesMap, visits: pkgVisits, products: pkgProducts,
 addPackage, logVisit, undoVisit,
 } = useServicePackages(getDealerIdFromProfile(profile), customers.map((c) => c.id));
 // Flat list for the "This week" call list — a package expiring with visits
 // unused is a customer who already paid and has not come back.
 const servicePackages = Object.values(packagesMap).flat();
 // Post-sale state shared by three tabs — Pipeline (the won card's progress
 // chip), Handover (the board) and Customers (per-buyer progress). ONE instance
 // for the page: each surface used to answer "what happened after the win?" on
 // its own, which is why a deal won in the pipeline stayed invisible everywhere
 // else until a full page reload. See hooks/useHandover.
 const handover = useHandover(getDealerIdFromProfile(profile), userId);
 // Questions, reviews and likes on this seller's cars (FEEDBACK-1). One copy for
 // the nav badge and the Feedback tab.
 const feedback = useSellerFeedback(userId, myListings.map((c) => c.id));
 // The next thing blocking the longest-open handover — what the Dashboard's
 // Sold shortcut says is waiting. Label only; the board owns the detail.
 const soldNextStep = (() => {
 const open = handover.deals.filter((d) => handover.progressByLead[d.id] !== 100);
 const last = open[open.length - 1];
 return last ? handover.nextStepByLead[last.id]?.label || null : null;
 })();
 // Deep links between the three tabs: ?deal= opens one handover, ?c= one customer.
 const [searchParams] = useSearchParams();
 const handoverDealParam = searchParams.get("deal");
 const customerParam = searchParams.get("c");
 const openHandoverFor = (leadId, from = "dashboard") => navigate(`/salesman-premium/handover?deal=${leadId}&from=${from}`);
 const openCustomerForLead = (lead, from = "dashboard") => {
 const cust = customers.find((c) => c.lead_id === lead.id);
 const qs = `?from=${from}${cust ? `&c=${cust.id}` : ""}`;
 navigate(`/salesman-premium/customers${qs}`);
 };
 // Sold now owns a nav slot, so it is no longer a dead end. The back control
 // only appears when the user was sent here from somewhere specific (a Pipeline
 // card's handover chip, a Dashboard tile) and has a place to go back to.
 const TAB_BACK_LABELS = { dashboard: t("salesmanPremium.tabs.dashboard"), leads: t("salesmanPremium.common.pipeline") };
 const fromParam = searchParams.get("from");
 const backTab = TAB_BACK_LABELS[fromParam] ? fromParam : null;
 const renderTabBack = () => backTab && (
 <button
 onClick={() => navigate(`/salesman-premium/${backTab}`)}
 style={{ display: "inline-flex", alignItems: "center", gap: 5, margin: "0 0 12px", padding: "7px 12px 7px 9px", borderRadius: PD.radius.pill, background: PD.card, border: "none", color: PD.textSec, fontSize: T.size.sm, fontWeight: T.weight.semibold, cursor: "pointer", fontFamily: "inherit" }}
 >
 <ChevronLeft size={14} />
 {TAB_BACK_LABELS[backTab]}
 </button>
 );
 // Customers were fetched exactly once, during page bootstrap — a buyer created
 // by the win trigger could not appear without a reload. This is the refetch.
 const refreshCustomers = useCallback(async () => {
 const custDealerId = getDealerIdFromProfile(profile);
 if (!custDealerId) return;
 // Linked: the dealer's customers table, narrowed to buyers from MY deals (through the lead).
 const linked = !!profile?.dealer_id;
 let custQ = supabase.from("customers").select(linked ? "*, leads!inner(salesman_id)" : "*").eq("dealer_id", custDealerId);
 if (linked) custQ = custQ.eq("leads.salesman_id", userId);
 const { data, error: custErr } = await custQ.order("created_at", { ascending: false });
 if (custErr) { console.error("refreshCustomers:", custErr); return; }
 setCustomers(data || []);
 setCustomersLoading(false);
 }, [profile, userId]);

 // Everything the Analytics tab says about sales. This used to be an anonymous
 // .then() buried in the bootstrap effect, so it ran once and never again:
 // marking a car sold updated the Dashboard (refreshCommissionData) while
 // Analytics kept reporting 0 sold / RM 0 commission until a full page reload.
 // Same page, two commission states, one of them refreshed — that is the split
 // brain the win path is supposed to have exactly one of.
 //
 // Keyed on assigned_to because that is the closer: the won-trigger stamps it
 // with COALESCE(assigned_to, closer), so it answers "cars *I* sold" rather
 // than "cars my dealership sold". For a solo seller the two are the same id.
 // `overrideUid` exists because bootstrap calls this in the same pass that
 // does setUserId(uid) — the state update has not landed in this closure yet,
 // so reading userId here would be null and the fetch would silently no-op.
 const refreshSales = useCallback(async (overrideUid = null) => {
 const sid = overrideUid || userId;
 if (!sid) return;
 // Keyed on assigned_to OR "my own listing that is not locked to anyone
 // else". assigned_to alone was silently wrong for the path that does not go
 // through a won lead: `update_listing_status` (the Listings tab status menu)
 // only writes `status`, and nothing stamps assigned_to — only the won-trigger
 // does. So a solo seller who marked a car sold straight from Listings had it
 // counted by the Dashboard (keyed on dealer_id) and ignored by this page
 // FOREVER, not just until a reload. Premium is solo-only (a salesman with a
 // dealer_id is redirected to /salesman before this renders), so "my listing
 // with no assignee" is unambiguously mine.
 const { data, error: cErr } = await supabase
 .from("car_listings").select("commission_amount, brand, model, year, sold_at")
 // A linked salesman owns no cars: only what they closed counts (the dealer's unassigned sold cars are not theirs).
 .or(linkedRef.current ? `assigned_to.eq.${sid}` : `assigned_to.eq.${sid},and(dealer_id.eq.${sid},assigned_to.is.null)`)
 .eq("status", "sold");
 if (cErr) { console.error("refreshSales:", cErr); toast.error(i18n.t("salesmanPremium.errors.loadCommission")); return; }
 const rows = data || [];
 setSoldCount(rows.length);
 setCommission(rows.reduce((sum, r) => sum + (Number(r.commission_amount) || 0), 0));
 setCommissionDetails(
 rows.filter((r) => r.commission_amount)
 .sort((a, b) => new Date(b.sold_at) - new Date(a.sold_at))
 .slice(0, 5),
 );
 const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
 setThisMonthSales(rows.filter((r) => r.sold_at && r.sold_at >= monthStart).length);
 }, [userId]);

 // Arriving from the handover board's "View customer record" — bring that row
 // into view once the Customers tab has rendered it.
 useEffect(() => {
 if (!customerParam || activeTab !== "sold" || soldSubTab !== "customers" || customersLoading) return;
 const el = document.getElementById(`customer-${customerParam}`);
 if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
 }, [customerParam, activeTab, soldSubTab, customersLoading, customers.length]);

 const channelRef = useRef(null);
 const pendingStageRef = useRef({});
 const [appointments, setAppointments] = useState(seed.appts);
 const [enquiries, setEnquiries] = useState(seed.enquiries);
 // analyticsEvents removed — aggregated server-side via get_salesman_analytics RPC

 // Cache helpers (readCache/writeCache/redactLeadsForCache) live in
 // ../utils/panelCache — one copy shared with Lite.
 //
 // The old precacheImages() was DELETED, not moved. It opened a Cache Storage
 // bucket ("sp-images-v1") and eagerly downloaded the first two photos of every
 // listing on each load — but nothing ever read that bucket back. There is no
 // service-worker fetch handler for it, so the bytes were fetched, stored and
 // never served: pure bandwidth competing with the queries the user is actually
 // waiting for. Car photos are now cached by the service worker's runtime route
 // (vite.config.js), which caches what the panel actually renders and serves it
 // back cache-first.

 // Leads needing a call — ONE definition, shared with Lite, Salesmanpanel and
 // the dealer board (`isLeadStale` / `followUpStatus` in lib/leadsHelpers).
 // Premium used to answer this on its own and answer it WRONG twice over: it
 // required an overdue reminder AND 48h of no activity (an AND, where every
 // other surface uses OR), and it measured that activity from `updated_at`, so
 // editing a note cleared the alarm without anyone calling the buyer. Sorted
 // worst-first so every surface that shows these agrees on the order.
 useEffect(() => {
 const now = Date.now();
 setStaleLeads(
 leads.filter((l) => isLeadStale(l, now)).sort((a, b) => compareFollowUp(a, b, now)),
 );
 }, [leads]);

 useEffect(() => {
 if (profile) {
 setSettingsForm({
 full_name: profile.full_name || "",
 dealership: profile.dealership || "",
 nickname: profile.nickname || "",
 job_title: profile.job_title || "",
 whatsapp_number: profile.whatsapp_number || "",
 telegram_chat_id: profile.telegram_chat_id || "",
 city: profile.city || "",
 state: profile.state || "",
 location: profile.location || "",
 instagram: profile.instagram || "",
 tiktok: profile.tiktok || "",
 facebook: profile.facebook || "",
 website: profile.website || "",
 bio: profile.bio || "",
 specializations: profile.specializations || [],
 deposit_policy: profile.deposit_policy || "",
 deposit_terms: profile.deposit_terms || "",
 processing_fee: profile.processing_fee != null ? String(profile.processing_fee) : "",
 });
 setAvatarUrl(profile.avatar_url || "");
 setCoverUrl(profile.cover_url || "");
 }
 }, [profile]);

 useEffect(() => {
 if (!userId) return undefined;
 let alive = true;
 supabase.from("profiles").select("years_selling, languages, areas_covered, my_promise").eq("id", userId).maybeSingle()
 .then(({ data, error }) => {
 if (!alive) return;
 if (error) { setAboutReady(false); return; }
 setAboutReady(true);
 setAboutFields(toAboutForm(data));
 });
 return () => { alive = false; };
 }, [userId]);

 // auth + profile
 useEffect(() => {
 // Guards the long async bootstrap below: if the page unmounts mid-chain we
 // must not go on to subscribe a realtime channel that the (already-run)
 // cleanup can no longer remove.
 let cancelled = false;
 const { at: _at, rt: _rt } = readHandoffTokens();
 const authReady = _at && _rt
   ? supabase.auth.setSession({ access_token: _at, refresh_token: _rt })
       .then(() => { clearHandoffTokens(); })
   : Promise.resolve();
 authReady.then(() => supabase.auth.getSession()).then(async ({ data, error }) => {
 if (error ||!data.session) {
 setLoading(false);
 navigate("/login");
 return;
 }

 const uid = data.session.user.id;
 setUserId(uid);
 // The first-frame seed was keyed on the LAST user on this device. If a
 // different account signed in since, everything painted from it belongs to
 // someone else — blank it before the fresh data lands.
 if (seed.uid && seed.uid !== uid) {
 setProfile(null);
 setMyListings([]);
 setLeads([]);
 setEnquiries([]);
 setAppointments([]);
 setLoading(true);
 }
 rememberPanelUid(PANEL_CACHE_KEY, uid);

 const readOwnProfile = () => supabase.from("profiles").select("*").eq("id", uid).maybeSingle();
 let { data: profileData, error: profileErr } = await readOwnProfile();
 // A 401 means the saved login is dead (expired token never refreshed), not that
 // the database stalled: refresh it once, else clear it and sign in again.
 // "Try again" on the error screen could never fix this (2026-11-11, Yazeed).
 if (profileErr && isAuthRejected(profileErr)) {
 if (await recoverRejectedSession() === "retry") {
 ({ data: profileData, error: profileErr } = await readOwnProfile());
 } else {
 setLoading(false);
 navigate("/login");
 return;
 }
 }

 // A timeout / server error is the database stalling, not a missing account:
 // the session is fine, so never bounce to /login for it (2026-10-30).
 if (profileErr) {
 console.error("fetchProfile:", profileErr);
 setLoading(false);
 setProfileLoadFailed(true);
 return;
 }
 if (!profileData) {
 setLoading(false);
 navigate("/login");
 return;
 }

 const role = profileData.role;

 // Non-salesman goes to THEIR home surface, from the one shared map. The local
 // copy this replaces had no `buyer` key and defaulted to "/dashboard".
 if (role!== "salesman") {
 navigate(routeForRole(role), { replace: true });
 return;
 }

 // Premium is for SOLO full salesmen only. Linked salesmen (dealer_id set) go
 // to the dealer SalesmanPanel; solo non-full plans go to Lite.
 if (profileData.dealer_id) {
 // LINKED-PREMIUM: only when this device opted in AND the dealer gave them the full plan.
 if (!linkedPremiumOptedIn() || !isPremiumSalesman(profileData)) {
 navigate("/salesman", { replace: true });
 return;
 }
 linkedRef.current = true;
 } else if (!isPremiumSalesman(profileData)) {
 navigate("/salesman-lite", { replace: true });
 return;
 }

 // Final guard: a half-onboarded salesman (no name/IC/phone yet) must finish
 // the wizard before the dashboard, no matter how they arrived here.
 if (profileData.onboarding_complete === false) {
 navigate("/salesman-onboarding/premium", { replace: true });
 return;
 }

 // Payment gate: a premium salesman awaiting payment confirmation sees the
 // pending-approval screen (same manual DuitNow QR flow as dealers) until an
 // admin marks payment_status != 'pending'. Grandfathered rows (null) pass.
 if (profileData.payment_status === "pending" && !profileData.dealer_id) {
 setProfile(profileData);
 setPendingPay(true);
 setLoading(false);
 return;
 }

 setProfile(profileData);
 setLoading(false);
 // Cached so the NEXT cold start can clear the loading gate on frame 1. The
 // gates above (pending pay / wrong role) all re-run against
 // this same shape when the fresh row lands, so a cached profile can only ever
 // bring the panel forward, never past an access check.
 writeCache(`${PANEL_CACHE_KEY}_profile_${uid}`, redactProfileForCache(profileData));

 // Seed from cache. For the common case the useState initialisers at the top
 // already did this on frame 1 — this covers the first load after a different
 // account signed in on the same device, where the frame-1 seed was for the
 // wrong uid and got blanked above.
 if (seed.uid !== uid) {
 const cachedListings = readCache(`${PANEL_CACHE_KEY}_listings_${uid}`);
 if (cachedListings) setMyListings(cachedListings);
 const cachedLeads = readCache(`${PANEL_CACHE_KEY}_leads_${uid}`);
 if (cachedLeads) { setLeads(cachedLeads); setLeadsLoading(false); }
 const cachedEnquiries = readCache(`${PANEL_CACHE_KEY}_enquiries_${uid}`);
 if (cachedEnquiries) setEnquiries(cachedEnquiries);
 const cachedAppts = readCache(`${PANEL_CACHE_KEY}_appts_${uid}`);
 if (cachedAppts) setAppointments(cachedAppts);
 }

 // profiles.onboarding_tour_done is the real, per-account guard (mirrors
 // SalesmanLite.jsx:1390) — sp_tour_seen_${uid} is only a same-session
 // backup. The old check here was a bare "sp_tour_done" localStorage key
 // with no user id in it: the first time the tour was dismissed on ANY
 // account on a given browser/device, it silently never fired again for
 // every other account signing in on that same browser — including a
 // genuinely new signup tested on the same machine.
 if (
 !tourAutoStarted.current &&
 !profileData.onboarding_tour_done &&
 !tourSeenThisSession(uid)
 ) {
 tourAutoStarted.current = true;
 // FIRST-LOGIN: a welcome card that leads with the loan check, not the 12-step tour. The tour
 // runs only when the seller asks for it (the card's second button, or Settings > replay).
 setFirstWelcome(true);
 }

 // "Reward the comeback" — a 3+ day gap since the last visit greets the
 // salesman back instead of leading with a stale-leads scold. Client-side
 // only (localStorage), ported from Salesman Lite.
 try {
 const lastVisitKey = `sp_last_visit_${uid}`;
 const lastVisit = Number(localStorage.getItem(lastVisitKey) || 0);
 if (lastVisit && Date.now() - lastVisit >= 3 * 24 * 60 * 60 * 1000) setIsReturning(true);
 localStorage.setItem(lastVisitKey, String(Date.now()));
 } catch {}

 // Monthly commission goal — reuses profiles.lite_goal (a solo salesman is
 // only ever on one plan at a time, so the column is safe to share).
 if (profileData.lite_goal) {
 setGoal((prev) => ({ ...prev, ...profileData.lite_goal }));
 } else {
 try {
 const cached = JSON.parse(localStorage.getItem(`sp_goal_${uid}`));
 if (cached) {
 setGoal((prev) => ({ ...prev, ...cached }));
 supabase.from("profiles").update({ lite_goal: cached }).eq("id", uid).then(() => {});
 }
 } catch {}
 }


 // Realtime. Deliberately set up HERE — before the data fetches — and not
 // buried at the end of the leads `.then`, where it used to sit behind an
 // `await` on the AI lead-scoring call. That put a multi-second window between
 // mount and subscribe in which the page could unmount (a back/forward, a
 // redirect) while this chain was still running: the cleanup below ran with
 // `channelRef.current` still null, removed nothing, and the orphaned chain
 // then subscribed a channel nobody owned. The next mount called
 // `supabase.channel()` on that same topic, got the already-joined channel
 // back (supabase-js keeps one channel per topic), and `.on("postgres_changes")`
 // threw "cannot add postgres_changes callbacks ... after subscribe()" as an
 // unhandledrejection. liveChannel (IO-2, Broadcast instead of postgres_changes)
 // never adds a callback to an already-joined channel, and `cancelled` stops a
 // dead mount from subscribing at all.
 // Topic is salesman-PREMIUM-rt: it used to be "salesman-lite-rt-", the exact
 // string SalesmanLite.jsx uses, so the two pages fought over one topic.
 if (!cancelled) {
 const ch = liveChannel(supabase, "salesman-premium-rt-" + uid)
 .on(
 "postgres_changes",
 {
 event: "*",
 schema: "public",
 table: "leads",
 filter: `salesman_id=eq.${uid}`,
 },
 (payload) => {
 if (payload.eventType === "INSERT") {
                    // Raw table row first so the card appears instantly, then
                    // re-read with the car join — realtime never sends it, so
                    // every server-created lead (WhatsApp tap, enquiry, chat)
                    // used to sit here with no car until a full page reload.
                    setLeads((p) => (p.some((l) => l.id === payload.new.id) ? p : [payload.new, ...p]));
                    hydrateLeadInto(setLeads, payload.new.id, LEAD_SELECT);
                  }
 if (payload.eventType === "UPDATE")
 setLeads((p) =>
 p.map((l) =>
 l.id === payload.new.id? { ...l, ...payload.new } : l,
 ),
 );
 if (payload.eventType === "DELETE")
 setLeads((p) => p.filter((l) => l.id!== payload.old.id));
 },
 )
 .on(
 "postgres_changes",
 {
 event: "INSERT",
 schema: "public",
 table: "salesman_notifications",
 filter: `salesman_id=eq.${uid}`,
 },
 (payload) => {
 // CHAT-QUIET: no pop-up for a message in the chat already on screen.
 const quiet = quietForOpenChat(payload.new);
 if (!quiet) toast(payload.new.title, { description: payload.new.body });
 setNotifications((p) => [quiet ? { ...payload.new, is_read: true } : payload.new, ...p]);
 // An approved / rejected car moves tab now, not on the next reload.
 refreshListingFromNotice(supabase, payload.new, setMyListings);
 // A buyer finished the loan check link: bring the result onto the lead now.
 if (payload.new.type === "loan_check_done" && payload.new.ref_id) {
 supabase.from("loan_checks").select("*").eq("lead_id", payload.new.ref_id).maybeSingle()
 .then(({ data }) => { if (data) setLoanChecks((p) => [data, ...p.filter((c) => c.id !== data.id)]); });
 }
 },
 )
 // RT-LOANCHECK: a loan check link moves on the lead card as the buyer goes
 // (opened, each step, done), not on the next reload. Trigger
 // trg_rt_loan_checks (migration 20261213a) announces the change.
 .on(
 "postgres_changes",
 {
 event: "*",
 schema: "public",
 table: "loan_checks",
 filter: `salesman_id=eq.${uid}`,
 },
 (payload) => {
 if (payload.eventType === "DELETE") {
 setLoanChecks((p) => p.filter((c) => c.id !== payload.old.id));
 return;
 }
 if (payload.new?.id) setLoanChecks((p) => [payload.new, ...p.filter((c) => c.id !== payload.new.id)]);
 },
 )
 .on(
 "postgres_changes",
 {
 event: "*",
 schema: "public",
 table: "whatsapp_enquiries",
 filter: `dealer_id=eq.${uid}`,
 },
 (payload) => {
 if (payload.eventType === "INSERT") {
 setEnquiries((p) => (p.some((e) => e.id === payload.new.id)? p : [payload.new, ...p]));
 toast(i18n.t("salesmanPremium.rt.newEnquiry"), {
 description: payload.new.buyer_name || i18n.t("salesmanPremium.rt.someoneEnquired"),
 });
 }
 if (payload.eventType === "UPDATE")
 setEnquiries((p) =>
 p.map((e) =>
 e.id === payload.new.id? { ...e, ...payload.new } : e,
 ),
 );
 },
 )
 .on(
 "postgres_changes",
 {
 event: "*",
 schema: "public",
 table: "appointments",
 filter: `salesman_id=eq.${uid}`,
 },
 (payload) => {
 if (payload.eventType === "INSERT") {
 setAppointments((p) => (p.some((a) => a.id === payload.new.id)? p : [payload.new, ...p]));
 toast(i18n.t("salesmanPremium.rt.newBooking"), {
 description: payload.new.buyer_name || i18n.t("salesmanPremium.rt.newAppointment"),
 });
 }
 if (payload.eventType === "UPDATE")
 setAppointments((p) =>
 p.map((a) =>
 a.id === payload.new.id? { ...a, ...payload.new } : a,
 ),
 );
 },
 );
 // Unmounted while the chain above was running -> never join, just drop it.
 if (cancelled) {
 supabase.removeChannel(ch);
 } else {
 channelRef.current = ch;
 ch.subscribe();
 }
 }

 // premium — commission + sold count (Analytics tab). One implementation,
 // refreshSales(), so the win path can pull it forward too.
 refreshSales(uid);

 // premium — loan applications
 supabase.from("loan_applications").select("*").eq("salesman_id", uid)
 .order("created_at", { ascending: false })
 .then(({ data, error }) => {
 if (error) { console.error("fetchLoanApplications:", error); toast.error(i18n.t("salesmanPremium.errors.loadLoans")); }
 setLoanApplications(data || []);
 });
 // Loan checks. Before the 20261025d migration the table does not exist:
 // stay quiet then, the feature just shows no saved checks.
 supabase.from("loan_checks").select("*").eq("salesman_id", uid)
 .order("updated_at", { ascending: false }).limit(200)
 .then(({ data, error }) => {
 if (error) { if (!["42P01", "PGRST205"].includes(error.code)) console.error("fetchLoanChecks:", error); return; }
 setLoanChecks(data || []);
 });

 // premium — customers (post-sale buyer records) + their service packages.
 // A solo salesman's dealer_id resolves to their own id (getDealerIdFromProfile).
 const custDealerId = getDealerIdFromProfile(profileData);
 (linkedRef.current
 ? supabase.from("customers").select("*, leads!inner(salesman_id)").eq("dealer_id", custDealerId).eq("leads.salesman_id", uid)
 : supabase.from("customers").select("*").eq("dealer_id", custDealerId))
 .order("created_at", { ascending: false })
 .then(async ({ data, error }) => {
 if (error) { console.error("fetchCustomers:", error); toast.error(i18n.t("salesmanPremium.errors.loadCustomers")); }
 const list = data || [];
 setCustomers(list);
 setCustomersLoading(false);
 });

 // fetch listings with full columns for car detail popup
 // Must include every column CarForm's edit prefill reads AND every column
 // CarDetailPopup's Paperwork/Mechanical tabs display, or editing/viewing a
 // listing silently blanks those fields (see overlay rule 4).
 // LISTING_SELECT lives at module scope (also used by the brand-card seed).
 Promise.all([
 supabase
 .from("car_listings")
 .select(LISTING_SELECT)
 .eq("assigned_to", uid).neq("status", "archived"),
 // Solo: cars I own. Linked: dealer cars I featured (salesman_listings), the same
 // "my deals" the dealer panel uses; cars assigned to me come in through r1.
 linkedRef.current
 ? supabase.from("salesman_listings").select("listing_id").eq("salesman_id", uid)
 .then(async ({ data: feat, error: featErr }) => {
 if (featErr) return { data: [], error: featErr };
 const ids = (feat || []).map((f) => f.listing_id).filter(Boolean);
 if (!ids.length) return { data: [], error: null };
 return supabase.from("car_listings").select(LISTING_SELECT).in("id", ids).neq("status", "archived");
 })
 : supabase
 .from("car_listings")
 .select(LISTING_SELECT)
 .eq("dealer_id", uid).neq("status", "archived"),
 ]).then(([r1, r2]) => {
 if (r1.error || r2.error) { console.error("fetchListings:", r1.error || r2.error); toast.error(i18n.t("salesmanPremium.errors.loadListings")); }
 const seen = new Set();
 const merged = [...(r1.data || []), ...(r2.data || [])]
 .filter((c) => {
 if (seen.has(c.id)) return false;
 seen.add(c.id);
 return true;
 })
 .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
 setListingsLoaded(true);
 setMyListings(merged);
 writeCache(`sp_listings_${uid}`, merged);
 // LINKED-PREMIUM: views/taps are counted by the salesman's own slug (the dealer's
 // marketplace history must not count as theirs), per car I sell.
 if (linkedRef.current && profileData.slug && merged.length) {
 supabase.rpc("get_salesman_slug_analytics", { p_car_ids: merged.map((c) => c.id), p_slug: profileData.slug })
 .then(({ data: rows, error: anErr }) => {
 if (anErr) { console.error("fetchLinkedAnalytics:", anErr); return; }
 const map = {};
 (rows || []).forEach((row) => {
 map[row.car_id] = {
 views: Number(row.views) || 0,
 enquiries: Number(row.enquiries) || 0,
 daily: [row.d0, row.d1, row.d2, row.d3, row.d4, row.d5, row.d6],
 waDaily: [row.w0, row.w1, row.w2, row.w3, row.w4, row.w5, row.w6],
 };
 });
 setCarStatsMap(map);
 });
 }
 });

 // Analytics: server-side aggregation via RPC — one row per car, no raw events in browser.
 // trafficDone reveals the dashboard numbers once the analytics, mini-page
 // totals and mini-page daily requests have all answered (or failed). The
 // timer is the stalled-database case: show what we have rather than
 // placeholders forever.
 const trafficTimer = setTimeout(() => setTrafficFetched(true), 12000);
 const trafficDone = () => { clearTimeout(trafficTimer); setTrafficFetched(true); };
 (linkedRef.current ? Promise.resolve({ data: [], error: null }) : supabase.rpc("get_salesman_analytics", { p_dealer_id: uid }))
 .then(({ data, error }) => {
 if (error) console.error("fetchAnalytics:", error);
 const map = {};
 (data || []).forEach(row => {
 map[row.car_id] = {
 views:     Number(row.views)     || 0,
 enquiries: Number(row.enquiries) || 0,
 daily:     [row.d0, row.d1, row.d2, row.d3, row.d4, row.d5, row.d6],
 // WhatsApp/call taps per day, oldest first — the RPC has always returned
 // these (w0..w6) but nothing read them, so the dashboard could only ever
 // plot views. They feed the combined 7-day chart on the dashboard.
 waDaily:   [row.w0, row.w1, row.w2, row.w3, row.w4, row.w5, row.w6],
 };
 });
 if (!linkedRef.current) setCarStatsMap(map); // linked: filled from the slug RPC once the cars are known

 // Share-channel breakdown (which platform each view/enquiry came from),
 // scoped to this salesman's own slug. Untagged/organic → 'direct'.
 // p_car_ids: null => all-time across every car ever tagged to this slug,
 // deduped by session, so the count never drops when a car ages out of the
 // rolling analytics window above.
 if (profileData.slug) {
 supabase
 .rpc("get_salesman_channel_breakdown", { p_car_ids: null, p_slug: profileData.slug })
 .then(({ data: chRows, error: chErr }) => {
 if (chErr) { console.error("fetchChannelBreakdown:", chErr); return; }
 const chMap = {};
 (chRows || []).forEach(r => {
 (chMap[r.car_id] = chMap[r.car_id] || []).push({
 channel: r.channel || "direct",
 views: Number(r.views) || 0,
 enquiries: Number(r.enquiries) || 0,
 });
 });
 setChannelMap(chMap);
 });

 // Mini-page (drevo.my/s/slug) visits + card clicks, broken down by the
 // platform each visitor arrived through.
 const mpStatsReq = supabase
 .rpc("get_salesman_minipage_stats", { p_slug: profileData.slug })
 .then(({ data: mpRows, error: mpErr }) => {
 if (mpErr) { console.error("fetchMinipageStats:", mpErr); return; }
 const rows = mpRows || [];
 setMinipageStats((prev) => ({
 ...prev,
 cardClicks: rows.reduce((s, r) => s + (Number(r.card_clicks) || 0), 0),
 byChannel: rows,
 }));
 });

 // Mini-page visits per day for the last 7 days. Separate RPC from the
 // per-channel totals above because that one has no time axis — this is
 // the third wave on the dashboard's combined traffic chart.
 const mpDailyReq = supabase
 .rpc("get_salesman_minipage_daily", { p_slug: profileData.slug })
 .then(({ data: mpDaily, error: mpdErr }) => {
 if (mpdErr) { console.error("fetchMinipageDaily:", mpdErr); return; }
 const r = (mpDaily || [])[0];
 if (!r) return;
 setMinipageStats((prev) => ({
 ...prev,
 daily: [r.d0, r.d1, r.d2, r.d3, r.d4, r.d5, r.d6].map((v) => Number(v) || 0),
 }));
 });
 // Page visits over the last 30 days, the same window as the WhatsApp taps tile.
 const mpVisitsReq = pageVisits30(supabase, profileData.slug).then((n) => {
 if (n !== null) setMinipageStats((prev) => ({ ...prev, visits30: n }));
 });
 // Taps with no car (the seller page's own buttons): the per-car rows miss them.
 const pageTapsReq = pageTaps30(supabase, profileData.slug, Date.now(), linkedRef.current ? {} : { counted: (r) => r.dealer_id === uid }).then((p) => {
 if (p) setMinipageStats((prev) => ({ ...prev, pageTaps: p }));
 });
 Promise.allSettled([mpStatsReq, mpDailyReq, mpVisitsReq, pageTapsReq]).then(trafficDone);
 } else {
 trafficDone();
 }
 }, trafficDone);

 // fetch leads. A failed read (a stalled DB times out, 2026-10-24) keeps the
 // leads already on screen and on the device: it used to set [] and write []
 // over the saved copy, so a seller's pipeline vanished mid-stall. One quiet
 // retry first; the toast only if that fails too.
 const leadsQuery = () => supabase
 .from("leads")
 .select(LEAD_SELECT)
 .eq("salesman_id", uid)
 .eq("is_deleted", false)
 .order("updated_at", { ascending: false });
 leadsQuery()
 .then(async (first) => {
 let { data: lds, error: ldsErr } = first;
 if (ldsErr) {
 await new Promise((r) => setTimeout(r, 4000));
 ({ data: lds, error: ldsErr } = await leadsQuery());
 }
 if (ldsErr) {
 console.error("fetchLeads:", ldsErr);
 toast.error(i18n.t("salesmanPremium.errors.loadLeads"));
 setLeadsLoading(false);
 return;
 }
 const rows = lds || [];
 setLeads(rows);
 setLeadsLoading(false);
 // Redact before the write: LEAD_SELECT is `*`, so `rows` carries buyer_ic
 // and buyer_address. In-memory state keeps the full rows; only the copy
 // that lands on disk is stripped.
 writeCache(`sp_leads_${uid}`, redactLeadsForCache(rows));

 // Which of these leads already carry a paid add-on — feeds the
 // pipeline card badge. Scoped to the leads we just fetched rather
 // than re-deriving a dealer id here, so it can never disagree with
 // what is on screen.
 if (rows.length > 0) {
 supabase
 .from("deal_products")
 .select("lead_id")
 .in("lead_id", rows.map((r) => r.id))
 .then(({ data: addonRows, error: addonErr }) => {
 if (addonErr) { console.error("fetchLeadAddonFlags:", addonErr); return; }
 setLeadIdsWithAddons(new Set((addonRows || []).map((r) => r.lead_id).filter(Boolean)));
 });
 }

 // AI lead scoring — fire-and-forget
 // Only while AI is switched on (aiFeatureFlag.js): it called ai-proxy on every
 // load even with every AI feature off.
 if (AI_FEATURES_ENABLED && rows.length > 0) {
 setScoreLoading(true);
 try {
 // The reply has to fit ai-proxy's server-pinned max_tokens for this
 // feature (lead_score = 512). It did NOT: every lead went in uncapped,
 // each answer echoed a 36-char uuid plus a sentence of "reason", and the
 // busiest rep has 82 leads -> roughly 3,700 tokens of reply against a
 // 1,024 budget. The response truncated, JSON.parse threw, and the catch
 // below swallows it, so scoring silently rendered nothing for the only
 // two reps who have enough leads to need it.
 // Three changes keep it inside the budget: score the 40 most recently
 // touched leads (a stale lead's score is not what anyone opens this for),
 // answer by INDEX instead of uuid, and drop "reason" — it was stored on
 // every score and never rendered anywhere.
 const batch = [...rows]
 .sort((a, b) => new Date(b.updated_at || 0) - new Date(a.updated_at || 0))
 .slice(0, 40);
 // Nothing that identifies the buyer leaves the browser. `phone` was already
 // reduced to present/missing, but `buyer_name` went out in the clear and
 // `notes` is free text a rep typed during a call — it routinely holds a
 // number or an IC. The name is dropped outright (scoring reads stage,
 // recency, notes and phone presence; a name adds nothing but tokens) and the
 // notes go through the same masking the chat side does server-side.
 const payload = batch.map((l, i) => ({
 i, stage: l.stage,
 notes: redactForAI(l.notes), updated_at: l.updated_at,
 phone: l.phone? "present" : "missing",
 }));
 const prompt = `You are a sales AI. Score each lead as "hot", "warm", or "cold" based on stage, recency, notes, and phone presence.\nLeads: ${JSON.stringify(payload)}\nReturn ONLY a JSON array, one entry per lead, echoing the lead's "i": [{"i":0,"score":"hot"|"warm"|"cold"}]`;
 // feature:"lead_score" bills the right bucket. Without it ai-proxy fell
 // back to the "general" key, so lead scoring was charged to the wrong
 // line in the per-feature usage breakdown.
 const { data: aiData } = await supabase.functions.invoke("ai-proxy", { body: { prompt, feature: "lead_score" } });
 const raw = aiData?.reply?? aiData?.content?? aiData?.text?? aiData?.message?? "";
 const parsed = JSON.parse(typeof raw === "string"? raw : JSON.stringify(raw));
 if (Array.isArray(parsed)) {
 const map = {};
 parsed.forEach((r) => {
 const lead = batch[r?.i];
 if (lead?.id && r.score) map[lead.id] = { score: r.score };
 });
 setLeadScores(map);
 }
 } catch { /* silent */ }
 finally { setScoreLoading(false); }
 }

 });

 // fetch appointments
 // NOTE: filtered on salesman_id ONLY (matching Lite). The old
 // `.eq("dealer_id", uid)` here silently hid every booking whose dealer_id
 // wasn't the salesman's own id — only 17 of 71 live rows satisfy that — so
 // organic bookings simply never appeared. RLS already scopes this table.
 // Columns must stay complete: remind_at/remind_sent drive the Telegram
 // reminder state and lead_id ties a booking to its pipeline lead.
 supabase
 .from("appointments")
 .select(
 "id, lead_id, buyer_name, buyer_phone, appointment_date, status, notes, car_listing_id, created_at, remind_at, remind_sent, duration_minutes, car_listings(id, brand, model, year, variant, selling_price, images, vin_number, plate_number, mileage, transmission, slug)",
 )
 .eq("salesman_id", uid)
 .order("appointment_date", { ascending: false })
 .then(({ data: apts, error: aptsErr }) => {
 if (aptsErr) { console.error("fetchAppointments:", aptsErr); toast.error(i18n.t("salesmanPremium.errors.loadBookings")); return; }
 setAppointments(apts || []);
 writeCache(`sp_appts_${uid}`, apts || []);
 });

 // fetch notifications
 supabase
 .from("salesman_notifications")
 // type + ref_id are what turn a row into a link to the thing it is about.
 // They were always on the table; not selecting them is why every
 // notification rendered as dead plain text.
 .select("id, type, ref_id, title, body, is_read, created_at")
 .eq("salesman_id", uid)
 .order("created_at", { ascending: false })
 .limit(30)
 .then(({ data: notifs }) => setNotifications(notifs || []));

 // fetch enquiries
 supabase
 .from("whatsapp_enquiries")
 .select(
 "id, buyer_name, buyer_phone, buyer_message, status, created_at, updated_at, listing_id, car_listings(brand, model, year)",
 )
 .eq(linkedRef.current ? "salesman_id" : "dealer_id", uid)
 .order("created_at", { ascending: false })
 .then(({ data: enqs }) => {
 setEnquiries(enqs || []);
 writeCache(`sp_enquiries_${uid}`, enqs || []);
 });
 });
 // Leave the panel the moment the session ends, however it ended. Premium had
 // no such listener (Lite has always had one), so an idle sign-out while this
 // tab sat open left the whole panel mounted against a dead session: stale
 // pipeline on screen and every write silently rejected, with nothing to tell
 // the rep their session was gone.
 const { data: { subscription: authSub } } = supabase.auth.onAuthStateChange((event) => {
 if (event === "SIGNED_OUT") navigate("/login");
 });

 return () => {
 cancelled = true;
 authSub.unsubscribe();
 if (channelRef.current) {
 supabase.removeChannel(channelRef.current);
 channelRef.current = null;
 }
 };
 // Mount-time bootstrap only. Deliberately [] and NOT [navigate]: react-router
 // v7 rebuilds the `navigate` callback whenever the pathname changes (it closes
 // over the current location for relative paths), and every Premium tab is its
 // own route — so a [navigate] dep re-ran this entire block on EVERY tab switch.
 // That refetched profile/listings/analytics/leads/enquiries and re-subscribed
 // the realtime channel each time, and reset the tour to step 0 the moment it
 // navigated to the next step's tab, so Next looped back to the welcome card.
 // Every navigate() call in here is an absolute path, so the mount-time closure
 // stays correct.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, []);

 // The tour never navigates — every real step (1..10) rings one of the 10
 // sidebar links exactly where it already sits: the drawer on mobile (opened
 // once and held open for the whole run, not toggled per step — the setter
 // below is a same-value set on every step after the first, so React bails
 // out with no re-render/re-animation), the always-visible sidebar on
 // desktop. Nothing here scrolls or switches tabs, so the earlier
 // scroll-room padding and in-content scroll-compensation logic (needed
 // when steps pointed at things buried in page content) is gone — every
 // target is a fixed nav row that doesn't move under its own step.
 // Every tab shows from day one (owner, 2026-10-25, SIMPLE-2). SIMPLE-1 hid
 // Inbox, Sold, Analytics, Loans and Outreach until a seller "earned" them;
 // the owner rejected that: "it's the tabs that need to be simpler", so the
 // work went into what is INSIDE each tab instead. The per-tab intros still
 // wait for real data before they play (TAB_INTROS). Same order as the
 // sidebar (TABS_DESKTOP), so the tour walks down the menu.
 // Every link the solo menu shows (TABS_DESKTOP), same conditions: the tour
 // skipped Dealer stock and Quote, so it covered 11 of 13 (first-login audit,
 // 2026-12-18). Linked salesmen's dealer tabs still have no step.
 const navTabs = ["dashboard", "listings", "analytics", "chat", "leads",
 ...(!isLinked && profile?.seller_type === "broker" ? ["brokers"] : []),
 "enquiries", "feedback", "sold", "loans",
 ...(showQuote ? ["quote"] : []),
 ...(showOutreach ? ["outreach"] : []),
 "settings"];
 const tourTabs = [null, ...navTabs];
 const tourTabsKey = tourTabs.join(",");

 const prevTourMode = useRef(null);
 useEffect(() => {
 const was = prevTourMode.current;
 prevTourMode.current = tourMode;
 // Closing the drawer on "tour over" is for the sidebar tour, which opened it. An intro that ended
 // BECAUSE the seller opened the menu must leave that menu open.
 if (tourStep === null) { setRingSel(null); if (was !== "poster" && !(was && was !== "main")) setMobileNavOpen(false); return; }
 if (tourMode && tourMode !== "main") {
 // A tab intro rings things INSIDE the page, so the page may have to
 // scroll to show them. Scroll only when the target is outside the clear
 // band (below the header, above the button bar). Following the control
 // after that is useTrackedRect's job (every frame), not a scroll listener.
 const st = introSteps[tourStep];
 setMobileNavOpen(false);
 st?.onEnter?.();
 let poll = 0;
 let cancelled = false;
 const visible = (q) => { const el = document.querySelector(q); return el && el.getBoundingClientRect().height > 0 ? el : null; };
 // The best target may only appear after onEnter re-renders (and the lazy
 // handover board loads), so give it up to ~0.6s before using a fallback.
 const settle = (tries) => {
 if (cancelled || !st) return;
 const best = st.targets[0];
 const found = visible(best) ? best : tries <= 0 ? st.targets.find(visible) : null;
 if (!found) { poll = requestAnimationFrame(() => settle(tries - 1)); return; }
 const el = document.querySelector(found);
 const r = el.getBoundingClientRect();
 // Something else drawn over the target (the sticky top bar) also counts as
 // out of view: a fixed "72px from the top" guess once ringed the logout button.
 if (!st.noScroll && (r.top < 72 || r.bottom > window.innerHeight - TOUR_BAR_H - 24 || isCovered(el))) {
 const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
 el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
 }
 setRingSel(found);
 };
 setRingSel(null);
 settle(36);
 return () => { cancelled = true; cancelAnimationFrame(poll); };
 }
 const tab = tourTabs[tourStep];
 if (!tab) { setRingSel(null); setMobileNavOpen(false); return; }
 if (isMobile) setMobileNavOpen(true);
 const sel = `[data-tour-id="${tab}"]`;
 setRingSel(sel);
 // On a phone the tour's button bar is pinned over the bottom of the
 // screen, and the last links (Outreach, Settings) sit right under it.
 // Scroll the drawer so the link lands above the bar. The drawer pads its
 // bottom by the bar height while the tour runs (renderMobileNav), so even
 // the last link has room to rise. The drawer mounts in this same commit on
 // step 1, so wait a frame for it. Do NOT add mobileNavOpen to the deps: with
 // no tour running, the early return above closes the drawer, so every tap on
 // the menu button would open and instantly shut it (2026-10-18, live on prod).
 const raf = requestAnimationFrame(() => {
 const el = document.querySelector(sel);
 const drawer = document.querySelector("[data-tour-drawer]");
 if (isMobile && el && drawer) {
 const clearLine = window.innerHeight - TOUR_BAR_H - 24;
 const r = el.getBoundingClientRect();
 if (r.bottom > clearLine) drawer.scrollTop += r.bottom - clearLine;
 else if (r.top < 12) drawer.scrollTop -= 12 - r.top;
 }
 });
 return () => cancelAnimationFrame(raf);
 }, [tourStep, tourMode, introSteps, isMobile, tourCardH, tourTabsKey]);

 const handleLogout = async () => {
 await supabase.auth.signOut();
 // Signing out must not leave this rep's buyer list cached on the device.
 clearPanelDataCache();
 window.location.href = loginUrl();
 };

 // Danger Zone — self-service account deletion (MOBILE-7), same edge function
 // and soft-delete/30-day-grace shape as SalesmanLite's. This solo Premium
 // account was already eligible on the backend (role='salesman', dealer_id
 // NULL) — it just had no in-app button to reach it.
 const handleDeleteAccount = async () => {
 if (deleteConfirmText.trim().toUpperCase() !== "DELETE") return;
 setDeleting(true);
 try {
 const { data, error } = await supabase.functions.invoke("delete-account");
 if (error || (data && data.error)) {
 console.error("delete-account:", error || data?.error);
 toast.error(t("salesmanPremium.errors.deleteAccount"));
 setDeleting(false);
 return;
 }
 await supabase.auth.signOut({ scope: "global" });
 clearPanelDataCache();
 window.location.href = loginUrl();
 } catch (e) {
 console.error("delete-account:", e);
 toast.error(t("salesmanPremium.errors.deleteAccount"));
 setDeleting(false);
 }
 };

 const updateLeadStage = async (leadId, stage) => {
 setStageSavingId(leadId);
 const oldStage = leads.find((l) => l.id === leadId)?.stage?? null;
 // Carry the lead's OWN dealer_id onto the activity row. This used to be
 // hardcoded null, which detached every Premium stage change from its
 // dealership scope (activity feeds and any dealer-side read missed them).
 const dealerId = leads.find((l) => l.id === leadId)?.dealer_id ?? getDealerIdFromProfile(profile);
 const { error: stageErr } = await supabase
 .from("leads")
 .update({ stage, updated_at: new Date().toISOString() })
 .eq("id", leadId);
 setStageSavingId(null);
 if (stageErr) {
 console.error("updateLeadStage:", stageErr);
 toast.error(t("salesmanPremium.errors.updateStage"));
 return;
 }
 const { error: actErr } = await supabase.from("lead_activities").insert({
 lead_id: leadId,
 activity_type: "stage_changed",
 from_stage: oldStage,
 to_stage: stage,
 created_by: userId,
 dealer_id: dealerId,
 });
 if (actErr) console.error("updateLeadStage activity:", actErr);
 setLeads((p) => p.map((l) => (l.id === leadId? { ...l, stage } : l)));
 };

 const advanceLeadStage = (lead, newStage, force = false) => {
 if (!newStage) return;
 if (!force && lead.stage === "test_drive") { setTestDriveConfirm({ lead, nextStage: newStage }); return; }
 // Intercept won → confirm modal instead of the undo-timer flow. A win flips
 // the linked car to sold and moves money, so it should never happen behind a
 // 4.5s toast the salesman might not read.
 if (newStage === "won") {
 if (pendingStageRef.current[lead.id]) {
 clearTimeout(pendingStageRef.current[lead.id].timer);
 delete pendingStageRef.current[lead.id];
 }
 setWonPrompt({ lead, price: lead.car_listings?.selling_price ? String(lead.car_listings.selling_price) : "", variantId: lead.new_car_model_id || undefined });
 return;
 }
 // Intercept a seller-initiated move into the booking stage → ask for the
 // date/time up front, then create a CONFIRMED appointment (the seller set it
 // up, so it skips "Awaiting Confirmation"). Organic bookings from the car
 // page take the /api/booking path (status 'pending') and never reach here.
 if (newStage === "viewing_booked" && !force) {
 if (pendingStageRef.current[lead.id]) {
 clearTimeout(pendingStageRef.current[lead.id].timer);
 delete pendingStageRef.current[lead.id];
 }
 setSellerBookingDate(defaultBookingSlot());
 setSellerBookingLead(lead);
 return;
 }
 const oldStage = lead.stage;
 const leadId = lead.id;
 const buyerName = lead.buyer_name || t("salesmanPremium.common.lead");
 if (pendingStageRef.current[leadId]) {
 clearTimeout(pendingStageRef.current[leadId].timer);
 }
 setLeads((p) => p.map((l) => (l.id === leadId? { ...l, stage: newStage } : l)));
 const timer = setTimeout(() => {
 delete pendingStageRef.current[leadId];
 updateLeadStage(leadId, newStage);
 }, 4500);
 pendingStageRef.current[leadId] = { timer, oldStage };
 toast(`${buyerName} → ${stageLabel(newStage)}`, {
 action: {
 label: t("salesmanPremium.common.undo"),
 onClick: () => {
 clearTimeout(pendingStageRef.current[leadId]?.timer);
 delete pendingStageRef.current[leadId];
 setLeads((p) => p.map((l) => (l.id === leadId? { ...l, stage: oldStage } : l)));
 },
 },
 duration: 4500,
 });
 };

 const pingWA = (lead) => {
 const car = lead.car_listings;
 const carName = car? `${car.brand} ${car.model}` : "kereta tu";
 const isStale = lead.updated_at && Date.now() - new Date(lead.updated_at).getTime() > 48 * 3600 * 1000;
 const msg = isStale
? `Hi ${lead.buyer_name || "kawan"}! Ada orang lain tengah tanya pasal ${carName} ni — kalau you still interested, jom lock dulu sebelum terlambat `
 : `Hi ${lead.buyer_name || "kawan"}! Macam mana, still interested dalam ${carName} tu? Jom kita discuss lagi `;
 setWaModalLead(lead);
 setWaModalMessage(msg);
 };

 // Browser notification: fire when the user returns to the tab with stale
 // leads waiting. Throttled to one per 24h per browser. Ported from Lite.
 useEffect(() => {
 if (browserNotifPerm!== 'granted') return;
 const handler = async () => {
 if (document.hidden || staleLeads.length === 0) return;
 const THROTTLE_MS = 24 * 60 * 60 * 1000;
 const last = Number(localStorage.getItem('sp_last_followup_notif') || 0);
 if (Date.now() - last < THROTTLE_MS) return;
 localStorage.setItem('sp_last_followup_notif', String(Date.now()));
 const names = staleLeads.slice(0, 3).map(l => l.buyer_name || i18n.t('salesmanPremium.common.unknown')).join(', ');
 const title = i18n.t('salesmanPremium.leads.needFollowUpNotif', { count: staleLeads.length });
 const options = { body: names, tag: 'sp-followup', icon: '/drevo-icon-192.png', badge: '/drevo-badge-96.png' };
 try {
 // Pages controlled by a service worker (PWA) can't use `new Notification` —
 // it throws "Illegal constructor"; must go through the SW registration.
 const reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
 if (reg && reg.showNotification) reg.showNotification(title, options);
 else new Notification(title, options);
 } catch { /* not critical */ }
 };
 document.addEventListener('visibilitychange', handler);
 return () => document.removeEventListener('visibilitychange', handler);
 }, [browserNotifPerm, staleLeads]);

 const requestBrowserNotif = async () => {
 if (typeof Notification === 'undefined') return;
 const perm = await Notification.requestPermission();
 setBrowserNotifPerm(perm);
 setNotifBannerDismissed(true);
 localStorage.setItem('sp_notif_banner_dismissed', '1');
 };

 const dismissNotifBanner = () => {
 setNotifBannerDismissed(true);
 localStorage.setItem('sp_notif_banner_dismissed', '1');
 };

 const saveLeadNote = async (leadId) => {
 setNotesSavingId(leadId);
 const { error } = await supabase.from("leads").update({ notes: editNoteVal, updated_at: new Date().toISOString() }).eq("id", leadId);
 setNotesSavingId(null);
 if (error) { console.error("saveLeadNote:", error); toast.error(t("salesmanPremium.errors.saveNote")); return; }
 setLeads((p) => p.map((l) => l.id === leadId? { ...l, notes: editNoteVal } : l));
 setEditingNoteId(null);
 };

 // A chat lead from a guest buyer starts with NO phone — the buyer never gave
 // one. This is where the number gets on the record the moment they share it in
 // the conversation, so the lead stops being reachable only inside the app.
 // Not a contact event, so it stamps updated_at only: last_contacted_at is what
 // the "This week" call list runs on and saving a number is not a call.
 const saveLeadPhone = async (leadId) => {
 if (!isValidMyPhone(editPhoneVal)) { toast.error(t("salesmanPremium.errors.phoneShort")); return; }
 setPhoneSavingId(leadId);
 // trg_leads_normalize_phone rewrites this to the 60xxxxxxxxx form on write,
 // so read the row back rather than trusting what was typed — every de-dup
 // and wa.me link downstream compares against the stored form.
 const { data, error } = await supabase
 .from("leads")
 .update({ phone: editPhoneVal.trim(), updated_at: new Date().toISOString() })
 .eq("id", leadId)
 .select("phone")
 .maybeSingle();
 setPhoneSavingId(null);
 if (error) { console.error("saveLeadPhone:", error); toast.error(t("salesmanPremium.errors.savePhone")); return; }
 const stored = data?.phone || editPhoneVal.trim();
 setLeads((p) => p.map((l) => (l.id === leadId? { ...l, phone: stored } : l)));
 setEditPhoneLeadId(null);
 toast.success(t("salesmanPremium.leads.phoneSaved"));
 };

 const fetchLeadActivities = async (leadId) => {
 if (leadActivities[leadId]) { setExpandedActivityLeadId(leadId); return; }
 setActivitiesLoadingId(leadId);
 const { data, error } = await supabase
 .from("lead_activities")
 .select("*")
 .eq("lead_id", leadId)
 .order("created_at", { ascending: false })
 .limit(20);
 if (error) console.error("fetchLeadActivities:", error);
 setLeadActivities((p) => ({ ...p, [leadId]: data || [] }));
 setActivitiesLoadingId(null);
 setExpandedActivityLeadId(leadId);
 };

 const logCall = async () => {
 if (!logCallLeadId) return;
 setCallSaving(true);
 const lead = leads.find((l) => l.id === logCallLeadId);
 const { error } = await supabase.from("lead_activities").insert({
 lead_id: logCallLeadId,
 activity_type: "called",
 note: `${callOutcome}${callNote? ` — ${callNote}` : ""}`,
 created_by: userId,
 dealer_id: lead?.dealer_id ?? getDealerIdFromProfile(profile),
 });
 if (error) { console.error("logCall:", error); toast.error(t("salesmanPremium.errors.logCall")); setCallSaving(false); return; }
 // Stamp last_contacted_at, not just updated_at. Logging a call IS contact,
 // and every "gone quiet" surface (This week, OutreachHub) measures from this
 // column — without it a lead you just phoned keeps being served back to you
 // as untouched, and the call list stops being believable.
 const callTs = new Date().toISOString();
 await supabase.from("leads").update({ updated_at: callTs, last_contacted_at: callTs, last_call_outcome: callOutcome }).eq("id", logCallLeadId);
 setLeads((p) => p.map((l) => l.id === logCallLeadId? { ...l, updated_at: callTs, last_contacted_at: callTs, last_call_outcome: callOutcome } : l));
 setLeadActivities((p) => { const n = { ...p }; delete n[logCallLeadId]; return n; });
 toast.success(t("salesmanPremium.leads.callLogged"));
 setCallSaving(false);
 setLogCallLeadId(null);
 setCallNote("");
 setCallOutcome("answered");
 };

 const saveFollowUp = async (leadId, date) => {
 setFollowUpSaving(true);
 const { error } = await supabase.from("leads").update({ follow_up_at: date || null, updated_at: new Date().toISOString() }).eq("id", leadId);
 setFollowUpSaving(false);
 if (error) { console.error("saveFollowUp:", error); toast.error(t("salesmanPremium.errors.saveReminder")); return; }
 setLeads((p) => p.map((l) => l.id === leadId? { ...l, follow_up_at: date || null } : l));
 setFollowUpModalLead(null);
 toast.success(date? t("salesmanPremium.leads.reminderSet") : t("salesmanPremium.leads.reminderCleared"));
 };

 const handleDeleteLead = async (leadId) => {
 setDeletingLeadId(leadId);
 const { error: delErr } = await supabase.from("leads").update({ is_deleted: true }).eq("id", leadId);
 setDeletingLeadId(null);
 if (delErr) {
 console.error("handleDeleteLead:", delErr);
 toast.error(t("salesmanPremium.errors.deleteLead"));
 return;
 }
 setLeads((p) => p.filter((l) => l.id!== leadId));
 setDeleteConfirmId(null);
 };

 // Optimistic (SOLD-1, 2026-11-02): the card shows the new car and the toast
 // names it at once, then ONE save runs. It used to wait for the save before
 // anything changed; on a slow DB the seller tapped 9 times, and that pile of
 // writes on one lead made the next win time out.
 const handleLinkCar = async (leadId, carId, variantId = null, variant = null) => {
 if (linkSaving.current.has(leadId)) return;
 const before = leads.find((l) => l.id === leadId);
 const car = myListings.find((c) => c.id === carId);
 const embed = car
 ? { id: car.id, slug: car.slug, brand: car.brand, model: car.model, year: car.year,
 variant: car.variant, selling_price: car.selling_price, images: car.images,
 mileage: car.mileage, transmission: car.transmission, colour: car.colour, status: car.status, sold_at: car.sold_at }
 : null;
 setLeads((p) => p.map((l) => (l.id === leadId ? { ...l, car_listing_id: carId, new_car_model_id: variantId, car_rebate: null, car_listings: embed || l.car_listings } : l)));
 toast.success(t("carPicker.linkedToast", {
 car: car ? [car.year, car.brand, car.model].filter(Boolean).join(" ") : "",
 name: before?.buyer_name || t("salesmanPremium.common.thisLead"),
 }));
 linkSaving.current.add(leadId);
 const { error: linkErr } = await supabase
 .from("leads")
 .update({ car_listing_id: carId, new_car_model_id: variantId, ...(before?.car_rebate ? { car_rebate: null } : {}), updated_at: new Date().toISOString() })
 .eq("id", leadId);
 linkSaving.current.delete(leadId);
 if (linkErr) {
 console.error("handleLinkCar:", linkErr);
 if (before) setLeads((p) => p.map((l) => (l.id === leadId ? { ...l, car_listing_id: before.car_listing_id, new_car_model_id: before.new_car_model_id, car_rebate: before.car_rebate ?? null, car_listings: before.car_listings } : l)));
 toast.error(t("carPicker.linkFailed"));
 return;
 }
 // A model card is priced by its variant (none picked yet = no re-work).
 const price = isModelCard(car) ? variant?.price : car?.selling_price;
 if (price) repriceLeadCheck(leadId, price);
 };

 // LEAD-VARIANT: the lead's car price changed (a variant picked, or another
 // car linked) after its loan check was done: re-work the same answers on the
 // new price, so the card, the panel and This week show the right DSR.
 const repriceLeadCheck = async (leadId, price) => {
 const ck = loanChecks.find((c) => c.lead_id === leadId && c.outcome && c.answers && Object.keys(c.answers).length);
 if (!ck || !(Number(price) > 0) || Number(ck.answers.price) === Number(price)) return;
 const { data, error } = await supabase.from("loan_checks").update(repriceCheck(ck.answers, price)).eq("id", ck.id).select("*").maybeSingle();
 if (error || !data) { console.error("repriceLeadCheck:", error); return; }
 setLoanChecks((p) => [data, ...p.filter((c) => c.id !== data.id)]);
 };

 // LEAD-VARIANT: the variant of a model card, picked in the side panel.
 const handleSetVariant = async (leadId, variantId, variant) => {
 const before = leads.find((l) => l.id === leadId);
 setVariantSaving(leadId);
 // A rebate belongs to one variant: a new variant starts with none.
 setLeads((p) => p.map((l) => (l.id === leadId ? { ...l, new_car_model_id: variantId, car_rebate: null } : l)));
 const { data, error } = await supabase.from("leads").update({ new_car_model_id: variantId, ...(before?.car_rebate ? { car_rebate: null } : {}), updated_at: new Date().toISOString() }).eq("id", leadId).select("id");
 setVariantSaving(null);
 if (error || !data?.length) {
 console.error("handleSetVariant:", error);
 setLeads((p) => p.map((l) => (l.id === leadId ? { ...l, new_car_model_id: before?.new_car_model_id ?? null, car_rebate: before?.car_rebate ?? null } : l)));
 toast.error(t("salesmanPremium.variant.saveFailed"));
 return;
 }
 if (variant?.price) repriceLeadCheck(leadId, variant.price);
 };

 // LEAD-REBATE: the rebate on this deal (side panel, under the variant). The
 // buyer's loan check works on price minus rebate; a finished check is
 // re-worked on the new figure.
 const handleSetRebate = async (leadId, rebate, price) => {
 const before = leads.find((l) => l.id === leadId);
 setRebateSaving(leadId);
 setLeads((p) => p.map((l) => (l.id === leadId ? { ...l, car_rebate: rebate } : l)));
 const { data, error } = await supabase.from("leads").update({ car_rebate: rebate, updated_at: new Date().toISOString() }).eq("id", leadId).select("id");
 setRebateSaving(null);
 if (error || !data?.length) {
 console.error("handleSetRebate:", error);
 setLeads((p) => p.map((l) => (l.id === leadId ? { ...l, car_rebate: before?.car_rebate ?? null } : l)));
 toast.error(t("salesmanPremium.variant.rebateSaveFailed"));
 return false;
 }
 if (price) repriceLeadCheck(leadId, netOfRebate(price, rebate));
 return true;
 };

 // SOLD-1 "Offer another car": a WhatsApp draft naming the sold car and the new
 // one (its real price + link), in the existing send window. A person sends it.
 const openOfferMessage = (lead, car) => {
 const sold = lead.car_listings;
 const msg = offerAnotherCarMessage({
 buyer: lead.buyer_name,
 seller: profile?.full_name,
 soldCar: sold ? [sold.year, sold.brand, sold.model].filter(Boolean).join(" ") : null,
 newCar: [car.year, car.brand, car.model, car.variant].filter(Boolean).join(" "),
 price: car.selling_price,
 link: car.slug ? `${SITE_URL}/showroom/${car.slug}?ref=${encodeURIComponent(profile?.slug || "")}` : null,
 lang: i18n.language?.startsWith("ms") ? "ms" : "en",
 });
 setWaModalMessage(msg);
 setWaModalLead({ ...lead, car_listing_id: car.id });
 };

 const handleLostReason = async (leadId, reason) => {
 const lead = leads.find((l) => l.id === leadId);
 const oldStage = lead?.stage?? null;
 const now = new Date().toISOString();
 setLostSavingId(leadId);
 const { error: lostErr } = await supabase
 .from("leads")
 .update({ stage: "lost", loss_reason: reason, updated_at: now })
 .eq("id", leadId);
 setLostSavingId(null);
 if (lostErr) {
 console.error("handleLostReason:", lostErr);
 toast.error(t("salesmanPremium.errors.markLost"));
 return;
 }
 const { error: lostActErr } = await supabase.from("lead_activities").insert({
 lead_id: leadId,
 activity_type: "stage_changed",
 from_stage: oldStage,
 to_stage: "lost",
 note: `Lost reason: ${reason}`,
 created_by: userId,
 dealer_id: leads.find((l) => l.id === leadId)?.dealer_id ?? getDealerIdFromProfile(profile),
 });
 if (lostActErr) console.error("handleLostReason activity:", lostActErr);
 setLeads((p) =>
 p.map((l) =>
 l.id === leadId
? { ...l, stage: "lost", loss_reason: reason, updated_at: now }
 : l,
 ),
 );
 setLostPromptId(null);
 };

 // notifications 

 const unreadCount = notifications.filter((n) =>!n.is_read).length;

 // Rows the panel reports as actually seen on screen (see NotificationPanel).
 // Batched: one write per scroll burst, not one per row.
 const markNotifsSeen = async (ids) => {
 const fresh = ids.filter((id) => notifications.some((n) => n.id === id && !n.is_read));
 if (!fresh.length) return;
 setNotifications((p) => p.map((n) => (fresh.includes(n.id)? { ...n, is_read: true } : n)));
 const { error } = await supabase
 .from("salesman_notifications")
 .update({ is_read: true })
 .in("id", fresh);
 // Put the dots back rather than leaving the badge lying about what is read.
 if (error) setNotifications((p) => p.map((n) => (fresh.includes(n.id)? { ...n, is_read: false } : n)));
 };

 // A notification is about something that lives on a page. ref_id per type is
 // verified in NOTIF_TARGETS (NotificationPanel.jsx); anything without a target
 // (broadcasts) never reaches here because the panel doesn't make it clickable.
 const openNotif = (n) => {
 setNotifOpen(false);
 switch (n.type) {
 case "chat_message":
 // ref_id IS the thread id, so the sheet opens without a lookup.
 setChatSheet({ threadId: n.ref_id, buyerName: n.title || t("salesmanPremium.common.buyer") });
 break;
 case "new_booking":
 case "booking_unconfirmed":
 switchTab("enquiries");
 setInboxSubTab("bookings");
 break;
 case "new_enquiry":
 switchTab("enquiries");
 setInboxSubTab("enquiries");
 break;
 // Open the tab the car is actually on — the list defaults to Available,
 // so a rejected car was invisible after tapping its own notification.
 case "listing_approved":
 switchTab("listings");
 setFilterStatus("available");
 break;
 case "new_question":
 case "new_review":
 case "like_first":
 case "like_digest":
 switchTab("feedback");
 break;
 case "listing_rejected":
 switchTab("listings");
 setFilterStatus("rejected");
 break;
 // SELLER-SOCIAL step 2 (zernio-seller sweep / zernio-webhook): a dropped login or a failed auto-post
 // opens Settings > Social media; "ready for TikTok" opens the live cars, where ··· has the post sheet.
 case "social_reconnect":
 case "social_post_failed":
 openSettings("socials");
 break;
 case "social_tiktok_ready":
 switchTab("listings");
 setFilterStatus("available");
 break;
 // BROKER-2: the dealer approved a sale / paid the commission: it lives in Analytics, in the
 // commission card's "Broker commission" row. A buyer from a dealer car on the page lands in Leads.
 case "broker_sale":
 case "broker_paid":
 loadBrokerRegs();
 switchTab("analytics");
 break;
 case "broker_lead":
 switchTab("leads");
 break;
 // SOCIAL-INBOX: a Facebook / Instagram message or comment. ref_id is the lead. SEEN-TICKS
 // (2026-12-25): open the chat itself, like a Drevo chat ping; the lead's panel only when the row
 // cannot be read. "social:<id>" is socialThreadId() in components/chat/social/useSocialThread.js
 // (not imported here, so the chat code stays out of the page's first download).
 case "social_lead":
 supabase.from("social_leads").select("id, handle").eq("lead_id", n.ref_id).order("last_at", { ascending: false }).limit(1)
 .then(({ data }) => {
 if (data?.length) setChatSheet({ threadId: `social:${data[0].id}`, buyerName: data[0].handle || t("salesmanPremium.common.buyer") });
 else { switchTab("leads"); setDrawerLeadId(n.ref_id); }
 }, () => { switchTab("leads"); setDrawerLeadId(n.ref_id); });
 break;
 // LOANCHECK-1 v2: ref_id is the lead. Open its panel, where the result is.
 case "loan_check_done":
 switchTab("leads");
 setDrawerLeadId(n.ref_id);
 break;
 // QUOTE-1: a buyer opened a quote link for the first time. ref_id = the quote.
 case "quote_opened":
 if (showQuote) switchTab("quote");
 break;
 // CRM-FLOW-1 #7: a follow-up date came due. ref_id = the lead.
 case "follow_up_due": {
 const fl = leads.find((l) => l.id === n.ref_id);
 switchTab("leads");
 if (fl) { setActiveLeadStage(fl.stage); triggerGlow([fl.id]); }
 setDrawerLeadId(n.ref_id);
 break;
 }
 // ref_id is the customer: open the Sold tab's Customers pill on that buyer.
 case "expiry_reminder":
 navigate(`/salesman-premium/customers?c=${n.ref_id}`);
 break;
 // FINDME-2: a buyer posted a car this seller matches. ref_id = the post.
 case "find_me_post":
 if (n.ref_id) navigate(`/find-me/${n.ref_id}`);
 break;
 default:
 break;
 }
 };

 const markAllNotifsRead = async () => {
 const ids = notifications.filter((n) =>!n.is_read).map((n) => n.id);
 if (!ids.length) return;
 await supabase
 .from("salesman_notifications")
 .update({ is_read: true })
 .in("id", ids);
 setNotifications((p) => p.map((n) => ({ ...n, is_read: true })));
 };

 // enquiry templates 

 const buildTemplate = (enq, key) => {
 const car = enq.car_listings;
 const carName = car? `${car.brand} ${car.model}` : "kereta tu";
 const name = enq.buyer_name || "kawan";
 const templates = {
 chat: `Hi ${name}! Saya tengok you ada enquiry pasal ${carName}. Boleh kita chat sekejap? Saya ada details lagi yang boleh share `,
 test_drive: `Hi ${name}! Best tak kalau you cuba drive sendiri ${carName} tu dulu? Test drive free je — bila you free? `,
 budget: `Hi ${name}! Thanks for your interest in ${carName}. Boleh tahu budget range you macam mana? Saya try cari yang paling sesuai untuk you `,
 deposit: `Hi ${name}! Just to update, ada beberapa orang interested dalam ${carName} ni. Kalau nak reserve, boleh deposit kecik dulu — kereta terus hold untuk you `,
 };
 return templates[key] || "";
 };

 const fireTemplate = (enq, key) => {
 const msg = buildTemplate(enq, key);
 navigator.clipboard.writeText(msg).catch(() => {});
 const phone = (enq.buyer_phone || "").replace(/\D/g, "");
 if (phone) {
 window.open(
 `https://wa.me/${phone.startsWith("6")? phone : "6" + phone}?text=${encodeURIComponent(msg)}`,
 "_blank",
 "noopener,noreferrer",
 );
 }
 setOpenTemplateId(null);
 };

 // appointment status

 const updateApptStatus = async (apptId, status) => {
 const { error } = await supabase.from("appointments").update({ status }).eq("id", apptId);
 if (error) { console.error("updateApptStatus:", error); toast.error(t("salesmanPremium.errors.updateBooking")); return false; }
 setAppointments((p) =>
 p.map((a) => (a.id === apptId? { ...a, status } : a)),
 );
 return true;
 };

 // ── booking lifecycle (ported from SalesmanLite) ───────────────────────────

 const scheduleAptReminder = async (apt) => {
 if (!apt.appointment_date) return;
 const remindAt = new Date(new Date(apt.appointment_date).getTime() - 60 * 60 * 1000).toISOString();
 const { error } = await supabase.from("appointments").update({ remind_at: remindAt, remind_sent: false }).eq("id", apt.id);
 if (error) { console.error("scheduleAptReminder:", error); return; }
 setAppointments((p) => p.map((a) => a.id === apt.id? { ...a, remind_at: remindAt, remind_sent: false } : a));
 };

 // Turn a booking into a pipeline lead. Prefers the lead the booking is already
 // tied to; a bare phone match can return the wrong buyer (a reused number) or a
 // stale "won" sibling, so an ambiguous match falls through to a fresh lead.
 const autoUpsertLeadFromAppt = async (apt) => {
 const phone = normalizePhone(apt.buyer_phone);
 let existing = null;
 if (apt.lead_id) {
 const { data: linked } = await supabase
 .from("leads").select("id, stage, car_listing_id").eq("id", apt.lead_id).maybeSingle();
 if (linked) existing = linked;
 }
 if (!existing) {
 if (!phone) return;
 const { data: existingRows, error: lookErr } = await supabase
 .from("leads").select("id, stage, buyer_name, car_listing_id").eq("salesman_id", userId).eq("phone", phone)
 .order("created_at", { ascending: false });
 if (lookErr) console.error("autoUpsertLeadFromAppt lookup:", lookErr);
 const nameKey = (apt.buyer_name || "").trim().toLowerCase();
 existing =
 (nameKey && existingRows?.find((r) => (r.buyer_name || "").trim().toLowerCase() === nameKey)) ||
 (existingRows?.length === 1? existingRows[0] : null) ||
 null;
 if (existing && !apt.lead_id) {
 await supabase.from("appointments").update({ lead_id: existing.id }).eq("id", apt.id);
 setAppointments((p) => p.map((a) => a.id === apt.id? { ...a, lead_id: existing.id } : a));
 }
 }
 const viewIdx = LEAD_STAGES.indexOf("viewing_booked");
 if (existing) {
 const curIdx = LEAD_STAGES.indexOf(existing.stage);
      // A booking always comes from one listing, so a lead adopted by a booking
      // should carry that car. Fill-when-blank only: a lead that already names a
      // car keeps it, so re-booking never silently repoints an existing deal.
      const attachCar = !existing.car_listing_id && apt.car_listing_id ? apt.car_listing_id : null;
 // Advance a lead sitting behind the booking stage. ALSO revive a lost lead
 // — the buyer just booked a fresh viewing. A won lead is left alone.
 const revive = existing.stage === "lost" || existing.stage === "closed_lost";
 if (curIdx < viewIdx || revive) {
 const { error: updErr } = await supabase.from("leads")
 .update({ stage: "viewing_booked", updated_at: new Date().toISOString(), ...(attachCar ? { car_listing_id: attachCar } : {}) })
 .eq("id", existing.id);
 if (updErr) { console.error("autoUpsertLeadFromAppt advance:", updErr); toast.error(t("salesmanPremium.errors.moveLead")); return; }
 setLeads((p) => p.some((l) => l.id === existing.id)
 ? p.map((l) => l.id === existing.id ? { ...l, stage: "viewing_booked", ...(attachCar ? { car_listing_id: attachCar } : {}) } : l)
 : p);
        // Re-read with the join so the newly attached car actually renders.
        if (attachCar) await hydrateLeadInto(setLeads, existing.id, LEAD_SELECT);
 // A revived/terminal lead may be filtered out of local state — refetch.
 if (!leads.some((l) => l.id === existing.id)) {
 const { data: full } = await supabase.from("leads")
 .select(LEAD_SELECT)
 .eq("id", existing.id).single();
 if (full) setLeads((p) => p.some((l) => l.id === full.id)? p.map((l) => l.id === full.id? full : l) : [full, ...p]);
 }
 toast.success(t("salesmanPremium.bookings.movedToViewing"));
 }
 } else {
 const { data: newLead, error: insErr } = await supabase.from("leads").insert({
 salesman_id: userId, dealer_id: getDealerIdFromProfile(profile),
 buyer_name: apt.buyer_name || "Unknown", phone,
 car_listing_id: apt.car_listing_id || null,
 stage: "viewing_booked", lead_source: "manual", is_deleted: false,
 }).select(LEAD_SELECT).single();
 if (insErr) { console.error("autoUpsertLeadFromAppt insert:", insErr); toast.error(t("salesmanPremium.errors.createLead")); return; }
 if (newLead) {
 setLeads((p) => p.some((l) => l.id === newLead.id)? p.map((l) => l.id === newLead.id? newLead : l) : [newLead, ...p]);
 toast.success(t("salesmanPremium.bookings.addedAtViewing"));
 if (!apt.lead_id) {
 await supabase.from("appointments").update({ lead_id: newLead.id }).eq("id", apt.id);
 setAppointments((p) => p.map((a) => a.id === apt.id? { ...a, lead_id: newLead.id } : a));
 }
 }
 }
 };

 const buildConfirmBookingMsg = (apt) => {
 const car = apt.car_listings;
 const carName = car? [car.year, car.brand, car.model, car.variant].filter(Boolean).join(" ") : "the car";
 const aptDate = apt.appointment_date? new Date(apt.appointment_date) : null;
 const dateStr = aptDate? aptDate.toLocaleDateString("en-MY", { weekday: "long", day: "numeric", month: "long" }) : "";
 const timeStr = aptDate? aptDate.toLocaleTimeString("en-MY", { hour: "2-digit", minute: "2-digit" }) : "";
 const when = dateStr? ` on ${dateStr}${timeStr? ` at ${timeStr}` : ""}` : "";
 return `Hi ${apt.buyer_name || ""}! Your viewing for the ${carName} is confirmed${when}. See you then! Let me know if anything changes.`;
 };

 const openConfirmBookingModal = (apt) => {
 setConfirmBookingMsg(buildConfirmBookingMsg(apt));
 setConfirmBookingApt(apt);
 setReschedulingAptId(null);
 setCancelConfirmId(null);
 setReminderPickerAptId(null);
 };

 // Persist the confirm + lead advance FIRST, then hand off to WhatsApp.
 // WhatsApp-first backgrounds the page on mobile before the writes fire, which
 // left confirmed bookings out of the Booked pipeline stage.
 const sendConfirmBooking = async () => {
 const apt = confirmBookingApt;
 if (!apt ||!apt.buyer_phone) return;
 const phone = apt.buyer_phone.replace(/\D/g, "");
 const waPhone = phone.startsWith("6")? phone : "6" + phone;
 const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(confirmBookingMsg)}`;
 setConfirmBookingApt(null);
 setConfirmBookingMsg("");
 await updateApptStatus(apt.id, "confirmed");
 await autoUpsertLeadFromAppt(apt);
 scheduleAptReminder(apt);
 toast.success(t("salesmanPremium.bookings.confirmed"));
 openWhatsApp(waUrl);
 };

 // Confirm + advance without messaging, for when the buyer was already reached
 // another way.
 const moveConfirmBookingToPipeline = async () => {
 const apt = confirmBookingApt;
 if (!apt) return;
 setConfirmBookingApt(null);
 setConfirmBookingMsg("");
 await updateApptStatus(apt.id, "confirmed");
 await autoUpsertLeadFromAppt(apt);
 scheduleAptReminder(apt);
 toast.success(t("salesmanPremium.bookings.confirmed"));
 };

 // Default seller-booking slot: tomorrow 11:00, formatted for datetime-local.
 const defaultBookingSlot = () => {
 const d = new Date();
 d.setDate(d.getDate() + 1);
 d.setHours(11, 0, 0, 0);
 const pad = (n) => String(n).padStart(2, "0");
 return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
 };

 const confirmSellerBooking = async () => {
 const lead = sellerBookingLead;
 if (!lead ||!sellerBookingDate) return;
 const dt = new Date(sellerBookingDate);
 if (isNaN(dt.getTime())) { toast.error(t("salesmanPremium.errors.pickDate")); return; }
 if (!(await canBookCar(supabase, lead.car_listing_id))) { toast.error(t("salesmanPremium.errors.carSoldNoBooking")); return; }
    setSellerBookingSaving(true);
 await updateLeadStage(lead.id, "viewing_booked");
 const remindAt = new Date(dt.getTime() - 60 * 60 * 1000).toISOString();
 const { data: apptRow, error: apptErr } = await supabase
 .from("appointments")
 .insert({
 salesman_id: userId,
 dealer_id: lead.dealer_id ?? getDealerIdFromProfile(profile),
 lead_id: lead.id,
 car_listing_id: lead.car_listing_id?? null,
 buyer_name: lead.buyer_name?? null,
 buyer_phone: lead.phone?? null,
 appointment_date: dt.toISOString(),
 booking_type: "viewing",
 status: "confirmed",
 remind_at: remindAt,
 remind_sent: false,
 })
 .select("id, lead_id, buyer_name, buyer_phone, appointment_date, status, notes, car_listing_id, created_at, remind_at, remind_sent, duration_minutes, car_listings(id, brand, model, year, variant, selling_price, images, vin_number, plate_number, mileage, transmission, slug)")
 .single();
 setSellerBookingSaving(false);
 if (apptErr) { console.error("confirmSellerBooking:", apptErr); toast.error(t("salesmanPremium.errors.createBooking")); return; }
 if (apptRow) setAppointments((p) => p.find((a) => a.id === apptRow.id)? p : [apptRow, ...p]);
 setSellerBookingLead(null);
 setSellerBookingDate("");
 toast.success(t("salesmanPremium.bookings.confirmedFor", { when: `${dt.toLocaleDateString(dateLocale, { weekday: "short", day: "numeric", month: "short" })} ${dt.toLocaleTimeString(dateLocale, { hour: "2-digit", minute: "2-digit" })}` }));
 };

 const autoCreateLeadFromEnq = async (enq) => {
 const phone = normalizePhone(enq.buyer_phone);
 if (!phone) return;
 const { data: existingRows } = await supabase
 .from("leads").select("id").eq("salesman_id", userId).eq("phone", phone).limit(1);
 if (!existingRows ||!existingRows.length) {
 const { data: newLead } = await supabase.from("leads").insert({
 salesman_id: userId, dealer_id: getDealerIdFromProfile(profile),
 buyer_name: enq.buyer_name || "Unknown", phone,
 notes: enq.buyer_message || null, car_listing_id: enq.listing_id || null,
 stage: "new", lead_source: "enquiry", is_deleted: false,
 }).select(LEAD_SELECT).single();
 if (newLead) { setLeads((p) => [newLead, ...p]); toast.success(t("salesmanPremium.bookings.addedToPipeline")); }
 }
 };

 // ── won flow ───────────────────────────────────────────────────────────────

 const refreshCommissionData = async () => {
 if (!userId) return;
 const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
 const { data } = await supabase
 .from("car_listings")
 .select("commission_amount, selling_price, sold_at")
 // Linked: the dealer owns the cars, so "mine" is what I closed (assigned_to).
 .eq(isLinked ? "assigned_to" : "dealer_id", userId)
 .eq("status", "sold")
 .gte("sold_at", monthStart);
 const rows = data || [];
 setCommissionData({
 total: rows.reduce((s, l) => s + (Number(l.commission_amount) || 0), 0),
 revenue: rows.reduce((s, l) => s + (Number(l.selling_price) || 0), 0),
 count: rows.length,
 });
 };

 // Marking a lead won is the single source of truth for a closed deal — the DB
 // trigger auto_create_customer_on_won fans it out (car → sold, customer row,
 // handover checklist). The car flip is ALSO written here so the UI reflects it
 // without waiting for a refetch; the trigger remains the real persistence.
 const handleMarkWon = async () => {
 if (!wonPrompt) return;
 const { lead } = wonPrompt;
 const leadId = lead.id;
 const dealerId = lead.dealer_id ?? getDealerIdFromProfile(profile);
 const now = new Date().toISOString();
 setWonSaving(true);

 // LINKED-PREMIUM: a salesman under a dealer closes at an AGREED price through
 // close_deal_at_price, which files a dealer approval when the discount is over the
 // dealer's limit (same as the old dealer panel's "Agreed price" sheet). A solo seller
 // keeps the one-tap win.
 const agreed = Number(wonPrompt.price) || null;
 if (isLinked && (!agreed || agreed <= 0)) {
 toast.error(t("salesmanPremium.linked.enterAgreedPrice"));
 setWonSaving(false);
 return;
 }
 const plainWon = () => supabase
 .from("leads")
 .update({ stage: "won", updated_at: now, ...(wonPrompt.variantId ? { new_car_model_id: wonPrompt.variantId } : {}) })
 .eq("id", leadId)
 .select("stage, won_requested_at");
 const writeWon = !isLinked ? plainWon : async () => {
 if (wonPrompt.variantId) await supabase.from("leads").update({ new_car_model_id: wonPrompt.variantId }).eq("id", leadId);
 const { data: res, error } = await supabase.rpc("close_deal_at_price", { p_lead: leadId, p_agreed: agreed });
 if (error && error.code === "PGRST202") return plainWon(); // function not on this database yet
 if (!error && res?.status === "pending") return { error: null, pending: true };
 return { error };
 };
 let won = await writeWon();
 let leadErr = won.error;
 // A busy DB cancels the statement (57014) and the seller saw "failed" after
 // ~17s, then the same tap worked (2026-11-02). Setting won twice is harmless
 // (the won trigger is idempotent), so retry once before giving up.
 if (leadErr && (leadErr.code === "57014" || /timeout/i.test(leadErr.message || ""))) {
 won = await writeWon();
 leadErr = won.error;
 }
 if (leadErr) {
 console.error("handleMarkWon lead:", leadErr);
 const m = String(leadErr.message || "");
 toast.error(m.includes("car_already_won") ? "This car is already sold to another buyer."

 : m.includes("forbidden") ? "This lead is not yours to close."
 : t("salesmanPremium.errors.markWon"));
 setWonSaving(false);
 return;
 }
 // BROKER-4: a buyer on a dealer's car. The database keeps the lead where it was and asks the
 // dealer to approve the Won; the lead moves to Won when they do (migration 20261117b).
 const back = Array.isArray(won.data) ? won.data[0] : null;
 if (back && back.stage !== "won" && back.stage !== "closed_won" && back.won_requested_at) {
 setLeads((p) => p.map((l) => l.id === leadId ? { ...l, won_requested_at: back.won_requested_at } : l));
 toast.success(t("salesmanPremium.linked.sentToDealerWon", { dealer: wonDealerSale?.reg?.dealer_name || t("salesmanPremium.linked.theDealer") }));
 setWonSaving(false);
 setWonPrompt(null);
 return;
 }
 if (won.pending) {
 // Over the dealer's discount limit: nothing is sold until the dealer approves.
 toast.success(t("salesmanPremium.linked.sentToDealerPrice"));
 setWonSaving(false);
 setWonPrompt(null);
 return;
 }

 const { error: actErr } = await supabase.from("lead_activities").insert({
 lead_id: leadId,
 activity_type: "stage_changed",
 from_stage: lead.stage,
 to_stage: "won",
 created_by: userId,
 dealer_id: dealerId,
 });
 if (actErr) console.error("handleMarkWon activity:", actErr);

 // A new-car card is the model's display card, not a car that sells: the DB
 // trigger has already moved the lead onto a sold unit (new_car_unit_on_won),
 // so the card itself is never marked sold here.
 const isNewCarCard = !!myListings.find((c) => c.id === lead.car_listing_id)?.new_car_model_id;
 if (lead.car_listing_id && !isNewCarCard) {
 // The won trigger (auto_create_customer_on_won) has already marked the car sold
 // inside the lead update above; this only mirrors it on screen. It used to write
 // the car a second time from here, a second place doing the trigger's job.
 // Mark sold in place rather than filtering the row out — sold counts read
 // myListings for status 'sold' + sold_at this month.
 setMyListings((p) => p.map((c) => c.id === lead.car_listing_id? { ...c, status: "sold", sold_at: now } : c));
 await refreshCommissionData();
 }

 setLeads((p) => p.map((l) => l.id === leadId? { ...l, stage: "won", updated_at: now } : l));
 setWonSaving(false);
 setWonPrompt(null);

 // BROKER-2: a Won on a buyer registered on a dealer's car files a sale claim in the database; nothing
 // is owed until the dealer approves it. Say so, and pull the registration state forward.
 if (wonDealerSale) {
 toast.success(t("salesmanPremium.linked.sentToDealerCommission", { dealer: wonDealerSale.reg.dealer_name }));
 loadBrokerRegs();
 }

 // The DB trigger auto_create_customer_on_won has already fanned this out by
 // the time the update returns — customer row + 8-step checklist both exist.
 // Pull the shared state forward so Handover and Customers show it now rather
 // than on the next full page load.
 handover.addWonDeal({
 id: leadId,
 dealer_id: dealerId,
 buyer_name: lead.buyer_name,
 phone: lead.phone,
 car_listing_id: lead.car_listing_id || null,
 salesman_id: lead.salesman_id || userId,
 assigned_to: lead.assigned_to || null,
 updated_at: now,
 car_listings: lead.car_listings || null,
 });
 handover.refresh();
 refreshCustomers();
 // Analytics reads its own sold/commission state; without this it stays at
 // 0 sold / RM 0 while the Dashboard already shows the win.
 refreshSales();

 const car = lead.car_listings;
 const carLabel = car? [car.year, car.brand, car.model].filter(Boolean).join(" ") : null;
 const buyerLabel = lead.buyer_name || t("salesmanPremium.won.theBuyer");
 toast.success(carLabel? t("salesmanPremium.won.toastCar", { car: carLabel }) : t("salesmanPremium.won.toast"), {
 description: t("salesmanPremium.won.toastDesc", { buyer: buyerLabel }),
 action: { label: t("salesmanPremium.won.openHandover"), onClick: () => openHandoverFor(leadId, "leads") },
 duration: 8000,
 });
 };

 const handleAddLead = async () => {
 setAddLeadSaving(true);
 // Phone is normalized to the canonical 60… form the DB stores. A raw
 // number here never matches when the same buyer later books a viewing,
 // which silently created a second lead for the same person.
 const { data, error: addErr } = await supabase
 .from("leads")
 .insert({
 dealer_id: getDealerIdFromProfile(profile),
 salesman_id: userId,
 assigned_to: userId,
 buyer_name: addLeadForm.buyer_name,
 phone: normalizePhone(addLeadForm.phone) || addLeadForm.phone,
 notes: addLeadForm.notes,
 car_listing_id: addLeadForm.car_listing_id || null,
 stage: "new",
 lead_source: "manual",
 is_deleted: false,
 loss_reason: null,
 buyer_state: addLeadForm.buyer_state || null,
 })
 .select(LEAD_SELECT)
 .single();
 if (addErr) { console.error("handleAddLead:", addErr); toast.error(t("salesmanPremium.errors.addLead")); }
 if (data) setLeads((p) => [data, ...p]);
 setAddLeadSaving(false);
 setShowAddLead(false);
 setAddLeadForm({
 buyer_name: "",
 phone: "",
 notes: "",
 car_listing_id: "",
 stage: "new",
 buyer_state: "",
 });
 };

 const handleMerge = async () => {
 if (!mergeCode.trim()) return;
 setMergeStatus("pending");
 setMergeMsg("");

 // redeem_invite is a SECURITY DEFINER RPC that looks up the SINGLE row by
 // exact code (unused + unexpired) and returns only dealer_id — a pre-check for
 // clean UX. It replaces a direct select on dealer_invites, whose public policy
 // used to leak every pending invite (code/email/name) platform-wide (F3).
 const { data: redeemData } = await supabase.rpc("redeem_invite", {
 p_code: mergeCode.trim().toUpperCase(),
 });
 const invite = Array.isArray(redeemData) ? redeemData[0] : redeemData;

 if (!invite || !invite.dealer_id) {
 setMergeStatus("error");
 setMergeMsg(t("salesmanPremium.merge.invalid"));
 return;
 }

 // use_dealer_invite does the whole merge server-side in one atomic
 // SECURITY DEFINER call: links profiles.dealer_id (+ plan), re-tenants the
 // salesman's own leads + listings, and marks the invite used. The tenant move
 // is otherwise blocked by the escalation trigger, so this must not be a
 // client-side profiles/leads/car_listings write.
 const { error: mergeErr } = await supabase.rpc("use_dealer_invite", {
 invite_code: mergeCode.trim().toUpperCase(),
 });
 if (mergeErr) {
 setMergeStatus("error");
 setMergeMsg(t("salesmanPremium.merge.invalid"));
 return;
 }

 setMergeStatus("success");
 setMergeMsg(t("salesmanPremium.merge.success"));
 setTimeout(() => navigate("/salesman"), 2500);
 };


 // Share button on the listing photo: the phone's share sheet (WhatsApp,
 // Telegram, Facebook...) with the tracked link. ?ref= credits the rep
 // (resolve_lead_salesman rule 2); ?src=share files the visit under "Shared
 // link" (refTracking.js). Desktop has no share sheet, so it copies instead.
 const handleListingShare = async (car) => {
 const url = `${SITE_URL}/showroom/${car.slug}?ref=${encodeURIComponent(profile?.slug || "")}&src=share`;
 const title = [car.year, car.brand, car.model, car.variant].filter(Boolean).join(" ");
 if (navigator.share) {
 try { await navigator.share({ title, url }); } catch { /* closed the sheet */ }
 return;
 }
 try {
 await navigator.clipboard.writeText(url);
 toast.success(t("salesmanPremium.lst.linkCopied"));
 } catch { showCopyText(t("salesmanPremium.lst.copyLinkTitle"), url); }
 };

 const handleListingCopy = (car, type) => {
 const link = `${SITE_URL}/showroom/${car.slug}?ref=${profile?.slug || ""}`;
 // "wa" = the same full caption Lite copies (copyListingCaption: buildCopyText
 // for used/recon, the BM price-list caption for a new-car card), with the
 // rep's referral link appended. Premium once hand-rolled a six-line version.
 if (type === "wa") copyListingCaption(car, link).catch(() => {});
 else navigator.clipboard.writeText(link);
 setListingCopied((prev) => ({ ...prev, [car.id]: type }));
 setTimeout(
 () => setListingCopied((prev) => ({ ...prev, [car.id]: null })),
 1500,
 );
 };

 // Listing cards and the car pop-up: the seller's own cars use carStatsMap. Dealer stock, and every
 // car of a salesman under a dealer, show only what came through this seller's link (30 days,
 // utils/carTraffic.js). `ready` keeps a card blank until that read answers.
 const linkStats = useSlugCarStats(profile?.slug, isLinked || dealerStockCars.length > 0);
 const linkIds = isLinked ? myListings.map((c) => c.id) : dealerStockCars.map((c) => c.id);
 const cardStats = { ...carStatsMap };
 for (const id of linkIds) {
 cardStats[id] = linkStats
 ? { ...carStatsMap[id], views: 0, enquiries: 0, ...linkStats[id], ready: true }
 : { ...carStatsMap[id], ready: false };
 }

 // COACH-1: each car's ONE next step + the dashboard's silent car. Rules live in
 // src/utils/carCoach.js (shared with Lite); the inputs are already loaded:
 // traffic (carStatsMap), unanswered questions + saves (useSellerFeedback).
 const coachExtra = (car) => ({
 unanswered: feedback.threads.filter((q) => q.listing_id === car.id && !q.answered).length,
 likes: Number(feedback.likes.find((l) => l.listing_id === car.id)?.likes) || 0,
 });
 const coachFor = (car) => (trafficReady ? carNextStep(car, carStatsMap[car.id], coachExtra(car)) : null);
 const silentPick = trafficReady ? pickSilentCar(myListings, carStatsMap, coachExtra) : null;
 const startShareTour = (car) => {
 setFilterStatus("available");
 setShareTourCar(car.id);
 setActiveTab("listings");
 };
 const onCoach = (action, car) => {
 if (action === "answer") setActiveTab("feedback");
 else if (action === "edit") setEditListing(car);
 else if (action === "share") handleListingShare(car);
 else if (action === "tour") startShareTour(car);
 };

 const updateListingStatus = async (car, newStatus, { direct = false } = {}) => {
 setStatusMenuCarId(null);
 // SOLD-1: a status-only "sold" left the sale with no customer, handover or
 // renewals. Ask who bought it; only "Sold elsewhere" comes back with direct.
 if (newStatus === "sold" && !direct && car.status !== "sold") { setSoldPickCar(car); return; }
 // A private draft saved with fewer photos (CarForm) needs the full count before buyers see it.
 const photosShort = photosShortToPublish(car, newStatus);
 if (photosShort) { toast.error(t("privateCars.needPhotos", { count: photosShort })); return; }
 // LINKED-PREMIUM: the dealer owns the car. A salesman sells it through a won lead
 // (above); every other status, and "Sold elsewhere", is the dealer's call. The
 // write would silently change nothing (update_listing_status checks the owner).
 if (isLinked) {
 toast.error(t("salesmanPremium.linked.onlyDealerStatus"));
 return;
 }
 const prevStatus = car.status;
 const prevSoldAt = car.sold_at ?? null;
 // Optimistically stamp sold_at so commission/goal figures pick the deal up
 // immediately — the DB trigger backfills the authoritative value.
 const optimisticSoldAt = newStatus === "sold" ? (prevSoldAt || new Date().toISOString()) : prevSoldAt;
 // Publishing a private car goes to review first (PRIVATE-1), like a new car.
 const shownStatus = statusAfterWrite(car, newStatus);
 setMyListings((p) => p.map((c) => c.id === car.id ? { ...c, status: shownStatus, sold_at: optimisticSoldAt } : c));
 // RPC avoids a PostgREST bug with GENERATED ALWAYS columns (gross_profit).
 const { error: statusErr } = await supabase.rpc("update_listing_status", {
 p_listing_id: car.id,
 p_status: newStatus,
 p_dealer_id: userId,
 });
 if (statusErr) {
 console.error("updateListingStatus:", statusErr);
 setMyListings((p) => p.map((c) => c.id === car.id ? { ...c, status: prevStatus, sold_at: prevSoldAt } : c));
 if (isWonDealBlock(statusErr)) {
 // Reversing a sale also removes its customer + handover rows, so every
 // post-sale surface refetches, same as the won path in handleMarkWon.
 offerUndoSale(car.id, () => {
 setMyListings(relistCar(car.id));
 setLeads(reopenWonLeads(car.id));
 handover.refresh();
 refreshCustomers();
 refreshCommissionData();
 refreshSales();
 });
 } else if (isPrivateLimitError(statusErr)) {
 toast.error(t("privateCars.limit", { n: PRIVATE_CAR_LIMIT }));
 } else {
 toast.error(t("salesmanPremium.errors.updateStatus"));
 }
 return;
 }
 if (shownStatus === "pending_approval") toast.success(t("privateCars.sentForReview"));
 refreshCommissionData();
 // Analytics/Performance keeps its OWN sold+commission state (refreshSales).
 // Without this the Dashboard moved and Performance sat at 0 sold / RM 0
 // until a full page reload — the same split brain handleMarkWon already
 // fixes for the won-lead path. Any new path that sells a car must call both.
 refreshSales();
 };

 // "Delete" ARCHIVES the car (status='archived'), it never hard-deletes it.
 // A real DELETE unlinks the car from every lead, chat and view (33 tables,
 // each with its own triggers), took up to 5s on a good day and passed the 8s
 // limit on a slow one (2026-10-18). It also stripped the car off the buyer's
 // chat. Archived cars are hidden from this panel, the marketplace view and
 // the listing cap, and the history stays linked. One request per car at a time.
 const [deletingId, setDeletingId] = useState(null);
 const handleDeleteListing = async (carId) => {
 if (deletingId) return;
 // LINKED-PREMIUM: "Delete" on a dealer car only takes it off MY listings.
 if (isLinked) {
 const car = myListings.find((c) => c.id === carId);
 if (car?.assigned_to === userId) { toast.error(t("salesmanPremium.linked.assignedToYou")); return; }
 setDeletingId(carId);
 const { data: gone, error: unErr } = await supabase.from("salesman_listings").delete()
 .eq("salesman_id", userId).eq("listing_id", carId).select("listing_id");
 setDeletingId(null);
 if (unErr || !gone?.length) { toast.error(t("salesmanPremium.linked.removeFailed")); return; }
 setMyListings((p) => p.filter((c) => c.id !== carId));
 toast.success(t("salesmanPremium.linked.removed"));
 return;
 }
 setDeletingId(carId);
 // .select() returns the rows actually changed. RLS turns a refused update
 // into "0 rows, no error", and the car then came back on the next load
 // after the screen had said Deleted.
 const { data: archived, error } = await supabase
 .from("car_listings")
 .update({ status: "archived" })
 .eq("id", carId)
 .eq("dealer_id", userId)
 .select("id");
 setDeletingId(null);
 if (!error && !archived?.length) {
 toast.error(t("salesmanPremium.errors.deleteListing"));
 return;
 }
 if (error) {
 console.error("handleDeleteListing:", error);
 if (isWonDealBlock(error)) {
 // Same way out as the status menu: a car with a won deal stays sold.
 offerUndoSale(carId, () => {
 setMyListings(relistCar(carId));
 setLeads(reopenWonLeads(carId));
 handover.refresh();
 refreshCustomers();
 refreshCommissionData();
 refreshSales();
 });
 } else {
 toast.error(t(error.code === "57014" ? "salesmanPremium.errors.deleteListingBusy" : "salesmanPremium.errors.deleteListing"));
 }
 return;
 }
 // Update the device copy too: the panel paints from it before the database
 // answers, so a stale copy put the deleted car back on every open.
 setMyListings((p) => {
 const next = p.filter((c) => c.id !== carId);
 writeCache(`${PANEL_CACHE_KEY}_listings_${userId}`, next);
 return next;
 });
 setConfirmDeleteId(null);
 toast.success(t("salesmanPremium.listings.deleted"));
 };

 const AI_CAPTION_PLATFORMS = ["whatsapp", "tiktok", "instagram", "facebook", "general"];

 const checkQuota = async (feature) => {
 try {
 const { data } = await supabase.rpc("salesman_ai_quota_ok", { p_feature: feature });
 return data!== false;
 } catch { return true; }
 };

 const logAiUsage = async (feature) => {
 // Single atomic increment server-side (keyed on auth.uid() + CURRENT_DATE).
 // The previous direct upsert targeted a non-existent `usage_date` column and
 // called a missing RPC, so usage never recorded → quota was never enforced.
 await supabase.rpc("increment_ai_usage", { p_feature: feature }).then(null, () => {});
 };

 const generateAiCaptions = async (car, platform = captionPlatform) => {
 if (!isPremium) return;
 setAiCaptionCar(car);
 setCaptionPlatform(platform);
 setCaptionCopied(false);
 const cacheKey = `${car.id}_${platform}`;
 if (aiCaptions[cacheKey]) return;
 const quotaOk = await checkQuota("caption");
 if (!quotaOk) { setCaptionQuotaOk(false); return; }
 setCaptionQuotaOk(true);
 setAiCaptionLoading(true);
 // Every field the human-written copy uses, not the four this used to send.
 // buildListingFacts omits blanks on purpose — see the note on it in CarForm.
 const facts = buildListingFacts(car);
 const prompt = [
 `You are a Malaysian used car salesman writing a social media caption in Bahasa Malaysia with some English.`,
 `Tone: casual, excited, trustworthy. Platform: ${platform}.`,
 ``,
 `LISTING FACTS`,
 facts || `Car: ${[car.year, car.brand, car.model].filter(Boolean).join(" ")}`,
 ``,
 `Write one punchy caption with relevant emojis and a WhatsApp CTA. Max 150 words.`,
 `Use ONLY the facts above. Do not invent or estimate a price, discount, deposit,`,
 `monthly instalment, interest rate, trade-in value or loan approval, and do not`,
 `state a spec that is not listed. Anything absent is simply left out.`,
 ].join("\n");
 try {
 const text = await callClaude(prompt, "You write viral Malaysian car sales captions. Reply with the caption text only, no labels. Never state a number or spec that was not given to you.");
 setAiCaptions((p) => ({ ...p, [cacheKey]: text }));
 await supabase.from("ai_caption_logs").insert({ salesman_id: userId, car_id: car.id, platform, caption: text }).then(null, () => {});
 await logAiUsage("caption");
 } catch {
 setAiCaptions((p) => ({ ...p, [cacheKey]: t("salesmanPremium.ai.captionFailed") }));
 } finally {
 setAiCaptionLoading(false);
 }
 };

 const generateAiWaReply = async (lead) => {
 if (!isPremium) return;
 const quotaOk = await checkQuota("wa_reply");
 if (!quotaOk) return;
 setWaReplyLoading((p) => ({ ...p, [lead.id]: true }));
 const car = lead.car_listings;
 const carName = car? `${car.brand} ${car.model}` : "the car";
 const prompt = `You are a Malaysian used car salesman. A buyer named ${lead.buyer_name || "kawan"} enquired about ${carName}. Their stage is ${lead.stage || "new"}. Last note: ${redactForAI(lead.notes) || "no notes"}. AI score: ${leadScores[lead.id]?.score || "unknown"}. Write a short, friendly WhatsApp reply in casual Bahasa Malaysia + English mix. Max 3 sentences. Include the car name. End with a soft next step.`;
 try {
 const text = await callClaude(prompt, "You are a friendly Malaysian car salesman. Reply with the WhatsApp message text only.");
 setAiWaReplies((p) => ({ ...p, [lead.id]: text }));
 await supabase.from("ai_wa_reply_logs").insert({ salesman_id: userId, lead_id: lead.id, reply: text }).then(null, () => {});
 await logAiUsage("wa_reply");
 } catch {
 setAiWaReplies((p) => ({ ...p, [lead.id]: t("salesmanPremium.ai.replyFailed") }));
 } finally {
 setWaReplyLoading((p) => ({ ...p, [lead.id]: false }));
 }
 };

 const rescoreLead = async (lead) => {
 if (!isPremium) return;
 const quotaOk = await checkQuota("rescore");
 if (!quotaOk) return;
 setLeadScores((p) => ({ ...p, [lead.id]: { ...p[lead.id], loading: true } }));
 const daysOld = lead.created_at? Math.floor((Date.now() - new Date(lead.created_at)) / 86400000) : 0;
 const lastActivity = lead.updated_at? Math.floor((Date.now() - new Date(lead.updated_at)) / 86400000) : daysOld;
 const prompt = `Score this car sales lead. Respond ONLY with JSON:\n{"score":"hot"|"warm"|"cold","reason":"string max 15 words"}\nLead data:\n- Stage: ${lead.stage}\n- Days since created: ${daysOld}\n- Follow-up set: ${lead.follow_up_at? "yes" : "no"}\n- Last activity: ${lastActivity} days ago\n- Enquiry message: ${redactForAI(lead.notes) || "none"}\n- Employment: ${lead.employment_type || "unknown"}\n- Income bracket: ${lead.income_bracket || "unknown"}\nHot = likely to buy within 2 weeks. Warm = interested but needs nurturing. Cold = low engagement or stale.`;
 try {
 const raw = await callClaude(prompt, "You are a lead scoring AI. Respond with JSON only, no markdown.");
 const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
 const now = new Date().toISOString();
 await supabase.from("leads").update({ ai_score: parsed.score, ai_score_reason: parsed.reason, ai_scored_at: now }).eq("id", lead.id);
 setLeads((p) => p.map((l) => l.id === lead.id? { ...l, ai_score: parsed.score, ai_score_reason: parsed.reason } : l));
 setLeadScores((p) => ({ ...p, [lead.id]: { score: parsed.score, reason: parsed.reason } }));
 await logAiUsage("rescore");
 } catch {
 setLeadScores((p) => { const n = { ...p }; if (n[lead.id]) delete n[lead.id].loading; return n; });
 }
 };

 const openBroadcast = (car) => {
 const name = [car.year, car.brand, car.model, car.variant]
 .filter(Boolean)
 .join(" ");
 const price = car.selling_price
? `RM ${Number(car.selling_price).toLocaleString("en-MY")}`
 : null;
 // A dealer's car carries the broker's ref, or the buyer's enquiry goes to the dealer.
 const link = car.slug? `${SITE_URL}/showroom/${car.slug}${car.isDealerStock && profile?.slug ? `?ref=${encodeURIComponent(profile.slug)}` : ""}` : null;
 const msg = [
 `Hi! Tengok ni — ${name} dah ada dalam lineup kita!`,
 price? `Harga: ${price}` : null,
 `Kereta ni memang worth it — jangan sampai kena kebas orang lain `,
 link? `Details: ${link}` : null,
 `\nInterested? Whatsapp saya terus, boleh discuss!`,
 ]
 .filter(Boolean)
 .join("\n");
 setBroadcastCar(car);
 setBroadcastMsg(msg);
 setBroadcastProgress(null);
 setBroadcastDone(false);
 };

 const runBroadcast = (eligibleLeads) => {
 const capped = eligibleLeads.slice(0, 10);
 setBroadcastProgress({ current: 0, total: capped.length });
 capped.forEach((lead, i) => {
 setTimeout(() => {
 const phone = (lead.phone || "").replace(/\D/g, "");
 if (phone) {
 window.open(
 `https://wa.me/${phone.startsWith("6")? phone : "6" + phone}?text=${encodeURIComponent(broadcastMsg)}`,
 "_blank",
 "noopener,noreferrer",
 );
 }
 setBroadcastProgress({ current: i + 1, total: capped.length });
 if (i === capped.length - 1) setBroadcastDone(true);
 }, i * 600);
 });
 };

 // TABS 

 // Bookings folded into Enquiries, so the Enquiries badge has to speak for
 // both — otherwise a pending viewing request is invisible from the nav.
 const pendingBookingsCount = appointments.filter((a) => a.status === "pending").length;
 const newEnquiriesCount = enquiries.filter((e) => e.status === "new").length;
 const inboxBadge = pendingBookingsCount + newEnquiriesCount;

 // Same call list as the Dashboard's "This week" card (never replied / going
 // quiet / a due reminder), filtered down to the lead-tied rows — renewals and
 // trade-up rows key off a customer, not a lead, and belong under Sold instead.
 // A raw "how many leads am I working" count doesn't tell you WHICH ones need
 // action, so the nav badge uses this instead of leads.length.
 const weekItems = buildThisWeek({
 leads, customers, nudges: dueNudges, packages: servicePackages, loanChecks, repName: profile?.full_name,
 locale: i18n.language?.startsWith("ms") ? "ms-MY" : "en-MY",
 tr: (id, vars, english) => t(`crm.thisWeek.why.${id}`, { ...vars, defaultValue: english }),
 });
 const leadsNeedingFollowUp = weekItems.filter((i) => i.leadId).length;

 // ASSIST-1: the Assistant. Premium on its own account only (a linked salesman's cars and
 // bookings belong to the dealer). Rules: src/components/assistant/assistantRules.js.
 const showAssistant = isPremium && !isLinked;
 const assistantCards = showAssistant
 ? buildAssistantCards({ appointments, notifications, silentPick, store: assistantStore, leadsToChase: leadsNeedingFollowUp, findMe: findMeRows })
 : null;
 // CONCIERGE-1: who to follow up, with the ready Malay message and the loan file (assistantRules.js).
 const assistantFollow = showAssistant
 ? buildFollowUps({ weekItems, appointments, needs: assistantCards.needs, leads, applications: loanApplications, checks: loanChecks, repName: profile?.full_name })
 : [];
 const saveAssistantStore = (next) => { setAssistantStore(next); writeAssistantStore(profile?.id, next); };
 const closeAssistant = () => setAssistantOpen(false);
 // What a tap in the concierge does. Concierge.jsx closes itself first for anything that moves away.
 // Nothing here sends a message: WhatsApp buttons only open WhatsApp with the text filled in.
 const assistantOn = {
 confirmBooking: async (card) => {
 const ok = await updateApptStatus(card.apptId, "confirmed");
 if (ok) {
 const label = [card.name, card.car ? assistantCarName(card.car) : ""].filter(Boolean).join(", ");
 saveAssistantStore(addDone(assistantStore, { id: `confirmed:${card.apptId}`, kind: "confirmed", label }));
 toast.success(assistantCopyFor(i18n.language).toast.confirmed);
 }
 return ok;
 },
 reschedule: () => { switchTab("enquiries"); setInboxSubTab("bookings"); },
 openNotif: (n) => { openNotif(n); markNotifsSeen([n.id]); },
 contacted: (row) => { if (row.kind !== "viewing") handleThisWeekContacted(row.item || { leadId: row.leadId }); },
 openLead: (id) => { switchTab("leads"); setDrawerLeadId(id); },
 openFindMe: (id) => navigate(`/find-me/${id}`),
 seeAll: () => switchTab("dashboard"),
 share: (car) => handleListingShare(car),
 // From "Use this poster" the sheet opens on the style that was on screen.
 poster: (car, style) => { setPosterInit(style ? { style } : null); setPosterCar(car); },
 quiet: (card, kind) => saveAssistantStore(quietCar(assistantStore, { carId: card.car.id, kind, label: assistantCarName(card.car) })),
 undo: (d) => saveAssistantStore(unquietCar(assistantStore, d.carId)),
 addLead: () => setShowAddLead(true),
 addCar: () => { switchTab("listings"); setTimeout(() => setShowAddForm(true), 100); },
 };
 // Car lookups for the concierge's thumbnails and the last-Live card.
 const findAssistantCar = (id) => (id ? myListings.find((c) => c.id === id) || dealerStockCars.find((c) => c.id === id) || null : null);
 // Sidebar rows, shared by the desktop sidebar and the phone drawer so the two
 // keep one shape (owner, 2026-10-25: "keep the colour, just shape and
 // spacing"). Colours are the panel's as before; what changed is the size:
 // 40px rows (44 on a phone), a rounder 12px corner, a 16px icon with a 12px
 // gap, one 2px step between rows, and a badge that is a fixed round chip.
 const navRow = (active, mobile = false) => ({
 display: "flex", alignItems: "center", gap: 12,
 width: "100%", minHeight: mobile ? 44 : 40, padding: "0 12px",
 borderRadius: 12, cursor: "pointer", textAlign: "left", fontFamily: "inherit",
 background: active ? "rgba(var(--sp-accent-rgb,37,99,235),0.15)" : "transparent",
 border: active ? "0.5px solid rgba(var(--sp-accent-rgb,37,99,235),0.25)" : "0.5px solid transparent",
 color: active ? "var(--sp-accent-text,#93c5fd)" : mobile ? "var(--sp-sec,#9ca3af)" : "var(--sp-muted,#6b7280)",
 fontSize: mobile ? 14.5 : 13.5, fontWeight: active ? 600 : 500,
 boxSizing: "border-box",
 });
 const navBadge = {
 display: "inline-flex", alignItems: "center", justifyContent: "center",
 minWidth: 20, height: 20, padding: "0 6px", boxSizing: "border-box",
 fontSize: 10.5, fontWeight: 600, fontVariantNumeric: "tabular-nums",
 background: "rgba(var(--sp-accent-rgb,37,99,235),0.2)", border: "1px solid rgba(var(--sp-accent-rgb,37,99,235),0.3)",
 color: "var(--sp-accent-text,#93c5fd)", borderRadius: 99,
 };
 const navSection = { fontSize: 10, color: "var(--sp-faint,#374151)", textTransform: "uppercase", letterSpacing: "0.12em", fontWeight: 600, margin: 0 };

 const TABS_DESKTOP = [
 {
 tab: "dashboard",
 label: t("salesmanPremium.tabs.dashboard", { defaultValue: "Dashboard" }),
 icon: <LayoutGrid style={{ width: 16, height: 16 }} />,
 },
 {
 tab: "listings",
 label: t("salesmanPremium.tabs.listings", { defaultValue: "My Listings" }),
 icon: <Car style={{ width: 16, height: 16 }} />,
 badge: myListings.length || null,
 },
 {
 tab: "analytics",
 label: t("salesmanPremium.tabs.analytics", { defaultValue: "Analytics" }),
 icon: <TrendingUp style={{ width: 16, height: 16 }} />,
 },
 {
 tab: "chat",
 label: t("salesmanPremium.tabs.chat", { defaultValue: "Chat" }),
 // Chat and Inbox both rendered MessageSquare, so the two nav rows were
 // distinguishable only by their text. The tour copy below has always drawn
 // the distinction the nav never applied — MessageSquare for Inbox (:5998),
 // MessageCircle for Chat (:6003) — so it is applied here rather than a
 // third icon being picked.
 icon: <MessageCircle style={{ width: 16, height: 16 }} />,
 badge: chatUnread || null,
 },
 {
 tab: "leads",
 label: t("salesmanPremium.tabs.leads", { defaultValue: "Leads" }),
 icon: <User style={{ width: 16, height: 16 }} />,
 badge: leadsNeedingFollowUp || null,
 },
 // BROKER-1: dealer stock for a broker working with outside dealers. A linked salesman
 // already has "Dealer cars" below; this is for a standalone broker.
 ...(!isLinked && profile?.seller_type === "broker" ? [
 { tab: "brokers", label: t("salesmanPremium.tabs.brokers", { defaultValue: "Dealer stock" }), icon: <Store style={{ width: 16, height: 16 }} /> },
 ] : []),
 // Dealer connections, only for a salesman under a dealer (LINKED-PREMIUM).
 ...(isLinked ? [
 { tab: "incoming", label: t("salesmanPremium.linked.tabIncoming"), icon: <Inbox style={{ width: 16, height: 16 }} />, badge: incomingCount || null },
 { tab: "inventory", label: t("salesmanPremium.linked.tabInventory"), icon: <Store style={{ width: 16, height: 16 }} /> },
 { tab: "team", label: t("salesmanPremium.linked.tabTeam"), icon: <Users style={{ width: 16, height: 16 }} /> },
 ] : []),
 {
 tab: "enquiries",
 label: t("salesmanPremium.tabs.inbox", { defaultValue: "Inbox" }),
 icon: <MessageSquare style={{ width: 16, height: 16 }} />,
 badge: inboxBadge || null,
 },
 {
 // Buyer questions, reviews and likes (FEEDBACK-1). The badge counts
 // unanswered questions only: the one thing here that needs a reply.
 tab: "feedback",
 label: t("salesmanPremium.tabs.feedback", { defaultValue: "Feedback" }),
 icon: <Star style={{ width: 16, height: 16 }} />,
 badge: feedback.unanswered || null,
 },
 {
 // The end of the funnel: leads -> won -> paperwork + owner. Sold used to have
 // no nav slot at all, reachable only from two tiles on the Dashboard.
 tab: "sold",
 label: t("salesmanPremium.tabs.sold", { defaultValue: "Sold" }),
 icon: <ClipboardList style={{ width: 16, height: 16 }} />,
 badge: handover.activeCount || null,
 },
 {
 tab: "loans",
 label: t("salesmanPremium.tabs.loans", { defaultValue: "Loans" }),
 icon: <Banknote style={{ width: 16, height: 16 }} />,
 },
 // QUOTE-1. The badge: quotes opened since this seller last looked at the tab.
 ...(showQuote ? [{
 tab: "quote",
 label: t("salesmanPremium.tabs.quote", { defaultValue: "Quote" }),
 icon: <Calculator style={{ width: 16, height: 16 }} />,
 badge: quoteOpenedCount || null,
 }] : []),
 ...(showOutreach ? [{
 tab: "outreach",
 label: t("salesmanPremium.tabs.outreach", { defaultValue: "Outreach" }),
 icon: <Megaphone style={{ width: 16, height: 16 }} />,
 }] : []),
 {
 tab: "settings",
 label: t("salesmanPremium.tabs.settings", { defaultValue: "Settings" }),
 icon: <Settings style={{ width: 16, height: 16 }} />,
 },
 ];

 // NOTIFICATION PANEL — markup lives in the shared component (Lite renders the
 // same one). This page only owns where each notification goes.

 const renderNotifPanel = () =>
 notifOpen && (
 <NotificationPanel
 notifications={notifications}
 unreadCount={unreadCount}
 isMobile={isMobile}
 timeAgo={timeAgo}
 onSeen={markNotifsSeen}
 onMarkAllRead={markAllNotifsRead}
 onOpen={openNotif}
 onClose={() => setNotifOpen(false)}
 />
 );

 // MOBILE NAV DRAWER — replaces the old fixed bottom bar (had grown to 10
 // flex:1 buttons in a 60px strip, each icon-only unless active — too
 // cramped to use). Reuses TABS_DESKTOP (same tab set the desktop sidebar
 // already renders) rather than a third parallel list. Overlay rules:
 // portalled to document.body (rule 1), body-scroll-lock via anyOverlayOpen
 // above (rule 2). Opened by the tour for every real step (see the tourStep
 // effect) and held open for the whole walkthrough — z-index MUST stay
 // below the tour's ring (1001) and card (1002) rendered in renderTour(),
 // or the drawer covers the tour instead of the tour showing the drawer.
 const renderMobileNav = () =>
 mobileNavOpen && createPortal(
 proDash ? (
   // Seller Pro: the reference's narrow menu (components/pro/ProSidebar.jsx).
   <div className="dr-backdrop" onClick={() => { if (tourStep === null) setMobileNavOpen(false); }}
     style={{ position: "fixed", inset: 0, zIndex: 999, background: "rgba(0,0,0,0.55)" }}>
     <nav data-tour-drawer className="dr-panel" onClick={(e) => e.stopPropagation()}
       style={{ position: "fixed", top: 0, left: 0, bottom: 0, zIndex: 1000, width: 108, padding: 8, boxSizing: "border-box", overflowY: "auto", paddingBottom: tourStep !== null ? TOUR_BAR_H + 24 : 8 }}>
       <ProSidebar drawer items={TABS_DESKTOP} activeTab={activeTab}
         onSelect={(tab) => { switchTab(tab); setMobileNavOpen(false); }}
         onLogout={() => { setMobileNavOpen(false); setLogoutConfirmOpen(true); }}
         logoutLabel={t("salesmanPremium.nav.logout")} />
     </nav>
   </div>
 ) :
 <div
 // While the tour is driving it (tourStep !== null), it owns open/close —
 // an accidental tap on the backdrop shouldn't close the drawer out from
 // under the ring the tour is currently pointing into it.
 className="dr-backdrop"
 onClick={() => { if (tourStep === null) setMobileNavOpen(false); }}
 style={{ position: "fixed", inset: 0, zIndex: 999, background: "rgba(0,0,0,0.55)" }}
 >
 <nav
 data-tour-drawer
 className="dr-panel"
 onClick={(e) => e.stopPropagation()}
 style={{
 position: "fixed", top: 0, left: 0, bottom: 0, zIndex: 1000,
 paddingBottom: tourStep !== null ? TOUR_BAR_H + 24 : 0,
 width: "min(80vw, 288px)",
 background: "var(--sp-canvas,#080a12)",
 borderRight: "1px solid rgba(255,255,255,0.07)",
 display: "flex",
 flexDirection: "column",
 overflowY: "auto",
 boxShadow: "4px 0 24px rgba(0,0,0,0.4)",
 }}
 >
 <div style={{ padding: "20px 16px 18px 24px", borderBottom: "1px solid rgba(255,255,255,0.06)", display: "flex", alignItems: "center", gap: 8 }}>
 <div style={{ flex: 1, minWidth: 0 }}>
 <img src="/drevo-logo-white.png" alt="Drevo" width="688" height="120" style={{ height: 16, width: "auto", display: "block" }} />
 <p style={{ fontSize: 10, color: "var(--sp-dim,#4b5563)", marginTop: 4, marginBottom: 0 }}>· {isPremium ? t("salesmanPremium.nav.premiumPanel") : t("salesmanPremium.nav.litePanel")}</p>
 </div>
 <button onClick={() => setMobileNavOpen(false)} aria-label={t("salesmanPremium.nav.closeNav")}
 style={{ background: "none", border: "none", color: "var(--sp-dim,#4b5563)", cursor: "pointer", padding: 4, display: "flex", flexShrink: 0 }}>
 <X size={18} />
 </button>
 </div>
 <p style={{ ...navSection, padding: "18px 24px 8px" }}>{t("salesmanPremium.nav.main")}</p>
 <div className="dr-items" style={{ display: "flex", flexDirection: "column", gap: 2, padding: "0 12px 12px" }}>
 {TABS_DESKTOP.map(({ tab, label, icon, badge }) => (
 <button
 key={tab}
 data-tour-id={tab}
 onClick={() => { switchTab(tab); setMobileNavOpen(false); }}
 style={navRow(activeTab === tab, true)}
 >
 {icon}
 <span style={{ flex: 1, minWidth: 0 }}>{label}</span>
 {badge ? <span style={navBadge}>{badge}</span> : null}
 </button>
 ))}
 </div>
 <button
 onClick={() => { setMobileNavOpen(false); setLogoutConfirmOpen(true); }}
 style={{
 display: "flex", alignItems: "center", gap: 12, marginTop: "auto",
 padding: "16px 24px 20px", borderTop: "1px solid rgba(255,255,255,0.06)",
 background: "none", border: "none", borderTopWidth: 1, cursor: "pointer",
 color: "var(--sp-muted,#6b7280)", fontSize: 14, fontWeight: 500, textAlign: "left", fontFamily: "inherit",
 }}
 >
 <LogOut size={15} /> {t("salesmanPremium.nav.logout")}
 </button>
 </nav>
 </div>,
 document.body,
 );

 // RENDER DASHBOARD

 // Acting on a "This week" row has to persist. If it only hid the row in
 // local state the same person would be back tomorrow, and a call list you
 // cannot trust is worse than no call list at all.
 const handleThisWeekContacted = async (item) => {
 if (item.nudgeId) { closeNudge(item.nudgeId, "sent"); return; }
 if (!item.leadId) return;   // past-buyer rows have no lead to stamp
 const ts = new Date().toISOString();
 setLeads((p) => p.map((l) => (l.id === item.leadId ? { ...l, last_contacted_at: ts } : l)));
 const { error } = await supabase
 .from("leads")
 .update({ last_contacted_at: ts, updated_at: ts })
 .eq("id", item.leadId);
 if (error) {
 console.error("handleThisWeekContacted:", error);
 toast.error(t("salesmanPremium.errors.saveContacted"));
 setLeads((p) => p.map((l) => (l.id === item.leadId ? { ...l, last_contacted_at: null } : l)));
 }
 };

 // RENDER LEADS
 // The closing is intentionally at the myListings.map level; the outer
 // (() => { ... })().map() chain closes correctly.

 const renderLeads = () => {
 const searchedLeads = leadSearch.trim()
? leads.filter((l) => {
 const q = leadSearch.toLowerCase();
 return (
 (l.buyer_name || "").toLowerCase().includes(q) ||
 (l.phone || "").includes(q) ||
 (l.notes || "").toLowerCase().includes(q)
 );
 })
 : leads;
 // LOANCHECK-1 v2: a loan filter shows matching leads from EVERY stage, so a
 // "Ready" buyer is never hidden behind the stage pill that is open.
 const loanStates = new Map(searchedLeads.map((l) => [l.id, loanLinkState(checkByLead.get(l.id), l)]));
 const loanFiltered = loanFilter === "all" ? null : searchedLeads.filter((l) => matchesLoanFilter(loanStates.get(l.id), loanFilter));
 const anyLoan = searchedLeads.some((l) => loanStates.get(l.id));

 // pre-compute heat scores once
 const heatMap = new Map(searchedLeads.map((l) => [l.id, getHeatScore(l)]));

 const activeStages = LEAD_STAGES.filter(
 (s) => s!== "lost" && s!== "closed_lost" && s!== "closed_won",
 );
 const lostLeads = searchedLeads.filter(
 (l) => l.stage === "lost" || l.stage === "closed_lost",
 );

 // Opening a stage pulses the leads in it that have gone unanswered, so the
 // eye lands on the cards that need a call instead of on the stage as a whole.
 // Lite has done this since it shipped (SalesmanLite.jsx:5235); Premium had
 // triggerGlow but never called it from a stage, so viewing a stage glowed
 // nothing. ONE handler for both the mobile pill row and the desktop rail --
 // they were two copies of setActiveLeadStage and that is how they drift.
 const staleIdSet = new Set(staleLeads.map((l) => l.id));
 const openStage = (stage) => {
 setActiveLeadStage(stage);
 // Worst first, via the shared comparator — so if this list is ever capped or
 // read top-down, it leads with the buyer who has been waiting longest.
 const now = Date.now();
 triggerGlow(
 searchedLeads
 .filter((l) => l.stage === stage && staleIdSet.has(l.id))
 .sort((a, b) => compareFollowUp(a, b, now))
 .map((l) => l.id),
 );
 };

 // One button shape for the card's action row (premiumDark: tone, no border).
 const leadBtn = { display: "flex", alignItems: "center", justifyContent: "center", gap: 5, fontSize: 12, padding: "8px 12px", borderRadius: PD.radius.pill, background: PD.raised, border: "none", color: PD.text, cursor: "pointer", fontFamily: "inherit", textAlign: "center" };

 const renderLeadCard = (lead) => {
 // BROKER-2: a buyer registered on a DEALER's car has no car_listings row on the lead (the database
 // refuses another dealer's car there), so the card names the car through the registration, the same
 // way the lead panel does (dealerSaleFor).
 const dealerCar = lead.car_listings ? null : dealerSaleFor(lead)?.car || null;
 const car = lead.car_listings || (dealerCar && !dealerCar._label ? dealerCar : null);
 const carName = car? [car.year, car.brand, car.model].filter(Boolean).join(" ") : (dealerCar?._label || null);
 // NEWCAR-PICK: a buyer who picked a variant on the model page is quoted THAT variant's price
 // (the seller's own price zone), not the card's cheapest "from" price.
 const pick = pickedVariantNames[lead.new_car_model_id] || null;
 const pickPrice = pick?.prices?.[PRICE_ZONES.find((z) => z.key === zoneForState(profile?.state))?.col || "price_peninsular"];
 const carPrice = pickPrice ? `RM ${Number(pickPrice).toLocaleString("en-MY")}` : car?.selling_price? `RM ${Number(car.selling_price).toLocaleString("en-MY")}` : null;
 const progressStages = ["new","contacted","viewing_booked","test_drive","negotiating","deposit_taken","won"];
 const normalizedStage = lead.stage === "closed_won"? "won" : lead.stage;
 const currentProgressIdx = progressStages.indexOf(normalizedStage);
 const stageIdx = LEAD_STAGES.indexOf(lead.stage);
 const nextStage = LEAD_STAGES.filter(
 (s) => s!== "lost" && s!== "closed_won" && s!== "closed_lost",
 ).find((s) =>LEAD_STAGES.indexOf(s) > stageIdx);
 const heat = getHeatScore(lead);
 const socialThread = socialByLead.get(lead.id) || null;
 const leadThread = threadByLead.get(lead.id) || socialThread;
 // A won lead is not the end of the card's life — the deal is now a handover in
 // progress, and this is where the pipeline says so instead of going silent.
 const isWonLead = lead.stage === "won" || lead.stage === "closed_won";
 const handoverStatus = isWonLead ? handover.statusForLead(lead.id) : null;
 const isConfirmingDelete = deleteConfirmId === lead.id;
 const isPromptingLost = lostPromptId === lead.id;
 // The card's follow-up chip used to fire ONLY on an overdue manual reminder.
 // One lead in the entire live pipeline has a reminder set, so the chip was
 // invisible on 67 of 68 cards that genuinely needed a call. It reads the
 // shared rule now, so it also says "Never contacted" and "Gone quiet" — the
 // two reasons that actually describe this pipeline.
 const followUp = followUpStatus(lead);
 const followUpOverdue = followUp.due;
 const initials = ((lead.buyer_name || "").split(/\s+/).filter((w) => /^\p{L}/u.test(w)).map((w) => w[0]).slice(0, 2).join("") || "?").toUpperCase();
 // ONE heat pill: the AI score when there is one, else the rule-based heat.
 // The card used to show both, side by side, and they could disagree.
 const heatKey = lead.ai_score || leadScores[lead.id]?.score || heat.label;
 const heatColor = heatKey === "hot" ? PD.accentText : heatKey === "warm" ? PD.text : PD.textMuted;
 // premiumDark pill: a tone, no border (SIMPLE-2).
 const pill = { display: "inline-flex", alignItems: "center", gap: 3, fontSize: 10, fontWeight: 600, borderRadius: PD.radius.pill, padding: "2px 8px", background: PD.raised, whiteSpace: "nowrap" };

 return (
 <div
 key={lead.id}
 className={glowLeadIds.has(lead.id) ? "sp-lead-glow" : undefined}
 style={{
 background: PD.card,
 borderRadius: PD.radius.card,
 overflow: "hidden",
 }}
 >
 {/* HEADER */}
 <div style={{ padding: "16px 16px 0" }}>
 <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 10 }}>
 {/* Avatar */}
 <div style={{ width: 36, height: 36, borderRadius: "50%", background: PD.raised, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 13, fontWeight: 600, color: PD.textSec }}>
 {initials}
 </div>
 <div style={{ flex: 1, minWidth: 0 }}>
 <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
 <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
 <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: PD.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
 {lead.buyer_name || "—"}
 </p>
 <NetworkLogo platform={lead.lead_source} />
 {/* FINDME-8: this buyer's Find me request is still open. An icon, never a pill. */}
 {findMeActive.leadIds.has(lead.id) && <FindMeActive color={PD.up} />}
 </div>
 <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
 {socialThread?.seller_unread > 0 && (
 <span data-new-message style={{ ...pill, color: PD.accentText }}>{t("salesmanPremium.leads.newMessage")}</span>
 )}
 {practiceIds.has(lead.id) && (
 <span title={t("salesmanPremium.leads.practiceTitle")} style={{ ...pill, color: PD.accentText }}>{t("salesmanPremium.leads.practiceBadge")}</span>
 )}
 {leadIdsWithAddons.has(lead.id) && (
 <span title={t("salesmanPremium.leads.addonTitle")} style={{ ...pill, color: PD.textSec }}>
 <Package size={9} /> {t("salesmanPremium.leads.addonBadge")}
 </span>
 )}
 {/* A loan application on this lead. leads.loan_* is kept in step with
     loan_applications by the DB trigger trg_sync_lead_loan, so this lights
     up whichever surface submitted the loan. */}
 {lead.loan_status && lead.loan_status !== "none" && (() => {
 const ls = {
 approved: { fg: PD.up, label: t("salesmanPremium.leads.loanOk") },
 rejected: { fg: PD.accentText, label: t("salesmanPremium.leads.loanNo") },
 cancelled: { fg: PD.textMuted, label: t("salesmanPremium.leads.loanOff") },
 }[lead.loan_status] || { fg: PD.textSec, label: t("salesmanPremium.leads.loanIn") };
 return (
 <span title={[lead.loan_bank, lead.loan_amount ? `RM ${Number(lead.loan_amount).toLocaleString("en-MY")}` : null].filter(Boolean).join(" · ") || t("salesmanPremium.leads.loanTitle")}
 style={{ ...pill, color: ls.fg }}>
 <Banknote size={9} /> {ls.label}
 </span>
 );
 })()}
 <span style={{ ...pill, color: heatColor }}>
 {t(`salesmanPremium.heat.${heatKey}`, { defaultValue: heatKey })}
 </span>
 </div>
 </div>
 {(carName || carPrice) && (
 <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 2, gap: 8 }}>
 {carName && <p style={{ margin: 0, fontSize: 12, color: PD.textSec, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>{carName}</p>}
 {carPrice && <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: PD.text, flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{carPrice}</p>}
 </div>
 )}
 {/* NEWCAR-PICK: what the buyer picked on the model page (variant + colour). */}
 {(pick || lead.car_colour) && (
 <p data-lead-pick style={{ margin: "4px 0 0", display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: PD.text, minWidth: 0 }}>
 {lead.car_colour && <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 99, flexShrink: 0, background: colourSwatch(lead.car_colour), boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.35)" }} />}
 <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
 <span style={{ color: PD.textMuted }}>{t("salesmanPremium.leads.picked", "Wants")}: </span>
 {[pick?.variant, lead.car_colour].filter(Boolean).join(" · ")}
 </span>
 </p>
 )}
 {(() => {
 // The viewing date is the one a rep acts on: show it on the card itself.
 const v = viewingFor(lead.id, appointments);
 if (!v) return null;
 return (
 <p style={{ margin: "3px 0 0", fontSize: 11.5, fontWeight: 600, color: v.upcoming ? PD.text : PD.textMuted, fontVariantNumeric: "tabular-nums" }}>
 {v.upcoming ? t("salesmanPremium.drawer.dateViewing") : t("salesmanPremium.drawer.dateViewingPast")}: {fmtDay(v.appointment_date, dateLocale)}, {fmtTime(v.appointment_date, dateLocale)}
 </p>
 );
 })()}
 {(() => {
 // Was "Last contact: {timeAgo(lead.updated_at)}", which sat directly above a
 // follow-up badge reading last_contacted_at — so one card could say "Last
 // contact: 2d ago" and "Never contacted · 4d" at the same time.
 // The follow-up line below already says how long it has waited, so this
 // only shows when that line does not.
 const lt = lastTouch(lead);
 if (!lt.at || followUpOverdue) return null;
 return (
 <p style={{ margin: "3px 0 0", fontSize: 11, color: PD.textMuted }}>{lt.contacted ? t("salesmanPremium.leads.lastContact") : t("salesmanPremium.leads.lastActivity")}: {timeAgo(lt.at)}
 </p>
 );
 })()}
 {lead.last_call_outcome && (() => {
 const OUTCOME = { answered: { icon: CheckCircle, label: t("salesmanPremium.call.answered"), color: PD.up }, no_answer: { icon: PhoneOff, label: t("salesmanPremium.call.noAnswer"), color: PD.textSec }, callback_requested: { icon: RefreshCw, label: t("salesmanPremium.call.callback"), color: PD.textSec }, voicemail: { icon: Voicemail, label: t("salesmanPremium.call.voicemail"), color: PD.textSec } };
 const o = OUTCOME[lead.last_call_outcome];
 if (!o) return null;
 return (
 <span style={{ ...pill, marginTop: 5, color: o.color }}>
 <o.icon size={10} /> {o.label}
 </span>
 );
 })()}
 </div>
 </div>

 {/* Progress bar — 7 segments */}
 {/* The bar alone: the stage you picked above already names the stage. */}
 <div title={`${stageLabel(normalizedStage || "new")} · ${currentProgressIdx + 1}/${progressStages.length}`} style={{ display: "flex", gap: 3, marginBottom: 12 }}>
 {progressStages.map((s, i) => (
 <div key={s} style={{ flex: 1, height: 3, borderRadius: 99, background: i < currentProgressIdx? PD.textMuted : i === currentProgressIdx? PD.text : PD.raised }} />
 ))}
 </div>

 {/* Follow-up warning — reason first, then how long it has been waiting.
     "Never contacted · 3d" tells a rep what to do; a bare red ring does not. */}
 {followUpOverdue && (
 <div style={{ background: PD.raised, borderRadius: PD.radius.row, color: PD.accentText, fontSize: 12, padding: "8px 12px", marginBottom: 12 }}>
 {followUp.reason === 'reminder_due'
 ? t("salesmanPremium.followUp.reminderDueAgo", { ago: timeAgo(lead.follow_up_at) })
 : t("salesmanPremium.followUp.waiting", { reason: t(`salesmanPremium.followUp.${followUp.reason}`, { defaultValue: followUp.label }), n: Math.max(1, Math.round(followUp.sinceHours / 24)) })}
 </div>
 )}

 {/* SOLD-1: this buyer's car went to someone else. Keep the lead, offer another. */}
 {carSoldToOther(lead, carsById) && (
 <CarSoldLine onOffer={() => { setLinkCarMode("offer"); setLinkCarLeadId(lead.id); }} onLost={() => handleLostReason(lead.id, CAR_SOLD_REASON)} />
 )}

 {/* BROKER-4: Won pressed on a dealer's car, waiting for the dealer to confirm. */}
 {!isWonLead && lead.won_requested_at && (
 <div style={{ fontSize: 12, color: PD.textSec, background: PD.raised, borderRadius: 10, padding: "8px 10px", marginTop: 8 }}>
 {t("salesmanPremium.ds.wonWaiting")}
 </div>
 )}

 {/* Won -> what happens next. Tapping opens this buyer's handover checklist. */}
 {isWonLead && (() => {
 const done = handoverStatus?.done;
 const pct = handoverStatus?.progress;
 const fg = done ? PD.up : PD.text;
 const detail = done
 ? t("salesmanPremium.handover.complete")
 : pct === undefined || pct === null || pct < 0
 ? t("salesmanPremium.handover.started")
 : handoverStatus?.next ? t("salesmanPremium.handover.pctNext", { pct, step: handoverStatus.next.label }) : t("salesmanPremium.handover.pct", { pct });
 return (
 <button
 onClick={() => openHandoverFor(lead.id, "leads")}
 style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, textAlign: "left", background: PD.raised, border: "none", borderRadius: PD.radius.row, padding: "9px 12px", marginBottom: 12, cursor: "pointer", fontFamily: "inherit" }}
 >
 <ClipboardList size={13} color={fg} style={{ flexShrink: 0 }} />
 <span style={{ flex: 1, minWidth: 0, fontSize: 11, color: fg, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
 {t("salesmanPremium.handover.buyerMoved")} · <span style={{ color: PD.textSec }}>{detail}</span>
 </span>
 <ChevronRight size={13} color={PD.textMuted} style={{ flexShrink: 0 }} />
 </button>
 );
 })()}

 {/* Loan check (IDEA-23, LOANCHECK-1 v2): state, urgency, DSR and the next
     step, once a check or a link exists (LoanLinkBlocks.jsx). Starting one
     lives in the lead panel, so the 3-button row stays as it is. */}
 {!isWonLead && checkByLead.get(lead.id) && (
 <LoanCardBlock check={checkByLead.get(lead.id)} lead={lead} lc={lc} PD={PD} timeAgo={timeAgo}
 onOpen={() => setDrawerLeadId(lead.id)} />
 )}
 </div>

 {/* ACTIONS — exactly 3 buttons */}
 <div style={{ display: "flex", gap: 6, padding: "0 16px 16px" }}>
 {lead.stage!== "won" && lead.stage!== "closed_won" && (
 <button className="lk-red"
 onClick={() => advanceLeadStage(lead, nextStage)}
 style={{ ...leadBtn, flex: 1, background: undefined, color: PD.onAccent, fontWeight: 600 }}
 >
 → {stageLabel(nextStage || "won")}
 </button>
 )}
 {lead.phone && (
 <a
 href={`tel:${(lead.phone || "").replace(/\D/g, "")}`}
 title={t("salesmanPremium.common.call")}
 aria-label={t("salesmanPremium.leads.callLead")}
 style={{ ...leadBtn, flexShrink: 0, padding: "8px 14px", textDecoration: "none" }}
 >
 <Phone size={13} />
 </a>
 )}
 {/* A buyer who chatted in the app is reachable HERE, and a guest buyer is
     reachable nowhere else — they never gave a phone. The in-app chat takes
     the WhatsApp slot rather than sitting beside it: this row is capped at
     three buttons, and WhatsApp stays one tap away in the detail panel. */}
 {leadThread? (
 <button
 onClick={() => setChatSheet({ threadId: leadThread.id, buyerName: lead.buyer_name || t("salesmanPremium.common.buyer"), carLabel: carName })}
 title={t("salesmanPremium.leads.openChatTitle")}
 style={{ ...leadBtn, flex: 1 }}
 >
 <MessageSquare size={12} />{t("salesmanPremium.tabs.chat")}
 {leadThread.seller_unread > 0 && (
 <span style={{ minWidth: 15, height: 15, borderRadius: 99, background: PD.accent, color: PD.onAccent, fontSize: 9, fontWeight: 700, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 4px" }}>
 {leadThread.seller_unread}
 </span>
 )}
 </button>
 ) : lead.phone? (
 <button
 onClick={() => {
 const waCarName = car? `${car.brand} ${car.model}` : "kereta tu";
 const isStale = lead.updated_at && Date.now() - new Date(lead.updated_at).getTime() > 48 * 3600 * 1000;
 const msg = isStale
? `Hi ${lead.buyer_name || "kawan"}! Ada orang lain tengah tanya pasal ${waCarName} ni — kalau you still interested, jom lock dulu sebelum terlambat `
 : `Hi ${lead.buyer_name || "kawan"}! Macam mana, still interested dalam ${waCarName} tu? Jom kita discuss lagi `;
 setWaModalMessage(msg);
 setWaModalLead(lead);
 }}
 style={{ ...leadBtn, flex: 1 }}
 >WhatsApp
 </button>
 ) :!lead.car_listing_id? (
 <button
 onClick={() => setLinkCarLeadId(lead.id)}
 style={{ ...leadBtn, flex: 1, color: PD.textSec }}
 >{t("salesmanPremium.leads.linkCar")}
 </button>
 ) : null}
 <button
 data-tour-id="leads-more"
 onClick={() => setDrawerLeadId(lead.id)}
 style={{ ...leadBtn, flexShrink: 0, fontSize: 13, padding: "8px 12px", color: PD.textSec, letterSpacing: "0.05em", lineHeight: 1 }}
 >
 ···
 </button>
 </div>
 </div>
 );
 };

 return (
 <div>
 <div
 style={{
 display: "flex",
 alignItems: "center",
 justifyContent: "space-between",
 marginBottom: 16,
 }}
 >
 <p
 style={{
 margin: 0,
 fontSize: 18,
 fontWeight: 700,
 color: PD.text,
 }}
 >{t("salesmanPremium.leads.pipelineTitle")} ({leads.filter((l) => l.stage!== "lost" && l.stage!== "closed_lost" && l.stage!== "closed_won").length})
 </p>
 <button className="lk-red"
 data-tour-id="leads-add"
 onClick={() => setShowAddLead(true)}
 style={{
 display: "flex",
 alignItems: "center",
 gap: 6,
 border: "none",
 borderRadius: PD.radius.pill,
 color: PD.onAccent,
 fontSize: 12,
 fontWeight: 600,
 padding: "8px 14px",
 cursor: "pointer",
 }}
 >
 <Plus size={13} />{t("salesmanPremium.leads.addLead")}
 </button>
 </div>

 {/* Search bar */}
 <div style={{ position: "relative", marginBottom: 12 }}>
 <input
 value={leadSearch}
 onChange={(e) => setLeadSearch(e.target.value)}
 placeholder={t("salesmanPremium.leads.searchPh")}
 style={{ width: "100%", background: PD.card, border: "none", borderRadius: PD.radius.pill, color: PD.text, fontSize: 13, padding: "10px 16px", outline: "none", boxSizing: "border-box", fontFamily: "inherit", colorScheme: "dark" }}
 />
 {leadSearch && (
 <button onClick={() => setLeadSearch("")} style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: PD.textMuted, cursor: "pointer", padding: 2 }}>
 <X size={13} />
 </button>
 )}
 </div>

 {/* LOANCHECK-1 v2: loan check filter, only once a lead has one. */}
 {anyLoan && (
 <div role="group" aria-label={lc.link.filterLabel} style={{ display: "flex", alignItems: "center", gap: 6, overflowX: "auto", scrollbarWidth: "none", marginBottom: 12 }}>
 <span style={{ flexShrink: 0, fontSize: 10, color: PD.textMuted, textTransform: "uppercase", letterSpacing: "0.1em", marginRight: 2 }}>{lc.link.filterLabel}</span>
 {LOAN_FILTERS.map((f) => {
 const on = loanFilter === f;
 const n = f === "all" ? null : searchedLeads.filter((l) => matchesLoanFilter(loanStates.get(l.id), f)).length;
 return (
 <button key={f} type="button" aria-pressed={on} onClick={() => setLoanFilter(f)}
 style={{ flexShrink: 0, fontSize: 11.5, fontWeight: on ? 700 : 500, padding: "6px 12px", borderRadius: 99, border: "none", cursor: "pointer", fontFamily: "inherit", background: on ? PD.text : PD.card, color: on ? PD.card : PD.textSec }}>
 {lc.link.filters[f]}{n ? ` ${n}` : ""}
 </button>
 );
 })}
 </div>
 )}

 {isMobile? (
 <>
 {/* Mobile: pill filter row */}
 {/* Same material and the same per-stage hue as the desktop rail. The
     selected pill used to be RED whatever stage it was, so mobile said
     nothing about which stage you were in while desktop colour-coded all
     seven -- one pipeline, two colour languages. */}
 <div data-tour-id="leads-stages" style={{ display: "flex", gap: 8, overflowX: "auto", scrollbarWidth: "none", padding: "2px 0 12px", marginBottom: 14 }}>
 {activeStages.map((stage) => {
 const sc = STAGE_COLOR[stage] || {};
 const solid = sc.solid || "#6b7280";
 const count = searchedLeads.filter((l) => l.stage === stage).length;
 const isActive = activeLeadStage === stage;
 return (
 <button
 key={stage}
 onClick={() => openStage(stage)}
 style={{
 flexShrink: 0,
 display: "flex",
 alignItems: "center",
 gap: 7,
 padding: "8px 13px",
 borderRadius: 99,
 fontSize: 11.5,
 fontWeight: isActive? 700 : 500,
 cursor: "pointer",
 fontFamily: "inherit",
 background: isActive
 ? `linear-gradient(135deg, ${solid}2e 0%, ${solid}12 45%, rgba(255,255,255,0) 100%), linear-gradient(135deg, var(--sp-hover,#272f3e) 0%, var(--sp-raised,#1a2029) 60%, var(--sp-card,#12161f) 100%)`
 : "linear-gradient(135deg, rgba(255,255,255,0.035) 0%, rgba(255,255,255,0.012) 100%)",
 border: `1px solid ${isActive ? `${solid}5c` : "rgba(255,255,255,0.055)"}`,
 boxShadow: isActive
 ? "inset 0 1px 0 rgba(255,255,255,0.07), 0 4px 14px rgba(0,0,0,0.35)"
 : "none",
 color: isActive? "var(--sp-text,#f1f5f9)" : "var(--sp-sec,#94a3b8)",
 textTransform: "capitalize",
 whiteSpace: "nowrap",
 transition: "background 0.16s, border-color 0.16s",
 }}
 >
 <span style={{
  width: 6, height: 6, borderRadius: "50%", flexShrink: 0, background: solid,
  boxShadow: isActive ? `0 0 0 3px ${solid}26` : "none",
 }} />
 {stageLabel(stage)}
 <span style={{
 fontSize: 10,
 fontWeight: 700,
 color: isActive? (sc.tx || "var(--sp-soft,#e5e7eb)") : "var(--sp-muted,#64748b)",
 background: isActive? `${solid}24` : "rgba(255,255,255,0.05)",
 border: `1px solid ${isActive ? `${solid}45` : "transparent"}`,
 borderRadius: 99,
 padding: "0px 6px",
 lineHeight: 1.7,
 }}>
 {count}
 </span>
 </button>
 );
 })}
 </div>

 {/* Mobile: vertical card list for selected stage */}
 {(() => {
 const stageLeads = (loanFiltered || searchedLeads.filter((l) => l.stage === activeLeadStage))
 .sort((a, b) => loanUrgencyRank(loanStates.get(a.id)) - loanUrgencyRank(loanStates.get(b.id)) || (heatMap.get(b.id)?.score?? 0) - (heatMap.get(a.id)?.score?? 0));
 if (stageLeads.length === 0) {
 return (
 <div style={{
  height: 96, borderRadius: PD.radius.card, background: PD.card,
  display: "flex", alignItems: "center", justifyContent: "center",
 }}>
 <span style={{ fontSize: 12, color: PD.textMuted }}>
 {t("salesmanPremium.leads.nothingInStage", { stage: stageLabel(activeLeadStage) })}
 </span>
 </div>
 );
 }
 return (
 <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
 {stageLeads.map((lead) => renderLeadCard(lead))}
 </div>
 );
 })()}
 </>
 ) : (
 /* Desktop: a VERTICAL stage rail plus a two-column card grid.
    This was a horizontal kanban: seven columns side by side inside an
    overflowX:auto strip, so on any normal screen the later stages -- the
    ones that are actually worth money, negotiating and deposit -- sat off
    the right edge behind a sideways scroll nobody does. The whole pipeline
    is legible at once now: the rail names every stage with its count, and
    the grid shows only the stage you picked, scrolling vertically like the
    rest of the page. Stage selection is the same activeLeadStage state
    mobile already used, so the two layouts cannot disagree. */
 <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>

 {/* Stage rail -- one panel, same material as the mini page's stat block:
     a dark slate gradient running darker along the diagonal, hairline
     border, no saturated fills. The stage hue is a dot, a hairline and a
     faint wash on the selected row, never a solid colour bar. */}
 <div
  data-tour-id="leads-stages"
  style={{
   width: 226,
   flexShrink: 0,
   alignSelf: "flex-start",
   // Sticky, so the rail stays beside the cards while the PAGE scrolls.
   position: "sticky",
   top: 16,
   borderRadius: PD.radius.card,
   padding: 12,
   background: PD.card,
  }}
 >
 <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
 {activeStages.map((stage) => {
 const sc = STAGE_COLOR[stage] || {};
 const solid = sc.solid || "#6b7280";
 const count = searchedLeads.filter((l) => l.stage === stage).length;
 const isActive = activeLeadStage === stage;
 return (
 <button
 key={stage}
 onClick={() => openStage(stage)}
 style={{
 display: "flex",
 alignItems: "center",
 gap: 10,
 width: "100%",
 // Deliberately loose: the rail is read at a glance, and seven rows
 // packed tight is the "basic list" look it started as.
 padding: "14px 12px",
 borderRadius: 11,
 cursor: "pointer",
 textAlign: "left",
 fontFamily: "inherit",
 // Two stacked gradients on the selected row: the stage hue as a
 // WASH (18% -> 7% -> nothing) over a lighter slate. Filling the row
 // with the hue itself read as a colour-coded status bar rather than
 // as a selection, and seven of them stacked is a sticker sheet.
 background: isActive
 ? `linear-gradient(135deg, ${solid}2e 0%, ${solid}12 38%, rgba(255,255,255,0) 100%), linear-gradient(135deg, var(--sp-hover,#272f3e) 0%, var(--sp-raised,#1a2029) 55%, var(--sp-card,#12161f) 100%)`
 : "linear-gradient(135deg, rgba(255,255,255,0.035) 0%, rgba(255,255,255,0.012) 100%)",
 border: `1px solid ${isActive ? `${solid}5c` : "rgba(255,255,255,0.055)"}`,
 boxShadow: isActive
 ? "inset 0 1px 0 rgba(255,255,255,0.07), 0 4px 14px rgba(0,0,0,0.35)"
 : "none",
 transition: "background 0.16s, border-color 0.16s",
 }}
 >
 <span style={{
  width: 6, height: 6, borderRadius: "50%", flexShrink: 0, background: solid,
  boxShadow: isActive ? `0 0 0 3px ${solid}26` : "none",
 }} />
 <span style={{
 flex: 1, minWidth: 0, fontSize: 12,
 fontWeight: isActive ? 700 : 500,
 color: isActive ? "var(--sp-text,#f1f5f9)" : "var(--sp-sec,#94a3b8)",
 textTransform: "capitalize", whiteSpace: "nowrap",
 overflow: "hidden", textOverflow: "ellipsis",
 letterSpacing: isActive ? "0.005em" : 0,
 }}>
 {stageLabel(stage)}
 </span>
 <span style={{
 flexShrink: 0, fontSize: 11, fontWeight: 700, lineHeight: 1.7,
 borderRadius: 99, padding: "0 7px",
 background: isActive ? `${solid}24` : "rgba(255,255,255,0.05)",
 border: `1px solid ${isActive ? `${solid}45` : "transparent"}`,
 color: isActive ? (sc.tx || "var(--sp-soft,#e5e7eb)") : "var(--sp-muted,#64748b)",
 }}>
 {count}
 </span>
 </button>
 );
 })}
 </div>
 </div>

 {/* Cards for the selected stage */}
 {(() => {
 const stageLeads = (loanFiltered || searchedLeads.filter((l) => l.stage === activeLeadStage))
 .sort((a, b) => loanUrgencyRank(loanStates.get(a.id)) - loanUrgencyRank(loanStates.get(b.id)) || (heatMap.get(b.id)?.score?? 0) - (heatMap.get(a.id)?.score?? 0));
 return (
 <div style={{ flex: 1, minWidth: 0 }}>
 {stageLeads.length === 0 ? (
 <div style={{
  minHeight: 260, borderRadius: PD.radius.card, background: PD.card,
  display: "flex", alignItems: "center", justifyContent: "center",
 }}>
 <span style={{ fontSize: 12, color: PD.textMuted }}>
 {t("salesmanPremium.leads.nothingInStage", { stage: stageLabel(activeLeadStage) })}
 </span>
 </div>
 ) : (
 <div
 style={{
 display: "grid",
 gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
 gap: 12,
 alignItems: "start",
 // The PAGE scrolls, not this grid: an inner scroller capped at
 // 100vh-300px cut the second row off on desktop and nobody found
 // its scrollbar. The rail is sticky instead, so it stays put.
 }}
 >
 {stageLeads.map((lead) => renderLeadCard(lead))}
 </div>
 )}
 </div>
 );
 })()}
 </div>
 )}

 {lostLeads.length > 0 && (
 <div style={{ marginTop: 20 }}>
 <button
 onClick={() => setLostOpen((o) =>!o)}
 style={{
 display: "flex",
 alignItems: "center",
 gap: 8,
 background: "transparent",
 border: "none",
 cursor: "pointer",
 padding: "6px 0",
 }}
 >
 <span
 style={{
 fontSize: 12,
 fontWeight: 600,
 color: PD.textSec,
 }}
 >{t("salesmanPremium.stages.lost")} ({lostLeads.length})
 </span>
 <ChevronRight size={13} color={PD.textMuted} style={{ transform: lostOpen ? "rotate(90deg)" : "none", transition: "transform 0.15s" }} />
 </button>
 {lostOpen && (
 <div
 style={{
 display: "flex",
 flexDirection: "column",
 gap: 8,
 marginTop: 8,
 }}
 >
 {lostLeads.map((lead) => (
 <div
 key={lead.id}
 style={{
 background: PD.card,
 borderRadius: PD.radius.row,
 padding: "12px 14px",
 }}
 >
 <div
 style={{
 display: "flex",
 alignItems: "center",
 justifyContent: "space-between",
 gap: 6,
 }}
 >
 <p
 style={{
 margin: 0,
 fontSize: 13,
 fontWeight: 600,
 color: PD.textSec,
 flex: 1,
 minWidth: 0,
 overflow: "hidden",
 textOverflow: "ellipsis",
 whiteSpace: "nowrap",
 }}
 >
 {lead.buyer_name || "—"}
 </p>
 <div
 style={{
 display: "flex",
 alignItems: "center",
 gap: 4,
 flexShrink: 0,
 }}
 >
 {lead.loss_reason && (
 <span
 style={{
 fontSize: 10,
 padding: "1px 7px",
 borderRadius: 99,
 background: PD.raised,
 color: PD.textSec,
 whiteSpace: "nowrap",
 }}
 >
 {t(`salesmanPremium.lostReasons.${lead.loss_reason}`, { defaultValue: lead.loss_reason })}
 </span>
 )}
 <button
 onClick={() => setDeleteConfirmId(lead.id)}
 title={t("salesmanPremium.leads.deleteLead")}
 style={{
 background: "transparent",
 border: "none",
 color: PD.textMuted,
 cursor: "pointer",
 padding: 2,
 display: "flex",
 alignItems: "center",
 }}
 >
 <Trash2 size={12} />
 </button>
 </div>
 </div>
 <p
 style={{
 margin: "2px 0 0",
 fontSize: 11,
 color: PD.textMuted,
 }}
 >
 {timeAgo(lead.created_at)}
 </p>
 {deleteConfirmId === lead.id && (
 <div
 style={{
 display: "flex",
 alignItems: "center",
 gap: 6,
 marginTop: 6,
 flexWrap: "wrap",
 }}
 >
 <span
 style={{
 fontSize: 11,
 color: PD.accentText,
 fontWeight: 600,
 }}
 >{t("salesmanPremium.common.deleteQ")}
 </span>
 <button className="lk-red"
 onClick={() => handleDeleteLead(lead.id)}
 style={{
 fontSize: 10,
 padding: "6px 11px",
 borderRadius: PD.radius.pill,
 border: "none",
 color: PD.onAccent,
 cursor: "pointer",
 fontWeight: 600,
 }}
 >{t("salesmanPremium.common.yes")}
 </button>
 <button
 onClick={() => setDeleteConfirmId(null)}
 style={{
 fontSize: 10,
 padding: "6px 11px",
 borderRadius: PD.radius.pill,
 background: PD.raised,
 border: "none",
 color: PD.textSec,
 cursor: "pointer",
 }}
 >{t("salesmanPremium.common.no")}
 </button>
 </div>
 )}
 </div>
 ))}
 </div>
 )}
 </div>
 )}

 {/* LINK A CAR TO A LEAD — the "Link Car" button set linkCarLeadId and
     nothing rendered for it, so the button did nothing at all and leads were
     stuck without a car (which in turn left the loan desk with nothing to
     finance). Portalled per overlay rule 1: it opens from inside the lead
     drawer, which is itself a fixed panel. */}
 {linkCarLeadId && (() => {
 const target = leads.find((l) => l.id === linkCarLeadId);
 const name = target?.buyer_name || t("salesmanPremium.common.thisLead");
 const offer = linkCarMode === "offer";
 return (
 <CarPickerSheet
 title={t(offer ? "carPicker.offerTitle" : "carPicker.linkTitle")}
 subtitle={t(offer ? "carPicker.offerSub" : "carPicker.linkSub", { name })}
 cars={myListings}
 linkedId={offer ? null : target?.car_listing_id}
 excludeSold={offer}
 dealerCars={isBroker && !offer ? brokerCars : null}
 onPickDealer={(car) => { setLinkCarLeadId(null); setLinkCarMode("link"); setDealerPick({ car, lead: target }); }}
 onClose={() => { setLinkCarLeadId(null); setLinkCarMode("link"); }}
 onPick={(car) => {
 const leadId = linkCarLeadId;
 setLinkCarLeadId(null);
 setLinkCarMode("link");
 if (isModelCard(car)) { setVariantPick({ leadId, car, offer, target }); return; }
 handleLinkCar(leadId, car.id);
 if (offer && target) openOfferMessage(target, car);
 }}
 />
 );
 })()}

 {/* LEAD-VARIANT: a model card covers every variant; the lead must say which
     one (required) so the loan check prices the right car. */}
 {variantPick && (
 <VariantSheet
 car={variantPick.car}
 buyerName={variantPick.target?.buyer_name || t("salesmanPremium.common.thisLead")}
 PD={PD}
 labels={{
 title: t("salesmanPremium.variant.title"),
 sub: (car, name) => t("salesmanPremium.variant.sub", { car, name }),
 loading: t("salesmanPremium.variant.loading"),
 choose: t("salesmanPremium.variant.choose"),
 confirm: t("salesmanPremium.variant.confirm"),
 close: t("salesmanPremium.variant.close"),
 }}
 onClose={() => setVariantPick(null)}
 onDone={(variantId, variant) => {
 const vp = variantPick;
 setVariantPick(null);
 handleLinkCar(vp.leadId, vp.car.id, variantId, variant);
 if (vp.offer && vp.target) openOfferMessage(vp.target, vp.car);
 }}
 />
 )}

 {/* BROKER-2: a dealer car picked for a lead = register that buyer with the dealer (the
     buyer's consent is ticked there). The car is never linked to the lead itself: a broker
     cannot mark a dealer's car sold. */}
 {dealerPick && (
 <Suspense fallback={null}>
 <BrokerRegisterSheet
 car={dealerPick.car}
 dealerName={dealerPick.car.dealerName || "the dealer"}
 initialName={dealerPick.lead?.buyer_name || ""}
 initialPhone={dealerPick.lead?.phone || ""}
 leadId={dealerPick.lead?.id || null}
 onClose={() => setDealerPick(null)}
 onDone={() => { setDealerPick(null); loadBrokerRegs(); }}
 />
 </Suspense>
 )}

 {/* SET A FOLLOW-UP REMINDER — third time this exact shape has bitten this
     file. "Set reminder" set followUpModalLead and NOTHING rendered for it, so
     the button did nothing at all; saveFollowUp sat there with no caller. Same
     as the test-drive sheet (PREM-B2) and the Link Car modal above.
     This one was the most expensive of the three: follow_up_at was READ in
     four places and written in none, so no Premium rep could set a follow-up
     anywhere in the product — which silently emptied staleLeads, the KPI that
     counts on it, and the stage glow that pulses it.
     Portalled per overlay rule 1 (it opens from inside the lead drawer, itself
     a fixed panel). The back gesture closes it (useModalHistory). */}
 {followUpModalLead && createPortal(
 (() => {
 const fl = leads.find((l) => l.id === followUpModalLead.id) || followUpModalLead;
 const closeFollowUp = () => setFollowUpModalLead(null);
 // Build the preset dates from LOCAL parts, never toISOString(). Malaysia
 // is UTC+8, so toISOString().slice(0,10) before 8am local returns
 // YESTERDAY — "Tomorrow" would have quietly set today. Same local-parts
 // approach the reschedule picker already uses.
 const pad = (n) => String(n).padStart(2, "0");
 const localDay = (offsetDays) => {
 const d = new Date();
 d.setDate(d.getDate() + offsetDays);
 return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
 };
 return (
 <div onClick={closeFollowUp} style={{ position: "fixed", inset: 0, zIndex: 1100, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(3px)", display: "flex", alignItems: isMobile ? "flex-end" : "center", justifyContent: "center", padding: isMobile ? 0 : 20 }}>
 <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 460, background: PD.card, border: "none", borderRadius: isMobile ? "22px 22px 0 0" : PD.radius.card, padding: "18px 18px 24px", boxSizing: "border-box" }}>
 <p style={{ margin: "0 0 3px", fontSize: 14, fontWeight: 700, color: PD.text }}>{t("salesmanPremium.followUpModal.title")}</p>
 <p style={{ margin: "0 0 16px", fontSize: 11.5, color: PD.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
 {fl.buyer_name || t("salesmanPremium.common.thisLead")}
 </p>

 <p style={{ margin: "0 0 8px", fontSize: 10, fontWeight: 700, color: PD.textMuted, textTransform: "uppercase", letterSpacing: "0.1em" }}>{t("salesmanPremium.followUpModal.remindOn")}</p>
 <div style={{ display: "flex", gap: 6, marginBottom: 12, flexWrap: "wrap" }}>
 {[
 { label: t("salesmanPremium.followUpModal.tomorrow"), days: 1 },
 { label: t("salesmanPremium.followUpModal.inDays", { n: 2 }), days: 2 },
 { label: t("salesmanPremium.followUpModal.inDays", { n: 3 }), days: 3 },
 { label: t("salesmanPremium.followUpModal.nextWeek"), days: 7 },
 ].map(({ label, days }) => {
 const val = localDay(days);
 const on = followUpDate === val;
 return (
 <button key={label} onClick={() => setFollowUpDate(val)} style={{ fontSize: 12, padding: "6px 12px", borderRadius: 99, cursor: "pointer", fontFamily: "inherit", background: on ? PD.text : PD.raised, border: "none", color: on ? PD.card : PD.textSec, fontWeight: 600 }}>
 {label}
 </button>
 );
 })}
 </div>

 <DateField
 type="date"
 value={followUpDate}
 onChange={(e) => setFollowUpDate(e.target.value)}
 style={{ width: "100%", background: PD.raised, border: "none", colorScheme: "dark", borderRadius: PD.radius.row, color: PD.text, fontSize: 13, padding: "10px 12px", outline: "none", fontFamily: "inherit", boxSizing: "border-box", marginBottom: followUpDate ? 6 : 14 }}
 />
 {/* A native date input renders in the browser's locale and can show
     mm/dd/yyyy. Echo it back in Malaysian dd/mm/yyyy so a reminder is
     never set a month out because the field was read the US way. */}
 {followUpDate && (
 <p style={{ margin: "0 0 14px", fontSize: 11, color: PD.textSec }}>
 {t("salesmanPremium.followUpModal.setFor")} <span style={{ color: PD.text, fontWeight: 600 }}>{followUpDate.split("-").reverse().join("/")}</span>
 </p>
 )}

 <div style={{ display: "flex", gap: 8 }}>
 {fl.follow_up_at && (
 <button onClick={() => saveFollowUp(fl.id, null)} disabled={followUpSaving} style={{ flex: 1, padding: "11px 0", borderRadius: 99, background: PD.raised, border: "none", color: PD.accentText, fontSize: 13, fontWeight: 600, cursor: followUpSaving ? "not-allowed" : "pointer", fontFamily: "inherit", opacity: followUpSaving ? 0.5 : 1 }}>{t("salesmanPremium.common.clear")}</button>
 )}
 <button onClick={closeFollowUp} style={{ flex: 1, padding: "11px 0", borderRadius: 99, background: PD.raised, border: "none", color: PD.textSec, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>{t("salesmanPremium.common.cancel")}</button>
 <button className="lk-red"
 onClick={() => followUpDate && saveFollowUp(fl.id, followUpDate)}
 disabled={!followUpDate || followUpSaving}
 style={{ flex: 2, padding: "11px 0", borderRadius: 99, border: "none", color: "#fff", fontSize: 13, fontWeight: 700, cursor: (!followUpDate || followUpSaving) ? "not-allowed" : "pointer", fontFamily: "inherit", opacity: (!followUpDate || followUpSaving) ? 0.5 : 1 }}
 >
 {followUpSaving ? t("salesmanPremium.common.saving") : t("salesmanPremium.followUpModal.set")}
 </button>
 </div>
 </div>
 </div>
 );
 })(),
 document.body,
 )}

 {/* LEAD DETAIL SIDEBAR */}
 {drawerLeadId && (() => {
 const pl = leads.find(l => l.id === drawerLeadId);
 if (!pl) return null;
 const dSale = pl.car_listings ? null : dealerSaleFor(pl);
 const plCar = pl.car_listings || dSale?.car || null;
 const plCarName = plCar ? (plCar._label || [plCar.year, plCar.brand, plCar.model].filter(Boolean).join(" ")) : null;
 // The bank application this lead's loan check already became, if any.
 const plApp = appForCheck(checkByLead.get(pl.id));
 const plCarPrice = plCar?.selling_price? `RM ${Number(plCar.selling_price).toLocaleString("en-MY")}` : null;
 const plCarImg = Array.isArray(plCar?.images)? plCar.images.find(Boolean) || null : null;
 // LEAD-VARIANT: the linked car is a new-car model card (one card, every variant).
 const plModelCard = !dSale && pl.car_listing_id ? isModelCard(myListings.find((c) => c.id === pl.car_listing_id)) : false;
 const plHeat = getHeatScore(pl);
 const plHeatKey = pl.ai_score || leadScores[pl.id]?.score || plHeat.label;
 const plHeatColor = plHeatKey === "hot" ? PD.accentText : plHeatKey === "warm" ? PD.text : PD.textMuted;
 const plInitials = (pl.buyer_name || "?").split(" ").map(w => w[0]).slice(0,2).join("").toUpperCase();
 const plThread = threadByLead.get(pl.id) || null;
 const plIsPromptingLost = lostPromptId === pl.id;
 const plIsConfirmingDelete = deleteConfirmId === pl.id;
 const pbCar = pl.car_listings;
 const pbCarName = pbCar? `${pbCar.year || ""} ${pbCar.brand} ${pbCar.model}`.trim() : t("salesmanPremium.scripts.thisCar");
 const pbStage = pl.stage;
 const sl = (k, o) => t(`salesmanPremium.scripts.${k}`, o);
 const scripts = {
 price: { label: sl("price.label"), color: PD.text, lines: [sl("price.l1", { monthly: pbCar?.selling_price? Math.round(pbCar.selling_price * 0.9 * 1.245 / 84).toLocaleString() : "X" }), sl("price.l2"), sl("price.l3", { below: pbCar?.original_price && pbCar.original_price > pbCar.selling_price? sl("price.belowAsking", { amount: (pbCar.original_price - pbCar.selling_price).toLocaleString() }) : sl("price.marketPrice") })] },
 mileage: { label: sl("mileage.label"), color: PD.text, lines: [sl("mileage.l1", { car: pbCarName, km: pbCar?.mileage? Number(pbCar.mileage).toLocaleString() + "km" : sl("mileage.thisMileage") }), sl("mileage.l2"), sl("mileage.l3")] },
 timing: { label: sl("timing.label"), color: PD.text, lines: [sl("timing.l1"), sl("timing.l2"), sl("timing.l3")] },
 trust: { label: sl("trust.label"), color: PD.text, lines: [sl("trust.l1"), sl("trust.l2"), sl("trust.l3")] },
 };
 const close = () => { setDrawerLeadId(null); setEditingNoteId(null); setPlaybookLeadId(null); setExpandedActivityLeadId(null); setLostPromptId(null); setDeleteConfirmId(null); };
 return (
 <>
 {/* backdrop */}
 <div onClick={close} style={{ position: "fixed", inset: 0, zIndex: 40, background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)" }} />
 {/* panel */}
 <div style={{ position: "fixed", top: 0, right: 0, bottom: 0, zIndex: 50, width: 400, maxWidth: "100vw", background: PD.card, display: "flex", flexDirection: "column" }}>

 {/* header */}
 <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 20px", borderBottom: `1px solid ${PD.line}`, flexShrink: 0 }}>
 <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
 <div style={{ width: 36, height: 36, borderRadius: "50%", background: PD.raised, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 13, fontWeight: 700, color: PD.text }}>{plInitials}</div>
 <div style={{ minWidth: 0 }}>
 <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: PD.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><NetworkLogo platform={pl.lead_source} style={{ marginRight: 6, verticalAlign: "-2px" }} />{pl.buyer_name || "—"}</p>
 {/* One line: when it came in, from where, last move (the three date boxes and
     the source/activity row used to say this across two rows). */}
 <p style={{ margin: "1px 0 0", fontSize: 11, color: PD.textMuted, lineHeight: 1.4 }}>
 {[pl.created_at ? t("salesmanPremium.drawer.next.added", { when: fmtDayYear(pl.created_at, dateLocale) }) : null,
 pl.lead_source ? t(`salesmanPremium.source.${pl.lead_source}`, { defaultValue: String(pl.lead_source).replace(/_/g, " ") }) : null,
 pl.updated_at ? `${lastTouch(pl).contacted ? t("salesmanPremium.leads.lastContact") : t("salesmanPremium.leads.lastActivity")} ${timeAgo(lastTouch(pl).at)}` : null,
 ].filter(Boolean).join(" · ")}
 </p>
 </div>
 </div>
 <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
 <span style={{ fontSize: 10, fontWeight: 700, borderRadius: 99, padding: "2px 8px", background: PD.raised, color: plHeatColor }}>{t(`salesmanPremium.heat.${plHeatKey}`, { defaultValue: plHeatKey })}</span>
 <span style={{ fontSize: 10, fontWeight: 600, borderRadius: 99, padding: "2px 8px", background: PD.raised, color: PD.textSec, textTransform: "capitalize" }}>{stageLabel(pl.stage)}</span>
 <button onClick={close} aria-label={t("salesmanPremium.common.close", { defaultValue: "Close" })} style={{ background: PD.raised, border: "none", cursor: "pointer", color: PD.textSec, borderRadius: 99, padding: 8, display: "flex" }}>
 <X size={16} />
 </button>
 </div>
 </div>

 {/* scrollable body */}
 <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px", display: "flex", flexDirection: "column", gap: 22, WebkitOverflowScrolling: "touch" }}>

 {/* ORDER (LOANCHECK-1 v2 reorganisation, owner 2026-12-11 "it's messy"):
     who they are and how to reach them, the car, the loan, the next touch,
     then tools, add-ons and the lost/delete zone last. */}
 {/* CONTACT (owner 2026-12-12 redesign): the ways to reach them as buttons
     (WhatsApp the one red), then the number with its edit. The source, last
     activity and "Added" moved to the header line; the loan badge lives in
     the Loan card. */}
 <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
 {(() => {
 const okPhone = pl.phone && isValidMyPhone(pl.phone);
 const waNum = okPhone ? (() => { const dg = String(pl.phone).replace(/\D/g, ""); return dg.startsWith("6") ? dg : "6" + dg; })() : null;
 const act = { flex: 1, minWidth: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, height: 42, borderRadius: 99, border: "none", fontSize: 13, fontWeight: 600, textDecoration: "none", cursor: "pointer", fontFamily: "inherit" };
                    // OMNICHAT: a lead with a Facebook / Instagram conversation has the same Chat button.
                    if (!okPhone && !plThread && !drawerHasSocial) return null;
 return (
 <div style={{ display: "flex", gap: 8 }}>
 {okPhone && <a className="lk-red" href={`https://wa.me/${waNum}`} target="_blank" rel="noopener noreferrer" style={{ ...act, color: PD.onAccent }}><MessageCircle size={14} /> WhatsApp</a>}
 {okPhone && <a href={`tel:${pl.phone}`} style={{ ...act, background: PD.raised, color: PD.text }}><Phone size={13} /> {t("salesmanPremium.drawer.next.call")}</a>}
 {(plThread || drawerHasSocial) && (
 <button onClick={() => setChatSheet({ threadId: plThread?.id || null, leadId: pl.id, buyerName: pl.buyer_name || t("salesmanPremium.common.buyer"), carLabel: plCarName })}
 style={{ ...act, background: PD.raised, color: PD.text }}>
 <MessageSquare size={13} /> {t("salesmanPremium.drawer.next.chat")}
 {plThread?.seller_unread > 0 && (
 <span style={{ minWidth: 17, height: 17, borderRadius: 99, background: PD.accent, color: "#fff", fontSize: 10, fontWeight: 700, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 5px" }}>{plThread.seller_unread}</span>
 )}
 </button>
 )}
 </div>
 );
 })()}
 {/* CHAT-CRM: the buyer's Find me answers (budget, cash or loan, trade-in, when). */}
 {plThread && <LeadFindMePin threadId={plThread.id} theme="premium" />}
 <div style={{ display: "flex", flexDirection: "column", gap: 1, borderRadius: PD.radius.row, overflow: "hidden" }}>
 {/* Phone. Always present, because the row that matters most is the EMPTY
     one: a chat lead arrives with no number. */}
 <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "9px 11px", background: PD.raised }}>
 <Phone size={12} color={PD.textMuted} style={{ flexShrink: 0 }} />
 {editPhoneLeadId === pl.id? (
 <>
 <PhoneInput
 autoFocus
 value={editPhoneVal}
 onChange={setEditPhoneVal}
 onKeyDown={(e) => { if (e.key === "Enter") saveLeadPhone(pl.id); if (e.key === "Escape") setEditPhoneLeadId(null); }}
 aria-label={t("salesmanPremium.drawer.buyerPhone")}
 style={{ flex: 1, minWidth: 0, background: PD.hover, border: "none", colorScheme: "dark", borderRadius: 99, color: PD.text, fontSize: 12.5, padding: "5px 9px", outline: "none", fontFamily: "inherit", boxSizing: "border-box" }}
 prefixStyle={{ padding: "0 3px 0 0" }}
 inputStyle={{ padding: 0 }}
 />
 <button className="lk-red" onClick={() => saveLeadPhone(pl.id)} disabled={phoneSavingId === pl.id}
 style={{ flexShrink: 0, fontSize: 11, padding: "6px 12px", borderRadius: 99, border: "none", color: PD.onAccent, cursor: "pointer", fontWeight: 600, fontFamily: "inherit", opacity: phoneSavingId === pl.id? 0.5 : 1 }}>
 {phoneSavingId === pl.id? "\u2026" : t("salesmanPremium.common.save")}
 </button>
 <button onClick={() => setEditPhoneLeadId(null)}
 style={{ flexShrink: 0, background: "none", border: "none", color: PD.textMuted, cursor: "pointer", padding: 2, display: "flex" }} aria-label={t("salesmanPremium.common.cancel")}>
 <X size={13} />
 </button>
 </>
 ) : pl.phone? (
 <>
 <a href={`tel:${pl.phone}`} style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: PD.text, textDecoration: "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pl.phone}</a>
 <button onClick={() => { setEditPhoneLeadId(pl.id); setEditPhoneVal(pl.phone || ""); }}
 style={{ flexShrink: 0, background: "none", border: "none", color: PD.textMuted, cursor: "pointer", padding: 2, display: "flex" }} aria-label={t("salesmanPremium.drawer.editPhone")}>
 <Pencil size={11} />
 </button>
 {!isValidMyPhone(pl.phone) && (
 <span style={{ flexShrink: 0, fontSize: 11, color: PD.accent }}>{t("salesmanPremium.drawer.phoneLooksWrong")}</span>
 )}
 </>
 ) : (
 <button onClick={() => { setEditPhoneLeadId(pl.id); setEditPhoneVal(""); }}
 style={{ flex: 1, minWidth: 0, textAlign: "left", background: "none", border: "none", padding: 0, color: PD.textMuted, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit", display: "flex", alignItems: "center", gap: 6 }}>
 <Plus size={11} />{plThread? t("salesmanPremium.drawer.addNumberChat") : t("salesmanPremium.drawer.addNumber")}
 </button>
 )}
 </div>
 {pl.buyer_email && (
 <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "9px 11px", background: PD.raised }}>
 <Mail size={12} color={PD.textMuted} style={{ flexShrink: 0 }} />
 <a href={`mailto:${pl.buyer_email}`} style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: PD.text, textDecoration: "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pl.buyer_email}</a>
 </div>
 )}
 </div>
 </div>

 {/* NEXT STEP: viewing + follow-up as buttons, then Log call (LeadNextStep.jsx). */}
 <div>
 <p style={{ margin: "0 0 8px", fontSize: 10, color: PD.textMuted, textTransform: "uppercase", letterSpacing: "0.1em" }}>{t("salesmanPremium.drawer.next.title")}</p>
 <LeadNextStep lead={pl} appointments={appointments} locale={dateLocale} t={t} PD={PD}
 onBook={() => { setSellerBookingDate(defaultBookingSlot()); setSellerBookingLead(pl); }}
 onOpenViewing={() => { close(); switchTab("enquiries"); }}
 onRemind={() => { setFollowUpModalLead(pl); setFollowUpDate(pl.follow_up_at ? pl.follow_up_at.slice(0, 10) : ""); }}
 onLogCall={() => { setLogCallLeadId(pl.id); setCallOutcome("answered"); setCallNote(""); }} />
 </div>

 {/* THE CAR — the first thing a salesman needs and the thing this panel
     used to reduce to a single grey line under the buyer's name. */}
 <div>
 <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
 <p style={{ margin: 0, fontSize: 10, color: PD.textMuted, textTransform: "uppercase", letterSpacing: "0.1em" }}>{t("salesmanPremium.drawer.car")}</p>
 <button onClick={() => setLinkCarLeadId(pl.id)} style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 4, fontSize: 11, padding: "3px 9px", borderRadius: 99, background: PD.raised, border: "none", color: PD.text, cursor: "pointer", fontFamily: "inherit" }}>
 {plCar ? t("salesmanPremium.drawer.change") : <><Plus size={11} /> {t("salesmanPremium.linkCar.title")}</>}
 </button>
 </div>
 {plCar ? (
 <div style={{ display: "flex", gap: 11, padding: 10, borderRadius: PD.radius.row, background: PD.raised, border: "none" }}>
 {plCarImg ? (
 <img src={plCarImg} alt="" style={{ width: 78, height: 58, objectFit: "cover", borderRadius: 10, flexShrink: 0, background: PD.raised }} />
 ) : (
 <div style={{ width: 78, height: 58, borderRadius: 10, flexShrink: 0, background: PD.raised, display: "flex", alignItems: "center", justifyContent: "center" }}>
 <Car size={18} color={PD.textMuted} />
 </div>
 )}
 <div style={{ flex: 1, minWidth: 0 }}>
 {plModelCard ? (
 <ModelCarText listingId={pl.car_listing_id} value={pl.new_car_model_id} name={plCarName} fromPrice={plCarPrice} PD={PD}
 fromLabel={(price) => t("salesmanPremium.variant.from", { price })} />
 ) : (
 <>
 <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: PD.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
 {plCarName}{plCar.variant ? ` ${plCar.variant}` : ""}
 </p>
 {plCarPrice && <p style={{ margin: "2px 0 0", fontSize: 15, fontWeight: 700, color: PD.text }}>{plCarPrice}</p>}
 </>
 )}
 <p style={{ margin: "3px 0 0", fontSize: 11, color: PD.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
 {[dSale ? `Dealer's car · ${dSale.reg?.dealer_name || dSale.car._dealerName || "dealer"}` : null, plCar.mileage ? `${Number(plCar.mileage).toLocaleString("en-MY")} km` : null, plCar.transmission, plCar.colour].filter(Boolean).join(" · ") || t("salesmanPremium.drawer.noSpecs")}
 </p>
 </div>
 </div>
 ) : (
 <p style={{ margin: 0, padding: "12px 10px", borderRadius: PD.radius.row, background: PD.raised, border: "none", fontSize: 12, color: PD.textMuted, textAlign: "center" }}>
 {t("salesmanPremium.drawer.noCarYet")}
 </p>
 )}
 {plModelCard && (
 <LeadVariantField
 listingId={pl.car_listing_id} value={pl.new_car_model_id} PD={PD} saving={variantSaving === pl.id}
 onChange={(id, v) => handleSetVariant(pl.id, id, v)}
 labels={{ variant: t("salesmanPremium.variant.label"), change: t("salesmanPremium.variant.change"), needed: t("salesmanPremium.variant.needed") }}
 />
 )}
 {plModelCard && (
 <LeadRebateField
 listingId={pl.car_listing_id} variantId={pl.new_car_model_id} value={pl.car_rebate} PD={PD} saving={rebateSaving === pl.id}
 onSave={(rebate, price) => handleSetRebate(pl.id, rebate, price)}
 labels={{
 title: t("salesmanPremium.variant.rebate"), hint: t("salesmanPremium.variant.rebateHint"),
 tooBig: t("salesmanPremium.variant.rebateTooBig"),
 after: (price) => t("salesmanPremium.variant.rebateAfter", { price }),
 useLive: (price) => t("salesmanPremium.variant.rebateUseLive", { price }),
 }}
 />
 )}
 {/* BROKER-2: this buyer is registered on a dealer's car (shown above as the car). This block is
     the SALE: the hold, what you earn, and where a Won stands with the dealer. The dealer approves. */}
 {(() => {
 const reg = dSale?.reg || brokerRegForLead(pl);
 if (!reg) return null;
 const holding = reg.status === "registered" && new Date(reg.hold_until) > new Date();
 const claimed = reg.status === "registered" && !!reg.sale_claimed_at;
 const disputed = reg.status === "registered" && !claimed && !!reg.claim_disputed_at;
 const earn = Number(reg.status === "sold" ? reg.commission_amount : reg.commission_agreed) || 0;
 let headline; let tone = PD.textSec;
 if (reg.status === "sold") { headline = reg.paid_at ? t("salesmanPremium.ds.approvedPaid") : t("salesmanPremium.ds.approvedOwed", { amount: brokerMoney(earn) }); tone = PD.up; }
 else if (claimed) { headline = t("salesmanPremium.ds.waitingApprove", { dealer: reg.dealer_name }); tone = PD.text; }
 else if (disputed) { headline = t("salesmanPremium.ds.notConfirmed", { dealer: reg.dealer_name }); tone = PD.accentText; }
 else if (holding) { headline = t("salesmanPremium.ds.heldUntil", { date: brokerDate(reg.hold_until) }); tone = PD.up; }
 else headline = t("salesmanPremium.ds.holdEnded", { date: brokerDate(reg.hold_until) });
 return (
 <div style={{ marginTop: 8, padding: "10px 11px", borderRadius: PD.radius.row, background: PD.raised }}>
 <p style={{ margin: 0, fontSize: 10, color: PD.textMuted, textTransform: "uppercase", letterSpacing: "0.1em" }}>{t("salesmanPremium.ds.title")}</p>
 <p style={{ margin: "3px 0 0", fontSize: 13, fontWeight: 600, color: tone }}>{headline}</p>
 {reg.status !== "sold" && (
 <p style={{ margin: "3px 0 0", fontSize: 11.5, color: PD.textMuted, lineHeight: 1.45 }}>
 {earn > 0 ? t("salesmanPremium.ds.earn", { amount: brokerMoney(earn) }) + " " : ""}{claimed ? t("salesmanPremium.ds.told") : t("salesmanPremium.ds.markWon")}
 </p>
 )}
 </div>
 );
 })()}
 </div>

 {/* QUOTE-FROM-LEAD (owner, 2026-12-20): a lead saved from Live gets its quote here, with the
     figures the buyer asked about on the Live (LeadQuoteBlock). Shows only when the note has a Live line. */}
 {!dSale && (
 <LeadQuoteBlock lead={pl} userId={userId} PD={PD} lang={i18n.language?.startsWith("ms") ? "ms" : "en"}
 carLabel={plCarName || ""} t={(k, o) => t(`salesmanPremium.leadQuote.${k}`, o)}
 onPoster={(() => { const own = myListings.find((c) => c.id === pl.car_listing_id); return own ? (init) => { setPosterInit(init); setPosterCar(own); } : null; })()} />
 )}

 {/* LOAN CHECK (IDEA-23, LOANCHECK-1 v2): send the buyer the link, see how far
     they got, the result, documents and consent, all here (LoanLinkBlocks.jsx). */}
 <div>
 <p style={{ margin: "0 0 8px", fontSize: 10, color: PD.textMuted, textTransform: "uppercase", letterSpacing: "0.1em" }}>{lc.link.title}</p>
 <LoanLinkPanel
 lead={pl} check={checkByLead.get(pl.id) || null} lc={lc} PD={PD} timeAgo={timeAgo} dateLocale={dateLocale}
 sellerName={profile?.full_name || ""}
 carLabel={plCarName ? `${plCarName}${plCar?.variant && !plModelCard ? ` ${plCar.variant}` : ""}` : ""}
 carPrice={plCar?.selling_price || null}
 variantCardId={plModelCard ? pl.car_listing_id : null}
 onReprice={(price) => repriceLeadCheck(pl.id, price)}
 onSaveRebate={plModelCard ? (rebate, price) => handleSetRebate(pl.id, rebate, price) : null}
 onRowChange={(row) => setLoanChecks((p) => [row, ...p.filter((c) => c.id !== row.id)])}
 onInPerson={() => { close(); openLoanCheck(dSale?.car && !dSale.car._label ? { ...pl, car_listings: dSale.car } : pl); }}
 applyLabel={plApp ? lc.openApp : null}
 appWord={plApp ? lc.appPill[["Approved", "Declined"].includes(plApp.status) ? plApp.status : "open"] : null}
 onStartApplication={(row) => { close(); applyOrOpen(row, pl); }}
 practice={practiceIds.has(pl.id)}
 onLinkMade={pl.id === practiceLeadId ? setPracticeUrl : null}
 />
 </div>

 {/* NOTES (Log call + Set reminder moved up to Next step, 2026-12-12). */}
 <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
 {/* Notes */}
 <div>
 <p style={{ margin: "0 0 6px", fontSize: 10, color: PD.textMuted, textTransform: "uppercase", letterSpacing: "0.1em" }}>{t("salesmanPremium.drawer.notes")}</p>
 {editingNoteId === pl.id? (
 <div>
 <textarea autoFocus value={editNoteVal} onChange={e => setEditNoteVal(e.target.value)} rows={3} style={{ width: "100%", background: PD.raised, border: "none", borderRadius: 12, color: PD.text, fontSize: 13, padding: "8px 11px", resize: "none", outline: "none", fontFamily: "inherit", boxSizing: "border-box" }} />
 <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
 <button className="lk-red" onClick={() => saveLeadNote(pl.id)} disabled={notesSavingId === pl.id} style={{ fontSize: 12, padding: "8px 16px", borderRadius: 99, border: "none", color: PD.onAccent, cursor: "pointer", fontWeight: 600, opacity: notesSavingId === pl.id? 0.5 : 1 }}>{notesSavingId === pl.id? "…" : t("salesmanPremium.common.save")}</button>
 <button onClick={() => setEditingNoteId(null)} style={{ fontSize: 12, padding: "7px 14px", borderRadius: 99, background: PD.raised, border: "none", color: PD.textMuted, cursor: "pointer" }}>{t("salesmanPremium.common.cancel")}</button>
 </div>
 </div>
 ) : pl.notes? (
 <p onClick={() => { setEditingNoteId(pl.id); setEditNoteVal(pl.notes || ""); }} style={{ margin: 0, fontSize: 13, color: PD.textSec, cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
 <Pencil size={12} /> "{pl.notes}"
 </p>
 ) : (
 <button onClick={() => { setEditingNoteId(pl.id); setEditNoteVal(""); }} style={{ fontSize: 13, padding: "8px 12px", borderRadius: 99, background: PD.raised, border: "none", color: PD.textMuted, cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: 7, fontFamily: "inherit", width: "100%" }}>
 <Pencil size={12} />{t("salesmanPremium.drawer.addNote")}
 </button>
 )}
 </div>

 </div>

 {/* TOOLS: history, objection scripts, re-score and the AI reply draft. */}
 <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
 <p style={{ margin: "0 0 8px", fontSize: 10, color: PD.textMuted, textTransform: "uppercase", letterSpacing: "0.1em" }}>{t("salesmanPremium.drawer.tools")}</p>
 {/* Tool row 2 */}
 <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
 {["negotiating","viewing_booked","test_drive","contacted"].includes(pbStage) && <button onClick={() => { setExpandedActivityLeadId(null); setPlaybookLeadId(playbookLeadId === pl.id? null : pl.id); }} style={{ fontSize: 12, padding: "7px 12px", borderRadius: 99, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontFamily: "inherit", borderRadius: 99, background: playbookLeadId === pl.id? PD.text : PD.raised, border: "none", color: playbookLeadId === pl.id? PD.card : PD.textSec }}>{t("salesmanPremium.drawer.scripts")}
 </button>}
 <button onClick={() => { setPlaybookLeadId(null); if (expandedActivityLeadId === pl.id) setExpandedActivityLeadId(null); else fetchLeadActivities(pl.id); }} style={{ fontSize: 12, padding: "7px 12px", borderRadius: 99, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontFamily: "inherit", borderRadius: 99, background: expandedActivityLeadId === pl.id? PD.text : PD.raised, border: "none", color: expandedActivityLeadId === pl.id? PD.card : PD.textSec }}>
 <History size={12} />{t("salesmanPremium.drawer.history")}
 </button>
 {AI_FEATURES_ENABLED && isPremium && (
 <button onClick={() => rescoreLead(pl)} style={{fontSize:12,padding:"7px 12px",borderRadius: 99,background:PD.raised,border:"none",color:PD.textSec,cursor:"pointer",display:"flex",alignItems:"center",gap:6,fontFamily:"inherit"}}>
 {leadScores[pl.id]?.loading? t("salesmanPremium.drawer.scoring") : t("salesmanPremium.drawer.rescore")}
 </button>
 )}
 </div>

 {/* Activity timeline */}
 {expandedActivityLeadId === pl.id && (
 <div style={{ background: PD.raised, border: "none", borderRadius: PD.radius.row, padding: "12px 14px" }}>
 <p style={{ margin: "0 0 10px", fontSize: 10, fontWeight: 700, color: PD.textMuted, textTransform: "uppercase", letterSpacing: "0.08em" }}>{t("salesmanPremium.drawer.activityHistory")}</p>
 {activitiesLoadingId === pl.id? (
 <p style={{ fontSize: 12, color: PD.textMuted, margin: 0 }}>{t("salesmanPremium.common.loading")}</p>
 ) : (leadActivities[pl.id] || []).length === 0? (
 <p style={{ fontSize: 12, color: PD.textMuted, margin: 0 }}>{t("salesmanPremium.drawer.noActivity")}</p>
 ) : (
 <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
 {(leadActivities[pl.id] || []).map((act, i) => {
 const icon = act.activity_type === "whatsapp_sent"? "" : act.activity_type === "call_logged"? "" : act.activity_type === "called"? "" : act.activity_type === "stage_changed"? "" : "";
 return (
 <div key={act.id || i} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
 <span style={{ fontSize: 13, flexShrink: 0 }}>{icon}</span>
 <div style={{ flex: 1, minWidth: 0 }}>
 <p style={{ margin: 0, fontSize: 13, color: PD.textSec }}>{act.activity_type === "stage_changed"? `${act.from_stage ? stageLabel(act.from_stage) : "?"} → ${act.to_stage ? stageLabel(act.to_stage) : "?"}` : act.note || act.activity_type}</p>
 <p style={{ margin: 0, fontSize: 11, color: PD.textMuted }}>{timeAgo(act.created_at)}</p>
 </div>
 </div>
 );
 })}
 </div>
 )}
 </div>
 )}

 {/* Objection Scripts */}
 {playbookLeadId === pl.id && ["negotiating","viewing_booked","test_drive","contacted"].includes(pbStage) && (
 <div style={{ background: PD.raised, border: "none", borderRadius: PD.radius.row, padding: "12px 14px" }}>
 <p style={{ margin: "0 0 10px", fontSize: 10, fontWeight: 700, color: PD.text, textTransform: "uppercase", letterSpacing: "0.08em" }}>{t("salesmanPremium.drawer.objectionScripts")}</p>
 {Object.entries(scripts).map(([key, s]) => (
 <div key={key} style={{ marginBottom: 10 }}>
 <p style={{ margin: "0 0 5px", fontSize: 11, fontWeight: 600, color: s.color }}>{s.label}</p>
 {s.lines.map((line, lineIdx) => {
 const lineKey = `${pl.id}-${key}-${lineIdx}`;
 const isCopied = copiedScriptLine === lineKey;
 return (
 <div key={lineIdx} style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 4, overflowX: "hidden" }}>
 <p style={{ margin: 0, fontSize: 12, color: PD.textMuted, lineHeight: 1.55, flex: 1, minWidth: 0, wordBreak: "break-word", whiteSpace: "pre-wrap" }}>{line}</p>
 <button onClick={() => { navigator.clipboard.writeText(line.replace(/^"|"$/g,"")); setCopiedScriptLine(lineKey); setTimeout(() => setCopiedScriptLine(null), 1500); }} style={{ background: "none", border: "none", color: isCopied? PD.up : PD.textMuted, cursor: "pointer", padding: 0, flexShrink: 0 }}>
 {isCopied? <Check size={12} /> : <Copy size={12} />}
 </button>
 </div>
 );
 })}
 </div>
 ))}
 </div>
 )}

 {/* AI WA Reply: hidden until AI is switched on (aiFeatureFlag.js) */}
 {AI_FEATURES_ENABLED && isPremium && pl.buyer_name && pl.phone && (
 <div>
 <p style={{margin:"0 0 6px",fontSize:11,fontWeight:600,color:PD.textMuted,textTransform:"uppercase",letterSpacing:"0.06em"}}>{t("salesmanPremium.drawer.aiWaReply")}</p>
 {!aiWaReplies[pl.id]? (
 <button onClick={() => generateAiWaReply(pl)} disabled={waReplyLoading[pl.id]} style={{fontSize:11,padding:"6px 12px",borderRadius: 99,background:PD.raised,border:"none",color:PD.textSec,cursor:"pointer"}}>
 {waReplyLoading[pl.id]? t("salesmanPremium.drawer.generating") : t("salesmanPremium.drawer.generateReply")}
 </button>
 ) : (
 <div>
 <textarea readOnly value={aiWaReplies[pl.id]} rows={4} style={{width:"100%",background:PD.raised,border:"none",borderRadius: 12,color:PD.text,fontSize:12,padding:"8px 10px",resize:"none",boxSizing:"border-box"}}/>
 <div style={{display:"flex",gap:6,marginTop:6}}>
 <button onClick={() => {navigator.clipboard.writeText(aiWaReplies[pl.id]);setWaReplyCopied(p=>({...p,[pl.id]:true}));setTimeout(()=>setWaReplyCopied(p=>({...p,[pl.id]:false})),1500);}} style={{fontSize:10,padding:"4px 10px",borderRadius: 99,background:PD.raised,border:"none",color:PD.textSec,cursor:"pointer"}}>{waReplyCopied[pl.id]?t("salesmanPremium.common.copied"):t("salesmanPremium.common.copy")}</button>
 {pl.phone && <button data-usage="wa_link" onClick={()=>{const ph=pl.phone.replace(/\D/g,"");window.open(`https://wa.me/${ph.startsWith("6")?ph:"6"+ph}?text=${encodeURIComponent(aiWaReplies[pl.id])}`,"_blank");}} style={{fontSize:10,padding:"4px 10px",borderRadius: 99,background:PD.raised,border:"none",color:PD.up,cursor:"pointer"}}>{t("salesmanPremium.drawer.sendViaWa")}</button>}
 <button onClick={()=>setAiWaReplies(p=>{const n={...p};delete n[pl.id];return n;})} style={{fontSize:10,padding:"4px 10px",borderRadius: 99,background:PD.raised,border:"none",color:PD.textMuted,cursor:"pointer"}}>{t("salesmanPremium.drawer.regenerate")}</button>
 </div>
 </div>
 )}
 </div>
 )}

 </div>

 {/* Divider */}
 <div style={{ borderTop: `1px solid ${PD.line}` }} />

 {/* Deal add-ons — paid upsells from this salesman's own catalogue
     (Listings > Add-ons), attached to this specific deal. This is the
     back-end gross on the sale, as opposed to a car's free
     included_services. */}
 <div>
 <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
 <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: PD.textMuted, textTransform: "uppercase", letterSpacing: "0.06em" }}>{t("salesmanPremium.drawer.addons")}</p>
 {dealAddons.length > 0 && (
 <span style={{ fontSize: 12, fontWeight: 700, color: PD.text }}>
 RM {dealAddons.reduce((sum, a) => sum + (Number(a.sold_price) || 0), 0).toLocaleString("en-MY")}
 </span>
 )}
 </div>
 {addonsLoading? (
 <p style={{ fontSize: 12, color: PD.textMuted, margin: 0 }}>{t("salesmanPremium.common.loading")}</p>
 ) : (
 <>
 {dealAddons.map((a) => (
 <div key={a.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 10px", marginBottom: 4, background: PD.raised, border: "none", borderRadius: 12 }}>
 <span style={{ fontSize: 12, color: PD.text, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.dealer_products?.name || "—"}</span>
 <span style={{ fontSize: 12, fontWeight: 600, color: PD.text, flexShrink: 0 }}>RM {Number(a.sold_price || 0).toLocaleString("en-MY")}</span>
 <button onClick={() => handleRemoveAddon(a.id)} title={t("salesmanPremium.drawer.removeAddon")} style={{ background: "none", border: "none", cursor: "pointer", color: PD.textMuted, display: "flex", padding: 2, flexShrink: 0 }}>
 <X size={13} />
 </button>
 </div>
 ))}
 {!showAttachAddon? (
 <button onClick={() => { setShowAttachAddon(true); setAddonForm({ product_id: "", sold_price: "" }); }} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 5, width: "100%", fontSize: 12, fontWeight: 600, padding: "8px 12px", borderRadius: 99, background: PD.raised, border: "none", color: PD.text, cursor: "pointer", fontFamily: "inherit" }}>
 <Plus size={12} /> {t("salesmanPremium.drawer.attachAddon")}
 </button>
 ) : (
 <div style={{ background: PD.raised, border: "none", borderRadius: PD.radius.row, padding: 12 }}>
 {addonCatalogue.length === 0? (
 <p style={{ fontSize: 12, color: PD.textMuted, margin: "0 0 8px", lineHeight: 1.5 }}>{t("salesmanPremium.drawer.noCatalogue")}</p>
 ) : (
 <>
 <Select
 value={addonForm.product_id}
 onChange={(e) => { const sel = addonCatalogue.find((pr) => pr.id === e.target.value); setAddonForm((f) => ({ ...f, product_id: e.target.value, sold_price: sel? String(sel.selling_price) : f.sold_price })); }}
 style={{ width: "100%", background: PD.raised, border: "none", borderRadius: 12, padding: "8px 10px", color: PD.text, fontSize: 12, fontFamily: "inherit", marginBottom: 6, boxSizing: "border-box" }}
 >
 <option value="">{t("salesmanPremium.drawer.selectProduct")}</option>
 {addonCatalogue.map((pr) => (
 <option key={pr.id} value={pr.id}>{pr.name} — RM {Number(pr.selling_price || 0).toLocaleString("en-MY")}</option>
 ))}
 </Select>
 <input
 type="number"
 min="0"
 value={addonForm.sold_price}
 onChange={(e) => setAddonForm((f) => ({ ...f, sold_price: e.target.value }))}
 placeholder={t("salesmanPremium.drawer.soldAtPh")}
 style={{ width: "100%", background: PD.raised, border: "none", borderRadius: 12, padding: "8px 10px", color: PD.text, fontSize: 12, fontFamily: "inherit", marginBottom: 8, boxSizing: "border-box" }}
 />
 </>
 )}
 <div style={{ display: "flex", gap: 6 }}>
 <button onClick={() => setShowAttachAddon(false)} style={{ flex: 1, padding: "7px", borderRadius: 99, background: PD.raised, border: "none", color: PD.textMuted, fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>{t("salesmanPremium.common.cancel")}</button>
 {addonCatalogue.length > 0 && (
 <button className="lk-red" onClick={handleAttachAddon} disabled={attachingAddon ||!addonForm.product_id ||!addonForm.sold_price} style={{ flex: 1, padding: "7px", borderRadius: 99, border: "none", color: "#fff", fontSize: 12, fontWeight: 600, cursor: "pointer", opacity: (!addonForm.product_id ||!addonForm.sold_price || attachingAddon)? 0.5 : 1, fontFamily: "inherit" }}>
 {attachingAddon? t("salesmanPremium.drawer.attaching") : t("salesmanPremium.drawer.attach")}
 </button>
 )}
 </div>
 </div>
 )}
 </>
 )}
 </div>

 {/* Divider */}
 <div style={{ borderTop: `1px solid ${PD.line}` }} />

 {/* Lost / Delete zone */}
 {plIsPromptingLost? (
 <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
 <span style={{ fontSize: 11, color: PD.textSec, fontWeight: 600, marginRight: 2 }}>{t("salesmanPremium.drawer.whyLost")}</span>
 {LOST_REASONS.map(r => (
 <button key={r} onClick={() => handleLostReason(pl.id, r)} disabled={lostSavingId === pl.id} style={{ fontSize: 11, padding: "6px 10px", borderRadius: 99, background: PD.raised, border: "none", color: PD.textSec, cursor: "pointer", opacity: lostSavingId === pl.id? 0.5 : 1, fontFamily: "inherit" }}>
 {lostSavingId === pl.id? "…" : t(`salesmanPremium.lostReasons.${r}`, { defaultValue: r })}
 </button>
 ))}
 <button onClick={() => setLostPromptId(null)} aria-label={t("salesmanPremium.common.cancel")} style={{ display: "flex", padding: 6, background: "transparent", border: "none", color: PD.textMuted, cursor: "pointer" }}><X size={13} /></button>
 </div>
 ) : plIsConfirmingDelete? (
 <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
 <span style={{ fontSize: 13, color: PD.accentText, fontWeight: 600 }}>{t("salesmanPremium.drawer.deleteThisLead")}</span>
 <button className="lk-red" onClick={() => handleDeleteLead(pl.id)} disabled={deletingLeadId === pl.id} style={{ fontSize: 12, padding: "8px 16px", borderRadius: 99, border: "none", color: PD.onAccent, cursor: "pointer", fontWeight: 600, opacity: deletingLeadId === pl.id? 0.5 : 1, fontFamily: "inherit" }}>{deletingLeadId === pl.id? "…" : t("salesmanPremium.common.yesDelete")}</button>
 <button onClick={() => setDeleteConfirmId(null)} style={{ fontSize: 12, padding: "7px 14px", borderRadius: 99, background: PD.raised, border: "none", color: PD.textMuted, cursor: "pointer", fontFamily: "inherit" }}>{t("salesmanPremium.common.no")}</button>
 </div>
 ) : (
 <div style={{ display: "flex", gap: 8 }}>
 {pl.stage!== "won" && pl.stage!== "closed_won" && (
 <button onClick={() => { setDeleteConfirmId(null); setLostPromptId(pl.id); }} style={{ fontSize: 13, padding: "8px 14px", borderRadius: 99, background: PD.raised, border: "none", color: PD.accentText, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontFamily: "inherit" }}>{t("salesmanPremium.drawer.markLost")}
 </button>
 )}
 <button onClick={() => { setLostPromptId(null); setDeleteConfirmId(pl.id); }} style={{ fontSize: 13, padding: "8px 14px", borderRadius: 99, background: PD.raised, border: "none", color: PD.textMuted, cursor: "pointer", display: "flex", alignItems: "center", gap: 6, fontFamily: "inherit" }}>
 <Trash2 size={13} />{t("salesmanPremium.common.delete")}
 </button>
 </div>
 )}

 </div>
 </div>
 </>
 );
 })()}

 </div>
 );
 };

 // RENDER ENQUIRIES 

 const renderEnquiries = () => {
 // Lead History log — LEAD-CENTRIC: every lead is its own entry so a new lead
 // never disappears behind an enquiry sharing its phone. Only PURE enquiries
 // (no lead yet on that phone) are appended, so a brand-new, not-yet-converted
 // enquiry still surfaces with its quick actions. Ported from Lite.
 const leadByPhone = new Map();
 leads.forEach((l) => {
 const p = normalizePhone(l.phone);
 if (p &&!leadByPhone.has(p)) leadByPhone.set(p, l);
 });
 const leadPhones = new Set(leads.map((l) => normalizePhone(l.phone)).filter(Boolean));
 const leadItems = leads.map((l) => ({
 id: `lead_${l.id}`,
 buyer_name: l.buyer_name,
 buyer_phone: l.phone,
 buyer_message: l.notes,
 status: "has_lead",
 created_at: l.created_at,
 car_listings: l.car_listings,
 _lead: l,
 }));
 const pureEnquiries = enquiries.filter((e) => {
 const p = normalizePhone(e.buyer_phone);
 return!p ||!leadPhones.has(p);
 });
 const historyItems = [...pureEnquiries, ...leadItems];

 // premiumDark (SIMPLE-2): tone, no borders. The "Lead history (N)" heading
 // repeated the pill above it, so the list starts straight away.
 const enqBtn = { fontSize: 12, fontWeight: 600, padding: "8px 14px", borderRadius: PD.radius.pill, background: PD.raised, border: "none", color: PD.text, cursor: "pointer", fontFamily: "inherit" };
 const enqPill = { fontSize: 11, fontWeight: 600, padding: "2px 9px", borderRadius: PD.radius.pill, flexShrink: 0, background: PD.raised, color: PD.textSec, whiteSpace: "nowrap" };
 return (
 <div>
 {historyItems.length === 0 && (
 <div style={{ padding: "40px 16px", textAlign: "center", background: PD.card, borderRadius: PD.radius.card }}>
 <MessageSquare size={28} color={PD.textMuted} style={{ marginBottom: 8 }} />
 <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: PD.text }}>{t("salesmanPremium.inbox.noLeadHistory")}</p>
 <p style={{ margin: "6px 0 14px", fontSize: 12, color: PD.textSec }}>{t("salesmanPremium.inbox.noLeadHistorySub")}</p>
 <button className="lk-red" onClick={() => switchTab("listings")} style={{ ...enqBtn, background: undefined, color: PD.onAccent }}>
 {t("salesmanPremium.inbox.goToListings")}
 </button>
 </div>
 )}
 <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
 {[...historyItems].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map((enq) => {
 const car = enq.car_listings;
 const isNew = enq.status === "new";
 const matchedLead = enq._lead || leadByPhone.get(normalizePhone(enq.buyer_phone));
 const liveStage = matchedLead?.stage;
 // Stage pills keep their per-stage colours, same as the Leads tab (owner).
 const stageC = liveStage? (STAGE_COLOR[liveStage] || STAGE_NEUTRAL) : null;
 const isExpanded = expandedEnqId === enq.id;
 const carName = car ? [car.year, car.brand, car.model].filter(Boolean).join(" ") : null;
 return (
 <div
 key={enq.id}
 onClick={() => setExpandedEnqId(isExpanded? null : enq.id)}
 style={{ background: PD.card, borderRadius: PD.radius.row, padding: "12px 14px", cursor: "pointer" }}
 >
 {/* Name + state on one line, then car · time on one line. */}
 <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
 <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: PD.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
 {enq.buyer_name || "—"}
 </p>
 {isNew? (
 <span style={{ ...enqPill, background: PD.accent, color: PD.onAccent }}>{t("salesmanPremium.stages.new")}</span>
 ) : liveStage? (
 <span style={{ ...enqPill, background: stageC.bg, color: stageC.tx, textTransform: "capitalize" }}>{stageLabel(liveStage)}</span>
 ) : (
 <span style={{ ...enqPill, color: PD.up }}>{t("salesmanPremium.inbox.converted")}</span>
 )}
 </div>
 <p style={{ margin: "3px 0 0", fontSize: 12, color: PD.textSec, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
 {carName ? `${carName} · ` : ""}<span style={{ color: PD.textMuted }}>{preciseAgo(enq.created_at, nowTick, timeLabels)}</span>
 </p>
 {/* Message: shown on a new enquiry, or once the row is opened */}
 {(isNew || isExpanded) && enq.buyer_message && (
 <p style={{ margin: "10px 0 0", padding: "8px 11px", background: PD.raised, borderRadius: 10, fontSize: 13, color: PD.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: isExpanded ? "normal" : "nowrap" }}>
 {enq.buyer_message}
 </p>
 )}
 {/* Opened row: the phone, with WhatsApp beside it */}
 {isExpanded && !isNew && enq.buyer_phone && (
 <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
 <span style={{ fontSize: 12, color: PD.textSec, display: "inline-flex", alignItems: "center", gap: 5 }}><Phone size={12} /> {enq.buyer_phone}</span>
 <a
 href={`https://wa.me/${enq.buyer_phone.replace(/\D/g, "").replace(/^0/, "6")}?text=${encodeURIComponent(`Hi ${enq.buyer_name || ""}!`)}`}
 onClick={(e) => e.stopPropagation()}
 style={{ ...enqBtn, padding: "4px 10px", fontSize: 11, textDecoration: "none" }}
 >WhatsApp</a>
 </div>
 )}
 {/* New enquiry: reply is the one red button, templates sit beside it */}
 {isNew && enq.buyer_phone && (
 <div onClick={(e) => e.stopPropagation()} style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
 <button className="lk-red"
 onClick={async () => {
 const phone = enq.buyer_phone.replace(/\D/g, "");
 const enqCar = enq.car_listings;
 const carName = enqCar? `${enqCar.brand} ${enqCar.model}` : "kereta";
 const msg = encodeURIComponent(`Hi ${enq.buyer_name || ""}! Thank you for your enquiry on the ${carName}. I'm here to help — when would be a good time to chat? 😊`);
 // Persist first, WhatsApp hand-off last — navigating the current
 // tab to WhatsApp can suspend the page before pending writes finish.
 await supabase.from("whatsapp_enquiries").update({ status: "responded" }).eq("id", enq.id);
 setEnquiries((p) => p.map((e) => e.id === enq.id? { ...e, status: "responded" } : e));
 await autoCreateLeadFromEnq(enq);
 openWhatsApp(`https://wa.me/${phone.startsWith("6")? phone : "6" + phone}?text=${msg}`);
 }}
 style={{ ...enqBtn, background: undefined, color: PD.onAccent, display: "inline-flex", alignItems: "center", gap: 6 }}
 >
 <MessageCircle size={13} /> {t("salesmanPremium.inbox.waReply")}
 </button>
 <button
 onClick={() => setOpenTemplateId(openTemplateId === enq.id? null : enq.id)}
 aria-expanded={openTemplateId === enq.id}
 style={{ ...enqBtn, background: openTemplateId === enq.id ? PD.hover : PD.raised }}
 >
 {t("salesmanPremium.inbox.templates")} ▾
 </button>
 </div>
 )}
 {/* Template picker: one neutral list, no colour per template */}
 {isNew && openTemplateId === enq.id && (
 <div onClick={(e) => e.stopPropagation()} style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4 }}>
 {[
 { key: "chat", label: t("salesmanPremium.inbox.tplChat") },
 { key: "test_drive", label: t("salesmanPremium.inbox.tplTestDrive") },
 { key: "budget", label: t("salesmanPremium.inbox.tplBudget") },
 { key: "deposit", label: t("salesmanPremium.inbox.tplDeposit") },
 ].map(({ key, label }) => (
 <button
 key={key}
 onClick={() => fireTemplate(enq, key)}
 style={{ textAlign: "left", fontSize: 12, padding: "9px 12px", borderRadius: 10, background: PD.raised, border: "none", color: PD.text, cursor: "pointer", fontFamily: "inherit" }}
 >
 {label}
 </button>
 ))}
 </div>
 )}
 </div>
 );
 })}
 </div>
 </div>
 );
 };

 // RENDER BOOKINGS 

 const renderBookings = () => {
 const aptIsToday = (iso) => {
 if (!iso) return false;
 const d = new Date(iso), t = new Date();
 return d.getDate() === t.getDate() && d.getMonth() === t.getMonth() && d.getFullYear() === t.getFullYear();
 };
 const aptIsNew = (iso) => iso && Date.now() - new Date(iso).getTime() < 2 * 60 * 60 * 1000;

 // premiumDark (SIMPLE-2): every status pill is the same tone; only the
 // word's colour changes. Red = waiting on you, mint = confirmed (the one
 // green), the rest neutral. It was six hues, amber and purple among them.
 const statusColors = {
 pending: { bg: PD.raised, border: "transparent", tx: PD.accentText },
 confirmed: { bg: PD.raised, border: "transparent", tx: PD.up },
 rescheduled: { bg: PD.raised, border: "transparent", tx: PD.text },
 cancelled: { bg: PD.raised, border: "transparent", tx: PD.textMuted },
 completed: { bg: PD.raised, border: "transparent", tx: PD.textMuted },
 no_show: { bg: PD.raised, border: "transparent", tx: PD.textSec },
 };
 const bkBtn = { display: "flex", alignItems: "center", justifyContent: "center", gap: 5, fontSize: 12, fontWeight: 600, padding: "8px 12px", borderRadius: PD.radius.pill, background: PD.raised, border: "none", color: PD.text, cursor: "pointer", fontFamily: "inherit", textDecoration: "none" };
 const bkPrimary = { ...bkBtn, background: undefined, flex: 1, color: PD.onAccent, fontWeight: 700 };
 const bkInput = { width: "100%", background: PD.raised, border: "none", borderRadius: 10, color: PD.text, fontSize: 13, padding: "9px 11px", outline: "none", boxSizing: "border-box", fontFamily: "inherit", colorScheme: "dark", marginBottom: 8 };
 // A card per booking, side by side on desktop (one full-width card made a
 // thousand-pixel Confirm button), one column on a phone.
 const bkGrid = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))", gap: 10, alignItems: "start" };
 const bkEyebrow = { margin: "0 0 8px", fontSize: 11, fontWeight: 600, color: PD.textMuted, textTransform: "uppercase", letterSpacing: "0.08em", display: "flex", alignItems: "center", gap: 6 };

 const setAptStatus = async (apt, status) => {
 const { error } = await supabase.from("appointments").update({ status }).eq("id", apt.id);
 if (error) { toast.error(t("salesmanPremium.errors.updateBooking")); return; }
 setAppointments((p) => p.map((a) => a.id === apt.id? { ...a, status } : a));
 };

 const buildReminderMessage = (apt) => {
 const aptDate = new Date(apt.appointment_date);
 const dateStr = aptDate.toLocaleDateString("en-MY", { weekday: "long", day: "numeric", month: "long" });
 const timeStr = aptDate.toLocaleTimeString("en-MY", { hour: "2-digit", minute: "2-digit" });
 return `Hi ${apt.buyer_name || ""}! Just a reminder for your appointment on ${dateStr}${timeStr? ` at ${timeStr}` : ""}. See you then! 😊`;
 };

 const fmtAptDate = (iso) => {
 if (!iso) return { dateStr: "—", timeStr: "" };
 const d = new Date(iso);
 if (isNaN(d)) return { dateStr: "—", timeStr: "" };
 return {
 dateStr: d.toLocaleDateString(dateLocale, { weekday: "short", day: "numeric", month: "short" }),
 timeStr: d.toLocaleTimeString(dateLocale, { hour: "2-digit", minute: "2-digit" }),
 };
 };

 const asc = (a, b) => new Date(a.appointment_date) - new Date(b.appointment_date);
 const newestBooked = (a, b) => new Date(b.created_at) - new Date(a.created_at);
 const newestApt = (a, b) => new Date(b.appointment_date) - new Date(a.appointment_date);

 // Pending bookings are requests, not commitments yet — a window-shopper tap
 // shouldn't sit on the calendar next to real confirmed viewings. They get
 // their own always-visible section (any date); only once confirmed do they
 // join Today/Upcoming/Past.
 const pendingApts = appointments.filter((a) => a.status === "pending").sort(newestBooked);
 const confirmedApts = appointments.filter((a) => a.status!== "pending" && a.status!== "cancelled");
 const todayApts = confirmedApts.filter((a) => aptIsToday(a.appointment_date)).sort(asc);
 const upcomingApts = confirmedApts.filter((a) => {
 if (!a.appointment_date) return false;
 const d = new Date(a.appointment_date);
 return!isNaN(d) &&!aptIsToday(a.appointment_date) && d > new Date(nowTick);
 }).sort(newestBooked);
 const pastApts = confirmedApts.filter((a) => {
 if (!a.appointment_date) return false;
 const d = new Date(a.appointment_date);
 return!isNaN(d) &&!aptIsToday(a.appointment_date) && d < new Date(nowTick);
 }).sort(newestApt);

 const calcRemindAt = (apt, offsetKey) => {
 const aptDate = new Date(apt.appointment_date);
 if (offsetKey === "day_before") {
 const d = new Date(aptDate); d.setDate(d.getDate() - 1); d.setHours(9, 0, 0, 0); return d;
 }
 if (offsetKey === "two_days") {
 const d = new Date(aptDate); d.setDate(d.getDate() - 2); d.setHours(9, 0, 0, 0); return d;
 }
 const mins = { "1h": -60, "2h": -120 };
 return new Date(aptDate.getTime() + (mins[offsetKey]?? -60) * 60000);
 };

 const saveReminder = async (apt, remindAt) => {
 setReminderSaving(true);
 const { error } = await supabase.from("appointments").update({ remind_at: remindAt.toISOString(), remind_sent: false }).eq("id", apt.id);
 setReminderSaving(false);
 if (error) { toast.error(t("salesmanPremium.errors.setReminder")); return; }
 setAppointments((p) => p.map((a) => a.id === apt.id? { ...a, remind_at: remindAt.toISOString(), remind_sent: false } : a));
 setReminderPickerAptId(null);
 setSelectedRemindAt(null);
 toast.success(t("salesmanPremium.bookings.reminderFires", { time: remindAt.toLocaleTimeString(dateLocale, { hour: "2-digit", minute: "2-digit" }) }));
 };

 const clearReminder = async (apt) => {
 await supabase.from("appointments").update({ remind_at: null, remind_sent: false }).eq("id", apt.id);
 setAppointments((p) => p.map((a) => a.id === apt.id? { ...a, remind_at: null } : a));
 };

 const renderApptCard = (apt) => {
 const car = apt.car_listings;
 const { dateStr, timeStr } = fmtAptDate(apt.appointment_date);
 const sc = statusColors[apt.status] || statusColors.pending;
 const isRescheduled = apt.status === "rescheduled";
 const isFuture = apt.appointment_date && new Date(apt.appointment_date) > new Date(nowTick);
 const carTitle = car? [car.year, car.brand, car.model].filter(Boolean).join(" ") : t("salesmanPremium.drawer.noCarLinked");
 const carPrice = car?.selling_price? `RM ${Number(car.selling_price).toLocaleString("en-MY")}` : null;
 const initials = (apt.buyer_name || "?").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
 const phone = (apt.buyer_phone || "").replace(/\D/g, "");
 const canConfirm = apt.status!== "confirmed" && apt.status!== "cancelled" && apt.status!== "completed";

 return (
 <div key={apt.id} style={{ background: PD.card, borderRadius: PD.radius.row, overflow: "hidden" }}>
 <div style={{ padding: "14px 14px 0" }}>
 <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 8 }}>
 <div style={{ width: 34, height: 34, borderRadius: "50%", background: PD.raised, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 13, fontWeight: 600, color: PD.textSec }}>
 {initials}
 </div>
 <div style={{ flex: 1, minWidth: 0 }}>
 <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
 <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
 <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: PD.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{apt.buyer_name || t("salesmanPremium.bookings.unknownBuyer")}</p>
 {aptIsNew(apt.created_at) && (
 <span style={{ fontSize: 9, fontWeight: 700, padding: "1px 6px", borderRadius: 99, background: PD.accent, color: PD.onAccent, flexShrink: 0 }}>{t("salesmanPremium.bookings.newBadge")}</span>
 )}
 </div>
 {/* The section heading already says Awaiting / Today / Upcoming, so
 pending and confirmed carry no pill; only a status the heading does not
 name (rescheduled) gets one. */}
 {apt.status !== "pending" && apt.status !== "confirmed" && (
 <span style={{ fontSize: 10, fontWeight: 600, padding: "2px 9px", borderRadius: 99, background: sc.bg, color: sc.tx, textTransform: "capitalize", flexShrink: 0 }}>
 {STATUS_LABEL[apt.status] || apt.status}
 </span>
 )}
 </div>
 {(carTitle || carPrice) && (
 <div
 onClick={(e) => { if (car?.slug) { e.stopPropagation(); window.open(`/cars/${car.slug}`, "_blank"); } }}
 style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 3, gap: 8, cursor: car?.slug ? "pointer" : "default" }}
 >
 <p style={{ margin: 0, fontSize: 12, color: PD.textSec, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1, textDecoration: car?.slug ? "underline" : "none", textDecorationColor: "rgba(163,169,181,0.35)" }}>{carTitle}</p>
 {carPrice && <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: PD.text, flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{carPrice}</p>}
 </div>
 )}
 </div>
 </div>

 {/* Date line — the one highlighted data element on the card */}
 <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
 <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 700, color: PD.text, padding: "5px 11px", borderRadius: PD.radius.pill, background: PD.raised, fontVariantNumeric: "tabular-nums" }}>
 <Calendar size={13} /> {dateStr}{timeStr? ` · ${timeStr}` : ""}
 </span>
 {isFuture && <span style={{ fontSize: 12, fontWeight: 600, color: PD.up }}>{preciseUntil(apt.appointment_date, nowTick, timeLabels)}</span>}
 {apt.remind_at &&!apt.remind_sent && <Bell size={12} color={PD.textSec} />}
 </div>
 </div>

 {/* Action row — primary CTA + call + ··· details */}
 <div style={{ display: "flex", gap: 6, padding: "0 14px 14px" }}>
 {canConfirm && apt.buyer_phone && (
 <button className="lk-red" onClick={() => openConfirmBookingModal(apt)} title={t("salesmanPremium.bookings.confirmTitle")}
 style={bkPrimary}>
 <Check size={13} /> {t("salesmanPremium.bookings.confirmBooking")}
 </button>
 )}
 {canConfirm &&!apt.buyer_phone && (
 <button className="lk-red" onClick={async () => { await updateApptStatus(apt.id, "confirmed"); await autoUpsertLeadFromAppt(apt); await scheduleAptReminder(apt); }} title={t("salesmanPremium.bookings.markConfirmedTitle")}
 style={bkPrimary}>
 <Check size={13} /> {t("salesmanPremium.bookings.confirmBooking")}
 </button>
 )}
 {apt.status === "confirmed" && apt.buyer_phone && (
 <button onClick={() => {
 const p = apt.buyer_phone.replace(/\D/g, "");
 const msg = buildReminderMessage(apt);
 openWhatsApp(`https://wa.me/${p.startsWith("6")? p : "6" + p}?text=${encodeURIComponent(msg)}`);
 }} title={t("salesmanPremium.bookings.sendReminderTitle")}
 style={{ ...bkBtn, flex: 1 }}>
 <MessageCircle size={13} /> {t("salesmanPremium.bookings.message")}
 </button>
 )}
 {phone && (
 <a href={`tel:${phone}`} title={t("salesmanPremium.common.call")} aria-label={t("salesmanPremium.bookings.callBuyer")}
 style={{ ...bkBtn, flexShrink: 0, padding: "8px 12px" }}>
 <Phone size={13} />
 </a>
 )}
 <button onClick={() => setBookingDetailId(apt.id)} title={t("salesmanPremium.bookings.details")} aria-label={t("salesmanPremium.bookings.details")}
 style={{ ...bkBtn, flexShrink: 0, color: PD.textSec, letterSpacing: "0.05em", lineHeight: 1 }}>
 ···
 </button>
 </div>
 </div>
 );
 };

 // Full booking detail popup — opened from a card's ··· button. Holds the car
 // image + VIN + notes and the secondary actions (reschedule / set reminder /
 // cancel) so the card itself stays compact. Portal + body-scroll-lock per the
 // overlay rules; tapping the backdrop or × closes it.
 const secBtn = { ...bkBtn, flex: 1, padding: "10px 0" };
 const renderBookingDetailModal = () => {
 const apt = appointments.find((a) => a.id === bookingDetailId);
 if (!apt) return null;
 const car = apt.car_listings;
 const { dateStr, timeStr } = fmtAptDate(apt.appointment_date);
 const sc = statusColors[apt.status] || statusColors.pending;
 const isRescheduling = reschedulingAptId === apt.id;
 const isReminderPicking = reminderPickerAptId === apt.id;
 const isCancelConfirm = cancelConfirmId === apt.id;
 const notCancelled = apt.status!== "cancelled" && apt.status!== "completed";
 const anyExpander = isRescheduling || isReminderPicking || isCancelConfirm;
 const carImg = Array.isArray(car?.images)? car.images[0] : null;
 const carTitle = car? [car.year, car.brand, car.model].filter(Boolean).join(" ") : t("salesmanPremium.drawer.noCarLinked");
 const carVariant = car?.variant || "";
 const carVin = car?.vin_number || car?.plate_number || "";
 const carPrice = car?.selling_price? `RM ${Number(car.selling_price).toLocaleString("en-MY")}` : null;
 const isFuture = apt.appointment_date && new Date(apt.appointment_date) > new Date(nowTick);
 const close = () => { setBookingDetailId(null); setReschedulingAptId(null); setReminderPickerAptId(null); setCancelConfirmId(null); setRescheduleDate(""); setSelectedRemindAt(null); };

 return createPortal(
 <div onClick={close} style={{ position: "fixed", inset: 0, zIndex: 99999, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(3px)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
 <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 460, maxHeight: "92vh", overflowY: "auto", background: PD.card, borderRadius: `${PD.radius.card}px ${PD.radius.card}px 0 0`, padding: 20, fontFamily: "var(--xd-font-body)", color: PD.text }}>
 <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 14 }}>
 <span style={{ fontSize: 10, fontWeight: 600, padding: "2px 9px", borderRadius: 99, background: sc.bg, border: `1px solid ${sc.border}`, color: sc.tx, textTransform: "capitalize" }}>
 {STATUS_LABEL[apt.status] || apt.status}
 </span>
 <button onClick={close} aria-label={t("salesmanPremium.common.close")} style={{ width: 32, height: 32, borderRadius: "50%", background: PD.raised, border: "none", color: PD.textSec, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
 <X size={16} />
 </button>
 </div>

 {/* Car — clicking it opens the actual listing, same pattern as the
 pipeline lead drawer's car block. Was pure static text/image here, so
 a booking's car never linked to anything. */}
 <div
 onClick={() => car?.slug && window.open(`/cars/${car.slug}`, "_blank")}
 style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 14, cursor: car?.slug ? "pointer" : "default" }}
 >
 {carImg? (
 <img src={carImg} alt="" style={{ width: 84, height: 64, objectFit: "cover", borderRadius: 10, flexShrink: 0 }} />
 ) : (
 <div style={{ width: 84, height: 64, borderRadius: 10, flexShrink: 0, background: PD.raised, display: "flex", alignItems: "center", justifyContent: "center" }}>
 <Car size={20} color={PD.textMuted} />
 </div>
 )}
 <div style={{ minWidth: 0, flex: 1 }}>
 <p style={{ margin: "0 0 2px", fontSize: 14, fontWeight: 600, color: PD.text, textDecoration: car?.slug ? "underline" : "none", textDecorationColor: "rgba(242,244,247,0.3)" }}>{carTitle}</p>
 {carVariant && <p style={{ margin: "0 0 3px", fontSize: 12, color: PD.textSec }}>{carVariant}</p>}
 {carPrice && <p style={{ margin: "0 0 3px", fontSize: 14, fontWeight: 600, color: PD.text, fontVariantNumeric: "tabular-nums" }}>{carPrice}</p>}
 {carVin && <p style={{ margin: 0, fontSize: 11, color: PD.textMuted, fontFamily: "ui-monospace, monospace" }}>{car?.vin_number? t("salesmanPremium.ds.vin") + " " : `${t("salesmanPremium.bookings.plate")} `}{carVin}</p>}
 </div>
 </div>

 {/* Buyer */}
 <div style={{ marginBottom: 14 }}>
 <p style={{ margin: "0 0 4px", fontSize: 16, fontWeight: 700, color: PD.text }}>{apt.buyer_name || t("salesmanPremium.bookings.unknownBuyer")}</p>
 {apt.buyer_phone && <p style={{ margin: "0 0 4px", fontSize: 13, color: PD.textSec, display: "inline-flex", alignItems: "center", gap: 6 }}><Phone size={13} /> {apt.buyer_phone}</p>}
 {apt.notes && <p style={{ margin: "4px 0 0", fontSize: 12, color: PD.textSec }}>&quot;{apt.notes}&quot;</p>}
 </div>

 {/* Date */}
 <div style={{ display: "flex", flexDirection: "column", gap: 3, padding: "12px 14px", borderRadius: PD.radius.row, background: PD.raised, marginBottom: 14 }}>
 <span style={{ fontSize: 14, fontWeight: 600, color: PD.textSec, display: "inline-flex", alignItems: "center", gap: 6 }}><Calendar size={14} /> {dateStr}</span>
 {timeStr && <span style={{ fontSize: 26, fontWeight: 700, color: PD.text, fontFamily: "'Bebas Neue', sans-serif", letterSpacing: 1 }}>{timeStr}</span>}
 {isFuture && <span style={{ fontSize: 12, fontWeight: 600, color: PD.up }}>{preciseUntil(apt.appointment_date, nowTick, timeLabels)}</span>}
 </div>

 {/* Reminder indicator */}
 {apt.remind_at &&!apt.remind_sent? (
 <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 10, background: PD.raised, marginBottom: 12 }}>
 <Bell size={12} color={PD.up} />
 <span style={{ fontSize: 12, color: PD.text, flex: 1 }}>
 {t("salesmanPremium.bookings.reminderLabel")}: {new Date(apt.remind_at).toLocaleDateString(dateLocale, { weekday: "short", day: "numeric", month: "short" })} {new Date(apt.remind_at).toLocaleTimeString(dateLocale, { hour: "2-digit", minute: "2-digit" })}
 </span>
 <button onClick={() => clearReminder(apt)} aria-label={t("salesmanPremium.common.close")} style={{ background: "none", border: "none", color: PD.textMuted, cursor: "pointer", padding: 0, display: "flex" }}><X size={14} /></button>
 </div>
 ) : apt.remind_sent? (
 <p style={{ fontSize: 12, color: PD.textMuted, margin: "0 0 12px", display: "inline-flex", alignItems: "center", gap: 4 }}><Check size={11} /> {t("salesmanPremium.bookings.reminderSent")}</p>
 ) : null}

 {/* Secondary actions */}
 {notCancelled &&!anyExpander && (
 <div style={{ display: "flex", gap: 6 }}>
 <button style={secBtn} onClick={() => {
 const existing = apt.appointment_date? new Date(apt.appointment_date) : new Date();
 const pad = (n) => String(n).padStart(2, "0");
 setRescheduleDate(`${existing.getFullYear()}-${pad(existing.getMonth() + 1)}-${pad(existing.getDate())}T${pad(existing.getHours())}:${pad(existing.getMinutes())}`);
 setReschedulingAptId(apt.id); setCancelConfirmId(null); setReminderPickerAptId(null);
 }}><RefreshCw size={13} /> {t("salesmanPremium.bookings.move")}</button>
 <button style={secBtn} onClick={() => {
 if (!profile?.telegram_chat_id) { toast.error(t("salesmanPremium.bookings.connectTelegram")); return; }
 setReminderPickerAptId(apt.id); setSelectedRemindAt(null); setCancelConfirmId(null); setReschedulingAptId(null);
 }}><Bell size={13} color={apt.remind_at? PD.up : undefined} /> {t("salesmanPremium.followUpModal.set")}</button>
 <button style={{ ...secBtn, color: PD.accentText }} onClick={() => { setCancelConfirmId(apt.id); setReschedulingAptId(null); setReminderPickerAptId(null); }}><X size={13} /> {t("salesmanPremium.common.cancel")}</button>
 </div>
 )}

 {/* Expand: reschedule date picker */}
 {isRescheduling && (
 <div style={{ marginTop: 4, padding: "12px", background: PD.raised, borderRadius: PD.radius.row }}>
 <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
 <p style={{ margin: 0, fontSize: 12, color: PD.text, fontWeight: 600 }}>{t("salesmanPremium.bookings.chooseNew")}</p>
 <button onClick={() => { setReschedulingAptId(null); setRescheduleDate(""); }} title={t("salesmanPremium.common.cancel")} style={{ width: 24, height: 24, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", color: PD.textMuted, cursor: "pointer", padding: 0, flexShrink: 0 }}>
 <X size={14} />
 </button>
 </div>
 <DateField type="datetime-local" value={rescheduleDate} onChange={(e) => setRescheduleDate(e.target.value)}
 style={{ ...bkInput, background: PD.hover }}
 />
 <div style={{ display: "flex", gap: 6 }}>
 <button onClick={() => { setReschedulingAptId(null); setRescheduleDate(""); }}
 style={{ ...bkBtn, flex: 1, background: PD.hover, color: PD.textSec }}>
 {t("salesmanPremium.common.cancel")}
 </button>
 <button className="lk-red" onClick={async () => {
 if (!rescheduleDate) return;
 const newDate = new Date(rescheduleDate);
 const remindAt = new Date(newDate.getTime() - 60 * 60 * 1000).toISOString();
 await supabase.from("appointments").update({ appointment_date: newDate.toISOString(), status: "rescheduled", remind_at: remindAt, remind_sent: false }).eq("id", apt.id);
 setAppointments((p) => p.map((a) => a.id === apt.id? { ...a, appointment_date: newDate.toISOString(), status: "rescheduled", remind_at: remindAt, remind_sent: false } : a));
 setReschedulingAptId(null);
 setRescheduleDate("");
 toast.success(t("salesmanPremium.bookings.rescheduled"));
 }}
 style={{ ...bkPrimary, flex: 2 }}>
 {t("salesmanPremium.bookings.saveNewTime")}
 </button>
 </div>
 </div>
 )}

 {/* Expand: reminder time picker */}
 {isReminderPicking && (
 <div style={{ marginTop: 4, padding: "12px", background: PD.raised, borderRadius: PD.radius.row }}>
 <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
 <p style={{ margin: 0, fontSize: 12, color: PD.text, fontWeight: 600 }}>{t("salesmanPremium.bookings.scheduleReminder")}</p>
 <button onClick={() => { setReminderPickerAptId(null); setSelectedRemindAt(null); }} title={t("salesmanPremium.common.cancel")} style={{ width: 24, height: 24, display: "flex", alignItems: "center", justifyContent: "center", background: "none", border: "none", color: PD.textMuted, cursor: "pointer", padding: 0, flexShrink: 0 }}>
 <X size={14} />
 </button>
 </div>
 <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 8 }}>
 {[
 { key: "1h", label: t("salesmanPremium.bookings.r1h") },
 { key: "2h", label: t("salesmanPremium.bookings.r2h") },
 { key: "day_before", label: t("salesmanPremium.bookings.rDayBefore") },
 { key: "two_days", label: t("salesmanPremium.bookings.rTwoDays") },
 ].map(({ key, label }) => {
 const rt = calcRemindAt(apt, key);
 const active = selectedRemindAt && rt.getTime() === selectedRemindAt.getTime();
 return (
 <button key={key} onClick={() => setSelectedRemindAt(rt)}
 style={{ fontSize: 12, padding: "6px 12px", borderRadius: 99, cursor: "pointer", border: "none", fontFamily: "inherit",
 background: active? PD.accent : PD.hover,
 color: active? PD.onAccent : PD.textSec }}>
 {label}
 </button>
 );
 })}
 </div>
 <DateField type="datetime-local"
 value={selectedRemindAt? selectedRemindAt.toISOString().slice(0, 16) : ""}
 onChange={(e) => e.target.value && setSelectedRemindAt(new Date(e.target.value))}
 style={{ ...bkInput, background: PD.hover }}
 />
 <div style={{ display: "flex", gap: 6 }}>
 <button onClick={() => { setReminderPickerAptId(null); setSelectedRemindAt(null); }}
 style={{ ...bkBtn, flex: 1, background: PD.hover, color: PD.textSec }}>
 {t("salesmanPremium.common.cancel")}
 </button>
 <button className={selectedRemindAt ? "lk-red" : undefined} onClick={() => selectedRemindAt && saveReminder(apt, selectedRemindAt)}
 disabled={!selectedRemindAt || reminderSaving}
 style={{ ...bkPrimary, flex: 2,
 background: selectedRemindAt ? undefined : PD.hover,
 color: selectedRemindAt? PD.onAccent : PD.textMuted,
 cursor: selectedRemindAt? "pointer" : "not-allowed",
 opacity: reminderSaving? 0.6 : 1 }}>
 {reminderSaving? t("salesmanPremium.common.saving") : t("salesmanPremium.followUpModal.set")}
 </button>
 </div>
 </div>
 )}

 {/* Expand: cancel confirmation */}
 {isCancelConfirm && (
 <div style={{ marginTop: 4, padding: "12px", background: PD.raised, borderRadius: PD.radius.row }}>
 <p style={{ margin: "0 0 10px", fontSize: 13, fontWeight: 600, color: PD.text }}>{t("salesmanPremium.bookings.cancelQ")}</p>
 <div style={{ display: "flex", gap: 6 }}>
 <button onClick={() => setCancelConfirmId(null)}
 style={{ ...bkBtn, flex: 1, background: PD.hover, color: PD.textSec }}>
 {t("salesmanPremium.bookings.keepIt")}
 </button>
 <button className="lk-red" onClick={async () => { await updateApptStatus(apt.id, "cancelled"); setCancelConfirmId(null); setBookingDetailId(null); }}
 style={{ ...bkPrimary, flex: 2 }}>
 {t("salesmanPremium.bookings.yesCancel")}
 </button>
 </div>
 </div>
 )}
 </div>
 </div>,
 document.body,
 );
 };

 // Same branch the list card's Confirm button takes: with a phone it opens the
 // drafted WhatsApp confirm (the seller sends it), without one it just confirms.
 const confirmFromCalendar = async (apt) => {
 if (apt.buyer_phone) { openConfirmBookingModal(apt); return; }
 await updateApptStatus(apt.id, "confirmed"); await autoUpsertLeadFromAppt(apt); await scheduleAptReminder(apt);
 };

 if (bookingView === "week") {
 return (
 <div>
 {renderBookingDetailModal()}
 <BookingWeekCalendar
 appointments={appointments}
 hours={bookingHours}
 nowTick={nowTick}
 onOpen={(apt) => setBookingDetailId(apt.id)}
 onConfirm={confirmFromCalendar}
 onMove={(apt) => { setBookingDetailId(apt.id); setReschedulingAptId(apt.id); }}
 onEditHours={() => openSettings("availability")}
 />
 </div>
 );
 }

 return (
 <div>
 {renderBookingDetailModal()}
 {appointments.length === 0 && (
 <div style={{ padding: "40px 16px", textAlign: "center", background: PD.card, borderRadius: PD.radius.card }}>
 <Calendar size={28} color={PD.textMuted} style={{ marginBottom: 8 }} />
 <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: PD.text }}>{t("salesmanPremium.bookings.none")}</p>
 <p style={{ margin: "6px 0 14px", fontSize: 12, color: PD.textSec }}>{t("salesmanPremium.bookings.noneSub")}</p>
 <button className="lk-red" onClick={() => switchTab("listings")} style={{ ...bkPrimary, display: "inline-flex", flex: "none", padding: "8px 16px" }}>
 {t("salesmanPremium.bookings.shareListing")}
 </button>
 </div>
 )}
 {/* Awaiting Confirmation — requests, not yet real bookings */}
 {pendingApts.length > 0 && (
 <div style={{ marginBottom: 20 }}>
 <p style={{ ...bkEyebrow, color: PD.accentText }}>
 <Clock size={11} /> {t("salesmanPremium.bookings.awaiting")} ({pendingApts.length})
 </p>
 <div style={bkGrid}>
 {pendingApts.map(renderApptCard)}
 </div>
 </div>
 )}
 {/* Today */}
 {todayApts.length > 0 && (
 <div style={{ marginBottom: 20 }}>
 <p style={bkEyebrow}>
 <Calendar size={11} /> {t("salesmanPremium.bookings.today")} ({todayApts.length})
 </p>
 <div style={bkGrid}>
 {todayApts.map(renderApptCard)}
 </div>
 </div>
 )}
 {/* Confirmed Upcoming */}
 {upcomingApts.length > 0 && (
 <div style={{ marginBottom: 20 }}>
 <p style={bkEyebrow}>
 <Check size={11} /> {t("salesmanPremium.bookings.upcoming")} ({upcomingApts.length})
 </p>
 <div style={bkGrid}>
 {upcomingApts.map(renderApptCard)}
 </div>
 </div>
 )}
 {/* Past — collapsed by default */}
 {pastApts.length > 0 && (
 <div style={{ marginTop: 8 }}>
 <button
 onClick={() => setPastOpen((o) =>!o)}
 style={{ display: "flex", alignItems: "center", gap: 8, background: "transparent", border: "none", cursor: "pointer", padding: "6px 0", width: "100%" }}
 >
 <span style={{ fontSize: 11, fontWeight: 600, color: PD.textMuted, letterSpacing: "0.08em", textTransform: "uppercase" }}>
 {t("salesmanPremium.bookings.past")} ({pastApts.length})
 </span>
 <span style={{ fontSize: 11, color: PD.textMuted }}>{pastOpen? "▲" : "▼"}</span>
 </button>
 {pastOpen && (
 <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
 {pastApts.map((apt) => {
 const car = apt.car_listings;
 const { dateStr, timeStr } = fmtAptDate(apt.appointment_date);
 const sc = statusColors[apt.status] || statusColors.pending;
 const carLabel = car? [car.year, car.brand, car.model].filter(Boolean).join(" ") : null;
 // A past booking left in an open status has no automatic terminal
 // state — offer the two real outcomes explicitly.
 const needsOutcome = !["cancelled", "completed", "no_show"].includes(apt.status);
 return (
 <div key={apt.id} style={{ background: PD.card, borderRadius: PD.radius.row, padding: "10px 14px" }}>
 <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 2 }}>
 <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: PD.textSec, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
 {apt.buyer_name || "—"}
 </p>
 <span style={{ fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 99, flexShrink: 0, background: sc.bg, color: sc.tx, textTransform: "capitalize" }}>
 {STATUS_LABEL[apt.status] || apt.status}
 </span>
 </div>
 <p style={{ margin: "2px 0 2px", fontSize: 12, color: PD.textMuted, display: "flex", alignItems: "center", gap: 5, fontVariantNumeric: "tabular-nums" }}>
 <Calendar size={12} /> {dateStr}{timeStr && ` · ${timeStr}`}
 </p>
 {(carLabel || apt.buyer_phone) && (
 <p style={{ margin: 0, fontSize: 11, color: PD.textMuted, display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
 {carLabel && (
 <span
 onClick={() => car?.slug && window.open(`/cars/${car.slug}`, "_blank")}
 style={{ cursor: car?.slug ? "pointer" : "default", textDecoration: car?.slug ? "underline" : "none", textDecorationColor: "rgba(132,139,152,0.5)" }}
 >
 {carLabel}
 </span>
 )}
 {carLabel && apt.buyer_phone && <span>·</span>}
 {apt.buyer_phone && <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><Phone size={11} /> {apt.buyer_phone}</span>}
 </p>
 )}
 {needsOutcome && (
 <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
 <button
 onClick={() => setAptStatus(apt, "completed")}
 style={{ ...bkBtn, fontSize: 11, padding: "6px 12px" }}
 >
 {t("salesmanPremium.bookings.markCompleted")}
 </button>
 <button
 onClick={() => setAptStatus(apt, "no_show")}
 style={{ ...bkBtn, fontSize: 11, padding: "6px 12px", color: PD.textSec }}
 >
 {t("salesmanPremium.bookingStatus.no_show")}
 </button>
 </div>
 )}
 </div>
 );
 })}
 </div>
 )}
 </div>
 )}
 </div>
 );
 };

 // Week | List. Same rows, same detail sheet, same actions; the week view
 // (BookingWeekCalendar) is a layout, it never writes on its own.
 const bookingViewToggle = (
 <div role="group" aria-label={t("salesmanPremium.bookings.layout")} style={{ display: "flex", gap: 2, padding: 3, marginBottom: 16, background: PD.card, borderRadius: PD.radius.pill }}>
 {[["week", t("salesmanPremium.bookings.week")], ["list", t("salesmanPremium.bookings.list")]].map(([k, label]) => (
 <button key={k} type="button" aria-pressed={bookingView === k} onClick={() => setBookingView(k)}
 style={{ padding: "7px 16px", borderRadius: PD.radius.pill, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit", background: bookingView === k ? PD.hover : "transparent", color: bookingView === k ? PD.text : PD.textSec }}>
 {label}
 </button>
 ))}
 </div>
 );

 // RENDER SETTINGS 

 const renderSettings = () => {
 const inputStyle = {
 width: "100%",
 background: PD.raised,
 border: `1px solid ${PD.line}`,
 borderRadius: 10,
 color: PD.text,
 fontSize: 13,
 padding: "10px 12px",
 outline: "none",
 boxSizing: "border-box",
 fontFamily: "inherit",
 colorScheme: "dark",
 };


 // AVATAR-SQUARE: picking a photo opens the cropper first (a square, shown in a circle); nothing
 // uploads until the seller taps "Use this photo".
 const handleAvatarUpload = (e) => {
 const file = e.target.files?.[0];
 e.target.value = "";
 if (!file) return;
 if (!file.type.startsWith("image/")) { toast.error(t("salesmanPremium.settings.selectImage")); return; }
 setAvatarCrop(file);
 };
 const saveAvatarBlob = async (compressed) => {
 setAvatarUploading(true);
 const path = `${userId}/avatar.jpg`;
 const { error: upErr } = await supabase.storage.from("avatars").upload(path, compressed, { upsert: true, contentType: "image/jpeg" });
 if (upErr) { toast.error(t("salesmanPremium.settings.uploadFailed", { msg: saveReason(upErr, t) })); setAvatarUploading(false); return; }
 const { data: { publicUrl } } = supabase.storage.from("avatars").getPublicUrl(path);
 // Persist the busted URL, not the bare one — avatar.jpg is a fixed storage
 // path, so without a changing query string every future reader keeps
 // re-requesting (and getting served) the same cached image after a re-upload.
 const bustedUrl = `${publicUrl}?t=${Date.now()}`;
 const { error: avatarProfileErr } = await supabase.from("profiles").update({ avatar_url: bustedUrl }).eq("id", userId);
 setAvatarUploading(false);
 if (avatarProfileErr) {
 console.error("handleAvatarUpload profile update:", avatarProfileErr);
 toast.error(t("salesmanPremium.settings.photoNotSaved", { why: saveReason(avatarProfileErr, t) }));
 return;
 }
 setAvatarUrl(bustedUrl);
 setProfile((p) => ({ ...p, avatar_url: bustedUrl }));
 setAvatarCrop(null);
 toast.success(t("salesmanPremium.settings.photoUpdated"));
 };

 // Picking a cover opens the adjuster first (BANNER-FOCUS); nothing uploads
 // until Apply, so Cancel leaves the old cover exactly as it was.
 const handleCoverUpload = (e) => {
 const file = e.target.files?.[0];
 e.target.value = ""; // picking the same file again still opens the adjuster
 if (!file) return;
 if (!file.type.startsWith("image/")) { toast.error(t("salesmanPremium.settings.selectImage")); return; }
 setCoverAdjust({ file, src: URL.createObjectURL(file), y: COVER_FOCUS_DEFAULT });
 };
 const closeCoverAdjust = () => {
 setCoverAdjust((cur) => { if (cur?.file) URL.revokeObjectURL(cur.src); return null; });
 };
 const applyCover = async (y) => {
 if (!coverAdjust) return;
 setCoverUploading(true);
 let base = coverUrl;
 if (coverAdjust.file) {
 const compressed = await compressImageFile(coverAdjust.file, { maxDim: 1600 });
 const path = `${userId}/cover.jpg`;
 const { error: upErr } = await supabase.storage.from("avatars").upload(path, compressed, { upsert: true, contentType: "image/jpeg" });
 if (upErr) { toast.error(t("salesmanPremium.settings.uploadFailed", { msg: saveReason(upErr, t) })); setCoverUploading(false); return; }
 const { data: { publicUrl } } = supabase.storage.from("avatars").getPublicUrl(path);
 // Persist the busted URL (see handleAvatarUpload) so re-uploads aren't
 // served stale from a browser/CDN cache keyed on the fixed storage path.
 base = `${publicUrl}?t=${Date.now()}`;
 }
 // The focus rides on the URL (src/utils/coverFocus.js): the page and the share
 // picture both read cover_url, and a new URL is a new share-picture version.
 const nextUrl = withCoverFocus(base, y);
 const { error: coverProfileErr } = await supabase.from("profiles").update({ cover_url: nextUrl }).eq("id", userId);
 setCoverUploading(false);
 if (coverProfileErr) {
 console.error("applyCover profile update:", coverProfileErr);
 toast.error(t("salesmanPremium.settings.photoNotSaved", { why: saveReason(coverProfileErr, t) }));
 return;
 }
 setCoverUrl(nextUrl);
 setProfile((p) => ({ ...p, cover_url: nextUrl }));
 closeCoverAdjust();
 toast.success(t("salesmanPremium.settings.coverUpdated"));
 };

 // PAGE-PRO: the page colour, saved on tap (profiles.brand_color).
 const savePageColor = async (raw) => {
 const hex = cleanHex(raw);
 if (pageColorSaving || !hex) return;
 const prev = profile?.brand_color;
 setPageColorSaving(true);
 setProfile((p) => ({ ...p, brand_color: hex }));
 const { error } = await supabase.from("profiles").update({ brand_color: hex }).eq("id", userId);
 setPageColorSaving(false);
 if (error) {
 setProfile((p) => ({ ...p, brand_color: prev }));
 console.error("savePageColor:", error);
 toast.error(t("salesmanPremium.settings.pageColor.notSaved", { why: saveReason(error, t) }));
 return;
 }
 toast.success(t("salesmanPremium.settings.pageColor.saved", { defaultValue: "Page colour saved" }));
 };

 const handleSave = async () => {
 const phone = toPlus60(settingsForm.whatsapp_number);
 if (phone && !isValidMyPhone(phone, { mobileOnly: true })) { showProblem(MY_PHONE_ERROR, { at: "#sp-phone-field", prepare: () => openSettings("contact") }); return; }
 // Checked BEFORE anything is written, so a bad answer never half-saves.
 const aboutRow = aboutReady ? aboutPayload(aboutFields) : null;
 if (aboutRow?.error) { showProblem(t(`salesmanPremium.settings.about.err.${aboutRow.error}`), { at: `#sp-about-${aboutRow.error}`, prepare: () => openSettings("profile", "you") }); return; }
 setSettingsSaving(true);
 // A tag typed but not yet entered is still the user's answer — saving with it
 // sitting in the input used to discard it and write an empty array over the
 // profile, so the pills never appeared on the public mini page.
 const specializations = mergePendingTag(settingsForm.specializations, tagInput);
 const rest = {
 job_title: settingsForm.job_title.trim() || null,
 city: settingsForm.city || null,
 state: settingsForm.state || null,
 location: settingsForm.location || null,
 instagram: settingsForm.instagram || null,
 tiktok: settingsForm.tiktok || null,
 facebook: settingsForm.facebook || null,
 website: settingsForm.website || null,
 bio: settingsForm.bio || null,
 telegram_chat_id: (settingsForm.telegram_chat_id || "").trim() || null,
 specializations,
 deposit_policy: settingsForm.deposit_policy || null,
 deposit_terms: settingsForm.deposit_terms.trim() || null,
 processing_fee: String(settingsForm.processing_fee).trim() === "" ? null : (Number(settingsForm.processing_fee) || 0),
 };
 // Business name (profiles.dealership): sent only when it changed, because the DB caps changes at two
 // (enforce_dealership_change_cap) and an unchanged value must never cost the seller a change.
 const biz = (settingsForm.dealership || "").replace(/\s+/g, " ").trim().slice(0, 60);
 const bizBefore = (profile?.dealership || "").replace(/\s+/g, " ").trim();
 if (!isLinked && biz !== bizBefore) rest.dealership = biz || null;
 const { error: saveErr } = await supabase.from("profiles").update({ full_name: settingsForm.full_name.trim(), whatsapp_number: phone, ...rest }).eq("id", userId);
 setSettingsSaving(false);
 if (saveErr) {
 console.error("handleSave profile update:", saveErr);
 toast.error(/dealership_name_change_limit/.test(saveErr.message || "")
 ? t("salesmanPremium.settings.bizNameLimit")
 : t("salesmanPremium.settings.saveFailed", { msg: saveErr.message }));
 return;
 }
 setProfile((p) => ({ ...p, full_name: settingsForm.full_name.trim(), whatsapp_number: phone, ...rest,
 ...("dealership" in rest ? { dealership_change_count: (p?.dealership_change_count || 0) + 1 } : {}) }));
 setSettingsForm((p) => ({ ...p, whatsapp_number: phone, specializations }));
 setTagInput("");
 if (aboutRow) {
 const { error: aboutErr } = await supabase.from("profiles").update(aboutRow).eq("id", userId);
 if (aboutErr) {
 console.error("handleSave about update:", aboutErr);
 toast.error(t("salesmanPremium.settings.saveFailed", { msg: aboutErr.message }));
 return;
 }
 setAboutFields(toAboutForm(aboutRow));
 }
 toast.success(t("salesmanPremium.settings.profileUpdated"));
 };

 const removeTag = (i) =>
 setSettingsForm((p) => ({ ...p, specializations: p.specializations.filter((_, j) => j !== i) }));

 const addTag = () => {
 const val = tagInput.trim();
 if (!val) return;
 setSettingsForm((p) => (p.specializations.includes(val) ? p : { ...p, specializations: [...p.specializations, val] }));
 setTagInput("");
 };

 const handleTagKeyDown = (e) => {
 if (e.key === "Enter") {
 e.preventDefault();
 addTag();
 }
 };

 // Send a test message to the salesman's own Telegram chat. Solo Premium
 // accounts have no bot token of their own, so send-telegram falls back to
 // the platform bot — the chat id typed here is the only thing to get right.
 // Saves it first so a test that works is a test of what gets persisted.
 const testTelegramConnection = async () => {
 const chatId = (settingsForm.telegram_chat_id || "").trim();
 if (!chatId) { toast.error(t("salesmanPremium.tg.enterId")); return; }
 setTgTesting(true);
 try {
 const { error: chatIdErr } = await supabase.from("profiles").update({ telegram_chat_id: chatId }).eq("id", userId);
 if (chatIdErr) { toast.error(t("salesmanPremium.tg.saveFailed")); return; }
 const { data: { session } } = await supabase.auth.getSession();
 const { data } = await supabase.functions.invoke("send-telegram", {
 body: {
 dealer_id: getDealerIdFromProfile(profile),
 channel_id: chatId,
 message: `${t("salesmanPremium.settings.telegramConnectedMsg")} — ${profile?.full_name || "DrevoOS"}`,
 },
 headers: session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : undefined,
 });
 if (data?.ok) {
 setProfile((p) => ({ ...p, telegram_chat_id: chatId }));
 toast.success(t("salesmanPremium.tg.sent"));
 } else if (data?.error === "not_started") {
 toast.error(t("salesmanPremium.tg.notStarted", { bot: data.bot_username ? `@${data.bot_username}` : t("salesmanPremium.tg.theBot") }));
 } else if (data?.error === "no_token") {
 toast.error(t("salesmanPremium.tg.noToken"));
 } else {
 toast.error(data?.description || t("salesmanPremium.tg.failed"));
 }
 } catch (err) {
 console.error("testTelegramConnection:", err);
 toast.error(t("salesmanPremium.errors.network"));
 } finally {
 setTgTesting(false);
 }
 };

 const initials = (profile?.full_name || profile?.slug || "S")[0].toUpperCase();

 // Settings is grouped BY CONCERN and shows one section at a time — the same
 // shape as the dealer dashboard's SettingsTab (DashboardPage.jsx:1587), so a
 // dealer and their reps learn one screen, not two. It was a single 480px
 // centred column with every field in the product stacked down it: verify,
 // push, avatar, cover, viewing hours, twelve profile fields, socials, selling
 // terms and the tour, one after another with nothing dividing them.
 // "verify" was its own section until 2026-10-12; old deep links land on Profile.
 // premiumDark (SIMPLE-2, 2026-10-25): the section's name is said ONCE, by the
 // rail/breadcrumb + header; the cards inside carry no second heading, and the
 // header drops the rail's one-line description (it only listed the fields
 // that sit right under it). The menu on a phone keeps it: there it is the
 // only hint at what is inside.
 const nav = (settingsNav === "verify" ? "profile" : settingsNav) || "profile";
 // LINKED-PREMIUM: refer-a-seller (it pays in Premium months the dealer gives), join a
 // dealership (already joined) and new-car price cards (solo listings) are hidden.
 const LINKED_HIDDEN = new Set(["refer", "dealership", "newcars"]);
 const settingsGroups = SETTINGS_GROUPS
 .map((g) => ({ ...g, items: g.items.filter((i) => !(isLinked && LINKED_HIDDEN.has(i.key)) && (i.key !== "socials" || (!isLinked && (socialAccess?.allowed || socialAccess?.ended)))) }))
 .filter((g) => g.items.length);
 const navItem = settingsGroups.flatMap((g) => g.items).find((i) => i.key === nav);

 const card = { padding: 18, background: PD.card, borderRadius: PD.radius.card };
 const lbl = { fontSize: 11, color: PD.textMuted, display: "block", marginBottom: 6 };
 const hint = { margin: "5px 0 0", fontSize: 10.5, color: PD.textMuted, lineHeight: 1.5 };
 const fieldBox = { display: "flex", alignItems: "center", background: PD.raised, border: `1px solid ${PD.line}`, borderRadius: 10, overflow: "hidden" };
 const fieldPrefix = { padding: "10px 12px", fontSize: 12, color: PD.textMuted, borderRight: `1px solid ${PD.line}`, whiteSpace: "nowrap", flexShrink: 0 };
 const bareInput = { ...inputStyle, background: "transparent", border: "none", borderRadius: 0, flex: 1, width: "auto", minWidth: 0 };
 const softBtn = { display: "inline-flex", alignItems: "center", gap: 7, padding: "9px 14px", borderRadius: 10, background: PD.raised, border: "none", color: PD.text, fontSize: 12.5, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" };
 const spinner = (n) => <div style={{ width: n, height: n, border: "2px solid rgba(255,255,255,0.3)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.6s linear infinite" }} />;
 const navLabel = (item) => item && t(`salesmanPremium.settingsNav.${item.key}.label`, { defaultValue: item.label });

 // ONE save writes the whole profile row, so every section that owns a field in
 // it shows the same button. The form state lives on the PAGE (settingsForm),
 // not inside a section, so editing in two sections and saving from either
 // persists both — switching section never drops what was typed.
 const saveBtn = (
 <div>
 <button className="lk-red"
 onClick={handleSave}
 disabled={settingsSaving}
 style={{
 padding: "11px 18px",
 borderRadius: 10,
 border: "none",
 color: PD.onAccent,
 fontSize: 13,
 fontWeight: 600,
 fontFamily: "inherit",
 cursor: settingsSaving ? "not-allowed" : "pointer",
 opacity: settingsSaving ? 0.6 : 1,
 }}
 >
 {settingsSaving ? t("salesmanPremium.common.saving") : t("salesmanPremium.settings.saveChanges")}
 </button>
 </div>
 );

 const sectionContent = (
 <div style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 560 }}>
 {nav === "profile" && (
 <>
 {/* One identity card (owner, 2026-12-10): who you are, in the order a buyer reads it. Names, then job
     title, bio, specialisations and About me, all with ONE Save (they were a second card far below the
     page design cards). After it: ID check, then photos, then how the page looks and its sections.
     PROFILE-STEPS (owner, 2026-12-31): the whole section reads as six numbered steps (ProfileSteps.jsx). */}
 {profile?.slug && (
 <button type="button" onClick={openMyMinipage}
 style={{ ...softBtn, justifyContent: "center", minHeight: 44, borderRadius: 10, background: "transparent", border: `1px solid ${PD.accent}` }}>
 <ExternalLink size={14} /> {t("profileSteps.openPage")}
 </button>
 )}
 <StepTabsProvider value={stepTabs}>
 <StepNav top={headerVisible ? (isMobile ? 60 : 64) : 0} done={{
 you: !!(profile?.full_name && String(profile?.bio || "").trim()),
 id: !!(profile?.is_verified || profile?.kyc_submitted_at),
 link: !!profile?.cover_url,
 delivered: deliveredDone,
 }} />
 <StepPanel step="you">
 <div style={{ ...card, display: "flex", flexDirection: "column", gap: 16 }}>
 <StepHead step="you" title={t("profileSteps.s1.title")} sub={t("profileSteps.s1.sub")} tip={t("profileSteps.s1.tip")} />
 <div id="sp-name-field">
 <label style={lbl}>{t("salesmanPremium.settings.fullName")}</label>
 <input value={settingsForm.full_name} onChange={(e) => setSettingsForm((p) => ({ ...p, full_name: e.target.value }))} placeholder={t("salesmanPremium.settings.fullNamePh")} maxLength={60} style={inputStyle} />
 <p style={hint}>{t("salesmanPremium.settings.fullNameHint")}</p>
 </div>
 {/* Business name = profiles.dealership: after the name in the tab title + Google (agentSeo.js agentBusiness).
     The DB allows two changes (enforce_dealership_change_cap); at the cap the box is read-only. */}
 {!isLinked && (() => {
 const used = profile?.dealership_change_count || 0;
 const locked = used >= 2;
 return (
 <div>
 <label style={lbl}>{t("salesmanPremium.settings.bizName")}</label>
 <input value={settingsForm.dealership || ""} disabled={locked} onChange={(e) => setSettingsForm((p) => ({ ...p, dealership: e.target.value }))} placeholder={t("salesmanPremium.settings.bizNamePh")} maxLength={60} style={{ ...inputStyle, ...(locked ? { opacity: 0.6, cursor: "not-allowed" } : {}) }} />
 <p style={hint}>{t("salesmanPremium.settings.bizNameHint")} {locked ? t("salesmanPremium.settings.bizNameLocked") : t("salesmanPremium.settings.bizNameLeft", { n: 2 - used })}</p>
 </div>
 );
 })()}
 {/* NICKNAME-1: the social media name, saved on its own button (own query), so the main save below can never fail because of it. */}
 <div id="sp-nick-field"><NicknameField userId={userId} value={settingsForm.nickname} savedValue={profile?.nickname || ""}
 onChange={(v) => setSettingsForm((p) => ({ ...p, nickname: v }))}
 onSaved={(v) => { setProfile((p) => ({ ...p, nickname: v })); setSettingsForm((p) => ({ ...p, nickname: v })); }} /></div>
 <div>
 <label style={lbl}>{t("salesmanPremium.settings.jobTitle")}</label>
 <input value={settingsForm.job_title} onChange={(e) => setSettingsForm((p) => ({ ...p, job_title: e.target.value }))} placeholder={t("salesmanPremium.settings.jobTitlePh")} maxLength={60} style={inputStyle} />
 <p style={hint}>{t("salesmanPremium.settings.jobTitleHint")}</p>
 </div>
 {/* Public-profile extras — Premium's own bio/specializations block, not
 offered to Lite yet. Shown on the public agent page with a Read-more
 toggle and pill tags, same as the linked-salesman panel. */}
 <div id="sp-bio-field">
 <label style={lbl}>{t("salesmanPremium.settings.bio")}</label>
 <textarea value={settingsForm.bio} onChange={(e) => setSettingsForm((p) => ({ ...p, bio: e.target.value }))}
 placeholder={t("salesmanPremium.settings.bioPh")} rows={4}
 style={{ ...inputStyle, resize: "vertical" }} />
 <p style={hint}>{t("salesmanPremium.settings.bioHint")}</p>
 </div>
 <div>
 <label style={lbl}>{t("salesmanPremium.settings.specializations")}</label>
 {settingsForm.specializations.length > 0 && (
 <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
 {settingsForm.specializations.map((tag, i) => (
 <span key={i} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: PD.hover, color: PD.text, borderRadius: PD.radius.pill, padding: "4px 6px 4px 11px", fontSize: 11.5, fontWeight: 600 }}>
 {tag}
 <button onClick={() => removeTag(i)} aria-label={t("salesmanPremium.common.remove", { defaultValue: "Remove" })} style={{ background: "none", border: "none", color: PD.textMuted, cursor: "pointer", padding: 2, display: "flex", alignItems: "center" }}>
 <X size={11} />
 </button>
 </span>
 ))}
 </div>
 )}
 <div style={{ display: "flex", gap: 8 }}>
 <input value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={handleTagKeyDown} placeholder={t("salesmanPremium.settings.tagPh")} style={{ ...inputStyle, flex: 1, minWidth: 0 }} />
 <button type="button" onClick={addTag} disabled={!tagInput.trim()}
 style={{ ...softBtn, flexShrink: 0, padding: "0 16px", color: tagInput.trim() ? PD.text : PD.textMuted, cursor: tagInput.trim() ? "pointer" : "default" }}>
 {t("salesmanPremium.common.add")}
 </button>
 </div>
 <p style={hint}>{t("salesmanPremium.settings.tagHint")}</p>
 </div>
 {/* PAGE-PRO 2: "About me" on the page, below the cars. */}
 <div style={{ borderTop: `1px solid ${PD.line}`, paddingTop: 16, display: "flex", flexDirection: "column", gap: 14, opacity: aboutReady === false ? 0.55 : 1 }}>
 <p style={{ margin: 0, fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: PD.textMuted }}>{t("salesmanPremium.settings.about.title")}</p>
 {aboutReady === false && <p style={{ ...hint, margin: 0 }}>{t("salesmanPremium.settings.about.pending")}</p>}
 <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
 <div style={{ flex: "0 0 140px" }}>
 <label style={lbl}>{t("salesmanPremium.settings.about.years")}</label>
 <input id="sp-about-years" inputMode="numeric" disabled={!aboutReady} value={aboutFields.years} maxLength={2}
 onChange={(e) => setAboutFields((f) => ({ ...f, years: e.target.value.replace(/[^0-9]/g, "") }))}
 placeholder="7" style={inputStyle} />
 </div>
 <div style={{ flex: "1 1 220px", minWidth: 0 }}>
 <label style={lbl}>{t("salesmanPremium.settings.about.areas")}</label>
 <input id="sp-about-areas" disabled={!aboutReady} value={aboutFields.areas} maxLength={ABOUT_LIMITS.areas}
 onChange={(e) => setAboutFields((f) => ({ ...f, areas: e.target.value }))}
 placeholder={t("salesmanPremium.settings.about.areasPh")} style={inputStyle} />
 </div>
 </div>
 <div>
 <label style={lbl}>{t("salesmanPremium.settings.about.languages")}</label>
 <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
 {ABOUT_LANGUAGES.map(({ key, label }) => {
 const on = aboutFields.languages.includes(key);
 return (
 <button key={key} type="button" disabled={!aboutReady} aria-pressed={on}
 onClick={() => setAboutFields((f) => ({ ...f, languages: on ? f.languages.filter((k) => k !== key) : [...f.languages, key] }))}
 style={{ height: 34, padding: "0 14px", borderRadius: PD.radius.pill, border: "none", fontFamily: "inherit", fontSize: 12.5, fontWeight: on ? 600 : 500, cursor: aboutReady ? "pointer" : "default", background: on ? PD.text : PD.raised, color: on ? PD.card : PD.textSec }}>
 {label}
 </button>
 );
 })}
 </div>
 </div>
 <div>
 <label style={lbl}>{t("salesmanPremium.settings.about.promise")}</label>
 <input id="sp-about-promise" disabled={!aboutReady} value={aboutFields.promise} maxLength={ABOUT_LIMITS.promise}
 onChange={(e) => setAboutFields((f) => ({ ...f, promise: e.target.value }))}
 placeholder={t("salesmanPremium.settings.about.promisePh")} style={inputStyle} />
 <p style={hint}>{t("salesmanPremium.settings.about.hint")}</p>
 </div>
 </div>
 {saveBtn}
 <NextButton to="id" label={t("profileSteps.next", { name: t("profileSteps.s2.title") })} />
 </div>
 </StepPanel>
 {/* The ONE place a seller is asked for ID (owner, 2026-10-12), step by
     step: Get verified -> IC number -> MyKad photos. Same component as Lite. */}
 <StepPanel step="id" gap={12}>
 <div style={card}>
 <StepHead step="id" title={t("profileSteps.s2.title")} sub={t("profileSteps.s2.sub")} />
 </div>
 <VerifyIdentity
 theme="premium"
 profile={profile}
 userId={profile?.id}
 onIcSaved={() => setProfile((p) => ({ ...p, ic_hash: "set", ic_verified_at: new Date().toISOString() }))}
 onSubmitted={() => setProfile((p) => ({ ...p, kyc_submitted_at: new Date().toISOString() }))}
 />
 <NextButton to="link" label={t("profileSteps.next", { name: t("profileSteps.s3.title") })} />
 </StepPanel>
 {/* Photo + cover as ONE card, laid out the way the public page shows them
     (banner, photo over its corner). They were two cards, and the photo card
     repeated the name typed in the field below and had two buttons for the
     same upload. */}
 <StepPanel step="link">
 <div style={{ ...card, display: "flex", flexDirection: "column", gap: 14 }}>
 <StepHead step="link" title={t("profileSteps.s3.title")} sub={t("profileSteps.s3.sub")} />
 <TipRow tip={t("profileSteps.coverTip")}>
 <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: PD.text }}>{t("profileSteps.coverHead")}</p>
 </TipRow>
 <div id="sp-photo-field" style={{ borderRadius: 14, background: PD.raised, overflow: "hidden", position: "relative" }}>
 <button
 type="button"
 onClick={() => !coverUploading && coverInputRef.current?.click()}
 aria-label={coverUrl ? t("salesmanPremium.settings.changeCover") : t("salesmanPremium.settings.addCover")}
 style={{ position: "relative", display: "block", width: "100%", height: 116, padding: 0, border: "none", cursor: coverUploading ? "default" : "pointer", background: coverUrl ? `${coverObjectPosition(coverUrl)} / cover no-repeat url(${coverUrl})` : `linear-gradient(135deg, ${PD.hover} 0%, ${PD.raised} 60%, ${PD.card} 100%)` }}
 >
 <span style={{ position: "absolute", right: 12, top: 12, display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 11px", borderRadius: PD.radius.pill, background: "rgba(0,0,0,0.55)", color: "#fff", fontSize: 11, fontWeight: 600 }}>
 {coverUploading ? spinner(11) : (coverUrl ? t("salesmanPremium.settings.changeCover") : t("salesmanPremium.settings.addCover"))}
 </span>
 </button>
 <input ref={coverInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleCoverUpload} />
 {/* Re-frame the saved cover without uploading it again (BANNER-FOCUS). A
     sibling of the cover button, not inside it: a button in a button is invalid. */}
 {coverUrl && !coverUploading && (
 <button type="button" onClick={() => setCoverAdjust({ src: coverUrl, y: coverFocusY(coverUrl) })}
 style={{ position: "absolute", left: 12, top: 12, display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 11px", borderRadius: PD.radius.pill, background: "rgba(0,0,0,0.55)", border: "none", color: "#fff", fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
 <Move size={11} /> {t("salesmanPremium.settings.coverAdjust.adjust", { defaultValue: "Adjust position" })}
 </button>
 )}
 {coverAdjust && (
 <CoverAdjuster src={coverAdjust.src} initialY={coverAdjust.y} busy={coverUploading} onApply={applyCover} onCancel={closeCoverAdjust} />
 )}
 <div style={{ position: "relative", display: "flex", alignItems: "flex-start", gap: 14, padding: "0 18px 16px", marginTop: -34 }}>
 <button
 type="button"
 onClick={() => avatarInputRef.current?.click()}
 disabled={avatarUploading}
 aria-label={t("salesmanPremium.settings.changePhoto")}
 style={{ position: "relative", flexShrink: 0, width: 76, height: 76, padding: 0, borderRadius: "50%", border: `3px solid ${PD.card}`, background: PD.hover, overflow: "hidden", cursor: "pointer" }}
 >
 {avatarUrl
 ? <img src={avatarUrl} alt={t("salesmanPremium.settings.profileAlt")} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
 : <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", fontSize: 28, fontWeight: 700, color: PD.text }}>{initials}</span>}
 {avatarUploading && <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.55)" }}>{spinner(16)}</span>}
 </button>
 <input ref={avatarInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleAvatarUpload} />
 {avatarCrop && <AvatarCropper file={avatarCrop} busy={avatarUploading} onApply={saveAvatarBlob} onCancel={() => setAvatarCrop(null)} />}
 <div style={{ minWidth: 0, marginTop: 44 }}>
 <button type="button" onClick={() => avatarInputRef.current?.click()} disabled={avatarUploading} style={{ ...softBtn, padding: "7px 12px", fontSize: 12 }}>
 {avatarUploading ? t("salesmanPremium.settings.uploading") : t("salesmanPremium.settings.changePhoto")}
 </button>
 <p style={{ ...hint, margin: "6px 0 0" }}>{t("salesmanPremium.settings.photoHint")}</p>
 </div>
 </div>
 </div>
 <LinkPicturePreview profile={profile} cars={myListings} />
 </div>
 {/* Live Google result preview — reads the unsaved form, so the effect of
 a name or bio edit shows before saving. Same code as api/og.js. It also
 shows the page link (… › s › slug), which is why the read-only "Username"
 box that used to sit under it is gone: same fact, and nothing to edit. */}
 <AgentSearchPreview
 profile={settingsForm}
 slug={profile?.slug}
 carCount={myListings.filter((l) => l.status === "available" || l.status === "reserved").length}
 cars={myListings.filter((l) => l.status === "available" || l.status === "reserved")}
 />
 <NextButton to="look" label={t("profileSteps.next", { name: t("profileSteps.path.look") })} />
 </StepPanel>
  {/* LOOK-1 (owner, 2026-12-19: "merge everything, keep it in one place"): light/dark, the page colour, the page
     style and the top of the page (Big photo / Business card / Showroom) are ONE card, the first thing PageSiteCard
     draws. They were four cards spread up and down this tab. The colour and the top block save as they did
     (brand_color on tap; hero_url on "Save changes"); PageSiteCard keeps light/dark and style (page_site). */}
 {["look", "delivered", "sections"].some((k) => stepTabs.seen.includes(k)) && (() => {
 const pal = pagePalette(chosenPageColor(profile) || PAGE_COLOR_DEFAULT);
 return (
 <PageSiteCard userId={userId} slug={profile?.slug} accent={pal.accent} onAccent={pal.on} onDelivered={setDeliveredDone}
 colorSlot={(
 <>
 <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: PD.text }}>{t("salesmanPremium.settings.pageColor.title", { defaultValue: "Page colour" })}</p>
 <p style={{ ...hint, margin: "4px 0 8px" }}>{t("salesmanPremium.settings.pageColor.hint", { defaultValue: "Pick any colour. Your buttons, picked options and calculator follow it; lighter and darker shades and the text colour are worked out for you." })}</p>
 <PageColorPicker value={chosenPageColor(profile)} saving={pageColorSaving} onSave={savePageColor} />
 </>
 )}
 heroSlot={(reloadKey, look) => (
 <HeroPhotoCard bare {...look} reloadKey={`${reloadKey}|${chosenPageColor(profile) || ""}`} userId={userId} accent={pal.accent} onAccent={pal.on} />
 )}
 >
 {/* PHOTO-MARK 2: the seller's logo top left on each car's first photo (car page + shares). Own query and save. */}
 <PhotoLogoCard userId={userId} samplePhoto={(myListings || []).find((l) => l?.images?.[0] && !l.is_model_card)?.images?.[0]} />
 </PageSiteCard>
 );
 })()}
 </StepTabsProvider>
 <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
 </>
 )}
 {nav === "contact" && (
 <>
 <div style={{ ...card, display: "flex", flexDirection: "column", gap: 16 }}>
 <div id="sp-phone-field">
 <label style={lbl}>{t("salesmanPremium.settings.whatsapp")}</label>
 <PhoneInput mobileOnly value={settingsForm.whatsapp_number} onChange={(v) => setSettingsForm((p) => ({ ...p, whatsapp_number: v }))} style={fieldBox} prefixStyle={fieldPrefix} inputStyle={bareInput} />
 <p style={hint}>{t("salesmanPremium.settings.whatsappHint")}</p>
 </div>
 <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
 <div id="sp-city-field" style={{ flex: "1 1 150px", minWidth: 0 }}>
 <label style={lbl}>{t("salesmanPremium.settings.city")}</label>
 <input value={settingsForm.city} onChange={(e) => setSettingsForm((p) => ({ ...p, city: e.target.value }))} placeholder={t("salesmanPremium.ds.cityPh")} style={inputStyle} />
 </div>
 <div style={{ flex: "1 1 150px", minWidth: 0 }}>
 <label style={lbl}>{t("salesmanPremium.settings.state")}</label>
 <Select value={settingsForm.state} onChange={(e) => setSettingsForm((p) => ({ ...p, state: e.target.value }))} style={{ ...inputStyle, appearance: "none" }}>
 <option value="">{t("salesmanPremium.settings.selectState")}</option>
 {["Johor","Kedah","Kelantan","Kuala Lumpur","Labuan","Melaka","Negeri Sembilan","Pahang","Penang","Perak","Perlis","Putrajaya","Sabah","Sarawak","Selangor","Terengganu"].map(s => (
 <option key={s} value={s}>{s}</option>
 ))}
 </Select>
 </div>
 </div>
 <div>
 <label style={lbl}>{t("salesmanPremium.settings.address")}</label>
 <input value={settingsForm.location} onChange={(e) => setSettingsForm((p) => ({ ...p, location: e.target.value }))} placeholder={t("salesmanPremium.ds.addressPh")} style={inputStyle} />
 <p style={hint}>{t("salesmanPremium.settings.addressHint")}</p>
 </div>
 </div>
 {/* Social links */}
 <div style={{ ...card, display: "flex", flexDirection: "column", gap: 14 }}>
 {[
 { key: "instagram", label: "Instagram", placeholder: "@yourusername", prefix: "instagram.com/" },
 { key: "tiktok", label: "TikTok", placeholder: "@yourusername", prefix: "tiktok.com/@" },
 { key: "facebook", label: "Facebook", placeholder: t("salesmanPremium.settings.fbPh"), prefix: "facebook.com/" },
 { key: "website", label: t("salesmanPremium.settings.website"), placeholder: "https://yoursite.com", prefix: null },
 ].map(({ key, label, placeholder, prefix }) => (
 <div key={key}>
 <label style={lbl}>{label}</label>
 <div style={fieldBox}>
 {prefix && <span style={{ ...fieldPrefix, padding: "10px", fontSize: 11 }}>{prefix}</span>}
 <input value={settingsForm[key]} onChange={(e) => setSettingsForm((p) => ({ ...p, [key]: e.target.value }))} placeholder={placeholder} style={bareInput} />
 </div>
 </div>
 ))}
 </div>
 {saveBtn}
 </>
 )}
 {nav === "availability" && (
 <>
 {/* Viewing availability — buyers can only book the days/times set here */}
 <div style={card}>
 <AvailabilityEditor ownerId={userId} dealerId={userId} theme="premium" />
 </div>
 </>
 )}
 {nav === "terms" && (
 <>
 {/* Selling terms — you own these listings, so the buyer's questions (is my
 deposit safe, what else do I pay) land on you, not on a dealer. */}
 <div style={{ ...card, display: "flex", flexDirection: "column", gap: 16 }}>
 <div>
 <label style={lbl}>{t("salesmanPremium.settings.depositPolicy")}</label>
 <Select value={settingsForm.deposit_policy} onChange={(e) => setSettingsForm((p) => ({ ...p, deposit_policy: e.target.value }))} style={{ ...inputStyle, appearance: "none" }}>
 <option value="">{t("salesmanPremium.settings.depNone")}</option>
 <option value="refundable">{t("salesmanPremium.settings.depRefundable")}</option>
 <option value="refundable_on_loan_rejection">{t("salesmanPremium.settings.depLoan")}</option>
 <option value="non_refundable">{t("salesmanPremium.settings.depNon")}</option>
 </Select>
 <p style={hint}>{t("salesmanPremium.settings.depHint")}</p>
 </div>
 <div>
 <label style={lbl}>{t("salesmanPremium.settings.depDetails")}</label>
 <input value={settingsForm.deposit_terms} onChange={(e) => setSettingsForm((p) => ({ ...p, deposit_terms: e.target.value }))} placeholder={t("salesmanPremium.settings.depDetailsPh")} style={inputStyle} />
 </div>
 <div>
 <label style={lbl}>{t("salesmanPremium.settings.fee")}</label>
 <div style={fieldBox}>
 <span style={fieldPrefix}>RM</span>
 <input value={settingsForm.processing_fee} onChange={(e) => setSettingsForm((p) => ({ ...p, processing_fee: e.target.value.replace(/[^0-9.]/g, "") }))} placeholder={t("salesmanPremium.settings.feePh")} inputMode="decimal" style={bareInput} />
 </div>
 <p style={hint}>{t("salesmanPremium.settings.feeHint")}</p>
 </div>
 </div>
 {saveBtn}
 </>
 )}
 {nav === "alerts" && (
 <>
 {/* Push alerts on this device. Own id, not a dealer id — push_subscriptions
     RLS is auth.uid() = user_id. */}
 <PushToggle userId={profile?.id} theme="premium" style={{ padding: 18 }} />
 <div style={card}>
 <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
 <span style={{ fontSize: 13, fontWeight: 700, color: PD.text, display: "inline-flex", alignItems: "center", gap: 6 }}><Send size={14} /> Telegram</span>
 {profile?.telegram_chat_id
 ? <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, color: PD.up }}><span style={{ width: 6, height: 6, borderRadius: "50%", background: PD.up, display: "inline-block" }} />{t("salesmanPremium.settings.connected")}</span>
 : <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, color: PD.textMuted }}><span style={{ width: 6, height: 6, borderRadius: "50%", background: PD.textMuted, display: "inline-block" }} />{t("salesmanPremium.settings.notSet")}</span>
 }
 </div>
 <input value={settingsForm.telegram_chat_id} onChange={(e) => setSettingsForm((p) => ({ ...p, telegram_chat_id: e.target.value }))} placeholder={t("salesmanPremium.tg.idPh")} style={inputStyle} />
 <button type="button" onClick={testTelegramConnection} disabled={tgTesting || !settingsForm.telegram_chat_id.trim()}
 style={{ ...softBtn, marginTop: 10, cursor: (tgTesting || !settingsForm.telegram_chat_id.trim()) ? "not-allowed" : "pointer", opacity: (tgTesting || !settingsForm.telegram_chat_id.trim()) ? 0.55 : 1 }}>
 <Send size={13} /> {tgTesting ? t("salesmanPremium.tg.testing") : t("salesmanPremium.tg.sendTest")}
 </button>
 <p style={{ ...hint, margin: "8px 0 0", lineHeight: 1.6 }}>{t("salesmanPremium.tg.howBefore")} <a href="https://t.me/userinfobot" target="_blank" rel="noopener noreferrer" style={{ color: PD.text, textDecoration: "underline", textUnderlineOffset: 2 }}>@userinfobot</a> {t("salesmanPremium.tg.howAfter")}</p>
 </div>
 {saveBtn}
 </>
 )}
 {nav === "language" && (
 <div style={card}>
 <p style={{ margin: "0 0 12px", fontSize: 12, color: PD.textSec, lineHeight: 1.6 }}>
 {t("salesmanPremium.settings.languageSubtext", { defaultValue: "Choose the language used across your panel." })}
 </p>
 {/* Same control and the same i18n instance as Lite's, so the choice
     follows the seller between panels rather than being per-panel. */}
 <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
 {[{ code: "en", label: "English" }, { code: "ms", label: "Bahasa Melayu" }].map(({ code, label }) => {
 // "en-US" from the browser is English too; an exact match lit neither.
 const on = (i18n.resolvedLanguage || i18n.language || "").startsWith(code);
 return (
 <button
 key={code}
 type="button"
 onClick={() => i18n.changeLanguage(code)}
 style={{ ...softBtn, padding: "8px 18px", fontSize: 13, background: on ? PD.accent : PD.raised, color: on ? PD.onAccent : PD.textSec }}
 >
 {label}
 </button>
 );
 })}
 </div>
 </div>
 )}
 {nav === "password" && <ChangePasswordCard theme="premium" />}
 {nav === "refer" && !isLinked && <ReferralCard slug={profile?.slug} theme="premium" />}
 {nav === "socials" && !isLinked && socialAccess?.allowed && (
 <SectionBoundary name="social-settings"><React.Suspense fallback={null}><SellerSocialSettings access={socialAccess} reload={reloadSocial} userId={profile?.id} /></React.Suspense></SectionBoundary>
 )}
 {/* APEX-END: Apex lapsed, only their accounts and Disconnect. */}
 {nav === "socials" && !isLinked && socialAccess?.ended && (
   <SectionBoundary name="apex-ended"><React.Suspense fallback={null}><ApexEnded access={socialAccess} reload={reloadSocial} /></React.Suspense></SectionBoundary>
 )}
 {nav === "newcars" && !isLinked && <MyNewModels theme="premium" profile={profile} onProfileChange={(patch) => setProfile((p) => ({ ...p, ...patch }))} onCardsAdded={(cars) => setMyListings((p) => [...cars, ...p])} />}
 {nav === "dealership" && !isLinked && (
 <>
 {/* Joining a dealership is a one-time action, not something that needs a
     permanent nav slot — it lives here, and /salesman-premium/merge still
     resolves to this section (see TAB_ALIASES). */}
 <div id="sp-merge" style={card}>
 {renderMerge()}
 </div>
 </>
 )}
 {nav === "help" && (
 <>
 {/* Replay the tour. It only auto-runs once (profiles.onboarding_tour_done),
     so without this there was no way back to it — and no way for anyone who
     skipped it on day one to find out what the other tabs do. */}
 <div style={card}>
 <p style={{ margin: "0 0 12px", fontSize: 12, color: PD.textSec, lineHeight: 1.6 }}>
 {t("salesmanPremium.settings.tourDesc")}
 </p>
 <button onClick={startTour} style={softBtn}>
 <Sparkles size={14} /> {t("salesmanPremium.settings.replayTour")}
 </button>
 </div>
 </>
 )}
 {nav === "danger" && (
 <div style={card}>
 <p style={{ margin: "0 0 14px", fontSize: 12, color: PD.textSec, lineHeight: 1.6, maxWidth: 460 }}>
 {t("salesmanPremium.settings.dangerDesc")}
 </p>
 <button
 onClick={() => { setDeleteConfirmText(""); setDeleteConfirmOpen(true); }}
 style={{ ...softBtn, color: PD.accentText }}
 >
 <Trash2 size={14} /> {t("salesmanPremium.settings.deleteMyAccount")}
 </button>
 </div>
 )}
 </div>
 );

 return (
 <div>
 {isMobile ? (
 /* MOBILE — the grouped menu, then one section at a time behind a back
    button. Same drill-in the dealer dashboard uses; a 190px rail beside
    the content does not fit a phone. */
 !settingsNav ? (
 <div style={{ paddingBottom: 8 }}>
 {settingsGroups.map(({ group, items }) => (
 <div key={group} style={{ marginBottom: 18 }}>
 <p style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: PD.textMuted, margin: "0 0 8px", paddingLeft: 6 }}>{t(`salesmanPremium.settingsNav.groups.${group}`)}</p>
 <div style={{ background: PD.card, borderRadius: PD.radius.card, overflow: "hidden" }}>
 {items.map((item, idx) => {
 const { key, icon: Icon, desc } = item;
 return (
 <button
 key={key}
 onClick={() => setSettingsNav(key)}
 style={{
 display: "flex", alignItems: "center", gap: 12, width: "100%",
 padding: "13px 16px", background: "none", border: "none",
 borderTop: idx > 0 ? `1px solid ${PD.line}` : "none",
 cursor: "pointer", textAlign: "left", fontFamily: "inherit",
 }}
 >
 <div style={{ width: 32, height: 32, borderRadius: 10, background: PD.raised, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
 <Icon size={15} style={{ color: key === "danger" ? PD.accentText : PD.textSec }} />
 </div>
 <div style={{ flex: 1, minWidth: 0 }}>
 <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: PD.text }}>{navLabel(item)}</p>
 <p style={{ margin: "2px 0 0", fontSize: 11.5, color: PD.textMuted }}>{t(`salesmanPremium.settingsNav.${key}.desc`, { defaultValue: desc })}</p>
 </div>
 <ChevronRight size={15} style={{ color: PD.textMuted, flexShrink: 0 }} />
 </button>
 );
 })}
 </div>
 </div>
 ))}
 </div>
 ) : (
 <div>
 <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 14 }}>
 <button
 onClick={() => setSettingsNav(null)}
 style={{ display: "flex", alignItems: "center", gap: 4, background: "none", border: "none", cursor: "pointer", color: PD.textMuted, fontSize: 13, fontWeight: 500, padding: 0, fontFamily: "inherit" }}
 >
 <ChevronLeft size={15} /> {t("salesmanPremium.tabs.settings")}
 </button>
 <ChevronRight size={13} style={{ color: PD.textMuted }} />
 <span style={{ fontSize: 13, fontWeight: 600, color: PD.text }}>{navLabel(navItem)}</span>
 </div>
 {sectionContent}
 </div>
 )
 ) : (
 /* DESKTOP — grouped rail on the left, the open section on the right.
    The page it sits in is already capped at 1180px wide. */
 <div style={{ display: "flex", gap: 24, alignItems: "flex-start" }}>
 <nav style={{ width: 200, flexShrink: 0, background: PD.card, borderRadius: PD.radius.card, padding: "16px 10px", position: "sticky", top: 16 }}>
 {settingsGroups.map(({ group, items }, gi) => (
 <div key={group} style={{ marginBottom: gi < settingsGroups.length - 1 ? 16 : 0 }}>
 <p style={{ fontSize: 10.5, letterSpacing: "0.1em", color: PD.textMuted, fontWeight: 700, textTransform: "uppercase", padding: "0 10px", margin: "0 0 4px" }}>{t(`salesmanPremium.settingsNav.groups.${group}`)}</p>
 {items.map((item) => {
 const { key, icon: Icon } = item;
 const active = nav === key;
 return (
 <button
 key={key}
 onClick={() => setSettingsNav(key)}
 style={{
 display: "flex", alignItems: "center", gap: 9, width: "100%",
 padding: "8px 10px", borderRadius: 10, cursor: "pointer",
 textAlign: "left", marginBottom: 1, fontFamily: "inherit",
 background: active ? PD.hover : "transparent",
 border: "none",
 color: active ? PD.text : PD.textSec,
 fontSize: 13, fontWeight: active ? 600 : 500,
 }}
 >
 <Icon size={14} style={{ flexShrink: 0, color: active ? PD.text : PD.textMuted }} /> {navLabel(item)}
 </button>
 );
 })}
 </div>
 ))}
 </nav>
 <div style={{ flex: 1, minWidth: 0 }}>
 <p style={{ margin: "4px 0 16px", fontSize: 18, fontWeight: 700, color: PD.text }}>{navLabel(navItem)}</p>
 {sectionContent}
 </div>
 </div>
 )}
 </div>
 );

 };

 // RENDER MERGE 

 // Sits inside a premiumDark card in Settings > Join a Dealership. No heading
 // of its own: the Settings header names the section (it said it twice).
 const renderMerge = () => {
 const locked = mergeStatus === "pending" || mergeStatus === "success";
 const note = (tone, Icon) => (
 <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 8, padding: "10px 14px", background: PD.raised, borderRadius: 10 }}>
 <Icon size={14} style={{ color: tone, flexShrink: 0 }} />
 <p style={{ margin: 0, fontSize: 12, color: tone }}>{mergeMsg}</p>
 </div>
 );
 return (
 <div>
 <p style={{ margin: "0 0 14px", fontSize: 12.5, color: PD.textSec, lineHeight: 1.6 }}>{t("salesmanPremium.merge.intro")}</p>
 <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
 <input
 value={mergeCode}
 onChange={(e) => setMergeCode(e.target.value.toUpperCase())}
 placeholder={t("salesmanPremium.merge.codePh")}
 disabled={locked}
 style={{ width: "100%", background: PD.raised, border: `1px solid ${PD.line}`, borderRadius: 10, color: PD.text, fontSize: 13, padding: "10px 12px", outline: "none", boxSizing: "border-box", fontFamily: "inherit", letterSpacing: "0.04em" }}
 />
 <button
 onClick={handleMerge}
 disabled={!mergeCode.trim() || locked}
 style={{ alignSelf: "flex-start", padding: "11px 18px", borderRadius: 10, background: mergeStatus === "success" ? PD.raised : PD.accent, border: "none", color: mergeStatus === "success" ? PD.up : PD.onAccent, fontSize: 13, fontWeight: 600, fontFamily: "inherit", cursor: !mergeCode.trim() || locked ? "default" : "pointer", opacity: !mergeCode.trim() || mergeStatus === "pending" ? 0.6 : 1 }}
 >
 {mergeStatus === "pending"
 ? t("salesmanPremium.merge.verifying")
 : mergeStatus === "success"
 ? t("salesmanPremium.merge.merged")
 : t("salesmanPremium.merge.request")}
 </button>
 </div>
 {mergeStatus === "error" && note(PD.accentText, AlertCircle)}
 {mergeStatus === "success" && note(PD.up, CheckCircle2)}
 <p style={{ margin: "16px 0 0", fontSize: 11.5, color: PD.textMuted, lineHeight: 1.6 }}>{t("salesmanPremium.merge.noCode")}</p>
 </div>
 );
 };

 // ADD LEAD MODAL 

 const renderAddLeadModal = () =>
 showAddLead && createPortal(
 <div
 onClick={() => setShowAddLead(false)}
 style={{
 position: "fixed",
 inset: 0,
 background: "rgba(0,0,0,0.78)",
 zIndex: 999,
 display: "flex",
 alignItems: "flex-end",
 justifyContent: "center",
 }}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 style={{
 background: "var(--sp-card,#111827)",
 borderRadius: isMobile? "16px 16px 0 0" : 12,
 width: isMobile? "100%" : 480,
 maxHeight: "85vh",
 display: "flex",
 flexDirection: "column",
 }}
 >
 <div style={{ padding: 24, overflowY: "auto", flex: 1 }}>
 <div
 style={{
 display: "flex",
 alignItems: "center",
 justifyContent: "space-between",
 marginBottom: 20,
 }}
 >
 <p
 style={{
 margin: 0,
 fontSize: 16,
 fontWeight: 600,
 color: "var(--sp-text,#f1f5f9)",
 }}
 >{t("salesmanPremium.leads.addLead")}
 </p>
 <button
 onClick={() => setShowAddLead(false)}
 style={{
 background: "none",
 border: "none",
 color: "var(--sp-muted,#6b7280)",
 cursor: "pointer",
 }}
 >
 <X size={20} />
 </button>
 </div>
 <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
 {[
 { key: "buyer_name", label: t("salesmanPremium.addLead.name"), placeholder: t("salesmanPremium.addLead.namePh") },
 {
 key: "phone",
 label: t("salesmanPremium.addLead.phone"),
 placeholder: t("salesmanPremium.addLead.phonePh"),
 },
 { key: "notes", label: t("salesmanPremium.drawer.notes"), placeholder: t("salesmanPremium.addLead.notesPh") },
 ].map(({ key, label, placeholder }) => (
 <div key={key}>
 <label
 style={{
 fontSize: 11,
 color: "var(--sp-muted,#6b7280)",
 display: "block",
 marginBottom: 6,
 }}
 >
 {label}
 </label>
 <input
 value={addLeadForm[key]}
 onChange={(e) =>
 setAddLeadForm((p) => ({ ...p, [key]: e.target.value }))
 }
 placeholder={placeholder}
 style={{
 width: "100%",
 background: "rgba(255,255,255,0.04)",
 border: "1px solid rgba(255,255,255,0.1)",
 borderRadius: 8,
 color: "var(--sp-soft,#e5e7eb)",
 fontSize: 13,
 padding: "9px 12px",
 outline: "none",
 boxSizing: "border-box",
 fontFamily: "system-ui, sans-serif",
 }}
 />
 </div>
 ))}
 </div>
 <button
 onClick={handleAddLead}
 disabled={!addLeadForm.buyer_name || addLeadSaving}
 style={{
 marginTop: 20,
 width: "100%",
 padding: "10px",
 borderRadius: 8,
 background: "var(--sp-accent-deep,#2563eb)",
 border: "none",
 color: "#fff",
 fontSize: 13,
 fontWeight: 600,
 cursor: "pointer",
 opacity:!addLeadForm.buyer_name || addLeadSaving? 0.6 : 1,
 }}
 >
 {addLeadSaving? t("salesmanPremium.common.saving") : t("salesmanPremium.leads.addLead")}
 </button>
 </div>
 </div>
 </div>,
 document.body,
 );

 // WA MESSAGE MODAL

 const renderWAModal = () =>
 waModalLead && createPortal(
 <div
 onClick={() => setWaModalLead(null)}
 style={{
 position: "fixed",
 inset: 0,
 background: "rgba(0,0,0,0.78)",
 zIndex: 999,
 display: "flex",
 alignItems: "center",
 justifyContent: "center",
 padding: "0 16px",
 }}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 style={{
 background: "var(--sp-card,#111827)",
 borderRadius: 12,
 width: "90%",
 maxWidth: 440,
 padding: 24,
 }}
 >
 <div
 style={{
 display: "flex",
 alignItems: "center",
 justifyContent: "space-between",
 marginBottom: 16,
 }}
 >
 <p
 style={{
 margin: 0,
 fontSize: 15,
 fontWeight: 600,
 color: "var(--sp-text,#f1f5f9)",
 }}
 >{t("salesmanPremium.waModal.title")}
 </p>
 <button
 onClick={() => setWaModalLead(null)}
 style={{
 background: "none",
 border: "none",
 color: "var(--sp-muted,#6b7280)",
 cursor: "pointer",
 padding: 2,
 }}
 >
 <X size={18} />
 </button>
 </div>
 <textarea
 value={waModalMsg}
 onChange={(e) => setWaModalMessage(e.target.value)}
 rows={5}
 style={{
 width: "100%",
 background: "rgba(255,255,255,0.04)",
 border: "1px solid rgba(255,255,255,0.1)",
 borderRadius: 8,
 color: "var(--sp-soft,#e5e7eb)",
 fontSize: 13,
 padding: "10px 12px",
 outline: "none",
 boxSizing: "border-box",
 fontFamily: "system-ui, sans-serif",
 resize: "vertical",
 lineHeight: 1.5,
 }}
 />
 <button
 onClick={async () => {
 const phone = (waModalLead.phone || "").replace(/\D/g, "");
 if (phone) {
 window.open(
 `https://wa.me/${phone.startsWith("6")? phone : "6" + phone}?text=${encodeURIComponent(waModalMsg)}`,
 "_blank",
 "noopener,noreferrer",
 );
 }
 const now = new Date().toISOString();
 // Sending a WhatsApp IS contact: stamp last_contacted_at, or the
 // same buyer is back on "This week" tomorrow.
 await supabase
 .from("leads")
 .update({ updated_at: now, last_contacted_at: now })
 .eq("id", waModalLead.id);
 await supabase.from("lead_activities").insert({
 lead_id: waModalLead.id,
 activity_type: "whatsapp_sent",
 note: "WA message sent",
 created_by: userId,
 dealer_id: waModalLead.dealer_id ?? getDealerIdFromProfile(profile),
 });
 setStaleLeads((p) => p.filter((l) => l.id!== waModalLead.id));
 setLeads((p) =>
 p.map((l) =>
 l.id === waModalLead.id? { ...l, updated_at: now, last_contacted_at: now } : l,
 ),
 );
 setWaModalLead(null);
 }}
 disabled={!waModalMsg.trim() ||!waModalLead.phone}
 style={{
 marginTop: 12,
 width: "100%",
 padding: "10px",
 borderRadius: 8,
 background: "#16a34a",
 border: "none",
 color: "#fff",
 fontSize: 13,
 fontWeight: 600,
 cursor:
!waModalMsg.trim() ||!waModalLead.phone
? "not-allowed"
 : "pointer",
 opacity:!waModalMsg.trim() ||!waModalLead.phone? 0.6 : 1,
 }}
 >{t("salesmanPremium.waModal.send")}
 </button>
 {!waModalLead.phone && (
 <p
 style={{
 margin: "8px 0 0",
 fontSize: 11,
 color: "#f87171",
 textAlign: "center",
 }}
 >{t("salesmanPremium.waModal.noPhone")}
 </p>
 )}
 </div>
 </div>,
 document.body,
 );

 // CUSTOMERS (post-sale buyer records + prepaid service packages)

 const renderCustomers = () => (
 <SoldCustomers
 customers={customers}
 loading={customersLoading}
 handover={handover}
 packagesByCustomer={packagesMap}
 pkgProps={{ visits: pkgVisits, products: pkgProducts, onAdd: addPackage, onLogVisit: logVisit, onUndoVisit: undoVisit }}
 focus={soldFocus}
 customerParam={customerParam}
 repName={profile?.full_name}
 onOpenHandover={(leadId) => openHandoverFor(leadId, "customers")}
 />
 );

 // HANDOVER (post-sale paperwork checklist, shared postsale/PostSaleBoard)
 const renderHandover = () => (
 <div>
 <p style={{ margin: "0 0 14px", fontSize: 12, color: PD.textMuted }}>{t("salesmanPremium.sold.handoverIntro")}</p>
 <Suspense fallback={<TabLoadingFallback />}>
 <PostSaleBoard
 dealerId={getDealerIdFromProfile(profile)}
 salesmanId={userId}
 dark
 theme="premium"
 controller={handover}
 openDealId={handoverDealParam}
 onViewCustomer={(lead) => openCustomerForLead(lead, "handover")}
 onExpiryWritten={refreshCustomers}
 />
 </Suspense>
 </div>
 );

 // Sold — one destination for everything that happens after a deal is won.
 // Handover (the paperwork) and Customers (the people it produced) were two
 // separate tabs reachable only from a pair of unlabelled Dashboard tiles, so
 // salesmen never found either. Same two-pill pattern as Inbox and Listings.
 const renderSold = () => (
 <div style={{ maxWidth: 640, margin: "0 auto" }}>
 {renderTabBack()}
 <p style={{ margin: "0 0 4px", fontSize: 19, fontWeight: 700, color: PD.text }}>{t("salesmanPremium.tabs.sold", { defaultValue: "Sold" })}</p>
 <p style={{ margin: "0 0 14px", fontSize: 12, color: PD.textMuted }}>{t("salesmanPremium.sold.subtitle", { defaultValue: "Every buyer after the win: handover, renewals and aftercare." })}</p>
 {/* Above the pills so both halves see what is due. Tapping a row opens the
 stage it is about: the handover checklist, or that buyer's renewals /
 aftercare in place. */}
 <div data-tour-id="sold-coming">
 <ComingUp
 customers={customers}
 handover={handover}
 packagesByCustomer={packagesMap}
 skipHandover={soldSubTab === "handover"}
 onPick={(it) => {
 if (it.kind === "handover" && it.leadId) { openHandoverFor(it.leadId, "sold"); return; }
 setSoldSubTab("customers");
 setSoldFocus({ id: it.customerId, section: it.kind === "renewal" ? "renewals" : "aftercare", at: Date.now() });
 }}
 />
 </div>
 <SubTabs
 premium
 value={soldSubTab}
 onChange={setSoldSubTab}
 items={[
 { key: "handover", label: t("salesmanPremium.sold.handover", { defaultValue: "Handover" }), badge: handover.activeCount, tourId: "sold-handover" },
 { key: "customers", label: t("salesmanPremium.sold.customers", { defaultValue: "Customers" }), tourId: "sold-customers" },
 ]}
 />
 {soldSubTab === "handover" ? renderHandover() : renderCustomers()}
 </div>
 );

 // LOANS — the whole desk lives in components/loans/LoanDesk.jsx. It used to be
 // three stacked panels here (a calculator, a SECOND form that re-asked the same
 // car price and down payment, and the list) plus ~80 lines of helpers.
 const renderLoans = () => (
 <Suspense fallback={<TabLoadingFallback />}>
 {/* One flow (owner, 2026-10-25): a loan check first, then "Start the bank
     application" turns the saved check into an application. LoanDesk lists
     the recent checks and the applications. */}
 <LoanDesk
 userId={userId}
 dealerId={profile?.dealer_id || null}
 leads={leads}
 applications={loanApplications}
 setApplications={setLoanApplications}
 onLeadSync={(leadId, patch) => setLeads((p) => p.map((l) => (l.id === leadId ? { ...l, ...patch } : l)))}
 checks={loanChecks}
 onNewCheck={() => openLoanCheck(null)}
 onOpenCheck={(ck, lead) => setLoanCheck({ lead: lead || null, existing: ck })}
 applyFrom={applyFrom}
 onApplyDone={() => setApplyFrom(null)}
 focusAppId={loanFocusId}
 onFocusApp={(id) => setLoanFocusId({ id, at: Date.now() })}
 />
 </Suspense>
 );


 // TOUR

 // One step per link the menu is showing (navTabs), in nav order, plus
 // the welcome card. Titles match the nav labels exactly (TABS_DESKTOP)
 // since the ring and the bubble now always describe the same thing.
 const TOUR_STEP_BY_TAB = {
 dashboard: { icon: BarChart2, title: t("salesmanPremium.tour.dashboard.title"), body: t("salesmanPremium.tour.dashboard.body") },
 listings: { icon: Car, title: t("salesmanPremium.tour.listings.title"), body: t("salesmanPremium.tour.listings.body") },
 chat: { icon: MessageCircle, title: t("salesmanPremium.tour.chat.title"), body: t("salesmanPremium.tour.chat.body") },
 leads: { icon: Users, title: t("salesmanPremium.tour.leads.title"), body: t("salesmanPremium.tour.leads.body") },
 enquiries: { icon: MessageSquare, title: t("salesmanPremium.tour.inbox.title"), body: t("salesmanPremium.tour.inbox.body") },
 feedback: { icon: Star, title: t("salesmanPremium.tour.feedback.title"), body: t("salesmanPremium.tour.feedback.body") },
 sold: { icon: ClipboardList, title: t("salesmanPremium.tour.sold.title"), body: t("salesmanPremium.tour.sold.body") },
 analytics: { icon: TrendingUp, title: t("salesmanPremium.tour.analytics.title"), body: t("salesmanPremium.tour.analytics.body") },
 loans: { icon: Banknote, title: t("salesmanPremium.tour.loans.title"), body: t("salesmanPremium.tour.loans.body") },
 brokers: { icon: Store, title: t("salesmanPremium.tabs.brokers"), body: t("salesmanPremium.tour.brokers.body") },
 quote: { icon: Calculator, title: t("salesmanPremium.tabs.quote"), body: t("salesmanPremium.tour.quote.body") },
 outreach: { icon: Megaphone, title: t("salesmanPremium.tour.outreach.title"), body: t("salesmanPremium.tour.outreach.body") },
 settings: { icon: Settings, title: t("salesmanPremium.tour.settings.title"), body: t("salesmanPremium.tour.settings.body") },
 };
 const TOUR_STEPS = [
 { icon: Sparkles, title: t("salesmanPremium.tour.welcome.title"), body: t("salesmanPremium.tour.welcome.body") },
 ...navTabs.map((tab) => TOUR_STEP_BY_TAB[tab]),
 ];

 // Per-tab intros. Each step rings a control that is on screen even for a
 // brand-new seller with no data; a step whose target is missing (no car yet,
 // so no ··· menu) is dropped when the intro starts rather than pointing at
 // nothing. Copy lives in salesmanPremium.intro.<tab>.<step> (en + ms).
 // `targets` are CSS selectors, best first: a step can ring the seller's own
 // first row (Farah's handover) and fall back to the pill when there is none.
 // `onEnter` puts the page in the state the step talks about (the right pill).
 const tourSel = (id) => `[data-tour-id="${id}"]`;
 const introStep = (tab, key, targets, icon, onEnter) => ({
 targets: (Array.isArray(targets) ? targets : [targets]).map((x) => (x.startsWith("[") ? x : tourSel(x))),
 icon, onEnter,
 title: t(`salesmanPremium.intro.${tab}.${key}.title`),
 body: t(`salesmanPremium.intro.${tab}.${key}.body`),
 });
 const TAB_INTROS = {
 listings: [
 introStep("listings", "full", "lst-full", Car),
 // No "···" step here any more: the first-poster intro below rings it
 // with a real action once the seller has a car.
 ],
 leads: [
 introStep("leads", "add", "leads-add", Plus),
 introStep("leads", "stages", "leads-stages", Users),
 introStep("leads", "more", "leads-more", ClipboardList),
 ],
 sold: [
 introStep("sold", "coming", "sold-coming", Calendar),
 introStep("sold", "handover", ['[id^="handover-deal-"]', "sold-handover"], CheckCircle2, () => setSoldSubTab("handover")),
 introStep("sold", "customers", ['[id^="customer-"]', "sold-customers"], Users, () => setSoldSubTab("customers")),
 ],
 loans: [
 introStep("loans", "new", "loan-new", Banknote),
 introStep("loans", "list", "loan-list", ClipboardList),
 ],
 outreach: [
 introStep("outreach", "segments", "oh-segments", Users),
 introStep("outreach", "campaign", "oh-campaign", Megaphone),
 ],
 };
 // First-poster intro (INTRO-4, 2026-10-18): once the seller has a car, walk
 // them through making and downloading its loan poster. Steps with `waitFor`
 // have no Next button: they move on when the seller does the thing (opens
 // the ··· menu, taps Loan poster, downloads). Seen = starter_tasks.intro_poster.
 const POSTER_INTRO = [
 { ...introStep("poster", "menu", "lst-more", Calculator), waitFor: "menu" },
 { ...introStep("poster", "open", "lst-poster", Calculator), waitFor: "sheet" },
 introStep("poster", "numbers", "poster-numbers", Banknote),
 { ...introStep("poster", "download", "poster-download", Download), waitFor: "download" },
 ];
 // Assistant intro (ASSIST-1, owner 2026-11-29): ONE step on the floating square. It has no Next: it ends when the
 // seller taps the ringed button (the feed opens), or Skip. Plays once, on the Dashboard, after the welcome tour.
 const ASSISTANT_INTRO = [
 { ...introStep("assistant", "btn", "assistant-btn", MessageSquareText), waitFor: "open", noScroll: true, ownRing: true, badge: t("salesmanPremium.intro.assistant.btn.badge") },
 ];
 const tourSteps = tourMode === "main" ? TOUR_STEPS : introSteps;

 const markIntroSeen = (tab) => {
 if (!userId) return;
 markIntroSeenThisSession(userId, tab);
 const key = `intro_${tab}`;
 setProfile((p) => (p ? { ...p, starter_tasks: { ...(p.starter_tasks || {}), [key]: true } } : p));
 markStarterTask(userId, key, profile?.starter_tasks);
 };

 const startIntro = (tab) => {
 const steps = (TAB_INTROS[tab] || []).filter((st) => st.targets.some((sel) => {
 const el = document.querySelector(sel);
 return el && el.getBoundingClientRect().height > 0;
 }));
 if (!steps.length) return;
 setIntroSteps(steps);
 setTourMode(tab);
 setTourStep(0);
 };

 // First visit to a complex tab plays its intro, once the sidebar tour is
 // out of the way. It never starts while a pop-up, sheet or the side menu is
 // open, or while its first control is covered: a seller who lands on the tab
 // through a link that also opens a form used to get the ring drawn round a
 // blurred page (2026-11-29). It polls instead of firing once, so it plays the
 // moment the screen is clear and never "uses up" its one showing behind a pop-up.
 const introBlocked = anyOverlayOpen || !!(showAddForm || editListing || posterCar || studioCar || motionCar || shareTourCar || selectedCar || wonPrompt);
 // A news pop-up on screen holds every intro back too (they queue, never stack).
  const newsOpen = lookNewsOpen || posterNewsOpen || loanNewsOpen || offerWizOpen || fieldsAskOpen;
 // Dashboard only: loan check or brand deals is about to open (the Assistant intro waits for them).
  // Loan check opens only once the welcome tour is done: before that it holds nothing back.
 const loanFirst = loanNewsPending && !!profile?.onboarding_tour_done;
 const dashNewsWaiting = loanFirst || offerWizPending;
 useEffect(() => { if (loanNewsOpen || offerWizOpen || renewOpen) setBigNewsThisVisit(true); }, [loanNewsOpen, offerWizOpen, renewOpen]);
 // The renewal sheet holds the loan check and brand deals back while it waits, is open, or showed this visit.
 const renewHold = renewPending || renewOpen || renewShown;

 // NEWS-4: the practice lead is the seller themselves (own name + number) on
 // one of their used cars; it is deleted with its check when the walkthrough ends.
  const createPracticeLead = async ({ name, phone, carId, variantId = null }) => {
   const { data, error } = await supabase.from("leads").insert({
     salesman_id: userId, dealer_id: getDealerIdFromProfile(profile),
     buyer_name: name, phone: normalizePhone(phone) || phone, car_listing_id: carId,
          stage: "new", lead_source: "manual", is_deleted: false,
     // A model card's practice lead is on one variant, so the link is priced on it (POPUP-ORDER).
     ...(variantId ? { new_car_model_id: variantId } : {}),
   }).select(LEAD_SELECT).single();
   if (error || !data) { console.error("createPracticeLead:", error); toast.error(t("salesmanPremium.errors.createLead")); return null; }
   setLeads((p) => (p.some((l) => l.id === data.id) ? p : [data, ...p]));
   setPracticeReg((r) => ({ ...r, [data.id]: Date.now() }));
   return data;
 };
 const removePracticeLead = async (leadId) => {
   if (!leadId) return;
   setPracticeReg((r) => { const n = { ...r }; delete n[leadId]; return n; });
   setPracticeUrl(null);
   setLeads((p) => p.filter((l) => l.id !== leadId));
   setLoanChecks((p) => p.filter((c) => c.lead_id !== leadId));
   setNotifications((p) => p.filter((n) => n.ref_id !== leadId));
   if (drawerLeadId === leadId) setDrawerLeadId(null);
   await supabase.from("loan_checks").delete().eq("lead_id", leadId);
   await supabase.from("salesman_notifications").delete().eq("ref_id", leadId).eq("salesman_id", userId);
   const { error } = await supabase.from("leads").update({ is_deleted: true }).eq("id", leadId);
   if (error) console.error("removePracticeLead:", error);
 };
 // Practice leads older than 7 days go; ones deleted by hand leave the list.
 useEffect(() => {
 // Only once the leads have really loaded: before that every practice lead looks "gone".
 if (loading || leadsLoading || !practiceIds.size) return;
 const old = new Set(expiredPractice(practiceReg));
 old.forEach((id) => { if (leads.some((l) => l.id === id)) removePracticeLead(id); });
 const gone = [...practiceIds].filter((id) => !old.has(id) && !leads.some((l) => l.id === id));
 if (old.size || gone.length) setPracticeReg((r) => { const n = { ...r }; [...old, ...gone].forEach((id) => delete n[id]); return n; });
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [loading, leadsLoading, leads, practiceReg]);
 // Sending the practice link moves it New -> Contacted, the way a first message would.
 const onPracticeSent = (leadId) => {
 const next = practiceStageAfterSend(leads.find((l) => l.id === leadId)?.stage);
 if (!next) return;
 updateLeadStage(leadId, next);
 setActiveLeadStage(next); // follow the lead, so the seller sees where it went
 };
 useEffect(() => {
 if (loading || !userId || !profile || tourStep !== null) return;
 if (!TAB_INTRO_TABS.includes(activeTab)) return;
 if (!profile.onboarding_tour_done && !tourSeenThisSession(userId)) return;
 if (profile.starter_tasks?.[`intro_${activeTab}`] || introSeenThisSession(userId, activeTab)) return;
 // Wait until the tab has something real to explain. A new seller's Sold
 // tab is three empty states and Outreach is all zeros: an intro there
 // describes things they cannot see, then never comes back once they can.
 // Sold plays after the first sale (the first-sale card sends them there),
 // Outreach once there is a live buyer to message.
 if (activeTab === "sold" && handover.deals.length === 0) return;
 if (activeTab === "outreach" && !leads.some((l) => !["lost", "closed_lost"].includes(l.stage))) return;
 if (introBlocked || newsOpen) return;
 const timer = setInterval(() => {
 const first = (TAB_INTROS[activeTab] || []).find((st) => firstVisible(st.targets));
 const el = first && firstVisible(first.targets);
 if (!el || isCovered(el)) return; // not painted yet, or something is over it: look again
 clearInterval(timer);
 startIntro(activeTab);
 }, 600);
 return () => clearInterval(timer);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [activeTab, loading, userId, profile?.onboarding_tour_done, profile?.starter_tasks, tourStep, handover.deals.length, leads, introBlocked, newsOpen]);

 // While an intro runs: hide it when its control is covered (a pop-up opened, the
 // page behind it is blurred) and show it again when the cover goes. The side
 // menu opening means the seller is going somewhere else, so that ends it.
 // The poster intro is exempt: it is MEANT to run over its own sheet.
 useEffect(() => {
 if (tourStep === null || !tourMode || tourMode === "main" || tourMode === "poster") { setTourHidden(false); return; }
 const st = introSteps[tourStep];
 if (!st) return;
 const check = () => {
 const el = firstVisible(st.targets);
 setTourHidden(!el || isCovered(el));
 };
 const id = setInterval(check, 250);
 return () => clearInterval(id);
 }, [tourStep, tourMode, introSteps]);
 // A tab intro ENDS when the seller taps somewhere else (owner, 2026-12-03). It counts as seen
 // (dismissTour). Kept: taps on the intro's own bubble / button bar, and on the ringed control of a step
 // that WAITS for that tap (poster ···, Loan poster, Assistant). A `click`, not a press: a finger scroll
 // starts with a press too, and that closed the intro the moment a seller began to scroll.
 // SCROLLING only HIDES it while the page moves (owner, 2026-12-03: "gone while scrolling, back once
 // they let go"): it returns ~0.35s after the last scroll, once the finger is up (`tourScrolling`).
 // Once the poster sheet is open the seller works inside it, so from that step on neither applies.
 // The sidebar tour ("main") is a guided walk with its own buttons: unchanged.
 useEffect(() => {
 if (tourStep === null || !tourMode || tourMode === "main") { setTourScrolling(false); return undefined; }
 const st = introSteps[tourStep];
 if (tourMode === "poster" && tourStep >= 2) return undefined;
 const keep = (target) => {
 if (!(target instanceof Element)) return true;
 if (target.closest("[data-tour-layer]")) return true;
 const el = st?.waitFor ? firstVisible(st.targets) : null;
 return !!(el && el.contains(target));
 };
 const onClick = (e) => { if (!keep(e.target)) dismissTour(); };
 let fingerDown = false;
 let idle = 0;
 const settle = () => {
 clearTimeout(idle);
 idle = setTimeout(() => {
 if (fingerDown) return;
 // Let go: slide the ringed control back into view (it may sit under the top bar or off screen
 // now), then show the intro on it again. The slide's own scroll events just re-run this.
 const el = st && firstVisible(st.targets);
 if (el && !st.noScroll) {
 const r = el.getBoundingClientRect();
 if (r.top < 72 || r.bottom > window.innerHeight - TOUR_BAR_H - 24 || isCovered(el)) {
 const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
 el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
 return;
 }
 }
 setTourScrolling(false);
 }, 350);
 };
 const onScroll = (e) => {
 if (e.target instanceof Element && e.target.closest("[data-tour-layer]")) return; // the bubble's own text
 setTourScrolling(true);
 settle();
 };
 const onTouchStart = () => { fingerDown = true; };
 const onTouchEnd = () => { fingerDown = false; settle(); };
 // Armed a moment after the step shows, so the tap that STARTED it, and the intro's own scroll to
 // bring its control into view, never count.
 const arm = setTimeout(() => {
 document.addEventListener("click", onClick, true);
 document.addEventListener("scroll", onScroll, { capture: true, passive: true });
 document.addEventListener("wheel", onScroll, { capture: true, passive: true });
 document.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
 document.addEventListener("touchend", onTouchEnd, { capture: true, passive: true });
 document.addEventListener("touchcancel", onTouchEnd, { capture: true, passive: true });
 }, 400);
 return () => {
 clearTimeout(arm);
 clearTimeout(idle);
 document.removeEventListener("click", onClick, true);
 document.removeEventListener("scroll", onScroll, { capture: true });
 document.removeEventListener("wheel", onScroll, { capture: true });
 document.removeEventListener("touchstart", onTouchStart, { capture: true });
 document.removeEventListener("touchend", onTouchEnd, { capture: true });
 document.removeEventListener("touchcancel", onTouchEnd, { capture: true });
 };
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [tourStep, tourMode, introSteps]);
 useEffect(() => {
 if (mobileNavOpen && tourStep !== null && tourMode && tourMode !== "main") {
 setTourStep(null); setTourMode(null); setRingSel(null); setTourHidden(false);
 }
 }, [mobileNavOpen, tourStep, tourMode]);

 // An intro or the tour counts as SEEN once it has been on screen for 3s, not
 // only on Skip / the last Next. Closing the app, switching tabs or tapping a
 // nav link mid-way used to record nothing, so it replayed on every visit
 // (2026-10-18). The 3s grace keeps an instant reload or redirect on first
 // landing from using it up. The sidebar tour can be replayed from Settings.
 useEffect(() => {
 if (tourStep === null || !tourMode || !userId || tourHidden) return;
 const mode = tourMode;
 const timer = setTimeout(() => {
 if (mode === "main") markMainTourSeen();
 else markIntroSeen(mode);
 }, 3000);
 return () => clearTimeout(timer);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [tourMode, tourStep === null, userId, tourHidden]);

 // BRAND-SEED (owner, 2026-12-03): a brand advisor's page fills with that brand's model cards on the
 // first open, whether they signed up themselves or the console made the account (utils/seedBrandCards).
 useEffect(() => {
 if (!listingsLoaded || !userId || !profile?.new_car_brand || linkedRef.current) return;
 let alive = true;
 seedBrandCards(userId, profile).then(async (added) => {
 if (!added || !alive) return;
 const { data, error } = await supabase.from("car_listings").select(LISTING_SELECT)
 .eq("dealer_id", userId).not("new_car_model_id", "is", null).neq("status", "archived");
 if (error || !alive) return;
 setMyListings((cur) => {
 const have = new Set(cur.map((c) => c.id));
 const next = [...(data || []).filter((c) => !have.has(c.id)), ...cur]
 .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
 writeCache(`sp_listings_${userId}`, next);
 return next;
 });
 });
 return () => { alive = false; };
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [listingsLoaded, userId, profile?.new_car_brand]);

 // Start the first-poster intro on Listings once there is a car to make a
 // poster for, after the Listings intro, and with nothing else open (the
 // add-car form has to close first, so the list shows the new car).
 const hasPosterCar = myListings.some((l) => l.status !== "sold");
 useEffect(() => {
 if (loading || !userId || !profile || tourStep !== null || activeTab !== "listings") return;
 if (!hasPosterCar || showAddForm || editListing || posterCar || studioCar || anyOverlayOpen || newsOpen) return;
 if (!profile.onboarding_tour_done && !tourSeenThisSession(userId)) return;
 if (!profile.starter_tasks?.intro_listings && !introSeenThisSession(userId, "listings")) return;
 if (profile.starter_tasks?.intro_poster || introSeenThisSession(userId, "poster")) return;
 const timer = setTimeout(() => {
 const el = document.querySelector('[data-tour-id="lst-more"]');
 if (!el || el.getBoundingClientRect().height === 0) return;
 setIntroSteps(POSTER_INTRO);
 setTourMode("poster");
 setTourStep(0);
 }, 900);
 return () => clearTimeout(timer);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [loading, userId, profile?.onboarding_tour_done, profile?.starter_tasks, tourStep, activeTab, hasPosterCar, showAddForm, editListing, posterCar, studioCar, anyOverlayOpen, newsOpen]);

 // The poster intro follows what the seller actually does. Closing the menu
 // or the sheet without finishing goes back to the first step, so a stray
 // tap does not strand them on a step whose button has gone.
 useEffect(() => {
 if (tourMode !== "poster" || tourStep === null) return;
 const wait = introSteps[tourStep]?.waitFor;
 if (wait === "menu") { if (actionMenuCarId) setTourStep(1); }
 else if (wait === "sheet") { if (posterCar) setTourStep(2); else if (!actionMenuCarId) setTourStep(0); }
 else if (!posterCar) setTourStep(0);
 }, [tourMode, tourStep, actionMenuCarId, posterCar, introSteps]);

 // Leaving the tab mid-intro ends it (already counted as seen above).
 useEffect(() => {
 const introTab = tourMode === "poster" ? "listings" : tourMode;
 if (tourMode && tourMode !== "main" && tourMode !== "assistant" && introTab !== activeTab) {
 setTourStep(null);
 setTourMode(null);
 }
 }, [activeTab, tourMode]);

 // First sale card (INTRO-3). Shown once, when the seller's FIRST won deal
 // appears: whichever surface won it (the pipeline confirm, the lead drawer)
 // the handover list is the one place every win lands. Only for a genuine
 // first sale, recent enough to still be news: a seller with one old deal
 // from before this shipped is not congratulated months late. "Show me"
 // opens Sold, where the Sold intro (held until now) plays.
 const [firstSale, setFirstSale] = useState(null);
 // One pop-up per visit (PROFILE-ASK): any pop-up of this panel that opens tells visitPopups.js, so the
 // missing fields pop-up (and only it reads this) leaves the rest of the visit alone.
 useEffect(() => {
  if (lookNewsOpen || posterNewsOpen || loanNewsOpen || offerWizOpen || renewOpen || firstWelcome || firstSale) markPopupShown();
 }, [lookNewsOpen, posterNewsOpen, loanNewsOpen, offerWizOpen, renewOpen, firstWelcome, firstSale]);
 useModalHistory(!!firstSale, () => closeFirstSale(false));
 useEffect(() => {
 if (loading || !userId || !profile || firstSale || tourStep !== null || wonPrompt || anyOverlayOpen) return;
 if (!profile.onboarding_tour_done && !tourSeenThisSession(userId)) return;
 if (profile.starter_tasks?.first_sale_seen || introSeenThisSession(userId, "first_sale")) return;
 if (handover.deals.length !== 1) return;
 const deal = handover.deals[0];
 const wonAt = deal.updated_at ? new Date(deal.updated_at).getTime() : 0;
 if (!wonAt || Date.now() - wonAt > 14 * 86400000) return;
 // Let the win confirm finish closing before this opens (overlay rule 3).
 // Counted as seen when it opens: closing the app with it up must not
 // bring it back.
 const timer = setTimeout(() => {
 setFirstSale(deal);
 markIntroSeenThisSession(userId, "first_sale");
 markStarterTask(userId, "first_sale_seen", profile?.starter_tasks);
 }, 700);
 return () => clearTimeout(timer);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [loading, userId, profile?.onboarding_tour_done, profile?.starter_tasks, handover.deals, tourStep, wonPrompt, anyOverlayOpen, firstSale]);
 useEffect(() => {
 if (!firstSale) return;
 document.body.style.overflow = "hidden";
 return () => { document.body.style.overflow = ""; };
 }, [firstSale]);
 const closeFirstSale = (goToSold) => {
 if (userId) {
 markIntroSeenThisSession(userId, "first_sale");
 setProfile((p) => (p ? { ...p, starter_tasks: { ...(p.starter_tasks || {}), first_sale_seen: true } } : p));
 markStarterTask(userId, "first_sale_seen", profile?.starter_tasks);
 }
 setFirstSale(null);
 if (goToSold) switchTab("sold");
 };
 const renderFirstSale = () => {
 if (!firstSale) return null;
 const c = firstSale.car_listings || myListings.find((l) => l.id === firstSale.car_listing_id) || null;
 const car = c ? [c.year, c.brand, c.model].filter(Boolean).join(" ") : "";
 const buyer = (firstSale.buyer_name || "").trim();
 const detail = car && buyer ? t("salesmanPremium.firstSale.carToBuyer", { car, buyer })
 : car ? t("salesmanPremium.firstSale.carOnly", { car })
 : buyer ? t("salesmanPremium.firstSale.buyerOnly", { buyer }) : "";
 return createPortal(
 <div
 onClick={() => closeFirstSale(false)}
 className="fs-anim"
 style={{ position: "fixed", inset: 0, zIndex: 1100, background: "rgba(var(--sp-canvas-rgb,3,5,10),0.72)", display: "flex", alignItems: isMobile ? "flex-end" : "center", justifyContent: "center", padding: isMobile ? "16px 12px calc(12px + env(safe-area-inset-bottom, 0px))" : 16, animation: "fsFade 0.2s ease-out" }}
 >
 <style>{`@keyframes fsFade{from{opacity:0}to{opacity:1}}@keyframes fsIn{from{opacity:0;transform:translateY(10px) scale(0.98)}to{opacity:1;transform:none}}@keyframes fsIcon{0%{opacity:0;transform:scale(0.8)}70%{opacity:1;transform:scale(1.04)}100%{opacity:1;transform:none}}@keyframes fsBit{from{opacity:0;translate:0 -10px}to{translate:0 0}}@media (prefers-reduced-motion: reduce){.fs-anim,.fs-anim *{animation:none!important}}`}</style>
 <div
 role="dialog"
 aria-modal="true"
 aria-labelledby="fs-title"
 onClick={(e) => e.stopPropagation()}
 style={{
 position: "relative", overflow: "hidden",
 width: "100%", maxWidth: 400, boxSizing: "border-box",
 // A win, not a notice: an emerald wash from the top, a little gold
 // from the corner, on the panel's own card colour.
 background: "radial-gradient(120% 70% at 50% -10%, rgba(34,197,94,0.30) 0%, rgba(34,197,94,0.08) 45%, rgba(17,24,39,0) 70%), radial-gradient(70% 50% at 100% 0%, rgba(250,204,21,0.16) 0%, rgba(250,204,21,0) 60%), #111827",
 border: "1px solid rgba(74,222,128,0.30)",
 borderRadius: 20, padding: "28px 20px 16px",
 boxShadow: "0 24px 60px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.03) inset, 0 1px 0 rgba(255,255,255,0.08) inset",
 animation: "fsIn 0.3s cubic-bezier(0.2, 0.8, 0.2, 1)",
 }}
 >
 {/* Confetti: drawn once, settles in, then sits still. */}
 <div aria-hidden="true" style={{ position: "absolute", inset: "0 0 auto 0", height: 110, pointerEvents: "none" }}>
 <span style={{ position: "absolute", left: "21%", top: 10, width: 6, height: 10, borderRadius: 1.5, background: "#facc15", opacity: 0.85, transform: "rotate(-20deg)", animation: "fsBit 0.6s 0ms cubic-bezier(0.2, 0.8, 0.2, 1) both" }} />
 <span style={{ position: "absolute", left: "18%", top: 58, width: 5, height: 5, borderRadius: 99, background: "#4ade80", opacity: 0.85, transform: "rotate(0deg)", animation: "fsBit 0.6s 40ms cubic-bezier(0.2, 0.8, 0.2, 1) both" }} />
 <span style={{ position: "absolute", left: "30%", top: 16, width: 7, height: 4, borderRadius: 1.5, background: "var(--sp-accent-text,#60a5fa)", opacity: 0.85, transform: "rotate(25deg)", animation: "fsBit 0.6s 80ms cubic-bezier(0.2, 0.8, 0.2, 1) both" }} />
 <span style={{ position: "absolute", left: "44%", top: 40, width: 4, height: 9, borderRadius: 1.5, background: "#f472b6", opacity: 0.85, transform: "rotate(-35deg)", animation: "fsBit 0.6s 20ms cubic-bezier(0.2, 0.8, 0.2, 1) both" }} />
 <span style={{ position: "absolute", left: "58%", top: 14, width: 6, height: 6, borderRadius: 99, background: "#facc15", opacity: 0.85, transform: "rotate(45deg)", animation: "fsBit 0.6s 100ms cubic-bezier(0.2, 0.8, 0.2, 1) both" }} />
 <span style={{ position: "absolute", left: "70%", top: 50, width: 7, height: 4, borderRadius: 1.5, background: "#4ade80", opacity: 0.85, transform: "rotate(-15deg)", animation: "fsBit 0.6s 60ms cubic-bezier(0.2, 0.8, 0.2, 1) both" }} />
 <span style={{ position: "absolute", left: "82%", top: 20, width: 5, height: 9, borderRadius: 1.5, background: "var(--sp-accent-text,#60a5fa)", opacity: 0.85, transform: "rotate(30deg)", animation: "fsBit 0.6s 120ms cubic-bezier(0.2, 0.8, 0.2, 1) both" }} />
 <span style={{ position: "absolute", left: "92%", top: 56, width: 5, height: 5, borderRadius: 99, background: "#facc15", opacity: 0.85, transform: "rotate(0deg)", animation: "fsBit 0.6s 30ms cubic-bezier(0.2, 0.8, 0.2, 1) both" }} />
 <span style={{ position: "absolute", left: "64%", top: 78, width: 4, height: 4, borderRadius: 99, background: "#f472b6", opacity: 0.85, transform: "rotate(0deg)", animation: "fsBit 0.6s 140ms cubic-bezier(0.2, 0.8, 0.2, 1) both" }} />
 <span style={{ position: "absolute", left: "24%", top: 86, width: 4, height: 4, borderRadius: 99, background: "#facc15", opacity: 0.85, transform: "rotate(0deg)", animation: "fsBit 0.6s 90ms cubic-bezier(0.2, 0.8, 0.2, 1) both" }} />
 </div>
 <div style={{ position: "relative", width: 56, height: 56, borderRadius: 16, background: "linear-gradient(140deg, #4ade80 0%, #16a34a 100%)", boxShadow: "0 10px 28px rgba(34,197,94,0.40), 0 1px 0 rgba(255,255,255,0.35) inset", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 18, animation: "fsIcon 0.45s 0.08s cubic-bezier(0.2, 0.8, 0.2, 1) both" }}>
 <PartyPopper size={26} style={{ color: "#fff" }} />
 </div>
 <span style={{ position: "relative", display: "inline-block", marginBottom: 8, padding: "3px 9px", borderRadius: 99, background: "rgba(250,204,21,0.12)", border: "1px solid rgba(250,204,21,0.28)", color: "#fde047", fontSize: 11, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase" }}>{t("salesmanPremium.firstSale.eyebrow")}</span>
 <p id="fs-title" style={{ position: "relative", margin: "0 0 6px", fontSize: 20, fontWeight: 700, color: "var(--sp-text,#f8fafc)", lineHeight: 1.25, textWrap: "balance" }}>{t("salesmanPremium.firstSale.title")}</p>
 {detail && <p style={{ position: "relative", margin: "0 0 10px", fontSize: 14, fontWeight: 600, color: "#bbf7d0" }}>{detail}</p>}
 <p style={{ position: "relative", margin: "0 0 22px", fontSize: 13, color: "var(--sp-sec,#a3b1c2)", lineHeight: 1.6 }}>{t("salesmanPremium.firstSale.body")}</p>
 <button
 onClick={() => closeFirstSale(true)}
 style={{ position: "relative", width: "100%", minHeight: 48, borderRadius: 12, background: "linear-gradient(140deg, #22c55e 0%, #15803d 100%)", border: "none", color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", boxShadow: "0 8px 22px rgba(34,197,94,0.30), 0 1px 0 rgba(255,255,255,0.25) inset" }}
 >{t("salesmanPremium.firstSale.show")}</button>
 <button
 onClick={() => closeFirstSale(false)}
 style={{ position: "relative", width: "100%", minHeight: 42, marginTop: 6, borderRadius: 12, background: "none", border: "none", color: "var(--sp-muted,#7b8794)", fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}
 >{t("salesmanPremium.firstSale.later")}</button>
 </div>
 </div>,
 document.body,
 );
 };

 // Per-account DB flag (mirrors SalesmanLite.jsx dismissTour) is the real
 // guard read on next mount; the sessionStorage key is only a same-session
 // backup so a re-render before the write lands doesn't re-trigger the tour.
 const markMainTourSeen = () => {
 if (!userId) return;
 markTourSeenThisSession(userId);
 setProfile((p) => (p && !p.onboarding_tour_done ? { ...p, onboarding_tour_done: true } : p));
 supabase.from("profiles").update({ onboarding_tour_done: true }).eq("id", userId)
 .then(({ error }) => { if (error) console.error("markMainTourSeen:", error); });
 };

 const dismissTour = () => {
 if (tourMode && tourMode !== "main") {
 markIntroSeen(tourMode);
 setTourStep(null);
 setTourMode(null);
 setRingSel(null);
 return;
 }
 markMainTourSeen();
 setTourStep(null);
 setTourMode(null);
 setRingSel(null);
 // The tour walked the user across 13 tabs; finishing or skipping should not
 // strand them on Settings, scrolled to the invite box.
 switchTab(tourReturnTab.current || "dashboard", { replace: true });
 window.scrollTo({ top: 0, behavior: "smooth" });
 };

 const startTour = () => {
 tourReturnTab.current = activeTab;
 setTourMode("main");
 setTourStep(0);
 };

 // Measure the rendered card so placement uses its real height. Guarded on a
 // 2px delta: this runs after every render, and writing state unconditionally
 // from a layout effect that state feeds back into would loop. It must run on
 // EVERY render: an intro's bubble mounts only once its target is found, a
 // render after the step changed, and keyed deps missed that, so the bubble
 // was placed with the PREVIOUS step's height and floated far above its
 // target (2026-10-18).
 useLayoutEffect(() => {
 const el = tourCardRef.current;
 if (tourStep === null || !el) return;
 const h = Math.round(el.getBoundingClientRect().height);
 if (!h) return;
 if (Math.abs(h - tourCardH) > 2) setTourCardH(h);
 });

 // Start the Assistant intro: Premium only, Dashboard only, once, after the welcome tour, never over a pop-up
 // (same polling rule as the tab intros, so it waits out a pop-up instead of using up its showing).
 useEffect(() => {
 if (!showAssistant || loading || !userId || !profile || tourStep !== null || activeTab !== "dashboard") return;
 if (!profile.onboarding_tour_done && !tourSeenThisSession(userId)) return;
 // FIRST-LOGIN: never in the session the account was made in (the tester got it right after the tour).
 if (tourSeenThisSession(userId)) return;
 if (profile.starter_tasks?.intro_assistant || introSeenThisSession(userId, "assistant")) return;
  if (introBlocked || newsOpen || dashNewsWaiting || assistantOpen) return;
 const timer = setInterval(() => {
 const el = firstVisible(ASSISTANT_INTRO[0].targets);
 if (!el || isCovered(el)) return;
 const r = el.getBoundingClientRect();
 if (r.top < 0 || r.bottom > window.innerHeight) return; // header scrolled away: wait
 clearInterval(timer);
 setIntroSteps(ASSISTANT_INTRO);
 setTourMode("assistant");
 setTourStep(0);
 }, 700);
 return () => clearInterval(timer);
 // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAssistant, loading, userId, profile?.onboarding_tour_done, profile?.starter_tasks, tourStep, activeTab, introBlocked, newsOpen, dashNewsWaiting, assistantOpen]);
 // Tapping the ringed button opens the feed: that is the whole intro, so it ends (and counts as seen).
 useEffect(() => {
 if (tourMode === "assistant" && assistantOpen) dismissTour();
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [tourMode, assistantOpen]);

 const renderTour = () => {
 if (tourStep === null) return null;
 const step = tourSteps[tourStep];
 if (!step) return null;
 if (tourHidden) return null; // covered by a pop-up: paused, back when it clears
 if (tourScrolling) return null; // the seller is scrolling: back the moment they stop
 const isLast = tourStep === tourSteps.length - 1;
 // Only the sidebar tour opens on a centred welcome card; an intro's first
 // step already rings a control.
 const isWelcome = tourMode === "main" && tourStep === 0;
 // The poster intro runs over the loan poster sheet (z 9999), so it lifts
 // itself above it. An action step has no Next: the seller taps the ring.
 const zBase = tourMode === "poster" ? 10000 : 1000;
 const waitsForTap = !!step.waitFor;

 // Placement: the bubble sits on whichever side of the ringed link has room,
 // never on top of it (utils/tourPlacement). It FOLLOWS the link on every
 // step, phone included: it used to be docked in a fixed strip at the bottom
 // of the phone screen, far from the link it was talking about. The space
 // under the button bar is taken off the viewport so the bubble never lands
 // behind the bar.
 const BUBBLE_W = isMobile ? Math.min(300, window.innerWidth - 32) : 300;
 // The arrow used to be #1e2d3d while the card was #111827, so it read as a
 // stray notch rather than part of the bubble. One constant, both.
 const BUBBLE_BG = "#111827";
 const usableH = window.innerHeight - TOUR_BAR_H;
 const { style: bubbleStyle, arrow } = placeTourCard(
 isWelcome ? null : tourTarget,
 { w: BUBBLE_W, h: tourCardH },
 window.innerWidth,
 usableH,
 // placeTourCard centres the welcome card on the full screen; it is
 // centred on the space above the bar instead (top below).
 { dock: false },
 );
 if (isWelcome) bubbleStyle.top = usableH / 2;

 const arrowEl = arrow && (
 <div style={{
 position: "absolute",
 ...(arrow.side === "right"
 ? { left: -8, top: arrow.offset, borderTop: "8px solid transparent", borderBottom: "8px solid transparent", borderRight: `8px solid ${BUBBLE_BG}` }
 : arrow.side === "left"
 ? { right: -8, top: arrow.offset, borderTop: "8px solid transparent", borderBottom: "8px solid transparent", borderLeft: `8px solid ${BUBBLE_BG}` }
 : arrow.side === "bottom"
 ? { top: -8, left: arrow.offset, borderLeft: "8px solid transparent", borderRight: "8px solid transparent", borderBottom: `8px solid ${BUBBLE_BG}` }
 : { bottom: -8, left: arrow.offset, borderLeft: "8px solid transparent", borderRight: "8px solid transparent", borderTop: `8px solid ${BUBBLE_BG}` }),
 width: 0,
 height: 0,
 }} />
 );

 // Portalled to <body>: it is a fixed overlay, and any ancestor with a
 // transform would otherwise clip it (overlay rule 1).
 return createPortal(
 <>
 {/* Highlight ring around the target — no backdrop */}
 {/* Motion: the ring and bubble fade in at each new target (keyed on the
 step) and then track it exactly. No position transition: one made the
 ring trail behind the page while it scrolled to an in-page control. */}
 <style>{`@keyframes tourIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}@keyframes tourInC{from{opacity:0;transform:translate(-50%,-50%) translateY(4px)}to{opacity:1;transform:translate(-50%,-50%)}}@keyframes tourRing{from{opacity:0}to{opacity:1}}@media (prefers-reduced-motion: reduce){.tour-anim{animation:none!important}}`}</style>
 {tourTarget && !isWelcome && !step.ownRing && (
 <div
 key={`ring-${tourMode}-${tourStep}`}
 className="tour-anim"
 style={{
 position: "fixed",
 left: tourTarget.left - 3,
 top: tourTarget.top - 3,
 width: tourTarget.width + 6,
 height: tourTarget.height + 6,
 borderRadius: isMobile ? 8 : 10,
 border: "2px solid var(--sp-accent,#3b82f6)",
 boxShadow: "0 0 0 4px rgba(var(--sp-accent-rgb,59,130,246),0.18), 0 0 16px rgba(var(--sp-accent-rgb,59,130,246),0.25)",
 pointerEvents: "none",
 zIndex: zBase + 1,
 animation: "tourRing 0.2s ease-out",
 }}
 />
 )}

 {/* Bubble: words only. The buttons are in the bar below. Keyed on the
 step so it re-pops at the new link instead of sliding across the screen.
 An intro step still waiting for its target shows nothing yet, rather than
 flashing a centred card that then jumps to the control. */}
 {(isWelcome || tourTarget) && <div
 key={`bubble-${tourMode}-${tourStep}`}
 ref={tourCardRef}
 data-tour-layer=""
 className="tour-anim"
 style={{
 ...bubbleStyle,
 background: BUBBLE_BG,
 border: "1px solid rgba(var(--sp-accent-rgb,59,130,246),0.3)",
 borderRadius: 14,
 padding: "14px 16px",
 boxShadow: "0 12px 40px rgba(0,0,0,0.6)",
 animation: `${isWelcome ? "tourInC" : "tourIn"} 0.22s cubic-bezier(0.2, 0.8, 0.2, 1)`,
 zIndex: zBase + 2,
 boxSizing: "border-box",
 }}
 >
 {arrowEl}

 {/* Content scrolls INSIDE the card when a step is taller than the
 space above the bar. The scroll cannot go on the card itself — the
 arrow is an absolutely positioned child outside the padding box and
 overflow would clip it. */}
 <div style={{ maxHeight: `calc(100vh - ${TOUR_BAR_H + 32}px)`, overflowY: "auto" }}>
 <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 8 }}>
 <step.icon size={18} />
 {step.badge && <span style={{ background: "var(--sp-accent,#dc2626)", color: "#fff", fontSize: 10, fontWeight: 700, borderRadius: 6, padding: "2px 6px", letterSpacing: "0.04em", flexShrink: 0 }}>{step.badge}</span>}
 <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "var(--sp-text,#f1f5f9)", flex: 1, minWidth: 0 }}>{step.title}</p>
 <button onClick={dismissTour} aria-label={t("salesmanPremium.tour.skip")} style={{ background: "none", border: "none", color: "var(--sp-dim,#4b5563)", cursor: "pointer", padding: 2, display: "flex", flexShrink: 0 }}>
 <X size={16} />
 </button>
 </div>
 <p style={{ margin: 0, fontSize: 12.5, color: "var(--sp-sec,#94a3b8)", lineHeight: 1.6 }}>
 {step.body}
 </p>
 </div>
 </div>}

 {/* Button bar: pinned in one place for every step, so Next is always
 under the same thumb (Next on the right edge, the easy reach). Desktop
 docks it bottom-right, clear of the sidebar links being ringed. */}
 <div
 data-tour-layer=""
 style={{
 position: "fixed",
 ...(isMobile ? { left: "50%", transform: "translateX(-50%)" } : { right: 24 }),
 bottom: "calc(12px + env(safe-area-inset-bottom, 0px))",
 width: isMobile ? "calc(100vw - 24px)" : 380,
 boxSizing: "border-box",
 zIndex: zBase + 3,
 background: BUBBLE_BG,
 border: "1px solid rgba(255,255,255,0.08)",
 borderRadius: 14,
 padding: "10px 10px 10px 12px",
 boxShadow: "0 12px 40px rgba(0,0,0,0.6)",
 display: "flex",
 alignItems: "center",
 gap: 8,
 animation: "tourRing 0.2s ease-out",
 }}
 className="tour-anim"
 >
 {tourStep > 0 && tourMode !== "poster" ? (
 <button onClick={() => setTourStep((s) => s - 1)} style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color: "var(--sp-sec,#9ca3af)", fontSize: 13, cursor: "pointer", flexShrink: 0 }}>
 ← {t("salesmanPremium.tour.back")}
 </button>
 ) : (
 <button onClick={dismissTour} style={{ minHeight: 44, padding: "0 10px", background: "none", border: "none", color: "var(--sp-muted,#6b7280)", fontSize: 13, cursor: "pointer", flexShrink: 0 }}>
 {t("salesmanPremium.tour.skip")}
 </button>
 )}
 <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, visibility: tourSteps.length === 1 ? "hidden" : "visible" }}>
 <span style={{ fontSize: 11, color: "var(--sp-muted,#6b7280)", fontVariantNumeric: "tabular-nums" }}>{tourStep + 1} / {tourSteps.length}</span>
 <div style={{ display: "flex", gap: 3, width: "100%", maxWidth: 140 }}>
 {tourSteps.map((_, i) => (
 <div key={i} style={{ height: 2, flex: i === tourStep ? 2 : 1, borderRadius: 99, background: i <= tourStep ? "var(--sp-accent,#3b82f6)" : "rgba(255,255,255,0.08)", transition: "flex 0.25s" }} />
 ))}
 </div>
 </div>
 {waitsForTap ? (
 <span style={{ minHeight: 44, display: "flex", alignItems: "center", padding: "0 6px", color: "var(--sp-accent-text,#93c5fd)", fontSize: 13, fontWeight: 600, flexShrink: 0 }}>
 {t("salesmanPremium.tour.tapHint")}
 </span>
 ) : (
 <button
 onClick={() => isLast ? dismissTour() : setTourStep((s) => s + 1)}
 style={{ minHeight: 44, padding: "0 20px", borderRadius: 10, background: "var(--sp-accent-deep,#2563eb)", border: "none", color: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer", flexShrink: 0 }}
 >
 {isLast ? t("salesmanPremium.tour.done") : `${t("salesmanPremium.tour.next")} →`}
 </button>
 )}
 </div>
 </>,
 document.body,
 );
 };

 if (profileLoadFailed) return <ProfileLoadError />;

 // LOADING 

 if (loading) return <AppLoader theme="dark" />;

 // Payment gate — premium salesman awaiting payment confirmation (manual QR flow).
 if (pendingPay) {
 return (
 <DealerPendingApproval
 planKey="salesman_full"
 dealershipName={profile?.full_name}
 email={profile?.email}
 profileId={profile?.id}
 redirectTo="/salesman-premium"
 />
 );
 }

 // The floating square steps aside wherever it could cover a Send button, and under pop-ups.
 // Worked out here, after every state it reads is declared.
 const assistantFabHidden = anyOverlayOpen || notifOpen || mobileNavOpen || !!chatSheet || activeTab === "chat" || activeTab === "quote"
 || showAddForm || !!editListing || !!selectedCar || !!posterCar || !!motionCar || !!studioCar || !!wonPrompt || !!shareTourCar
 || (tourStep !== null && tourMode !== "assistant") || loanNewsOpen || lookNewsOpen || posterNewsOpen || offerWizOpen || !!firstSale || renewHold;

 // MAIN RENDER

 return (
 <div
 style={{
 display: "flex",
 flexDirection: isMobile? "column" : "row",
 minHeight: "100vh",
 background: proLook ? "var(--sp-canvas,#05070e)" : undefined,
 fontFamily: "system-ui, sans-serif",
 color: "#fff",
 }}
 >
 {/* Suspension was invisible to standalone sellers: the dealer dashboard
 and the salesman panel both showed this, Lite and Premium showed nothing,
 so a suspended seller lost the marketplace with a working dashboard and
 no explanation (A5). */}
 {/* LOCATION-GATE: no state or town = this pop-up until both are picked. */}
 {needsLocation(profile) && <LocationGate profile={profile} onSaved={(p) => setProfile((prev) => ({ ...prev, ...p }))} />}
 <SuspendedBanner />
 <Helmet>
 <meta name="robots" content="noindex, nofollow" />
 </Helmet>
 <style>{`
 /* Premium's wave is BLUE — owner's call 2026-09-11, overriding the original
    PREM-1 spec. C.info is var(--sp-accent,#3b82f6), the exact blue that used to be hardcoded
    here as rgba(var(--sp-accent-rgb,59,130,246)); the token is the point, not the hue, so the
    colour has one definition and the next person can change it in one place.
    Lite stays red (C.accent) — that is deliberate, not drift. */
 @keyframes sp-lead-glow {
 0% { box-shadow: 0 0 0 0 ${withAlpha(PD.text, 0.45)}; }
 70% { box-shadow: 0 0 0 12px ${withAlpha(PD.text, 0)}; }
 100% { box-shadow: 0 0 0 0 ${withAlpha(PD.text, 0)}; }
 }
 .sp-lead-glow { animation: sp-lead-glow 1s ease-out; }
 @media (prefers-reduced-motion: reduce) {
 .sp-lead-glow { animation: none; box-shadow: 0 0 0 2px ${withAlpha(PD.text, 0.45)}; }
 .sp-topbar { transition: none !important; }
 }
 `}</style>

 {/* Nav — desktop sidebar only; mobile uses the renderMobileNav() drawer
     (portalled to document.body, called near renderNotifPanel()) instead of
     the old fixed bottom bar. */}
 {!isMobile && proDash && (
   <nav style={{ width: 84, flexShrink: 0, position: "sticky", top: 0, height: "100vh", padding: "12px 0 12px 12px", boxSizing: "border-box", overflowY: "auto", scrollbarWidth: "none" }}>
     <ProSidebar items={TABS_DESKTOP} activeTab={activeTab} onSelect={switchTab}
       onLogout={() => setLogoutConfirmOpen(true)} logoutLabel={t("salesmanPremium.nav.logout")} />
   </nav>
 )}
 {!isMobile && !proDash && (
 <nav
 style={{
 width: 232,
 flexShrink: 0,
 background: "var(--sp-canvas,#080a12)",
 borderRight: "1px solid rgba(255,255,255,0.07)",
 display: "flex",
 flexDirection: "column",
 overflowY: "auto",
 position: "sticky",
 top: 0,
 height: "100vh",
 boxSizing: "border-box",
 }}
 >
 {/* Logo */}
 <div style={{ padding: "22px 24px 20px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
 <img src="/drevo-logo-white.png" alt="Drevo" width="688" height="120" style={{ height: 16, width: "auto", display: "block" }} />
 <p style={{ fontSize: 10, color: "var(--sp-dim,#4b5563)", marginTop: 4, marginBottom: 0 }}>
 · {isPremium ? t("salesmanPremium.nav.premiumPanel") : t("salesmanPremium.nav.litePanel")}
 </p>
 </div>

 {/* Nav items */}
 <p style={{ ...navSection, padding: "20px 24px 8px" }}>{t("salesmanPremium.nav.main")}</p>
 <div style={{ display: "flex", flexDirection: "column", gap: 2, padding: "0 12px 16px" }}>
 {TABS_DESKTOP.map(({ tab, label, icon, badge }) => (
 <button
 key={tab}
 data-tour-id={tab}
 onClick={() => switchTab(tab)}
 style={navRow(activeTab === tab)}
 >
 {icon}
 <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
 {badge ? <span style={navBadge}>{badge}</span> : null}
 </button>
 ))}
 </div>

 {/* Profile + logout */}
 <div
 style={{
 marginTop: "auto",
 borderTop: "1px solid rgba(255,255,255,0.06)",
 padding: "16px 16px 20px 24px",
 display: "flex",
 alignItems: "center",
 gap: 12,
 }}
 >
 <div
 style={{
 width: 34,
 height: 34,
 borderRadius: "50%",
 background: "rgba(var(--sp-accent-rgb,37,99,235),0.2)",
 border: "1px solid rgba(var(--sp-accent-rgb,37,99,235),0.3)",
 display: "flex",
 alignItems: "center",
 justifyContent: "center",
 fontSize: 13,
 fontWeight: 700,
 color: "var(--sp-accent-text,#93c5fd)",
 flexShrink: 0,
 }}
 >
 {(profile?.full_name || profile?.slug || "S")[0].toUpperCase()}
 </div>
 <div style={{ flex: 1, minWidth: 0 }}>
 <p style={{ fontSize: 12.5, fontWeight: 600, color: "var(--sp-soft,#e5e7eb)", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
 {profile?.full_name || profile?.slug || t("salesmanPremium.nav.salesman")}
 </p>
 <p style={{ fontSize: 10.5, color: "var(--sp-dim,#4b5563)", margin: "2px 0 0" }}>{isPremium ? t("salesmanPremium.ds.planPremium") : t("salesmanPremium.ds.planLite")}</p>
 </div>
 <button
 onClick={() => setLogoutConfirmOpen(true)}
 aria-label={t("salesmanPremium.nav.logout")}
 style={{ width: 32, height: 32, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", background: "transparent", border: "none", color: "var(--sp-dim,#4b5563)", cursor: "pointer", flexShrink: 0 }}
 >
 <LogOut size={15} />
 </button>
 </div>
 </nav>
 )}

 {/* Content. NOTE: no overflow here, deliberately. This column is flex:1
     inside a container sized by minHeight:100vh, so it always stretches to
     exactly its own content height and can never overflow — an overflowY:auto
     on it scrolled nothing, but it still counted as the topbar's SCROLLPORT,
     so the sticky topbar stuck to a box that was itself scrolling away with
     the page. It looked like the hide-on-scroll was broken; the bar was never
     sticking at all. The page scrolls on the body (which is what the sidebar's
     sticky + height:100vh already assumes), so the topbar's scrollport must be
     the viewport too. */}
 <div
 ref={setScrollEl}
 style={{
 flex: 1,
 minWidth: 0,
 background: "var(--sp-canvas,#05070e)",
 display: "flex",
 flexDirection: "column",
 }}
 >
 {/* Topbar — hides on scroll down, returns on scroll up (UX-1). Pinned
     visible whenever an overlay or the tour is open, because the mobile
     nav trigger lives in here. translateY rather than display: removing a
     sticky bar from layout makes the page jump. */}
 <div
 className="sp-topbar"
 style={{
 position: "sticky",
 top: 0,
 zIndex: 10,
 background: "rgba(var(--sp-canvas-rgb,5,7,14),0.92)",
 backdropFilter: "blur(12px)",
 borderBottom: "1px solid rgba(255,255,255,0.06)",
 padding: isMobile? "12px 16px" : "14px 24px",
 display: "flex",
 alignItems: "center",
 gap: 12,
 transform: headerVisible ? "translateY(0)" : "translateY(-100%)",
 transition: "transform 0.22s ease",
 willChange: "transform",
 }}
 >
 {isMobile && (
 <button
 onClick={() => setMobileNavOpen(true)}
 data-tour-id="nav-menu"
 aria-label={t("salesmanPremium.nav.openNav")}
 style={{
 background: "rgba(255,255,255,0.04)",
 border: "1px solid rgba(255,255,255,0.08)",
 borderRadius: 8,
 color: "var(--sp-accent-text,#93c5fd)",
 padding: "8px 10px",
 cursor: "pointer",
 display: "flex",
 alignItems: "center",
 flexShrink: 0,
 }}
 >
 <Menu size={17} />
 </button>
 )}
 {isMobile? (
 <>
 <img src="/drevo-logo-white.png" alt="Drevo" width="688" height="120" style={{ height: 15, width: "auto", display: "block" }} />
 <div style={{ flex: 1 }} />
 <button
 onClick={() => setNotifOpen((v) =>!v)}
 style={{
 position: "relative",
 background: "rgba(255,255,255,0.04)",
 border: "1px solid rgba(255,255,255,0.08)",
 borderRadius: 8,
 color: "var(--sp-muted,#64748b)",
 padding: "8px 10px",
 cursor: "pointer",
 display: "flex",
 alignItems: "center",
 marginRight: 6,
 }}
 >
 <Bell size={15} />
 {unreadCount > 0 && (
 <span
 style={{
 position: "absolute",
 top: 5,
 right: 5,
 width: 6,
 height: 6,
 borderRadius: "50%",
 background: "#ef4444",
 }}
 />
 )}
 </button>
 <button
 onClick={() => setLogoutConfirmOpen(true)}
 style={{
 background: "rgba(255,255,255,0.04)",
 border: "1px solid rgba(255,255,255,0.08)",
 borderRadius: 8,
 color: "var(--sp-muted,#64748b)",
 padding: "8px 10px",
 cursor: "pointer",
 display: "flex",
 alignItems: "center",
 }}
 >
 <LogOut size={15} />
 </button>
 </>
 ) : (
 <>
 <div style={{ flex: 1 }}>
 <p
 style={{
 margin: 0,
 fontSize: 18,
 fontWeight: 600,
 color: "var(--sp-text,#f1f5f9)",
 letterSpacing: "-0.3px",
 }}
 >
 {(() => {
 const h = new Date().getHours();
 return h < 12
? t("salesmanPremium.greet.morning")
 : h < 17
? t("salesmanPremium.greet.afternoon")
 : t("salesmanPremium.greet.evening");
 })()}
 , {profile?.full_name?.split(" ")[0] || t("salesmanPremium.greet.there")} 
 </p>
 <p
 style={{
 margin: 0,
 fontSize: 12,
 color: "var(--sp-muted,#64748b)",
 marginTop: 2,
 }}
 >
 {new Date().toLocaleDateString(dateLocale, {
 weekday: "long",
 day: "numeric",
 month: "long",
 })}{" "}
 · {isPremium? t("salesmanPremium.nav.premiumPanel") : t("salesmanPremium.nav.litePanel")}
 </p>
 </div>
 <button
 onClick={() => setNotifOpen((v) =>!v)}
 style={{
 position: "relative",
 background: "rgba(255,255,255,0.04)",
 border: "1px solid rgba(255,255,255,0.08)",
 borderRadius: 8,
 color: "var(--sp-muted,#64748b)",
 padding: "8px 10px",
 cursor: "pointer",
 display: "flex",
 alignItems: "center",
 marginRight: 6,
 }}
 >
 <Bell size={15} />
 {unreadCount > 0 && (
 <span
 style={{
 position: "absolute",
 top: 5,
 right: 5,
 width: 6,
 height: 6,
 borderRadius: "50%",
 background: "#ef4444",
 }}
 />
 )}
 </button>
 {/* The Leads tab has its own Add Lead in its header; two on one screen is one too many. */}
 {activeTab !== "leads" && <button
 onClick={() => setShowAddLead(true)}
 style={{
 display: "flex",
 alignItems: "center",
 gap: 6,
 background: "var(--sp-accent-deep,#1d4ed8)",
 border: "none",
 borderRadius: 8,
 color: "#fff",
 fontSize: 13,
 fontWeight: 600,
 padding: "8px 14px",
 cursor: "pointer",
 }}
 >
 <Plus size={14} />{t("salesmanPremium.leads.addLead")}
 </button>}
 </>
 )}
 </div>

 {/* Page content */}
 {/* One centred column for EVERY tab. The content used to start hard against
     the sidebar and run to whatever width its own wrapper allowed, so a
     narrow tab (Sold at 640, Loans at 720, Settings at 480) sat pinned to
     the left edge with a lake of empty space to its right — it read as
     part of the sidebar rather than as the page. The cap lives here, once,
     so no tab has to remember to centre itself; the narrow wrappers below
     add their own `margin: 0 auto` to centre inside it. */}
 <div
 style={{
 padding: isMobile? "16px 12px" : 24,
 flex: 1,
 minWidth: 0,
 width: "100%",
 maxWidth: 1180,
 margin: "0 auto",
 // No longer clearing a fixed bottom nav bar (removed — nav is the
 // renderMobileNav() drawer now), so mobile no longer needs the extra
 // 80px reserve; same bottom padding as desktop.
 paddingBottom: 24,
 }}
 >
 {/* Push had no proactive ask outside a chat thread, so the only route to
     turning it on was PushToggle in Settings — the screen a rep never opens.
     Inside the content wrapper (not beside the sidebar, which is a flex ROW
     on desktop) and outside the tab switch, so it stays (REQUIRED, no dismiss) while
     they move around the panel and it disappears for good once push is on. */}
 {/* Not on the chat tab — SellerInbox mounts its own copy above the thread
     list, and two identical asks on one screen is worse than none. */}
 <SectionBoundary name="premium-tab" resetKey={activeTab}>
{activeTab !== "chat" && (
 <PushPromptStrip t={PANEL_THEME} audience="seller_home" boxed required />
 )}
 {/* Review status + ID check + IC number in ONE card, same component as
     Lite (it falls back to AccountReviewBanner for a rejection). */}
 {activeTab !== "settings" && <SellerIdCard
 profile={profile}
 t={t}
 onUploadId={() => openSettings("profile", "id")}
 inviteInChecklist={listingsLoaded && !starterHidden && !profile?.starter_tasks?.dismissed}
 />}
 {/* Paid-through date, from 7 days out. Dashboard only, one line, closes
     until tomorrow (owner: "make it not annoying"). */}
 {activeTab === "dashboard" && !isLinked && <PremiumDueBanner profile={profile} listings={myListings}
  onPendingChange={setRenewPending} onSheetChange={setRenewOpen}
  blocked={tourStep !== null || introBlocked || loanNewsOpen || offerWizOpen || lookNewsOpen || posterNewsOpen || !!firstSale || fieldsAskOpen} />}

 {activeTab === "dashboard" && proDash && (
 <Suspense fallback={<TabLoadingFallback />}>
 <ProDashboardTab
 profile={profile} myListings={myListings} carStatsMap={carStatsMap} channelMap={channelMap}
 minipageStats={minipageStats} trafficReady={trafficReady && (listingsLoaded || !!seed.profile)}
 leadsReady={!leadsLoading && (listingsLoaded || !!seed.profile)}
 leads={statsLeads} appointments={appointments} customers={customers} dueNudges={dueNudges}
 servicePackages={servicePackages} loanChecks={loanChecks}
 switchTab={switchTab} setShowAddForm={setShowAddForm} onShare={handleListingShare}
 handleThisWeekContacted={handleThisWeekContacted}
 setActiveTab={setActiveTab} setActiveLeadStage={setActiveLeadStage} triggerGlow={triggerGlow}
 setInboxSubTab={setInboxSubTab}
 />
 </Suspense>
 )}
 {activeTab === "dashboard" && !proDash && (
 <Suspense fallback={<TabLoadingFallback />}>
 <DashboardTab
 loanChecks={loanChecks}
 leads={statsLeads} appointments={appointments} myListings={myListings} carStatsMap={carStatsMap}
 enquiries={enquiries} staleLeads={staleLeads} isReturning={isReturning}
 goal={goal} goalEditing={goalEditing} goalDraft={goalDraft} showPrevMonth={showPrevMonth}
 customers={customers} dueNudges={dueNudges} profile={profile}
 minipageStats={minipageStats} trafficReady={trafficReady && (listingsLoaded || !!seed.profile)}
 leadsReady={!leadsLoading && (listingsLoaded || !!seed.profile)}
 servicePackages={servicePackages}
 handoverActive={handover.activeCount} handoverNext={soldNextStep}
 browserNotifPerm={browserNotifPerm} notifBannerDismissed={notifBannerDismissed}
 isPremium={isPremium} isMobile={isMobile}
 setActiveTab={setActiveTab} setActiveLeadStage={setActiveLeadStage} setGoalDraft={setGoalDraft}
 setGoalEditing={setGoalEditing} setShowPrevMonth={setShowPrevMonth} setShowAddForm={setShowAddForm}
 setInboxSubTab={setInboxSubTab}
 saveGoal={saveGoal} triggerGlow={triggerGlow} switchTab={switchTab} pingWA={pingWA}
 handleThisWeekContacted={handleThisWeekContacted}
 requestBrowserNotif={requestBrowserNotif} dismissNotifBanner={dismissNotifBanner}
 handleListingCopy={handleListingCopy}
 onVisitMinipage={openMyMinipage} starterHidden={starterHidden}
 starterTasksReady={listingsLoaded && !profile?.starter_tasks?.dismissed}
 onStarterDismiss={dismissStarterTasks}
 variantNames={pickedVariantNames}
 findMeInAssistant={showAssistant}
 onSeoGo={(section, fieldId) => {
 openSettings(section, FIELD_STEP[fieldId]);
 // The Settings screen mounts a moment later: wait for the field, scroll to it, ring it and put the cursor in it.
 let tries = 0;
 const find = setInterval(() => {
 const el = document.getElementById(fieldId);
 if (!el && ++tries < 25) return;
 clearInterval(find);
 if (!el) return;
 el.scrollIntoView({ behavior: "smooth", block: "center" });
 el.style.transition = "box-shadow .3s";
 el.style.boxShadow = "0 0 0 2px #f87171";
 el.style.borderRadius = "12px";
 el.querySelector("input:not([data-proxy]), textarea, [data-select], [data-datefield]")?.focus({ preventScroll: true });
 setTimeout(() => { el.style.boxShadow = ""; }, 2800);
 }, 100);
 }}
 onEditBio={() => {
 openSettings("profile", "you");
 setTimeout(() => document.getElementById("sp-bio-field")?.scrollIntoView({ behavior: "smooth", block: "center" }), 200);
 }}
 onVerify={() => openSettings("profile", "id")}
 onEditPhoto={() => {
 openSettings("profile", "link");
 setTimeout(() => document.getElementById("sp-photo-field")?.scrollIntoView({ behavior: "smooth", block: "center" }), 200);
 }}
 />
 </Suspense>
 )}
 {activeTab === "listings" && (
  <div>
   <SubTabs
    premium
    value={listingsSubTab}
    onChange={setListingsSubTab}
    items={[
     { key: "cars", label: t("salesmanPremium.listings.cars"), badge: myListings.length },
     // The add-on catalogue is the dealer's (with its cost prices) when linked: hidden.
     ...(isLinked ? [] : [{ key: "addons", label: t("salesmanPremium.drawer.addons") }]),
    ]}
   />
   {listingsSubTab === "addons" && !isLinked ? (
    <Suspense fallback={<TabLoadingFallback />}>
     <ServicesAddonsTab dealerId={getDealerIdFromProfile(profile)} />
    </Suspense>
   ) : (
    <Suspense fallback={<TabLoadingFallback />}>
     {trafficReady && !showAddForm && silentPick && (
      <SilentCarCard
       pick={silentPick} lang={i18n.language}
       colors={{ card: PD.card, radius: PD.radius.card, text: PD.text, sub: PD.textSec, accent: PD.accent, onAccent: PD.onAccent }}
       onShowMe={startShareTour}
      />
     )}
     <ListingsTab
      myListings={myListings} carStatsMap={cardStats} filterStatus={filterStatus} sortBy={sortBy}
      carLikes={feedback.likes} isLinked={isLinked}
      listingCopied={listingCopied} showAddForm={showAddForm}
      statusMenuCarId={statusMenuCarId} actionMenuCarId={actionMenuCarId} confirmDeleteId={confirmDeleteId}
      profile={profile} isMobile={isMobile}
      socialAccess={isLinked ? null : socialAccess}
      pinnedIds={pinnedIds} onTogglePin={togglePin}
      dealerCars={dealerStockCars} onRemoveDealerCar={removeDealerCar}
      canFilterDealer={isBroker && isPremium} shareTourCar={shareTourCar}
      setMyListings={setMyListings} setFilterStatus={setFilterStatus} setSortBy={setSortBy}
      setShowAddForm={setShowAddForm}
      setStatusMenuCarId={setStatusMenuCarId} setActionMenuCarId={setActionMenuCarId}
      setConfirmDeleteId={setConfirmDeleteId} setEditListing={setEditListing}
      setSelectedCar={setSelectedCar} setCarDetailImgIdx={setCarDetailImgIdx} setCarDetailTab={setCarDetailTab}
      coachFor={coachFor} onCoach={onCoach} updateListingStatus={updateListingStatus}
      handleDeleteListing={handleDeleteListing} deletingId={deletingId} handleListingCopy={handleListingCopy} handleListingShare={handleListingShare}
      openBroadcast={openBroadcast} generateAiCaptions={generateAiCaptions}
      openStudio={setStudioCar}
      openLoanPoster={setPosterCar}
      openMotionPoster={setMotionCar}
      onVerifyId={() => openSettings("profile", "id")}
      onOpenNewCars={() => { setShowAddForm(false); openSettings("newcars"); }}
     />
    </Suspense>
   )}
  </div>
 )}
 {activeTab === "leads" && <Deferred render={renderLeads} />}
 {activeTab === "incoming" && isLinked && (
 <Suspense fallback={<TabLoadingFallback />}>
 <IncomingLeads
 dealerId={profile.dealer_id}
 onCount={setIncomingCount}
 onOpenChat={setChatSheet}
 onClaimed={(lead) => { hydrateLeadInto(setLeads, lead.id, LEAD_SELECT); switchTab("leads"); }}
 />
 </Suspense>
 )}
 {activeTab === "team" && isLinked && (
 <Suspense fallback={<TabLoadingFallback />}>
 <TeamBoard dealerId={profile.dealer_id} userId={userId} />
 </Suspense>
 )}
 {activeTab === "inventory" && isLinked && (
 <Suspense fallback={<TabLoadingFallback />}>
 <DealerInventory
 dealerId={profile.dealer_id}
 userId={userId}
 myCarIds={new Set(myListings.map((c) => c.id))}
 onFeatured={async (car) => {
 const { data: full } = await supabase.from("car_listings").select("*").eq("id", car.id).maybeSingle();
 setMyListings((p) => (p.some((c) => c.id === car.id) ? p : [full || car, ...p]));
 }}
 onUnfeatured={(car) => setMyListings((p) => p.filter((c) => c.id !== car.id || c.assigned_to === userId))}
 />
 </Suspense>
 )}
 {activeTab === "enquiries" && (
  <div>
   {/* Bookings and Lead History are two views of the same inbox, so they share
       one tab. This replaced a read-only duplicate of the appointments list
       that used to sit under the enquiries feed — renderBookings() is the
       real, interactive board. */}
   {/* Week | List sits on the switch's row (it had a row of its own). */}
   <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
   <SubTabs
    premium
    value={inboxSubTab}
    onChange={setInboxSubTab}
    items={[
     { key: "bookings", label: t("salesmanPremium.inbox.bookings"), badge: pendingBookingsCount, tourId: "bookings" },
     { key: "enquiries", label: t("salesmanPremium.inbox.leadHistory"), badge: newEnquiriesCount, tourId: "leadhistory" },
    ]}
   />
   {inboxSubTab !== "enquiries" && bookingViewToggle}
   </div>
   <Deferred render={inboxSubTab === "enquiries" ? renderEnquiries : renderBookings} />
  </div>
 )}
 {activeTab === "analytics" && (
 <Suspense fallback={<TabLoadingFallback />}>
 <AnalyticsTab
 carStatsMap={carStatsMap} enquiries={enquiries} thisMonthSales={thisMonthSales}
 commission={canSeeCommission ? commission : null} soldCount={soldCount} myListings={myListings}
 channelMap={channelMap} commissionDetails={canSeeCommission ? commissionDetails : []} isMobile={isMobile}
 leads={statsLeads} onOpenTab={switchTab} minipageStats={minipageStats}
 brokerRegs={isBroker ? brokerRegs : []}
 onBrokerReceived={handleBrokerReceived}
 postStatsUserId={socialAccess?.allowed && socialAccess.accounts?.some((a) => 'stats' in a) ? profile.id : null}
 onAddListing={() => { switchTab("listings"); setTimeout(() => setShowAddForm(true), 100); }}
 adSellerId={userId} adSlug={profile?.slug || null}
 />
 </Suspense>
 )}
 {activeTab === "loans" && <Deferred render={renderLoans} />}
 {activeTab === "quote" && showQuote && (
 <Suspense fallback={<TabLoadingFallback />}>
 <QuoteTab userId={userId} myListings={myListings} isMobile={isMobile} refreshKey={quoteNotifKey} />
 </Suspense>
 )}
 {activeTab === "outreach" && showOutreach && (
 <Suspense fallback={<TabLoadingFallback />}>
 <OutreachHub dealerId={getDealerIdFromProfile(profile)} salesmanId={userId} theme="premium" />
 </Suspense>
 )}
 {activeTab === "chat" && (
 <Suspense fallback={<TabLoadingFallback />}>
 {/* theme="premium": the premiumDark palette (SIMPLE-2). SellerInbox
 defaults to the light dealer palette, so a theme must always be passed
 here; Lite passes "dark". Premium has the AI bar for real, Lite the
 upgrade strip. */}
 <SellerInbox salesmanId={userId} theme="premium" aiAssist={isPremium} aiUpgrade={!isPremium} fullHeight bottomInset={24} socialSellerId={isLinked ? null : userId} />
 </Suspense>
 )}
 {activeTab === "feedback" && (
 <Suspense fallback={<TabLoadingFallback />}>
 <SellerFeedbackTab feedback={feedback} listings={myListings} sellerName={profile?.full_name || profile?.slug} theme="premium" />
 </Suspense>
 )}
 {activeTab === "brokers" && (
 <Suspense fallback={<TabLoadingFallback />}>
 <BrokerStock userId={userId} slug={profile?.slug} isPremium={isPremium} theme="premium" onUpgrade={() => switchTab("settings")} hasWhatsApp={!!(String(profile?.whatsapp_number || "").trim() || String(profile?.phone || "").trim())} />
 </Suspense>
 )}
 {activeTab === "sold" && <Deferred render={renderSold} />}
 {activeTab === "settings" && <Deferred render={renderSettings} />}
</SectionBoundary>
 {/* Room under the last control while a tab intro runs, so a button at
 the very bottom of a tab (Outreach's Contact All) can scroll up clear
 of the pinned tour bar instead of sitting under it. */}
 {tourMode && tourMode !== "main" && <div aria-hidden="true" style={{ height: TOUR_BAR_H + 160 }} />}
 </div>
 </div>

 {renderAddLeadModal()}
 {renderWAModal()}
 {renderNotifPanel()}
 {renderMobileNav()}
 {selectedCar && (
 <Suspense fallback={null}>
 <CarDetailPopup
 selectedCar={selectedCar} carStatsMap={cardStats}
 carDetailImgIdx={carDetailImgIdx} carDetailTab={carDetailTab} carDetailLbOpen={carDetailLbOpen}
 isMobile={isMobile}
 setCarDetailImgIdx={setCarDetailImgIdx} setCarDetailTab={setCarDetailTab}
 setCarDetailLbOpen={setCarDetailLbOpen} setSelectedCar={setSelectedCar}
 theme="premium"
 extra={socialAccess?.allowed && selectedCar ? (
 <SectionBoundary name="car-platform-views" silent><React.Suspense fallback={null}><CarPlatformViews rows={channelMap[selectedCar.id]} /></React.Suspense></SectionBoundary>
 ) : null}
 // premiumDark: Edit is the one red fill, the rest are neutral rows (they
 // were blue / grey / green / purple / orange, five accents in one column).
 actions={[
 {
 // Edit existed on the listing CARD (ListingsTab.jsx:596) and nowhere in
 // this popup, so opening a car to look at it and then wanting to change
 // something meant closing the popup and hunting for the card again.
 // First in the list because it is the one thing here that changes the
 // listing; everything below it copies or announces it.
 // Closes the popup BEFORE opening the edit sheet — two overlays must
 // never be open at once (overlay rule 3).
 key: "edit",
 label: (<><Pencil size={13} style={{ flexShrink: 0 }} />{t("salesmanPremium.carActions.edit")}</>),
 color: PD.onAccent, bg: PD.accent, border: PD.accent,
 onClick: () => { const car = selectedCar; setSelectedCar(null); setEditListing(car); },
 },
 {
 key: "link",
 label: (<><Copy size={13} style={{ flexShrink: 0 }} />{t("salesmanPremium.carActions.copyLink")}</>),
 color: listingCopied[selectedCar.id] === "link" ? PD.up : PD.text, bg: PD.raised, border: PD.raised,
 onClick: () => handleListingCopy(selectedCar, "link"),
 },
 {
 key: "wa",
 label: (<><MessageSquare size={13} style={{ flexShrink: 0 }} />{t("salesmanPremium.carActions.waCaption")}</>),
 color: listingCopied[selectedCar.id] === "wa" ? PD.up : PD.text, bg: PD.raised, border: PD.raised,
 onClick: () => handleListingCopy(selectedCar, "wa"),
 },
 ...(AI_FEATURES_ENABLED ? [ {
 key: "ai",
 label: (<><Sparkles size={13} style={{ flexShrink: 0 }} />{t("salesmanPremium.carActions.aiCaption")}{AI_FEATURES_ENABLED ? "" : ` ${t("salesmanPremium.carActions.soon")}`}</>),
 color: PD.text, bg: PD.raised, border: PD.raised,
 onClick: () => { if (AI_FEATURES_ENABLED) generateAiCaptions(selectedCar); setAiCaptionCar(selectedCar); setSelectedCar(null); },
 }] : []),
 {
 key: "broadcast",
 label: (<><Bell size={13} style={{ flexShrink: 0 }} />{t("salesmanPremium.carActions.broadcast")}</>),
 color: PD.text, bg: PD.raised, border: PD.raised,
 onClick: () => { openBroadcast(selectedCar); setSelectedCar(null); },
 },
 ].filter((a) => !(selectedCar.isDealerStock && (a.key === "edit" || a.key === "ai")))}
 />
 </Suspense>
 )}
 {renderTour()}
 {firstWelcome && (
 <FirstLoginWelcome
 onLoanCheck={() => { setFirstWelcome(false); markMainTourSeen(); markIntroSeen("loans"); switchTab("loans"); openLoanCheck(null); }}
 onTour={() => { setFirstWelcome(false); startTour(); }}
 onLater={() => { setFirstWelcome(false); markMainTourSeen(); }}
 />
 )}
 {renderFirstSale()}
 {/* NEWS-1: the once-only "Premium has a new look" pop-up. */}
 {/* One at a time, each on its own tab (owner, 2026-12-03): the new look waits for the Dashboard, the
  Moving poster for Listings, both wait for any tour/intro or pop-up, and the intros wait for them.
 POPUP-ORDER (owner, 2026-12-16): on the Dashboard loan check goes first, brand deals second (OfferWizard,
 below), and the new look only on a visit where neither of them showed or wants to. */}
 <PremiumLookNews userId={userId} profile={profile} isPremium onOpenChange={setLookNewsOpen}
 blocked={tourStep !== null || activeTab !== "dashboard" || introBlocked || posterNewsOpen || loanNewsOpen || !!firstSale
 || loanFirst || offerWizOpen || offerWizPending || bigNewsThisVisit || fieldsAskOpen || fieldsAskShown} />
 {/* NEWS-2: Moving poster pop-up + its walkthrough. */}
 <MotionPosterNews userId={userId} profile={profile} isPremium onShowMe={showMotionPoster} onOpenChange={setPosterNewsOpen}
  blocked={tourStep !== null || activeTab !== "listings" || introBlocked || lookNewsOpen || loanNewsOpen || offerWizOpen || fieldsAskOpen || fieldsAskShown} />
 <LoanCheckNews userId={userId} profile={profile} isPremium={isPremium} isLinked={isLinked} isMobile={isMobile}
 activeTab={activeTab} mobileNavOpen={mobileNavOpen} leadsReady={!loading && !leadsLoading} leads={leads} loanChecks={loanChecks}
 myListings={myListings} drawerLeadId={drawerLeadId} practiceUrl={practiceUrl}
  onOpenChange={setLoanNewsOpen} onPendingChange={setLoanNewsPending} onPracticeLead={setPracticeLeadId} onPracticeSent={onPracticeSent}
 createPracticeLead={createPracticeLead}
 openLead={(id) => { switchTab("leads"); setDrawerLeadId(id); }} goLeads={() => switchTab("leads")}
  blocked={tourStep !== null || !profile?.onboarding_tour_done || activeTab !== "dashboard" || introBlocked || lookNewsOpen || posterNewsOpen || offerWizOpen || !!firstSale || renewHold || fieldsAskOpen || fieldsAskShown} />
 {/* PROFILE-ASK (owner, 2026-12-20): missing profile fields, one per screen, after 2 minutes on the Dashboard.
  Last in line: it waits for every pop-up above (open, waiting or already shown this visit). onSaved keeps
  Settings (and the About me form's Areas covered) in step, so a later Settings save cannot write the old value back. */}
 <ProfileFieldsAsk userId={userId} isPremium={isPremium} activeTab={activeTab} onOpenChange={setFieldsAskOpen}
  onSaved={(patch) => {
   setProfile((p) => ({ ...p, ...patch }));
   if ("areas_covered" in patch) setAboutFields((f) => ({ ...f, areas: patch.areas_covered || "" }));
  }}
  blocked={tourStep !== null || !profile?.onboarding_tour_done || firstWelcome || introBlocked || lookNewsOpen || posterNewsOpen || loanNewsOpen
  || offerWizOpen || dashNewsWaiting || bigNewsThisVisit || renewHold || !!firstSale || assistantOpen || notifOpen || mobileNavOpen} />
 {posterGuide && activeTab === "listings" && <MotionPosterGuide onClose={() => setPosterGuide(false)} />}

 {/* ── Log out confirm ── all three logout buttons (mobile nav drawer,
 desktop sidebar, mobile topbar) open this instead of calling
 handleLogout directly. */}
 {logoutConfirmOpen && (
 <div
 onClick={() => setLogoutConfirmOpen(false)}
 style={{ position: "fixed", inset: 0, zIndex: 1200, background: "rgba(0,0,0,0.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
 >
 <div onClick={(e) => e.stopPropagation()} style={{ background: "var(--sp-card,#111827)", borderRadius: 14, width: "100%", maxWidth: 340, padding: 22, border: "1px solid rgba(255,255,255,0.08)" }}>
 <p style={{ margin: "0 0 6px", fontSize: 16, fontWeight: 700, color: "var(--sp-text,#f1f5f9)" }}>{t("salesmanPremium.logout.title")}</p>
 <p style={{ margin: "0 0 20px", fontSize: 13, color: "var(--sp-muted,#6b7280)" }}>
 {t("salesmanPremium.logout.body")}
 </p>
 <div style={{ display: "flex", gap: 8 }}>
 <button
 onClick={() => setLogoutConfirmOpen(false)}
 style={{ flex: 1, fontSize: 13, fontWeight: 600, padding: "11px", borderRadius: 10, background: PD.raised, border: "none", color: PD.text, cursor: "pointer", fontFamily: "inherit" }}
 >
 {t("salesmanPremium.common.cancel")}
 </button>
 <button
 onClick={() => { setLogoutConfirmOpen(false); handleLogout(); }}
 style={{ flex: 1, fontSize: 13, fontWeight: 700, padding: "11px", borderRadius: 8, background: "rgba(220,38,38,0.15)", border: "1px solid rgba(220,38,38,0.35)", color: "#f87171", cursor: "pointer", fontFamily: "inherit" }}
 >
 {t("salesmanPremium.nav.logout")}
 </button>
 </div>
 </div>
 </div>
 )}

 {/* ── Delete account confirm (Danger Zone) ── */}
 {deleteConfirmOpen && createPortal(
 <div
 onClick={() => !deleting && setDeleteConfirmOpen(false)}
 style={{ position: "fixed", inset: 0, zIndex: 1200, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
 >
 <div onClick={(e) => e.stopPropagation()} style={{ background: PD.card, borderRadius: PD.radius.card, width: "100%", maxWidth: 400, padding: 22 }}>
 <p style={{ margin: "0 0 6px", fontSize: 16, fontWeight: 700, color: PD.text }}>{t("salesmanPremium.deleteAcct.title")}</p>
 <p style={{ margin: "0 0 16px", fontSize: 13, color: PD.textSec, lineHeight: 1.6 }}>
 {t("salesmanPremium.deleteAcct.body")}
 </p>
 <label style={{ display: "block", fontSize: 11, color: PD.textMuted, marginBottom: 6 }}>
 {t("salesmanPremium.deleteAcct.typeToConfirm")}
 </label>
 <input
 value={deleteConfirmText}
 onChange={(e) => setDeleteConfirmText(e.target.value)}
 placeholder="DELETE"
 autoFocus
 style={{ width: "100%", background: PD.raised, border: `1px solid ${PD.line}`, borderRadius: 10, color: PD.text, fontSize: 16, padding: "10px 12px", outline: "none", boxSizing: "border-box", fontFamily: "inherit", letterSpacing: "0.05em", marginBottom: 16 }}
 />
 <div style={{ display: "flex", gap: 8 }}>
 <button
 onClick={() => setDeleteConfirmOpen(false)}
 disabled={deleting}
 style={{ flex: 1, fontSize: 13, fontWeight: 600, padding: "11px", borderRadius: 10, background: PD.raised, border: "none", color: PD.text, cursor: "pointer", fontFamily: "inherit" }}
 >
 {t("salesmanPremium.common.cancel")}
 </button>
 <button className="lk-red"
 onClick={handleDeleteAccount}
 disabled={deleting || deleteConfirmText.trim().toUpperCase() !== "DELETE"}
 style={{ flex: 1, fontSize: 13, fontWeight: 700, padding: "11px", borderRadius: 10, border: "none", color: PD.onAccent, cursor: (deleting || deleteConfirmText.trim().toUpperCase() !== "DELETE") ? "not-allowed" : "pointer", opacity: (deleting || deleteConfirmText.trim().toUpperCase() !== "DELETE") ? 0.5 : 1, fontFamily: "inherit" }}
 >
 {deleting ? t("salesmanPremium.deleteAcct.deleting") : t("salesmanPremium.deleteAcct.confirm")}
 </button>
 </div>
 </div>
 </div>,
 document.body
 )}

 {/* ── Test drive outcome ── advanceLeadStage sets testDriveConfirm and
 returns, so WITHOUT this modal a lead sitting at test_drive could never
 be advanced at all: the setter fired and nothing ever rendered it. */}
 {testDriveConfirm && (() => {
 const { lead: tdLead, nextStage: tdNext } = testDriveConfirm;
 const car = tdLead.car_listings;
 const carName = car? [car.year, car.brand, car.model].filter(Boolean).join(" ") : null;
 const dismiss = () => setTestDriveConfirm(null);
 return (
 <div onClick={dismiss} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.72)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
 <div onClick={(e) => e.stopPropagation()} style={{ background: "var(--sp-card,#0d1117)", borderRadius: "20px 20px 0 0", width: "100%", maxWidth: 480, padding: "24px 24px 36px", border: "1px solid rgba(255,255,255,0.08)", borderBottom: "none" }}>
 <div style={{ width: 48, height: 48, borderRadius: "50%", background: "rgba(var(--sp-accent-rgb,96,165,250),0.12)", border: "1px solid rgba(var(--sp-accent-rgb,96,165,250),0.25)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 16 }}>
 <Car size={22} style={{ color: "var(--sp-accent-text,#93c5fd)" }} />
 </div>
 <p style={{ margin: "0 0 4px", fontSize: 18, fontWeight: 700, color: "var(--sp-text,#f1f5f9)" }}>{t("salesmanPremium.testDrive.title")}</p>
 <p style={{ margin: "0 0 24px", fontSize: 13, color: "var(--sp-muted,#6b7280)" }}>
 {tdLead.buyer_name || t("salesmanPremium.common.buyer")} · {carName || t("salesmanPremium.testDrive.noCar")}
 </p>
 <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
 <button
 onClick={() => { dismiss(); advanceLeadStage(tdLead, tdNext, true); }}
 style={{ width: "100%", padding: "14px 16px", borderRadius: 12, background: "rgba(220,38,38,0.12)", border: "1px solid rgba(220,38,38,0.3)", fontSize: 14, fontWeight: 600, cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: 12, fontFamily: "inherit" }}
 >
 <ThumbsUp size={20} style={{ flexShrink: 0, color: "#f87171" }} />
 <div>
 <p style={{ margin: 0, fontWeight: 700, color: "var(--sp-text,#f1f5f9)" }}>{t("salesmanPremium.testDrive.interested")}</p>
 <p style={{ margin: "2px 0 0", fontSize: 12, color: "var(--sp-muted,#6b7280)" }}>{t("salesmanPremium.testDrive.advanceTo", { stage: stageLabel(tdNext) })}</p>
 </div>
 </button>
 <button
 onClick={() => { dismiss(); setLostPromptId(tdLead.id); }}
 style={{ width: "100%", padding: "14px 16px", borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", fontSize: 14, fontWeight: 600, cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: 12, fontFamily: "inherit" }}
 >
 <ThumbsDown size={20} style={{ flexShrink: 0, color: "var(--sp-sec,#9ca3af)" }} />
 <div>
 <p style={{ margin: 0, fontWeight: 700, color: "var(--sp-sec,#9ca3af)" }}>{t("salesmanPremium.testDrive.notInterested")}</p>
 <p style={{ margin: "2px 0 0", fontSize: 12, color: "var(--sp-dim,#4b5563)" }}>{t("salesmanPremium.testDrive.markLost")}</p>
 </div>
 </button>
 <button onClick={dismiss} style={{ width: "100%", padding: "10px", borderRadius: 10, background: "transparent", border: "none", color: "var(--sp-dim,#4b5563)", fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>
 {t("salesmanPremium.common.cancel")}
 </button>
 </div>
 </div>
 </div>
 );
 })()}

 {/* ── Confirm booking ── prefilled, editable WhatsApp message. Both
 buttons persist the confirm + lead advance before any WA handoff. */}
 {confirmBookingApt && (
 <div
 onClick={() => { setConfirmBookingApt(null); setConfirmBookingMsg(""); }}
 style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
 >
 <div onClick={(e) => e.stopPropagation()} style={{ background: "var(--sp-card,#111827)", borderRadius: 14, width: "100%", maxWidth: 440, padding: 22, maxHeight: "90vh", overflowY: "auto" }}>
 <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
 <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "var(--sp-text,#f1f5f9)" }}>{t("salesmanPremium.confirmBooking.title")}</p>
 <button onClick={() => { setConfirmBookingApt(null); setConfirmBookingMsg(""); }} style={{ background: "none", border: "none", color: "var(--sp-muted,#6b7280)", cursor: "pointer", padding: 2 }}><X size={18} /></button>
 </div>
 <p style={{ margin: "0 0 14px", fontSize: 12, color: "var(--sp-sec,#9ca3af)", lineHeight: 1.6 }}>
 {t("salesmanPremium.confirmBooking.body", { name: confirmBookingApt.buyer_name || t("salesmanPremium.common.thisBuyer") })}
 </p>
 <label style={{ display: "block", fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--sp-muted,#6b7280)", marginBottom: 7 }}>{t("salesmanPremium.confirmBooking.message")}</label>
 <textarea
 value={confirmBookingMsg}
 onChange={(e) => setConfirmBookingMsg(e.target.value)}
 rows={5}
 style={{ width: "100%", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 8, color: "var(--sp-soft,#e5e7eb)", fontSize: 13, lineHeight: 1.6, padding: "10px 12px", outline: "none", boxSizing: "border-box", fontFamily: "inherit", resize: "vertical" }}
 />
 <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
 <button
 onClick={moveConfirmBookingToPipeline}
 style={{ flex: 1, fontSize: 12, fontWeight: 600, padding: "11px", borderRadius: 8, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.12)", color: "var(--sp-soft,#cbd5e1)", cursor: "pointer", fontFamily: "inherit" }}
 >
 {t("salesmanPremium.confirmBooking.only")}
 </button>
 <button
 onClick={sendConfirmBooking}
 disabled={!confirmBookingApt.buyer_phone}
 style={{ flex: 2, fontSize: 12, fontWeight: 700, padding: "11px", borderRadius: 8, background: "#22c55e", border: "none", color: "#04210f", cursor: confirmBookingApt.buyer_phone? "pointer" : "not-allowed", opacity: confirmBookingApt.buyer_phone? 1 : 0.45, fontFamily: "inherit", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
 >
 <Send size={13} /> {t("salesmanPremium.confirmBooking.andSend")}
 </button>
 </div>
 </div>
 </div>
 )}

 {/* ── Seller-initiated booking ── fired when a lead is moved into the
 booking stage from the pipeline. Creates a CONFIRMED appointment. */}
 {sellerBookingLead && (
 <div
 onClick={() => { if (!sellerBookingSaving) { setSellerBookingLead(null); setSellerBookingDate(""); } }}
 style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
 >
 <div onClick={(e) => e.stopPropagation()} style={{ background: "var(--sp-card,#111827)", borderRadius: 14, width: "100%", maxWidth: 400, padding: 22 }}>
 <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
 <div style={{ width: 34, height: 34, borderRadius: 9, background: "rgba(var(--sp-accent-rgb,96,165,250),0.12)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
 <Calendar size={17} style={{ color: "var(--sp-accent-text,#93c5fd)" }} />
 </div>
 <p style={{ margin: 0, fontSize: 15, fontWeight: 700, color: "var(--sp-text,#f1f5f9)" }}>{t("salesmanPremium.sellerBooking.title")}</p>
 </div>
 <p style={{ margin: "0 0 16px", fontSize: 12, color: "var(--sp-sec,#9ca3af)", lineHeight: 1.6 }}>
 {t("salesmanPremium.sellerBooking.body", { name: sellerBookingLead.buyer_name || t("salesmanPremium.common.thisBuyer") })}
 </p>
 <label style={{ display: "block", fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--sp-muted,#6b7280)", marginBottom: 7 }}>{t("salesmanPremium.sellerBooking.dateTime")}</label>
 <DateField
 type="datetime-local"
 value={sellerBookingDate}
 onChange={(e) => setSellerBookingDate(e.target.value)}
 style={{ width: "100%", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 8, color: "var(--sp-soft,#e5e7eb)", fontSize: 14, padding: "11px 13px", outline: "none", boxSizing: "border-box", fontFamily: "inherit" }}
 />
 <div style={{ display: "flex", gap: 8, marginTop: 18 }}>
 <button
 onClick={() => { setSellerBookingLead(null); setSellerBookingDate(""); }}
 disabled={sellerBookingSaving}
 style={{ flex: 1, fontSize: 13, fontWeight: 600, padding: "11px", borderRadius: 8, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--sp-sec,#9ca3af)", cursor: "pointer", fontFamily: "inherit" }}
 >
 {t("salesmanPremium.common.cancel")}
 </button>
 <button
 onClick={confirmSellerBooking}
 disabled={sellerBookingSaving ||!sellerBookingDate}
 style={{ flex: 2, fontSize: 13, fontWeight: 700, padding: "11px", borderRadius: 8, background: "var(--sp-accent-deep,#2563eb)", border: "none", color: "#fff", cursor: (sellerBookingSaving ||!sellerBookingDate)? "not-allowed" : "pointer", opacity: (sellerBookingSaving ||!sellerBookingDate)? 0.5 : 1, fontFamily: "inherit" }}
 >
 {sellerBookingSaving? t("salesmanPremium.sellerBooking.booking") : t("salesmanPremium.confirmBooking.title")}
 </button>
 </div>
 </div>
 </div>
 )}

 {/* ── Mark won ── a win flips the car to sold and moves money, so it is a
 deliberate confirm rather than the undo-timer used for other stages. */}
 {soldPickCar && (
 <WhoBoughtSheet
 car={soldPickCar}
 leads={openLeadsOnCar(leads, soldPickCar.id)}
 onClose={() => setSoldPickCar(null)}
 onPickLead={(l) => { setSoldPickCar(null); setWonPrompt({ lead: l, price: l.car_listings?.selling_price ? String(l.car_listings.selling_price) : "", variantId: l.new_car_model_id || undefined }); }}
 onAddBuyer={() => { const id = soldPickCar.id; setSoldPickCar(null); setAddLeadForm((f) => ({ ...f, car_listing_id: id })); setShowAddLead(true); }}
 onSoldElsewhere={() => { const c = soldPickCar; setSoldPickCar(null); updateListingStatus(c, "sold", { direct: true }); }}
 />
 )}

 {wonPrompt && (
 <div
 onClick={() => { if (!wonSaving) setWonPrompt(null); }}
 style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.72)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}
 >
 <div onClick={(e) => e.stopPropagation()} style={{ background: PD.card, borderRadius: PD.radius.card, width: "100%", maxWidth: 420, padding: 22 }}>
 <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
 <div style={{ width: 36, height: 36, borderRadius: 99, background: PD.raised, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
 <CheckCircle2 size={18} style={{ color: PD.up }} />
 </div>
 <p style={{ margin: 0, fontSize: 17, fontWeight: 700, color: PD.text }}>{t("salesmanPremium.wonPrompt.title")}</p>
 </div>
 <p style={{ margin: "0 0 6px", fontSize: 14, color: PD.textSec, lineHeight: 1.6 }}>
 <strong style={{ color: PD.text }}>{wonPrompt.lead.buyer_name || t("salesmanPremium.wonPrompt.thisBuyer")}</strong>
 {wonPrompt.lead.car_listings
 ? <> — {[wonPrompt.lead.car_listings.year, wonPrompt.lead.car_listings.brand, wonPrompt.lead.car_listings.model].filter(Boolean).join(" ")}</>
 : wonDealerSale ? <> — {wonDealerSale.reg.car_label}</> : null}
 </p>
 {wonPrompt.lead.car_listing_id && (
 <WonVariantPick listingId={wonPrompt.lead.car_listing_id} value={wonPrompt.variantId}
 onChange={(id) => setWonPrompt((p) => (p ? { ...p, variantId: id } : p))} />
 )}
 <p style={{ margin: "0 0 18px", fontSize: 13, color: PD.textSec, lineHeight: 1.6 }}>
 {wonPrompt.lead.car_listing_id
 ? t("salesmanPremium.wonPrompt.withCar")
 : wonDealerSale
 ? t("salesmanPremium.wonPrompt.dealerCar", { dealer: wonDealerSale.reg.dealer_name, amount: Math.round(Number(wonDealerSale.reg.commission_agreed) || 0).toLocaleString("en-MY") })
 : t("salesmanPremium.wonPrompt.noCar")}
 </p>
 {isLinked && (() => {
 const ask = Number(wonPrompt.lead.car_listings?.selling_price) || 0;
 const off = ask - (Number(wonPrompt.price) || 0);
 return (
 <div style={{ margin: "0 0 16px" }}>
 <label htmlFor="won-agreed" style={{ display: "block", fontSize: 12, fontWeight: 600, color: PD.textSec, margin: "0 0 6px" }}>{t("salesmanPremium.ds.agreedPrice")}</label>
 <input id="won-agreed" type="number" inputMode="numeric" min="1" value={wonPrompt.price || ""}
 onChange={(e) => setWonPrompt((p) => (p ? { ...p, price: e.target.value } : p))}
 style={{ width: "100%", boxSizing: "border-box", padding: "12px 14px", borderRadius: PD.radius.row, background: PD.raised, border: "none", color: PD.text, fontSize: 16, outline: "none", fontFamily: "inherit" }} />
 {ask > 0 && (
 <p style={{ margin: "8px 0 0", fontSize: 12, color: PD.textMuted, lineHeight: 1.5 }}>
 {off > 0
 ? t("salesmanPremium.ds.offAsking", { off: off.toLocaleString("en-MY"), ask: ask.toLocaleString("en-MY") })
 : t("salesmanPremium.ds.askingPrice", { ask: ask.toLocaleString("en-MY") })}
 </p>
 )}
 </div>
 );
 })()}
 {(() => {
 const others = openLeadsOnCar(leads, wonPrompt.lead.car_listing_id, wonPrompt.lead.id).length;
 return others > 0 ? <p style={{ margin: "-6px 0 18px", fontSize: 13, color: PD.text, background: PD.raised, borderRadius: PD.radius.row, padding: "10px 12px", lineHeight: 1.5 }}>{t("soldPick.others", { count: others })}</p> : null;
 })()}
 <div style={{ display: "flex", gap: 8 }}>
 <button
 onClick={() => setWonPrompt(null)}
 disabled={wonSaving}
 style={{ flex: 1, fontSize: 14, fontWeight: 600, padding: "12px", borderRadius: PD.radius.pill, background: PD.raised, border: "none", color: PD.textSec, cursor: "pointer", fontFamily: "inherit" }}
 >
 {t("salesmanPremium.wonPrompt.notYet")}
 </button>
 <button
 onClick={handleMarkWon}
 disabled={wonSaving}
 className="lk-red"
 style={{ flex: 2, fontSize: 14, fontWeight: 700, padding: "12px", borderRadius: PD.radius.pill, border: "none", color: PD.onAccent, cursor: wonSaving? "not-allowed" : "pointer", opacity: wonSaving? 0.6 : 1, fontFamily: "inherit" }}
 >
 {wonSaving? t("salesmanPremium.common.saving") : t("salesmanPremium.wonPrompt.yes")}
 </button>
 </div>
 </div>
 </div>
 )}

 {/* Broadcast modal */}
 {broadcastCar &&
 (() => {
 const eligible = leads.filter(
 (l) =>
 l.stage!== "won" &&
 l.stage!== "lost" &&
 (l.phone || "").replace(/\D/g, "").length > 0,
 );
 const capped = eligible.slice(0, 10);
 const carName = [
 broadcastCar.year,
 broadcastCar.brand,
 broadcastCar.model,
 ]
 .filter(Boolean)
 .join(" ");
 return (
 <div
 onClick={() => {
 if (!broadcastProgress || broadcastDone) setBroadcastCar(null);
 }}
 style={{
 position: "fixed",
 inset: 0,
 background: "rgba(0,0,0,0.78)",
 zIndex: 999,
 display: "flex",
 alignItems: "flex-end",
 justifyContent: "center",
 }}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 style={{
 background: "var(--sp-card,#111827)",
 borderRadius: "16px 16px 0 0",
 width: "100%",
 maxWidth: 480,
 padding: 24,
 paddingBottom: 36,
 }}
 >
 <div className="flex items-center justify-between mb-1">
 <div className="flex items-center gap-2">
 <Send className="w-4 h-4 text-orange-400" />
 <p className="text-white font-semibold text-sm">{t("salesmanPremium.broadcast.title")}
 </p>
 </div>
 {(!broadcastProgress || broadcastDone) && (
 <button
 onClick={() => setBroadcastCar(null)}
 className="text-gray-400 hover:text-white"
 >
 <X className="w-5 h-5" />
 </button>
 )}
 </div>
 <p className="text-gray-400 text-xs mb-4">{carName}</p>

 <div
 className="flex items-start gap-2 mb-3 px-3 py-2 rounded-lg"
 style={{
 background: "rgba(249,115,22,0.08)",
 border: "1px solid rgba(249,115,22,0.2)",
 }}
 >
 <AlertCircle className="w-3.5 h-3.5 text-orange-400 mt-0.5 flex-shrink-0" />
 <p className="text-xs text-orange-300">
 {eligible.length === 0
? t("salesmanPremium.broadcast.none")
 : eligible.length > 10
? t("salesmanPremium.broadcast.capped", { count: capped.length, total: eligible.length })
 : t("salesmanPremium.broadcast.willOpen", { count: capped.length })}
 </p>
 </div>

 <div className="flex items-center gap-2 mb-3">
 <span
 className="text-xs font-medium px-2 py-0.5 rounded-full"
 style={{
 background: "rgba(255,255,255,0.07)",
 color: "var(--sp-sec,#9ca3af)",
 }}
 >
 {t("salesmanPremium.broadcast.eligible", { count: eligible.length })}
 </span>
 </div>

 <textarea
 value={broadcastMsg}
 onChange={(e) => setBroadcastMsg(e.target.value)}
 disabled={!!broadcastProgress &&!broadcastDone}
 rows={7}
 style={{
 width: "100%",
 background: "rgba(255,255,255,0.04)",
 border: "1px solid rgba(255,255,255,0.10)",
 borderRadius: 10,
 color: "var(--sp-soft,#e5e7eb)",
 fontSize: 12,
 lineHeight: 1.6,
 padding: "10px 12px",
 resize: "vertical",
 outline: "none",
 marginBottom: 12,
 fontFamily: "inherit",
 }}
 />

 {broadcastDone? (
 <div className="flex items-center gap-2 justify-center py-2">
 <CheckCircle2 className="w-4 h-4 text-green-400" />
 <p className="text-green-400 text-sm font-medium">{t("salesmanPremium.broadcast.done", { count: capped.length })}
 </p>
 </div>
 ) : broadcastProgress? (
 <div className="text-center py-2">
 <p className="text-orange-300 text-sm font-medium">{t("salesmanPremium.broadcast.progress", { current: broadcastProgress.current, total: broadcastProgress.total })}
 </p>
 <div
 className="mt-2 rounded-full overflow-hidden"
 style={{
 height: 4,
 background: "rgba(255,255,255,0.08)",
 }}
 >
 <div
 style={{
 height: "100%",
 width: `${(broadcastProgress.current / broadcastProgress.total) * 100}%`,
 background: "#f97316",
 transition: "width 0.3s ease",
 borderRadius: 9999,
 }}
 />
 </div>
 </div>
 ) : (
 <button
 onClick={() =>
 eligible.length > 0 && runBroadcast(eligible)
 }
 disabled={eligible.length === 0}
 style={{
 width: "100%",
 padding: "11px 0",
 borderRadius: 10,
 fontSize: 13,
 fontWeight: 600,
 background:
 eligible.length === 0
? "rgba(255,255,255,0.05)"
 : "rgba(249,115,22,0.18)",
 border:
 eligible.length === 0
? "1px solid rgba(255,255,255,0.08)"
 : "1px solid rgba(249,115,22,0.4)",
 color: eligible.length === 0? "var(--sp-muted,#6b7280)" : "#fb923c",
 cursor: eligible.length === 0? "not-allowed" : "pointer",
 display: "flex",
 alignItems: "center",
 justifyContent: "center",
 gap: 8,
 }}
 >
 <Send className="w-4 h-4" />{t("salesmanPremium.broadcast.run")}
 </button>
 )}
 </div>
 </div>
 );
 })()}

 {/* AI Caption modal */}
 {aiCaptionCar && (
 <div
 onClick={() => setAiCaptionCar(null)}
 style={{
 position: "fixed",
 inset: 0,
 background: "rgba(0,0,0,0.78)",
 zIndex: 999,
 display: "flex",
 alignItems: "flex-end",
 justifyContent: "center",
 }}
 >
 <div
 onClick={(e) => e.stopPropagation()}
 style={{
 background: "var(--sp-card,#111827)",
 borderRadius: "16px 16px 0 0",
 width: "100%",
 maxWidth: 480,
 padding: 24,
 paddingBottom: 36,
 }}
 >
 {/* Header */}
 <div className="flex items-center justify-between mb-4">
 <div>
 <p className="text-white font-semibold text-sm">{t("salesmanPremium.aiCaption.title")}
 </p>
 <p className="text-gray-400 text-xs mt-0.5">
 {[aiCaptionCar.year, aiCaptionCar.brand, aiCaptionCar.model]
 .filter(Boolean)
 .join(" ")}
 </p>
 </div>
 <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
 {AI_FEATURES_ENABLED && isPremium && (
 <AiQuotaBadge userId={userId} feature="caption" />
 )}
 <button
 onClick={() => setAiCaptionCar(null)}
 className="text-gray-400 hover:text-white"
 >
 <X className="w-5 h-5" />
 </button>
 </div>
 </div>

 {!AI_FEATURES_ENABLED ? (
 <p style={{ fontSize: 12.5, color: "var(--sp-sec,#9ca3af)", lineHeight: 1.6, margin: "0 0 4px" }}>
 {t("salesmanPremium.aiCaption.soon")}
 </p>
 ) : !isPremium? (
 <UpgradeBanner feature={t("salesmanPremium.aiCaption.title")} />
 ) : (
 <>
 {/* Platform tabs */}
 <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
 {AI_CAPTION_PLATFORMS.map((platform) => {
 const labels = { whatsapp: "WhatsApp", tiktok: "TikTok", instagram: "Instagram", facebook: "Facebook", general: t("salesmanPremium.aiCaption.general") };
 const isActive = captionPlatform === platform;
 return (
 <button
 key={platform}
 onClick={() => {
 setCaptionPlatform(platform);
 setCaptionCopied(false);
 generateAiCaptions(aiCaptionCar, platform);
 }}
 style={{
 padding: "5px 12px",
 borderRadius: 8,
 fontSize: 11,
 fontWeight: 600,
 border: isActive
? "1px solid rgba(168,85,247,0.5)"
 : "1px solid rgba(255,255,255,0.08)",
 background: isActive
? "rgba(168,85,247,0.15)"
 : "rgba(255,255,255,0.04)",
 color: isActive? "#c084fc" : "var(--sp-sec,#9ca3af)",
 cursor: "pointer",
 }}
 >
 {labels[platform]}
 </button>
 );
 })}
 </div>

 {!captionQuotaOk? (
 <p style={{ fontSize: 12, color: "#f87171", margin: "0 0 12px" }}>{t("salesmanPremium.aiCaption.quota")}
 </p>
 ) : aiCaptionLoading? (
 <AiLoadingState text={t("salesmanPremium.aiCaption.loading")} />
 ) : (
 <textarea
 value={aiCaptions[`${aiCaptionCar.id}_${captionPlatform}`]?? ""}
 onChange={(e) =>
 setAiCaptions((p) => ({
 ...p,
 [`${aiCaptionCar.id}_${captionPlatform}`]: e.target.value,
 }))
 }
 rows={6}
 style={{
 width: "100%",
 background: "rgba(255,255,255,0.04)",
 border: "1px solid rgba(255,255,255,0.10)",
 borderRadius: 10,
 color: "var(--sp-soft,#e5e7eb)",
 fontSize: 13,
 lineHeight: 1.6,
 padding: "10px 12px",
 resize: "vertical",
 outline: "none",
 boxSizing: "border-box",
 }}
 />
 )}

 <div className="flex gap-2 mt-3">
 <button
 onClick={() => {
 const text = aiCaptions[`${aiCaptionCar.id}_${captionPlatform}`]?? "";
 navigator.clipboard.writeText(text);
 setCaptionCopied(true);
 setTimeout(() => setCaptionCopied(false), 2000);
 }}
 disabled={aiCaptionLoading ||!aiCaptions[`${aiCaptionCar.id}_${captionPlatform}`]}
 style={{
 flex: 1,
 padding: "9px 0",
 borderRadius: 10,
 fontSize: 13,
 fontWeight: 600,
 background: captionCopied
? "rgba(34,197,94,0.15)"
 : "rgba(168,85,247,0.15)",
 border: captionCopied
? "1px solid rgba(34,197,94,0.4)"
 : "1px solid rgba(168,85,247,0.4)",
 color: captionCopied? "#4ade80" : "#c084fc",
 cursor: "pointer",
 display: "flex",
 alignItems: "center",
 justifyContent: "center",
 gap: 6,
 }}
 >
 {captionCopied? (
 <Check className="w-3.5 h-3.5" />
 ) : (
 <Copy className="w-3.5 h-3.5" />
 )}
 {captionCopied? t("salesmanPremium.common.copied") : t("salesmanPremium.common.copy")}
 </button>
 <button
 onClick={() => {
 const cacheKey = `${aiCaptionCar.id}_${captionPlatform}`;
 setAiCaptions((p) => {
 const next = { ...p };
 delete next[cacheKey];
 return next;
 });
 generateAiCaptions(aiCaptionCar, captionPlatform);
 }}
 disabled={aiCaptionLoading}
 style={{
 flex: 1,
 padding: "9px 0",
 borderRadius: 10,
 fontSize: 13,
 fontWeight: 600,
 background: "rgba(255,255,255,0.05)",
 border: "1px solid rgba(255,255,255,0.12)",
 color: "var(--sp-sec,#9ca3af)",
 cursor: "pointer",
 display: "flex",
 alignItems: "center",
 justifyContent: "center",
 gap: 6,
 }}
 >
 <Sparkles className="w-3.5 h-3.5" />{t("salesmanPremium.aiCaption.regenerate")}
 </button>
 </div>
 </>
 )}
 </div>
 </div>
 )}

 <ListingFormModal
 open={!!editListing}
 onClose={() => setEditListing(null)}
 title={t("salesmanPremium.carActions.editListing")}
 subtitle={editListing ? `${editListing.brand} ${editListing.model} ${editListing.variant || ""}`.trim() : ""}
 isMobile={isMobile}
 >
 <React.Suspense fallback={<p style={{ padding: 24, textAlign: "center", opacity: 0.6 }}>{t("salesmanPremium.common.loading")}</p>}>
 <CarForm
 dark
 sellerProfile={profile}
 listing={editListing}
 onUpdate={(updated) => {
 setMyListings((p) =>
 p.map((l) => (l.id === updated.id? updated : l)),
 );
 setEditListing(null);
 }}
 onCreate={() => {}}
 />
 </React.Suspense>
 </ListingFormModal>

 {/* One in-app conversation, over whatever tab you are on. Rendered at page
     level (not inside renderLeads) so the pipeline card, the lead panel and
     anything added later all open the same sheet. Same AI split as the inbox:
     Premium drafts, Lite sees the locked strip. */}
 {loanCheck && (
 <Suspense fallback={null}>
 <LoanCheck
 lead={loanCheck.lead}
 existing={loanCheck.existing}
 listings={myListings}
 userId={userId}
 dealerId={profile?.dealer_id || null}
 sellerName={profile?.full_name || ""}
 onSaved={onLoanCheckSaved}
 onClose={() => setLoanCheck(null)}
 applyLabel={loanCheck.existing && applicationForCheck(loanCheck.existing, loanApplications) ? lc.openApp : null}
 onApply={(row) => {
 // closeAndRun: the check closes before the application opens.
 const lead = loanCheck.lead || (row.lead_id ? leads.find((l) => l.id === row.lead_id) : null) || null;
 setLoanCheck(null);
 // Already sent to a bank: open that application, never start a second one.
 applyOrOpen(row, lead);
 }}
 />
 </Suspense>
 )}

 {chatSheet && (
 <SectionBoundary name="chat-sheet" silent resetKey={chatSheet.threadId || chatSheet.leadId} onError={() => { setChatSheet(null); toast.error(t("sectionError.text")); }}>
 <Suspense fallback={null}>
 <ChatSheet
 leadId={chatSheet.leadId}
 threadId={chatSheet.threadId}
 buyerName={chatSheet.buyerName}
 carLabel={chatSheet.carLabel}
 theme="premium"
 aiAssist={isPremium}
 aiUpgrade={!isPremium}
 // An unclaimed lead is read-only: two reps must not answer one buyer (claim it first).
 readOnly={!!chatSheet.previewLead}
 onClose={() => setChatSheet(null)}
 />
 </Suspense>
 </SectionBoundary>
 )}

 {/* DrevoOS Studio: full-screen, mounted at page level so no parent
     stacking context can clip it (overlay rule 1). */}
 {/* COACH-1 share tour: rings the car's Share button on Listings. */}
 {shareTourCar && activeTab === "listings" && (
 <ShareTour carId={shareTourCar} mode="share" lang={i18n.language} onClose={() => setShareTourCar(null)} />
 )}
 {studioCar && (
 <Suspense fallback={null}>
 <TikTokStudioV3 listing={studioCar} onClose={() => setStudioCar(null)} backdrops />
 </Suspense>
 )}
 {isPremium && !isLinked && (
 <Suspense fallback={null}>
  {/* POPUP-ORDER (owner, 2026-12-16): brand deals comes AFTER loan check (finished, set aside or not
 offered), never in the same moment, and before the other Dashboard news. */}
 <OfferWizard userId={profile?.id} listings={myListings} onOpenChange={setOfferWizOpen} onPendingChange={setOfferWizPending}
 blocked={activeTab !== "dashboard" || anyOverlayOpen || assistantOpen || !!posterCar || !!motionCar || !!studioCar || tourStep !== null || notifOpen || mobileNavOpen || showAddForm || !!editListing || !!selectedCar || !!wonPrompt || !!shareTourCar
 || loanNewsOpen || loanFirst || lookNewsOpen || posterNewsOpen || !!firstSale || renewHold || fieldsAskOpen || fieldsAskShown} />
 </Suspense>
 )}
 {motionCar && (
 <Suspense fallback={null}>
 <MotionPosterSheet car={motionCar} seller={profile} onClose={() => setMotionCar(null)} />
 </Suspense>
 )}
 {posterCar && (
 <Suspense fallback={null}>
 <LoanPosterSheet theme="premium" car={posterCar} cars={dealerStockCars.length ? [...myListings, ...dealerStockCars] : myListings} seller={profile} initial={posterInit} onClose={() => { setPosterCar(null); setPosterInit(null); }}
 onDownloaded={() => { if (tourMode === "poster") dismissTour(); }}
 bottomInset={tourMode === "poster" ? TOUR_BAR_H + 40 : 0} />
 </Suspense>
 )}
 {showAssistant && assistantCards && (
 <AssistantFab uid={profile?.id} label={assistantCopyFor(i18n.language).open}
 count={assistantCards.badge + assistantFollow.length} dot={hasQuietDot(assistantCards)}
 hidden={assistantFabHidden} ring={tourMode === "assistant" && tourStep !== null && !tourHidden}
 lift={tourMode === "assistant" && tourStep !== null ? TOUR_BAR_H : 0}
 onOpen={() => setAssistantOpen(true)} />
 )}
 {showAssistant && assistantCards && (
 <AssistantPeek cards={assistantCards} uid={profile?.id} lang={i18n.language}
 blocked={assistantFabHidden || assistantOpen || tourStep !== null}
 onOpen={() => setAssistantOpen(true)} />
 )}
 {assistantOpen && assistantCards && (
 <Suspense fallback={null}>
 <Concierge cards={assistantCards} follow={assistantFollow} lang={i18n.language}
 sellerName={profile?.full_name} seller={profile} cars={myListings} findCar={findAssistantCar}
 lastLive={readLastLive(profile?.id)} noCars={myListings.length === 0}
 on={assistantOn} onClose={closeAssistant} />
 </Suspense>
 )}

 </div>
 );
}
