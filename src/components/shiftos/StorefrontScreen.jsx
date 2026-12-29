import { useEffect, useRef, useState } from "react";
import { MessageCircle, Search, ShieldCheck, ArrowRight, Heart, GitCompare, MapPin } from "lucide-react";
import { Frame } from "./PainPreviews";

// ─── Storefront preview ───────────────────────────────────────────────────────
// A desktop copy of a dealer's own site (HomePage + HeroCarousel on
// <dealer>.drevo.my): same order, same colours, same card. The dealer, cars and
// numbers are sample data. Drawn at a fixed desktop width and scaled to fit, so
// it stays a desktop page on a phone too.
const W = 960;
const INK = "#18181b", MUTED = "#71717a", LINE = "#efe9e4", PRICE = "#b4531a", GOLD = "#c4a265", DARK = "#0c0c0e";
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
      <div style={{ height: 62, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 18, padding: "0 40px", borderBottom: `1px solid ${LINE}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 30, height: 30, borderRadius: 7, background: INK, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800 }}>YD</span>
          <span>
            <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 14, fontWeight: 800 }}>YOUR DEALERSHIP <ShieldCheck size={13} color="#60a5fa" /></span>
            <span style={{ display: "block", fontSize: 9.5, fontWeight: 700, letterSpacing: ".12em", color: MUTED, textTransform: "uppercase" }}>Verified Dealer</span>
          </span>
        </div>
        <div style={{ display: "flex", gap: 16, fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" }}>
          {["Laman Utama", "Semak Kereta", "Kalkulator", "Cara Berfungsi"].map((l, i) => <span key={l} style={{ color: i ? "#52525a" : INK }}>{l}</span>)}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 13, fontWeight: 700 }}>
          <span style={{ display: "inline-flex", gap: 2, border: `1px solid ${LINE}`, borderRadius: 8, padding: 2, fontSize: 10.5 }}>
            <span style={{ padding: "4px 8px", color: MUTED }}>EN</span>
            <span style={{ padding: "4px 8px", background: "#f1ddcd", borderRadius: 6 }}>BM</span>
          </span>
          <span>Log Masuk</span>
          <span style={{ ...pill, background: "#25d366", color: "#fff", padding: "9px 14px", borderRadius: 9, fontSize: 12.5 }}><MessageCircle size={14} /> WhatsApp Kami</span>
        </div>
      </div>

      {/* Hero */}
      <div style={{ position: "relative", background: DARK, overflow: "hidden", height: 430 }}>
        <img src={CARS.ativa} alt="" loading="lazy" style={{ position: "absolute", left: -80, top: 10, width: 900, height: "auto", opacity: 0.13 }} />
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg,rgba(12,12,14,.92) 0%,rgba(12,12,14,.7) 50%,rgba(12,12,14,.9) 100%)" }} />
        <div style={{ position: "relative", display: "grid", gridTemplateColumns: "1fr 420px", gap: 36, padding: "48px 40px", color: "#fff" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 11, fontWeight: 700, letterSpacing: ".18em", color: GOLD }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: GOLD }} /> HOT DEAL
            </div>
            <div style={{ fontSize: 36, fontWeight: 800, marginTop: 14, letterSpacing: "-.015em" }}><span style={{ color: GOLD }}>2022</span> Perodua Ativa 1.0 AV</div>
            <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
              {["Auto", "Petrol", "21,000 km"].map((c) => <span key={c} style={{ ...pill, fontSize: 11.5, padding: "6px 13px", border: "1px solid rgba(255,255,255,.16)", background: "rgba(255,255,255,.06)" }}>{c}</span>)}
            </div>
            <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: ".18em", color: "rgba(255,255,255,.45)", marginTop: 20 }}>BERMULA DARI</div>
            <div style={{ fontSize: 30, fontWeight: 800, marginTop: 2 }}>RM 63,900</div>
            <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
              <span style={{ ...pill, fontSize: 13, padding: "11px 24px", background: "rgba(180,83,26,.22)", border: "1px solid rgba(214,122,54,.55)" }}>Tanya Sekarang <ArrowRight size={14} /></span>
              <span style={{ ...pill, fontSize: 13, padding: "11px 22px", background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.18)" }}>Lihat Butiran</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 22, padding: "7px 7px 7px 20px", borderRadius: 14, border: "1px solid rgba(255,255,255,.14)", background: "rgba(255,255,255,.04)", maxWidth: 440 }}>
              <span style={{ fontSize: 13, color: "rgba(255,255,255,.4)" }}>Cari ikut jenama, model atau kata kunci…</span>
              <span style={{ width: 36, height: 36, borderRadius: 10, background: PRICE, display: "flex", alignItems: "center", justifyContent: "center" }}><Search size={15} /></span>
            </div>
          </div>
          <div style={{ alignSelf: "center", borderRadius: 18, overflow: "hidden", border: "1px solid rgba(255,255,255,.16)", boxShadow: "0 30px 60px -20px rgba(0,0,0,.8)" }}>
            <Photo car="ativa" height={320} width="92%" />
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
        <span style={{ fontSize: 11.5, opacity: 0.75 }}>Powered by DrevoOS</span>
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
