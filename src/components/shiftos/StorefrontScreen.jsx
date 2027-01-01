import { useEffect, useRef, useState } from "react";
import { MessageCircle, Search, ShieldCheck, ArrowRight, Heart, GitCompare, MapPin } from "lucide-react";
import { Frame } from "./PainPreviews";

// ─── Storefront preview ───────────────────────────────────────────────────────
// A desktop copy of a dealer's own site (HomePage on <dealer>.drevo.my): same
// order, same colours, same card. The banner is the dark "search first" one the
// owner picked (2026-12-30); real dealer sites still draw HeroCarousel, so build
// it there before this page goes live. The dealer, cars and numbers are sample data. Drawn at a fixed desktop width and scaled to fit, so
// it stays a desktop page on a phone too.
const W = 960;
const INK = "#18181b", MUTED = "#71717a", LINE = "#efe9e4", PRICE = "#b4531a", NIGHT = "#0a0b0e", RED = "#c8102e";
const CARS = {
  myvi:  "/home/hatchback.webp",
  bezza: "/home/sedan.webp",
  ativa: "/home/suv.webp",
  alza:  "/home/mpv.webp",
};
// "anggaran" figures: 10% deposit, 7 years, 6.5% EIR, as the site's card works it out.
const STOCK = [
  ["myvi",  "2021 Perodua Myvi",  "1.5 AV",   "RM 46,800", "625", "41,200"],
  ["ativa", "2022 Perodua Ativa", "1.0 AV",   "RM 63,900", "854", "21,000"],
  ["bezza", "2020 Perodua Bezza", "1.3 AV",   "RM 36,500", "488", "58,400"],
  ["alza",  "2019 Perodua Alza",  "1.5 AV",   "RM 48,200", "644", "72,900"],
];

const pill = { display: "inline-flex", alignItems: "center", gap: 6, borderRadius: 999, fontWeight: 700, whiteSpace: "nowrap" };

function SectionHead({ eyebrow, title, right }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", marginBottom: 18 }}>
      <div>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".16em", textTransform: "uppercase", color: PRICE }}>{eyebrow}</div>
        <div style={{ fontSize: 26, fontWeight: 800, color: INK, marginTop: 4, letterSpacing: "-.01em" }}>{title}</div>
      </div>
      {right && <span style={{ fontSize: 13, fontWeight: 700, color: PRICE, display: "inline-flex", alignItems: "center", gap: 6 }}>{right} <ArrowRight size={14} /></span>}
    </div>
  );
}

