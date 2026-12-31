import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Instagram, Facebook, Mail, Shield, Zap, BookOpen, Car, Users, BarChart3, ArrowUpRight, ChevronDown } from 'lucide-react';
import { isSubdomain } from '../hooks/useTenant';
import useMarketplaceSettings, { MARKETPLACE_FALLBACK } from '../hooks/useMarketplaceSettings';
import useMarketplaceStats from '../hooks/useMarketplaceStats';
import { PLAN_CONFIG } from '../utils/planConfig';
import { openConsentSettings } from '../utils/consent';
import { useTranslation } from 'react-i18next';

const TRUST_ICONS = [Shield, BookOpen, Users, Car];

// Footer pricing tiers — each renders as a click-to-expand dropdown. Prices/caps
// come from planConfig (single source of truth) so footer copy never drifts.
const FOOTER_TIERS = [
  { key: 'dealer_starter',  href: '/shiftos#pricing' },
  { key: 'dealer_growth',   href: '/shiftos#pricing' },
  { key: 'dealer_pro',      href: '/shiftos#pricing' },
  // The salesman tiers point at the dedicated Lite landing page, not the
  // DrevoOS salesman track. /for-salesmen is the page the whole Lite pitch is
  // written for (and the one that's in the sitemap); /shiftos?for=salesman is
  // a second, thinner telling of the same story on the dealer page.
  { key: 'salesman_lite',   href: '/for-salesmen' },
  { key: 'salesman_full',   href: '/for-salesmen' },
];
const tierCaps = (k) => {
  const c = PLAN_CONFIG[k];
  return c.listingCap == null
    ? 'Unlimited listings & team seats'
    : `${c.listingCap} listings · ${c.seatCap} seat${c.seatCap > 1 ? 's' : ''}`;
};

