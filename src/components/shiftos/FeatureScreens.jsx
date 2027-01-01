import { Check, Sparkles, ShieldCheck, FileText, Search, Bell } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Frame, Pill } from "./PainPreviews";
import StorefrontScreen from "./StorefrontScreen";
import SocialScreen from "./SocialScreen";

// ─── Feature screens ──────────────────────────────────────────────────────────
// One coded screen per feature section on /shiftos (keys in shiftos.features.items).
// Each mirrors a real surface in the app; all figures are sample data.
//   inventory   StockTab list          crm        Leads pipeline (leadsHelpers stages)
//   fi          HP Board bank table    postsale   PostSaleChecklist (dates, fees)
//   documents   DocumentsTab           ai         switched off (aiFeatureFlag): says so
//   team        TeamScoreboard + the daily team alert
//   market      MarketDemandTab (JPJ new registrations vs stock held)
//   ownerpnl    OwnerMoney             storefront StorefrontScreen.jsx (desktop site)
//   security    role permissions (lib/permissions.js defaults)

const INK = "#111827", MUTED = "#6b7280", LINE = "#eef0f3", RED = "#dc2626", SOFT = "#f4f5f7";
const num = { fontVariantNumeric: "tabular-nums" };
const micro = { fontSize: 10, fontWeight: 600, letterSpacing: ".06em", textTransform: "uppercase", color: MUTED };
const ell = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 };
const rowLine = (i) => ({ borderTop: i ? `1px solid ${LINE}` : "none" });

const CARS = {
  myvi:  { src: "/home/hatchback.webp", w: 351, h: 200 },
  bezza: { src: "/home/sedan.webp",     w: 360, h: 172 },
  ativa: { src: "/home/suv.webp",       w: 360, h: 175 },
  alza:  { src: "/home/mpv.webp",       w: 360, h: 177 },
};
function CarPic({ car, width = 74 }) {
  const c = CARS[car];
  return (
    <img src={c.src} alt="" width={c.w} height={c.h} loading="lazy"
      style={{ width, height: "auto", flexShrink: 0, display: "block" }} />
  );
}

function InventoryScreen() {
  const rows = [
    ["myvi",  "Perodua Myvi 1.5 AV 2021",  "RM 46,800",  "9d on lot",  "B5 passed"],
    ["bezza", "Perodua Bezza 1.3 AV 2020", "RM 36,500",  "24d on lot", "B5 passed"],
    ["ativa", "Perodua Ativa 1.0 AV 2022", "RM 63,900",  "12d on lot", "Loan to settle"],
    ["alza",  "Perodua Alza 1.5 AV 2019",  "RM 48,200",  "68d on lot", "B5 due", true],
  ];
  return (
    <Frame title="Inventory" meta="64 cars">
      <div style={{ margin: "10px 14px", padding: "7px 10px", borderRadius: 10, background: SOFT, fontSize: 11.5, color: MUTED, display: "flex", alignItems: "center", gap: 7 }}>
        <Search size={12} /> Search plate, model or VIN
      </div>
      {rows.map(([car, name, price, days, chip, aged]) => (
        <div key={name} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderTop: `1px solid ${LINE}` }}>
          <CarPic car={car} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: INK, ...ell }}>{name}</div>
            <div style={{ ...num, fontSize: 11.5, marginTop: 2, color: MUTED }}>{price} · <span style={{ color: aged ? RED : MUTED, fontWeight: aged ? 700 : 400 }}>{days}</span></div>
          </div>
          <span className="pp-sm-hide"><Pill tone={aged ? "red" : "neutral"}>{chip}</Pill></span>
        </div>
      ))}
    </Frame>
  );
}

