// Visit us (STOREFRONT phase D): the address, opening hours and phone the dealer filled in
// Settings, with "Get directions" to Google Maps. No embedded map: an iframe sets third-party
// cookies and the site's CSP allows no frames; a link opens the buyer's own maps app instead.
// Hidden when neither an address nor hours are filled.
import { MapPin, Clock, Phone, Navigation } from "lucide-react";
import { FadeIn } from "./ui";
import { wrap, accentOf } from "./shared";

export default function Visit({ tenant, siteName }) {
  const addr = [tenant?.location, tenant?.city, tenant?.state].filter(Boolean).join(", ");
  const hours = tenant?.business_hours || "";
  if (!addr && !hours) return null;
  const tel = tenant?.phone ? String(tenant.phone).replace(/[^\d+]/g, "") : "";
  const maps = addr ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${siteName ? `${siteName}, ` : ""}${addr}`)}` : null;
  return (
    <section className="sec-pad sfd-plain" style={{ "--sf-accent": accentOf(tenant) }}>
      <style>{`
        .vs { display: grid; gap: 14px; }
        @media (min-width: 900px) { .vs { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 56px; align-items: center; } }
        .vs-card { padding: 8px 22px; }
        .vs-row { display: flex; gap: 14px; align-items: flex-start; padding: 16px 0; }
        .vs-row + .vs-row { border-top: 1px solid var(--sf-border, rgba(255,255,255,0.08)); }
        .vs-k { font-size: 12px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; margin: 2px 0 4px; }
        .vs-v { font-size: 16px; line-height: 1.55; color: var(--sf-text, #F0F0F0); margin: 0; white-space: pre-line; }
        .vs-v a { color: inherit; text-decoration: none; }
        .vs-btns { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 24px; }
      `}</style>
      <div style={wrap}>
        <div className="vs">
          <FadeIn>
            <p className="sfv-eyebrow">Visit us</p>
            <h2 className="sec-title">Come see the cars</h2>
            <p className="sfv-d" style={{ marginTop: 14 }}>Photos only say so much. Drop by, sit in it, take it for a drive.</p>
            <div className="vs-btns">
              {maps && <a className="sfd-btn" href={maps} target="_blank" rel="noopener noreferrer"><Navigation size={17} /> Get directions</a>}
              {tel && <a className="sfd-btn2" href={`tel:${tel}`}><Phone size={16} /> Call us</a>}
            </div>
          </FadeIn>
          <div className="sfd-card vs-card">
            {addr && (
              <div className="vs-row">
                <span className="sfd-well"><MapPin size={20} /></span>
                <div><p className="vs-k sfd-word">Address</p><p className="vs-v">{addr}</p></div>
              </div>
            )}
            {hours && (
              <div className="vs-row">
                <span className="sfd-well"><Clock size={20} /></span>
                <div><p className="vs-k sfd-word">Opening hours</p><p className="vs-v">{hours}</p></div>
              </div>
            )}
            {tel && (
              <div className="vs-row">
                <span className="sfd-well"><Phone size={20} /></span>
                <div><p className="vs-k sfd-word">Phone</p><p className="vs-v"><a href={`tel:${tel}`}>{tenant.phone}</a></p></div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