// sellerOnly (/for-salesmen): leave out the dealer advert and the dealer prices.
export default function MarketplaceFooter({ sellerOnly = false }) {
  const { t } = useTranslation();
  const { settings, copyright } = useMarketplaceSettings();
  // The console can edit these texts (marketplace_settings). While one still equals the built-in
  // English default it follows the visitor's language; a text the owner wrote is shown as written.
  const DEFAULT_TRUST = ['shell.trust1', 'shell.trust2', 'shell.trust3'];
  const tagline = settings.brand_tagline === MARKETPLACE_FALLBACK.brand_tagline ? t('shell.tagline') : settings.brand_tagline;
  const copyrightText = copyright === MARKETPLACE_FALLBACK.footer_copyright.replace('{year}', new Date().getFullYear())
    ? t('shell.copyright', { year: new Date().getFullYear() }) : copyright;
  // Same gate as the header: no deals, no "Hot Deals" link. See useMarketplaceStats.
  const { stats } = useMarketplaceStats();
  const [openTier, setOpenTier] = useState(null);

  if (isSubdomain()) return null;

  const NAV = [
    {
      heading: t('shell.forBuyers'),
      links: [
        { label: t('shell.newOffers'),        to: '/deals' },
        { label: t('shell.browseAllCars'),    to: '/showroom' },
        { label: t('shell.carsByBrand'), to: '/used-cars' },
        { label: t('shell.salesAdvisors'), to: '/sales-advisors' }, // SEO-HUBS
        // "Search by Brand" pointed at /showroom#brands. There is no #brands
        // element anywhere — the brand strip it was written for was removed —
        // so it dropped the buyer at the top of /showroom and did nothing.
        // Removed rather than re-pointed at /showroom, which is the row above.
        ...(stats.hotDeals > 0 ? [{ label: t('shell.hotDeals'), to: '/showroom?hot_deals=true' }] : []),
        { label: t('shell.compareCars'),       to: '/compare' },
        { label: t('shell.savedListings'),     to: '/saved' },
        { label: t('shell.financeCalc'), to: '/calculator' },
        { label: t('shell.buyersGuide'),      to: '/guides/buying' },
      ],
    },
    {
      heading: t('shell.product'),
      links: [
        { label: t('shell.forSalesmen'),         to: '/for-salesmen' },
        { label: t('shell.dealerSoftware'),    to: '/shiftos' },
        { label: t('shell.smartInventory'),    to: '/features/smart-inventory' },
        { label: t('shell.leadsCrm'),          to: '/features/leads-crm' },
        { label: t('shell.revenueAnalytics'),  to: '/features/revenue-analytics' },
        { label: t('shell.salesmanPerf'), to: '/features/salesman-performance' },
        { label: t('shell.fiDocs'),    to: '/features/fi-documents' },
        { label: t('shell.postSale'), to: '/features/post-sale-handover' },
        { label: t('shell.partner'), href: `https://wa.me/${settings.support_whatsapp}?text=${encodeURIComponent(t('shell.partnerMsg'))}` },
      ],
    },
    {
      heading: t('shell.guidesHeading'),
      links: [
        { label: t('shell.guidesAll'),             to: '/articles' },
        { label: 'Puspakom B5 & B7 Untuk Apa?',  to: '/articles/apa-itu-puspakom-b5-b7' },
        { label: 'Cara Pindah Milik MySikap',  to: '/articles/cara-pindah-milik-kereta-mysikap' },
        { label: 'Kereta Recon vs Terpakai',   to: '/articles/beza-kereta-recon-dan-terpakai' },
      ],
    },
    {
      heading: t('shell.helpLegal'),
      links: [
        { label: t('shell.howItWorks'),     to: '/guides' },
        { label: t('shell.faq'),              to: '/guides/faq' },
        { label: t('shell.terms'), to: '/terms' },
        { label: t('shell.privacy'),   to: '/privacy' },
        { label: t('shell.cookies'),  action: openConsentSettings },
        { label: t('shell.contact'),       href: `mailto:${settings.support_email}` },
      ],
    },
  ];

  const socialLinks = [
    { icon: MessageCircle, href: `https://wa.me/${settings.support_whatsapp}`, label: 'WhatsApp' },
    settings.social_instagram ? { icon: Instagram, href: settings.social_instagram, label: 'Instagram' } : null,
    settings.social_facebook  ? { icon: Facebook,  href: settings.social_facebook,  label: 'Facebook'  } : null,
    { icon: Mail, href: `mailto:${settings.support_email}`, label: t('shell.email') },
  ].filter(Boolean);

  return (
    <footer className="bg-white border-t border-gray-100" style={{ fontFamily: "'Outfit', sans-serif" }}>

      {/* ── DrevoOS DMS band ─────────────────────────────────────────── */}
      {settings.shiftos_band_enabled && !sellerOnly && (
        <div id="shiftos" className="bg-gray-950 border-b border-white/5">
          <div className="max-w-6xl mx-auto px-5 py-10 flex flex-col md:flex-row items-center md:items-start gap-8 md:gap-16">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-3">
                <Zap size={14} className="text-red-500" />
                <span className="text-[10px] font-bold tracking-[0.14em] uppercase text-red-500">{t('shell.forDealers')}</span>
              </div>
              <h3 className="text-white text-xl font-bold leading-snug mb-2" style={{ fontFamily: "'Bebas Neue', sans-serif", letterSpacing: '0.03em' }}>
                {t('shell.footDealersLine')}
              </h3>
              <p className="text-gray-400 text-sm leading-relaxed max-w-md">
                {t('shell.footDmsPara')}
              </p>
            </div>

            <div className="flex-shrink-0 flex flex-col gap-4 w-full md:w-auto">
              <div className="grid grid-cols-2 gap-x-8 gap-y-2">
                {[
                  { icon: Car,       label: t('shell.smartInventory') },
                  { icon: Users,     label: t('shell.leadsCrm') },
                  { icon: BarChart3, label: t('shell.revenueAnalytics') },
                  { icon: BookOpen,  label: t('shell.fiDocs2') },
                ].map(({ icon: Icon, label }) => (
                  <div key={label} className="flex items-center gap-2">
                    <Icon size={12} className="text-red-500 flex-shrink-0" />
                    <span className="text-gray-300 text-xs font-medium">{label}</span>
                  </div>
                ))}
              </div>
              <Link
                to="/shiftos"
                className="inline-flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white text-sm font-bold px-5 py-2.5 rounded-lg transition-colors"
              >
                {t('shell.advanceDealership')} <ArrowUpRight size={13} />
              </Link>
              {/* Price must track plan_config / src/utils/planConfig.js — the
                  cheapest dealer tier (dealer_starter). Do not hardcode a
                  number that isn't in that table. */}
              {/* gray-400 on the dark band (7.9:1). This was gray-600 — a grey
                  picked for the white grid below — at 2.66:1, on a PRICE. */}
              <p className="text-gray-400 text-[11px] text-center">{t('shell.footFrom', { price: PLAN_CONFIG.dealer_starter.price })}</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Trust bar — same guarantee language as the hero trust strip, given
            equivalent visual weight here rather than small throwaway text. ── */}
      <div className="border-b border-gray-100" style={{ background: '#F2F0EC' }}>
        <div className="max-w-xl mx-auto px-5 py-6 grid grid-cols-2 gap-x-6 gap-y-4">
          {(settings.trust_badges || []).map(({ text }, i) => {
            const built = MARKETPLACE_FALLBACK.trust_badges.findIndex((b) => b.text === text);
            const dflt = built >= 0 ? t(DEFAULT_TRUST[built]) : text;
            const Icon = TRUST_ICONS[i % TRUST_ICONS.length];
            return (
              <div key={i} className="flex items-center gap-3 min-w-0">
                <div
                  className="flex items-center justify-center flex-shrink-0"
                  style={{ width: 34, height: 34, borderRadius: 9, background: 'rgba(220,38,38,0.1)', border: '1px solid rgba(220,38,38,0.2)' }}
                >
                  <Icon size={16} className="text-red-600" />
                </div>
                <span className="text-sm font-semibold" style={{ color: '#111827', overflowWrap: 'anywhere' }}>{dflt}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Main link grid ───────────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-5 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-x-8 gap-y-10">

        {/* Brand column */}
        <div>
          <img src="/drevo-logo-dark.png" alt="Drevo" width="688" height="120" className="mb-2" style={{ height: 26, width: 'auto', display: 'block' }} />
          {/* gray-500 (4.83:1). gray-400 on white is 2.54:1 — a dark-surface
              grey used on the white grid. Same swap on the column headings and
              the tier prices below. */}
          <p className="text-gray-500 text-[13px] leading-relaxed mb-5">
            {tagline}
          </p>

          <div className="flex gap-3">
            {socialLinks.map(({ icon: Icon, href, label }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-red-50 hover:text-red-600 text-gray-500 flex items-center justify-center transition-colors"
              >
                <Icon size={14} />
              </a>
            ))}
          </div>
        </div>

        {/* Nav columns */}
        {NAV.map(({ heading, links }) => (
          <div key={heading}>
            <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-gray-500 mb-4">{heading}</p>
            <ul className="space-y-2.5">
              {links.map(({ label, to, href, action }) => (
                <li key={label}>
                  {to ? (
                    <Link to={to} className="text-[13px] text-gray-500 hover:text-red-600 transition-colors">
                      {label}
                    </Link>
                  ) : action ? (
                    <button onClick={action} className="text-[13px] text-gray-500 hover:text-red-600 transition-colors text-left">
                      {label}
                    </button>
                  ) : (
                    /* These are wa.me / mailto — off-site. They opened in the
                       same tab, dropping the visitor out of the marketplace,
                       and carried no rel. */
                    <a
                      href={href}
                      {...(href.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
                      className="text-[13px] text-gray-500 hover:text-red-600 transition-colors"
                    >
                      {label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}

        {/* Pricing — one expandable dropdown per tier */}
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-gray-500 mb-4">{t('shell.pricing')}</p>
          <ul className="space-y-1">
            {FOOTER_TIERS.filter(({ key }) => !sellerOnly || key.startsWith('salesman_')).map(({ key, href }) => {
              const cfg = PLAN_CONFIG[key];
              const open = openTier === key;
              return (
                <li key={key} className="border-b border-gray-100 last:border-b-0">
                  <button
                    type="button"
                    onClick={() => setOpenTier(open ? null : key)}
                    aria-expanded={open}
                    className="w-full flex items-center justify-between gap-2 py-2 text-left group"
                  >
                    <span className="text-[13px] font-semibold text-gray-700 group-hover:text-red-600 transition-colors">
                      {cfg.label}
                    </span>
                    <span className="flex items-center gap-1 flex-shrink-0">
                      <span className="text-[11px] font-bold text-gray-600">
                        {cfg.price ? `RM${cfg.price}` : t('shell.free')}
                      </span>
                      <ChevronDown size={13} className={`text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </span>
                  </button>
                  {open && (
                    <div className="pb-3 pl-0.5">
                      <p className="text-[12px] text-gray-500 leading-relaxed mb-2">{tierCaps(key)}</p>
                      <Link to={href} className="inline-flex items-center gap-1 text-[12px] font-semibold text-red-600 hover:text-red-700 transition-colors">
                        {t('shell.viewPlan')} <ArrowUpRight size={11} />
                      </Link>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* ── Bottom bar ───────────────────────────────────────────────── */}
      <div className="border-t border-gray-100 bg-gray-950">
        <div className="max-w-6xl mx-auto px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-gray-400 text-[11px]">{copyrightText}</p>
        </div>
      </div>

    </footer>
  );
}