function CrmScreen() {
  const cols = [
    ["New", 9, [["Nurul A.", "Proton X50", "Marketplace"], ["Danial", "Myvi 1.5", "WhatsApp"]]],
    ["Contacted", 14, [["Kumar S.", "Bezza 1.3", "Walk-in"], ["Siew Lan", "Ativa 1.0", "Referral"]]],
    ["Viewing Booked", 6, [["Hafiz R.", "City 1.5 V", "Sat 11:00"]]],
  ];
  return (
    <Frame title="Leads / CRM" meta="38 open">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 8, padding: 10, background: SOFT }}>
        {cols.map(([stage, n, leads]) => (
          <div key={stage} style={{ minWidth: 0 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 4, padding: "2px 2px 8px", fontSize: 11, fontWeight: 700, color: INK }}>
              <span style={ell}>{stage}</span><span style={{ ...num, color: MUTED }}>{n}</span>
            </div>
            {leads.map(([name, car, from]) => (
              <div key={name} style={{ background: "#fff", borderRadius: 10, padding: "9px 10px", marginBottom: 8, boxShadow: "0 1px 3px rgba(15,23,42,0.08)" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: INK, ...ell }}>{name}</div>
                <div style={{ fontSize: 11, color: MUTED, marginTop: 2, ...ell }}>{car}</div>
                <div style={{ fontSize: 10.5, color: "#374151", marginTop: 6, ...ell }}>{from}</div>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div style={{ padding: "10px 14px", fontSize: 11.5, color: RED, fontWeight: 700 }}>2 leads with no reply in 5 days or more</div>
    </Frame>
  );
}

function FiScreen() {
  const banks = [
    ["Maybank", 25, "84%", "2.1", "-"],
    ["Public Bank", 18, "78%", "2.8", "Income"],
    ["RHB", 14, "71%", "3.4", "CCRIS"],
    ["CIMB", 11, "63%", "4.0", "DSR"],
  ];
  const cols = { display: "grid", gridTemplateColumns: "minmax(0,1.5fr) 0.6fr 0.9fr 0.6fr 1fr", gap: 8, padding: "10px 14px", alignItems: "center" };
  return (
    <Frame title="HP Board · Banks" meta="Last 90 days">
      <div style={{ ...cols, ...micro, fontSize: 9 }}>
        <span>Bank</span><span>Sent</span><span>Approved</span><span>Days</span><span>Top reject</span>
      </div>
      {banks.map(([b, sent, ok, days, why]) => (
        <div key={b} style={{ ...cols, borderTop: `1px solid ${LINE}`, fontSize: 12, color: INK }}>
          <span style={{ fontWeight: 600, ...ell }}>{b}</span>
          <span style={num}>{sent}</span>
          <span style={{ ...num, fontWeight: 700 }}>{ok}</span>
          <span style={num}>{days}</span>
          <span style={{ color: MUTED, ...ell }}>{why}</span>
        </div>
      ))}
    </Frame>
  );
}

function PostSaleScreen() {
  const rows = [
    ["Settle outstanding loan", "Siti", "02 Dec", "", true],
    ["Puspakom B5 inspection", "Aiman", "05 Dec", "RM30", true],
    ["JPJ ownership transfer", "Aiman", "09 Dec", "RM100", false, true],
    ["Road tax renewal", "Siti", "11 Dec", "", false],
    ["Vehicle handover", "Aiman", "12 Dec", "", false],
  ];
  return (
    <Frame title="Handover · Mei Ling T." meta="Toyota Vios 2020">
      {rows.map(([step, who, due, fee, done, now], i) => (
        <div key={step} style={{ display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", ...rowLine(i) }}>
          <span style={{ width: 17, height: 17, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", background: done ? INK : "#fff", border: done ? "none" : `1.5px solid ${now ? RED : "#d1d5db"}` }}>
            {done && <Check size={10} color="#fff" strokeWidth={3} />}
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 12.5, fontWeight: now ? 700 : 500, color: done ? MUTED : INK, ...ell }}>{step}</div>
            <div style={{ fontSize: 11, color: now ? RED : MUTED, marginTop: 2 }}>{who} · {done ? "done" : `due ${due}`}</div>
          </div>
          {fee && <span style={{ ...num, fontSize: 11.5, fontWeight: 600, color: INK }}>{fee}</span>}
        </div>
      ))}
    </Frame>
  );
}

function DocumentsScreen() {
  const line = (w) => <span style={{ display: "block", height: 6, width: w, borderRadius: 99, background: "#e5e7eb", marginTop: 7 }} />;
  return (
    <Frame title="Documents" meta="Draft">
      <div style={{ padding: 14, background: SOFT }}>
        <div style={{ background: "#fff", borderRadius: 10, padding: "16px 18px", boxShadow: "0 1px 3px rgba(15,23,42,0.08)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 800, color: INK }}>
            <FileText size={15} color={RED} /> Sales Agreement
          </div>
          {[["Buyer", "Hafiz R."], ["Car", "Honda City 1.5 V 2019"], ["Price", "RM 72,800"], ["Deposit", "RM 2,000"]].map(([l, v]) => (
            <div key={l} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 12, padding: "8px 0", borderBottom: `1px solid ${LINE}` }}>
              <span style={{ color: MUTED }}>{l}</span><span style={{ ...num, color: INK, fontWeight: 600, ...ell }}>{v}</span>
            </div>
          ))}
          {line("100%")}{line("92%")}{line("64%")}
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <span style={{ flex: 1, textAlign: "center", padding: "9px 0", borderRadius: 99, background: RED, color: "#fff", fontSize: 12, fontWeight: 700 }}>Issue</span>
          <span style={{ flex: 1, textAlign: "center", padding: "9px 0", borderRadius: 99, background: "#fff", color: INK, fontSize: 12, fontWeight: 700 }}>Email to buyer</span>
        </div>
      </div>
    </Frame>
  );
}

function AiScreen() {
  const { t } = useTranslation();
  return (
    <Frame title="AI Advisor" meta={t("shiftos.features.soon")}>
      <div style={{ padding: "34px 18px", textAlign: "center" }}>
        <Sparkles size={26} color={RED} />
        <div style={{ fontSize: 15, fontWeight: 800, color: INK, marginTop: 10 }}>{t("shiftos.features.soon")}</div>
        <div style={{ fontSize: 12, color: MUTED, marginTop: 6 }}>{t("shiftos.features.aiNote")}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 18 }}>
          {["What did my team do yesterday?", "Which cars should I reprice?", "Why are leads not converting?"].map((q) => (
            <span key={q} style={{ padding: "9px 14px", borderRadius: 99, background: SOFT, fontSize: 12, color: "#374151" }}>{q}</span>
          ))}
        </div>
      </div>
    </Frame>
  );
}

function OwnerScreen() {
  const bars = [30, 44, 26, 52, 38, 61, 48, 70, 40, 66, 58, 82, 54, 90];
  return (
    <Frame title="Overview · Money" meta="This month">
      <div style={{ padding: 12, background: SOFT }}>
        <div style={{ display: "inline-flex", gap: 2, background: "#fff", borderRadius: 99, padding: 3, marginBottom: 10 }}>
          {["Week", "Month", "Year"].map((p) => (
            <span key={p} style={{ padding: "4px 12px", borderRadius: 99, fontSize: 11, fontWeight: 700, background: p === "Month" ? INK : "transparent", color: p === "Month" ? "#fff" : MUTED }}>{p}</span>
          ))}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 8 }}>
          {[["Sold", "17", "+3"], ["Gross", "RM 142,860", "+12.8%"], ["Money tied up", "RM 2.41M", "64 cars"]].map(([l, v, s]) => (
            <div key={l} style={{ background: "#fff", borderRadius: 12, padding: "10px 10px" }}>
              <div style={{ ...micro, fontSize: 9, ...ell }}>{l}</div>
              <div style={{ ...num, fontSize: 15, fontWeight: 800, color: INK, marginTop: 4, ...ell }}>{v}</div>
              <div style={{ ...num, fontSize: 10.5, color: MUTED, marginTop: 2 }}>{s}</div>
            </div>
          ))}
        </div>
        <div style={{ background: "#fff", borderRadius: 12, padding: 12, marginTop: 8 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: INK, marginBottom: 10 }}>Revenue, last 30 days</div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 5, height: 84 }}>
            {bars.map((h, i) => <span key={i} style={{ flex: 1, height: `${h}%`, borderRadius: 4, background: i === bars.length - 1 ? RED : "#d1d5db" }} />)}
          </div>
        </div>
      </div>
    </Frame>
  );
}

