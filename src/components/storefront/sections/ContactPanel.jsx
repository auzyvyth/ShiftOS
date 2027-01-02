// "Get in touch" (owner, 2026-12-05: "the bottom section needs a redesign"; 2026-12-06: the old
// "Buttons and cards" look is gone, every site gets this one, saved "a" and "b" alike). It was four
// equal buttons over four cards. This is ONE decision: a deep panel in the
// darkest shade of the dealer's colour (--sf-deep) with the dealer's own title and line
// (storefront_cta), ONE WhatsApp button, then quiet text links (browse, trade-in, loan) and the
// phone. Address and hours show here only when the Visit us section is off (ctx.visitOn), so the
// page never says them twice. Keeps id="contact" (header links scroll to it).
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { MessageCircle, ArrowRight, Phone, Mail, MapPin, Clock, Facebook, Instagram, Music2 } from "lucide-react";
import { supabase } from "../../../supabaseClient";
import { buildWaUrl } from "../../../hooks/useCTAContext";
import { storefrontCta } from "../../../utils/storefrontCopy";
import { FadeIn } from "./ui";
import { trackSiteWhatsApp } from "../../../utils/analytics";
import { wrap, accentOf } from "./shared";

// The dealer's OWN WhatsApp (their storefront, CDP-3's one exception) and the enquiry row a tap leaves.
function contactWaHref(ctaCtx, tenant, siteName) {
  return (
    buildWaUrl(
      ctaCtx.type !== "loading" ? ctaCtx : { type: "listing", profile: null, ref: null },
      tenant?.whatsapp_number,
      ctaCtx.type === "salesman"
        ? `Hi, I need help finding a car — via ${ctaCtx.ref}`
        : `Hi ${siteName}, I need help finding a car`,
    ) || "#"
  );
}
function logHomeEnquiry(tenant) {
  supabase
    .from("whatsapp_enquiries")
    .insert({
      dealer_id: tenant?.id || null,
      listing_id: null,
      buyer_name: null,
      buyer_phone: null,
      buyer_message: `General enquiry from homepage CTA`,
      source: "homepage_cta",
      status: "new",
    })
    .then(() => {});
}


