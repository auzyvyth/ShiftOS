// Meet the team (STOREFRONT phase D): the dealer's active salesmen with a name and a page, from
// get_storefront_extras (name, photo, job title, slug, has_whatsapp; NEVER a number). WhatsApp
// goes through /api/wa by slug (sellerWaUrl, CDP-3), which also credits the lead to that salesman.
// Hidden when nobody qualifies.
import { MessageCircle } from "lucide-react";
import { sellerWaUrl } from "../../../utils/sellerWhatsApp";
import { trackSiteWhatsApp } from "../../../utils/analytics";
import { cdnImg } from "../../../utils/img";
import { useStorefrontExtras } from "./extrasParts";
import { FadeIn } from "./ui";
import { wrap, accentOf } from "./shared";

export default function Team({ tenant, siteName }) {
  const extras = useStorefrontExtras(tenant?.subdomain);
  const team = (extras?.team || []).filter((m) => m && m.name && m.slug).slice(0, 12);
  if (!team.length) return null;
  return (
    <section className="sec-pad sfd-plain" style={{ "--sf-accent": accentOf(tenant) }}>
      <style>{`
        .tm { display: grid; gap: 14px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
        @media (min-width: 760px) { .tm { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
        .tm-c { overflow: hidden; display: flex; flex-direction: column; }
        .tm-ph.ini { aspect-ratio: auto; padding: 22px 0 0; background: none; }
        .tm-ph.ini span { width: 72px; height: 72px; border-radius: 50%; display: grid; place-items: center; background: var(--sf-tint, rgba(255,255,255,0.06)); font-size: 28px; }
        .tm-ph { aspect-ratio: 1 / 1; background: var(--sf-tint, rgba(255,255,255,0.06)); display: grid; place-items: center; }
        .tm-ph img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .tm-in { font-size: 44px; font-weight: 800; color: var(--sf-accent-text, #F87171); }
        .tm-ph.ini + .tm-b { text-align: center; }
        .tm-b { padding: 14px 14px 16px; display: flex; flex-direction: column; gap: 4px; flex: 1; }
        .tm-n { font-size: 16px; font-weight: 700; color: var(--sf-text, #F0F0F0); margin: 0; }
        .tm-t { font-size: 13px; color: var(--sf-muted, rgba(255,255,255,0.62)); margin: 0 0 10px; }
        .tm-wa { margin-top: auto; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 40px; border-radius: 9px;
          font-size: 14px; font-weight: 600; text-decoration: none; color: var(--sf-accent-text, #F87171);
          border: 1px solid var(--sf-border, rgba(255,255,255,0.14)); }
        .tm-wa:hover { border-color: var(--sf-accent, #DC2626); }
      `}</style>
      <div style={wrap}>
        <FadeIn>
          <div className="sfd-head">
            <p className="sfv-eyebrow">Our team</p>
            <h2 className="sec-title">The people you will deal with</h2>
          </div>
        </FadeIn>
        <div className="tm">
          {team.map((m) => {
            const first = String(m.name).trim().split(/\s+/)[0];
            const wa = m.has_whatsapp ? sellerWaUrl({ slug: m.slug, text: `Hi ${first}, I saw you on the ${siteName || "dealer"} website` }) : null;
            return (
              <div key={m.slug} className="sfd-card tm-c">
                <div className={`tm-ph${m.photo ? "" : " ini"}`}>
                  {m.photo
                    ? <img src={cdnImg(m.photo, 400, 70)} alt={m.name} loading="lazy" decoding="async"
                        onError={(e) => { if (e.currentTarget.src !== m.photo) e.currentTarget.src = m.photo; }} />
                    : <span className="tm-in" aria-hidden>{first.charAt(0).toUpperCase()}</span>}
                </div>
                <div className="tm-b">
                  <p className="tm-n">{m.name}</p>
                  <p className="tm-t">{m.title || "Sales advisor"}</p>
                  {wa && <a className="tm-wa" href={wa} rel="nofollow" onClick={() => trackSiteWhatsApp(tenant?.id, "site_team", { salesman_slug: m.slug })}><MessageCircle size={15} /> WhatsApp</a>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