const STATUS = { Active: ["#047857", "#ecfdf5"], Quiet: ["#b45309", "#fffbeb"], New: ["#4b5563", "#f3f4f6"] };
const TEAM_GRID = "minmax(0,1fr) 62px 62px 88px";

function TeamScreen() {
  const rows = [
    ["Aiman", "Active", "6 of 18", "12 min", "RM 14,200", null],
    ["Farah", "Active", "4 of 15", "25 min", "RM 9,800", "RM 600 commission to approve"],
    ["Hafiz", "Quiet", "1 of 11", "3h 10m", "RM 2,300", "No activity for 5 days · 4 leads with no follow-up"],
    ["Daniel", "New", "—", "—", "—", null],
  ];
  const right = { textAlign: "right", whiteSpace: "nowrap" };
  return (
    <Frame title="Team · Salesmen" meta="Last 30 days">
      <div className="pp-stock" style={{ display: "grid", gridTemplateColumns: TEAM_GRID, gap: 10, margin: "8px 8px 0", padding: "7px 8px", borderRadius: 9, background: SOFT, ...micro }}>
        <span>Salesman</span><span style={right}>Won</span><span style={right}>Reply</span><span className="pp-sm-hide" style={right}>Profit</span>
      </div>
      {rows.map(([name, status, won, reply, profit, note], i) => (
        <div key={name} className="pp-stock" style={{ display: "grid", gridTemplateColumns: TEAM_GRID, gap: 10, alignItems: "center", margin: "0 8px", padding: "11px 8px", ...rowLine(i) }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
            <span style={{ width: 30, height: 30, borderRadius: "50%", background: SOFT, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color: "#374151", flexShrink: 0 }}>{name[0]}</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: INK }}>{name}</span>
                <span style={{ fontSize: 9.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em", borderRadius: 99, padding: "2px 7px", color: STATUS[status][0], background: STATUS[status][1] }}>{status}</span>
              </div>
              {note && <div style={{ fontSize: 11, color: MUTED, marginTop: 2 }}>{note}</div>}
            </div>
          </div>
          <span style={{ ...num, ...right, fontSize: 12.5, fontWeight: 700, color: INK }}>{won}</span>
          <span style={{ ...num, ...right, fontSize: 12.5, fontWeight: 700, color: status === "Quiet" ? RED : INK }}>{reply}</span>
          <span className="pp-sm-hide" style={{ ...num, ...right, fontSize: 12.5, fontWeight: 700, color: INK }}>{profit}</span>
        </div>
      ))}
      <div style={{ margin: "4px 14px 12px", padding: "10px 12px", borderRadius: 12, background: "#fef2f2", border: "1px solid #fecaca", display: "flex", gap: 9, alignItems: "flex-start" }}>
        <Bell size={14} color={RED} style={{ flexShrink: 0, marginTop: 2 }} />
        <div style={{ fontSize: 12, color: INK }}>
          <div style={{ fontWeight: 700 }}>Your team: 1 thing needs attention</div>
          <div style={{ color: "#4b5563", marginTop: 1 }}>Hafiz: 4 leads with no follow-up</div>
        </div>
      </div>
    </Frame>
  );
}

// JPJ new registrations, 13 months to Nov 2026 (data.gov.my). "held" is sample stock.
const MARKET = [
  ["Axia",  "Perodua", 3, [7558,7218,6581,5306,5774,7294,5985,5970,7154,8081,7678,8035,8830]],
  ["Bezza", "Perodua", 6, [9073,9213,8431,7031,7493,9431,7079,7998,9821,8413,7779,7714,8574]],
  ["Myvi",  "Perodua", 9, [5795,8238,4819,4317,4514,5828,4416,5218,5472,4878,4143,4229,3944]],
  ["Ativa", "Perodua", 0, [4606,6662,1012,1352,1920,2230,1762,1834,1959,2288,2687,3645,3553]],
  ["Alza",  "Perodua", 4, [4343,1783,3012,3205,2474,4115,2871,3827,4233,3483,3358,2895,2439]],
];
const MARKET_GRID = "minmax(0,1fr) 62px 62px 84px";

function Spark({ series }) {
  const max = Math.max(...series), min = Math.min(...series);
  const points = series.map((v, i) => `${(i / (series.length - 1)) * 76 + 2},${22 - ((v - min) / (max - min || 1)) * 18}`).join(" ");
  const up = series[series.length - 1] >= series[series.length - 2];
  return <svg width="80" height="24" viewBox="0 0 80 24" aria-hidden="true"><polyline points={points} fill="none" stroke={up ? "#059669" : RED} strokeWidth="1.6" /></svg>;
}

function MarketScreen() {
  const { t } = useTranslation();
  const right = { textAlign: "right", whiteSpace: "nowrap" };
  return (
    <Frame title="Market demand" meta="Nov 2026" note={t("shiftos.features.marketNote")}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 8, padding: "10px 14px" }}>
        {[["Registered", "71,649"], ["On last month", "-4.6%"], ["EV share", "5.3%"]].map(([label, value]) => (
          <div key={label} style={{ border: `1px solid ${LINE}`, borderRadius: 10, padding: "8px 10px", minWidth: 0 }}>
            <div style={{ ...micro, fontSize: 9, ...ell }}>{label}</div>
            <div style={{ ...num, fontSize: 17, fontWeight: 800, color: INK, marginTop: 2 }}>{value}</div>
          </div>
        ))}
      </div>
      <div className="pp-stock" style={{ display: "grid", gridTemplateColumns: MARKET_GRID, gap: 10, padding: "7px 14px", borderTop: `1px solid ${LINE}`, ...micro }}>
        <span>Model</span><span style={right}>Nov</span><span style={right}>Month</span><span className="pp-sm-hide" style={right}>13 months</span>
      </div>
      {MARKET.map(([model, maker, held, series]) => {
        const last = series[series.length - 1];
        const change = ((last - series[series.length - 2]) / series[series.length - 2]) * 100;
        return (
          <div key={model} className="pp-stock" style={{ display: "grid", gridTemplateColumns: MARKET_GRID, gap: 10, alignItems: "center", padding: "8px 14px", borderTop: `1px solid ${LINE}` }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: INK }}>
                {model}
                <span style={{ marginLeft: 7, fontSize: 10, fontWeight: 700, borderRadius: 5, padding: "1px 6px", whiteSpace: "nowrap", color: held ? "#1d4ed8" : "#b45309", background: held ? "#eff6ff" : "#fffbeb" }}>{held ? `you hold ${held}` : "none in stock"}</span>
              </div>
              <div style={{ fontSize: 11, color: MUTED }}>{maker}</div>
            </div>
            <span style={{ ...num, ...right, fontSize: 12.5, fontWeight: 700, color: INK }}>{last.toLocaleString("en-MY")}</span>
            <span style={{ ...num, ...right, fontSize: 12, fontWeight: 700, color: change >= 0 ? "#059669" : RED }}>{change >= 0 ? "+" : ""}{change.toFixed(1)}%</span>
            <span className="pp-sm-hide" style={{ display: "flex", justifyContent: "flex-end" }}><Spark series={series} /></span>
          </div>
        );
      })}
    </Frame>
  );
}