export default function ContactPanel({ tenant, siteName, carsBase, ctaCtx, onTradeIn, onLoanCheck, visitOn }) {
  const { t } = useTranslation();
  const cta = storefrontCta(tenant?.storefront_cta);
  const waHref = contactWaHref(ctaCtx, tenant, siteName);
  const tel = tenant?.phone ? String(tenant.phone).replace(/[^\d+]/g, "") : "";
  const addr = visitOn ? "" : [tenant?.location, tenant?.city, tenant?.state].filter(Boolean).join(", ");
  const hours = visitOn ? "" : tenant?.business_hours || "";
  const socials = [
    tenant?.social_facebook && { icon: Facebook, href: tenant.social_facebook, label: "Facebook" },
    tenant?.social_instagram && { icon: Instagram, href: tenant.social_instagram, label: "Instagram" },
    tenant?.social_tiktok && { icon: Music2, href: tenant.social_tiktok, label: "TikTok" },
  ].filter(Boolean);
  const facts = [
    tel && { icon: Phone, label: tenant.phone, href: `tel:${tel}` },
    tenant?.email && { icon: Mail, label: tenant.email, href: `mailto:${tenant.email}` },
    addr && { icon: MapPin, label: addr, href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`, ext: true },
    hours && { icon: Clock, label: hours },
  ].filter(Boolean);

  return (
    <section id="contact" className="sec-pad sfd-plain" style={{ "--sf-accent": accentOf(tenant) }}>
      <style>{`
        .cp { position: relative; overflow: hidden; border-radius: 24px; padding: clamp(32px, 6vw, 64px);
          background: var(--sf-deep, #121317); color: #F7F7F8; display: grid; gap: 32px; }
        @media (min-width: 900px) { .cp { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); align-items: end; gap: 48px; } }
        .cp::after { content: ""; position: absolute; right: -120px; top: -120px; width: 360px; height: 360px; border-radius: 50%;
          background: var(--sf-accent, #DC2626); opacity: .22; pointer-events: none; }
        .cp > * { position: relative; z-index: 1; }
        .cp-eb { display: flex; align-items: center; gap: 14px; margin: 0 0 14px; font-size: 12px; font-weight: 700; letter-spacing: .22em;
          text-transform: uppercase; color: rgba(255,255,255,0.82); }
        .cp-eb::before { content: ""; width: 44px; height: 2px; background: #fff; opacity: .7; }
        .cp-t { font-family: var(--sf-font-head, 'Outfit', sans-serif); font-weight: var(--sf-head-weight, 800); text-transform: var(--sf-head-case, none);
          font-size: calc(clamp(2rem, 4.4vw, 3.4rem) * var(--sf-head-scale, 1)); letter-spacing: var(--sf-head-track, -0.03em); line-height: 1.05; margin: 0 0 14px; color: #fff; }
        .cp-s { font-size: 16px; line-height: 1.7; color: rgba(255,255,255,0.78); margin: 0 0 28px; max-width: 520px; }
        .cp-wa { display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 54px; padding: 0 28px; border-radius: 12px;
          background: #fff; color: #121317; font: 700 16px 'Outfit', sans-serif; text-decoration: none; }
        .cp-wa svg { color: #16A34A; }
        .cp-wa:hover { background: #F1F1F3; }
        .cp-links { display: flex; flex-wrap: wrap; gap: 6px 22px; margin-top: 22px; }
        .cp-link { display: inline-flex; align-items: center; gap: 6px; padding: 6px 0; background: none; border: 0; cursor: pointer;
          font: 600 15px 'Outfit', sans-serif; color: #fff; text-decoration: underline; text-underline-offset: 4px;
          text-decoration-color: rgba(255,255,255,0.35); }
        .cp-link:hover { text-decoration-color: #fff; }
        .cp-side { display: grid; gap: 14px; }
        .cp-f { display: flex; gap: 12px; align-items: flex-start; font-size: 15px; line-height: 1.55; color: rgba(255,255,255,0.88);
          text-decoration: none; white-space: pre-line; overflow-wrap: anywhere; }
        .cp-f svg { flex-shrink: 0; margin-top: 3px; opacity: .8; }
        .cp-soc { display: flex; gap: 10px; margin-top: 6px; }
        .cp-soc a { width: 42px; height: 42px; border-radius: 50%; display: grid; place-items: center; color: #fff;
          border: 1px solid rgba(255,255,255,0.28); }
        .cp-soc a:hover { border-color: #fff; }
        .cp a:focus-visible, .cp button:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }
        @media (max-width: 480px) { .cp { border-radius: 18px; } .cp-wa { width: 100%; } }
      `}</style>
      <div style={wrap}>
        <FadeIn>
          <div className="cp">
            <div>
              <p className="cp-eb">{t("sf.contact.eyebrow")}</p>
              <h2 className="cp-t">{cta.title}</h2>
              <p className="cp-s">{cta.subtitle}</p>
              <a className="cp-wa" href={waHref} target="_blank" rel="noopener noreferrer" onClick={() => { logHomeEnquiry(tenant); trackSiteWhatsApp(tenant?.id, "site_contact"); }}>
                <MessageCircle size={20} /> {cta.secondary_label}
              </a>
              <div className="cp-links">
                <Link className="cp-link" to={carsBase}>{cta.primary_label} <ArrowRight size={15} /></Link>
                {tenant?.subdomain && onTradeIn && <button type="button" className="cp-link" onClick={onTradeIn}>{t("sf.contact.tradeIn")}</button>}
                {tenant?.subdomain && onLoanCheck && <button type="button" className="cp-link" onClick={onLoanCheck}>{t("sf.contact.loan")}</button>}
              </div>
            </div>
            {(facts.length > 0 || socials.length > 0) && (
              <div className="cp-side">
                {facts.map((f, i) => {
                  const Icon = f.icon;
                  return f.href
                    ? <a key={i} className="cp-f" href={f.href} target={f.ext ? "_blank" : undefined} rel={f.ext ? "noopener noreferrer" : undefined}><Icon size={18} />{f.label}</a>
                    : <p key={i} className="cp-f" style={{ margin: 0 }}><Icon size={18} />{f.label}</p>;
                })}
                {socials.length > 0 && (
                  <div className="cp-soc">
                    {socials.map((s) => <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}><s.icon size={17} /></a>)}
                  </div>
                )}
              </div>
            )}
          </div>
        </FadeIn>
      </div>
    </section>
  );
}