function Photo({ car, height, width = "86%" }) {
  return (
    <div style={{ height, background: "linear-gradient(180deg,#e9ecef 0%,#f7f7f8 62%,#dfe2e6 100%)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      <img src={CARS[car]} alt="" loading="lazy" style={{ width, height: "auto", display: "block" }} />
    </div>
  );
}

function Site() {
  return (
    <div style={{ width: W, background: "#fff", color: INK, fontFamily: "'Outfit', ui-sans-serif, system-ui, sans-serif", textAlign: "left", lineHeight: 1.35 }}>
      {/* Top bar */}
      <div style={{ height: 62, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 18, padding: "0 40px", background: NIGHT, color: "#fff", borderBottom: "1px solid #1d2026" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 30, height: 30, borderRadius: 7, background: RED, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800 }}>YD</span>
          <span>
            <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 14, fontWeight: 800 }}>YOUR DEALERSHIP <ShieldCheck size={13} color="#60a5fa" /></span>
            <span style={{ display: "block", fontSize: 9.5, fontWeight: 700, letterSpacing: ".12em", color: "#8d929c", textTransform: "uppercase" }}>Verified Dealer</span>
          </span>
        </div>
        <div style={{ display: "flex", gap: 16, fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" }}>
          {["Laman Utama", "Semak Kereta", "Kalkulator", "Cara Berfungsi"].map((l, i) => <span key={l} style={{ color: i ? "#a9aeb8" : "#fff" }}>{l}</span>)}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 13, fontWeight: 700 }}>
          <span style={{ display: "inline-flex", gap: 2, border: "1px solid #2a2e36", borderRadius: 8, padding: 2, fontSize: 10.5 }}>
            <span style={{ padding: "4px 8px", color: "#8d929c" }}>EN</span>
            <span style={{ padding: "4px 8px" }}>BM</span>
          </span>
          <span>Log Masuk</span>
          <span style={{ ...pill, background: "#1fbf5b", padding: "9px 14px", borderRadius: 9, fontSize: 12.5 }}><MessageCircle size={14} /> WhatsApp Kami</span>
        </div>
      </div>

      {/* Hero: search first, over a dimmed Alphard */}
      <div style={{ position: "relative", background: NIGHT, overflow: "hidden", height: 420, color: "#fff", textAlign: "center" }}>
        <img src="/home/storefront-hall.webp" alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 56%", filter: "brightness(1.05) contrast(1.12) saturate(.8)" }} />
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(180deg,rgba(10,11,14,.66) 0,rgba(10,11,14,.26) 40%,rgba(10,11,14,.24) 72%,${NIGHT} 100%),radial-gradient(800px 500px at 50% 55%,rgba(10,11,14,0) 45%,rgba(10,11,14,.55) 100%)` }} />
        <div style={{ position: "relative", padding: "46px 80px 0" }}>
          <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: "-.02em", textShadow: "0 6px 30px rgba(0,0,0,.6)" }}>Cari kereta anda dalam 24 unit</div>
          <div style={{ fontSize: 14.5, color: "#d3d6dc", marginTop: 6, textShadow: "0 2px 12px rgba(0,0,0,.8)" }}>Recon dan terpakai, harga dipaparkan terus</div>
          <div style={{ marginTop: 40, padding: 12, textAlign: "left", borderRadius: 18, background: "rgba(13,14,18,.4)", border: "1px solid rgba(255,255,255,.14)", backdropFilter: "blur(2px)", boxShadow: "0 30px 70px rgba(0,0,0,.5)" }}>
            <div style={{ display: "flex", gap: 6, padding: "0 4px 11px", fontSize: 12.5, fontWeight: 700 }}>
              {["Ikut kereta", "Ikut bayaran bulanan", "Tukar ganti"].map((t, i) => <span key={t} style={{ padding: "7px 14px", borderRadius: 999, background: i ? "transparent" : "#fff", color: i ? "#b4b9c2" : NIGHT }}>{t}</span>)}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              {[["Jenama", "Perodua"], ["Model", "Semua model"], ["Jenis", "SUV"], ["Harga maksimum", "RM 80,000"]].map(([l, v]) => (
                <div key={l} style={{ flex: 1, borderRadius: 12, padding: "9px 14px", background: "rgba(255,255,255,.07)", border: "1px solid rgba(255,255,255,.14)" }}>
                  <div style={{ fontSize: 9, letterSpacing: ".1em", textTransform: "uppercase", color: "#a9aeb8" }}>{l}</div>
                  <div style={{ fontSize: 13.5, fontWeight: 600, whiteSpace: "nowrap" }}>{v}</div>
                </div>
              ))}
              <span style={{ display: "flex", alignItems: "center", gap: 7, padding: "0 28px", borderRadius: 12, background: RED, fontSize: 13.5, fontWeight: 700 }}><Search size={15} /> Cari</span>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 26 }}>
            {["Hatchback · 8", "Sedan · 7", "SUV · 5", "MPV · 4", "Bawah RM 50k · 11"].map((c) => <span key={c} style={{ ...pill, fontSize: 11.5, fontWeight: 500, padding: "6px 14px", background: "rgba(13,14,18,.6)", border: "1px solid rgba(255,255,255,.2)" }}>{c}</span>)}
          </div>
        </div>
      </div>

      {/* Stock bar */}
      <div style={{ display: "flex", alignItems: "center", gap: 34, padding: "18px 40px", borderBottom: `1px solid ${LINE}` }}>
        {[["24", "Cars in Stock"], ["11+", "Cars Sold"]].map(([n, l]) => (
          <div key={l}><div style={{ fontSize: 24, fontWeight: 800 }}>{n}</div><div style={{ fontSize: 11, color: MUTED }}>{l}</div></div>
        ))}
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, color: MUTED }}><MapPin size={14} /> Shah Alam, Selangor</span>
        <span style={{ ...pill, marginLeft: "auto", background: PRICE, color: "#fff", fontSize: 13, padding: "11px 20px", borderRadius: 10 }}>Browse Our Cars <ArrowRight size={14} /></span>
        <span style={{ ...pill, color: "#16a34a", fontSize: 13 }}><MessageCircle size={15} /> WhatsApp Us</span>
      </div>

      {/* Shop by budget or type */}
      <div style={{ padding: "34px 40px 30px", background: "#fbf9f7" }}>
        <SectionHead eyebrow="Start here" title="Shop by budget or type" />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14 }}>
          {[["40k", "3 cars", 14], ["50k", "11 cars", 46], ["60k", "17 cars", 70], ["80k", "24 cars", 100]].map(([v, n, p]) => (
            <div key={v} style={{ background: "#fff", border: `1px solid ${LINE}`, borderRadius: 14, padding: "14px 16px" }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: ".14em", color: PRICE }}>UNDER</div>
              <div style={{ fontSize: 24, fontWeight: 800, marginTop: 2 }}>RM {v}</div>
              <div style={{ height: 3, borderRadius: 2, background: LINE, marginTop: 10 }}><div style={{ width: `${p}%`, height: 3, borderRadius: 2, background: PRICE }} /></div>
              <div style={{ fontSize: 11.5, color: MUTED, marginTop: 9 }}>{n}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14, marginTop: 14 }}>
          {[["myvi", "Hatchback", "8 cars"], ["bezza", "Sedan", "7 cars"], ["ativa", "SUV", "5 cars"], ["alza", "MPV", "4 cars"]].map(([car, type, n]) => (
            <div key={type} style={{ background: "#fff", border: `1px solid ${LINE}`, borderRadius: 14, padding: 14 }}>
              <div style={{ fontSize: 14, fontWeight: 800 }}>{type}</div>
              <img src={CARS[car]} alt="" loading="lazy" style={{ width: "88%", height: 78, objectFit: "contain", display: "block", margin: "6px auto" }} />
              <div style={{ fontSize: 11.5, color: MUTED }}>{n}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Inventory */}
      <div style={{ padding: "34px 40px" }}>
        <SectionHead eyebrow="Our inventory" title="Browse Our Cars" right="All Cars" />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14 }}>
          {STOCK.map(([car, name, variant, price, monthly, km]) => (
            <div key={name} style={{ border: `1px solid ${LINE}`, borderRadius: 16, overflow: "hidden", background: "#fff", boxShadow: "0 10px 24px -18px rgba(24,24,27,.35)" }}>
              <div style={{ position: "relative" }}>
                <Photo car={car} height={146} width="90%" />
                <div style={{ position: "absolute", top: 9, right: 9, display: "flex", gap: 6 }}>
                  {[GitCompare, Heart].map((Icon, i) => <span key={i} style={{ width: 28, height: 28, borderRadius: "50%", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 3px 8px rgba(0,0,0,.14)" }}><Icon size={13} /></span>)}
                </div>
                <span style={{ position: "absolute", left: 9, bottom: 9, fontSize: 10, fontWeight: 700, color: "#fff", background: "rgba(0,0,0,.55)", borderRadius: 6, padding: "2px 7px" }}>1 / 8</span>
              </div>
              <div style={{ padding: "12px 13px 14px" }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</div>
                <div style={{ fontSize: 11.5, color: MUTED }}>{variant}</div>
                <div style={{ fontSize: 19, fontWeight: 800, color: PRICE, marginTop: 8 }}>{price}</div>
                <div style={{ fontSize: 11, color: MUTED }}>anggaran RM {monthly}/bln</div>
                <div style={{ borderTop: `1px solid ${LINE}`, marginTop: 10, paddingTop: 9, fontSize: 11, color: "#52525a" }}>{km} km · Auto · Petrol</div>
                <div style={{ fontSize: 11, color: MUTED, marginTop: 3 }}>Dealer, Shah Alam</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Trade-in and financing */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, padding: "32px 40px", background: "#fbf9f7" }}>
        <div>
          <SectionHead eyebrow="Tukar ganti" title="Bawa kereta lama anda" />
          {[["01", "Beritahu kami tentang kereta anda"], ["02", "Kami semak kereta"], ["03", "Guna untuk kereta seterusnya"]].map(([n, l]) => (
            <div key={n} style={{ display: "flex", alignItems: "center", gap: 14, background: "#fff", border: `1px solid ${LINE}`, borderRadius: 12, padding: "13px 16px", marginBottom: 10 }}>
              <span style={{ fontSize: 20, fontWeight: 800, color: PRICE }}>{n}</span>
              <span style={{ fontSize: 13.5, fontWeight: 700 }}>{l}</span>
            </div>
          ))}
        </div>
        <div>
          <SectionHead eyebrow="Pembiayaan" title="Pinjaman kereta, kami bantu" />
          <div style={{ background: "#fff", border: `1px solid ${LINE}`, borderRadius: 14, padding: 18 }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {[["Car price (RM)", "63900"], ["Interest rate (% EIR)", "6.5"], ["Deposit", "10%"], ["Years", "7"]].map(([l, v]) => (
                <div key={l}>
                  <div style={{ fontSize: 10.5, color: MUTED, marginBottom: 4 }}>{l}</div>
                  <div style={{ border: `1px solid ${LINE}`, borderRadius: 9, padding: "8px 11px", fontSize: 13, fontWeight: 700 }}>{v}</div>
                </div>
              ))}
            </div>
            <div style={{ fontSize: 11, color: MUTED, marginTop: 14 }}>Estimated monthly</div>
            <div style={{ fontSize: 28, fontWeight: 800 }}>RM 854<span style={{ fontSize: 13, color: MUTED, fontWeight: 600 }}>/month</span></div>
            <div style={{ fontSize: 10.5, color: MUTED }}>An estimate only. The bank decides.</div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "22px 40px", background: "#4a2410", color: "#f6e7db" }}>
        <span style={{ fontSize: 14, fontWeight: 800 }}>YOUR DEALERSHIP</span>
        <span style={{ fontSize: 11.5, opacity: 0.75 }}>Browse Cars · Calculator · How It Works · Sign In</span>
        <span style={{ fontSize: 11.5, opacity: 0.75 }}>Powered by Drevo DMS</span>
      </div>
    </div>
  );
}

export default function StorefrontScreen() {
  const boxRef = useRef(null);
  const siteRef = useRef(null);
  const [fit, setFit] = useState({ scale: 0.7, height: undefined });

  useEffect(() => {
    const box = boxRef.current, site = siteRef.current;
    if (!box || !site) return;
    const measure = () => {
      const scale = box.clientWidth / W;
      setFit({ scale, height: Math.ceil(site.offsetHeight * scale) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    ro.observe(site);
    return () => ro.disconnect();
  }, []);

  return (
    <Frame title="yourdealer.drevo.my" meta="Desktop">
      <div ref={boxRef} style={{ height: fit.height, overflow: "hidden" }} role="img" aria-label="Desktop preview of a dealer's own site with sample cars">
        <div ref={siteRef} aria-hidden="true" style={{ width: W, transform: `scale(${fit.scale})`, transformOrigin: "0 0" }}>
          <Site />
        </div>
      </div>
    </Frame>
  );
}