function SecurityScreen() {
  const roles = [
    ["Manager", [["View buy price", true], ["View gross profit", true], ["Export reports", true]]],
    ["Admin", [["View buy price", false], ["View gross profit", false], ["Export reports", true]]],
    ["Salesman", [["View own commission", true], ["View all team leads", false]]],
  ];
  return (
    <Frame title="Team · Permissions" meta="Owner only">
      {roles.map(([role, perms], i) => (
        <div key={role} style={{ padding: "11px 14px", ...rowLine(i) }}>
          <div style={{ ...micro, marginBottom: 4 }}>{role}</div>
          {perms.map(([label, on]) => (
            <div key={label} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 0", fontSize: 12, color: INK }}>
              <span>{label}</span>
              <span aria-hidden="true" style={{ width: 30, height: 17, borderRadius: 99, background: on ? RED : "#d1d5db", position: "relative", flexShrink: 0 }}>
                <span style={{ position: "absolute", top: 2, left: on ? 15 : 2, width: 13, height: 13, borderRadius: "50%", background: "#fff" }} />
              </span>
            </div>
          ))}
        </div>
      ))}
      <div style={{ padding: "11px 14px", borderTop: `1px solid ${LINE}`, display: "flex", alignItems: "center", gap: 8, fontSize: 12, fontWeight: 700, color: INK }}>
        <ShieldCheck size={14} color={RED} /> Two-factor sign-in on
      </div>
    </Frame>
  );
}

export const FEATURE_SCREENS = {
  inventory: InventoryScreen,
  crm: CrmScreen,
  team: TeamScreen,
  market: MarketScreen,
  fi: FiScreen,
  postsale: PostSaleScreen,
  documents: DocumentsScreen,
  ai: AiScreen,
  ownerpnl: OwnerScreen,
  storefront: StorefrontScreen,
  social: SocialScreen,
  security: SecurityScreen,
};
