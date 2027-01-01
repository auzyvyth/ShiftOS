// Sample screen for "Social Media Connections" on the Drevo DMS page (/dms, pages/ShiftOSPage.jsx,
// listed in FEATURE_SCREENS). A drawing only: it reads and writes nothing. Dealers cannot connect
// accounts yet (the copy beside it says "Coming soon"); sellers' posting lives in components/autopost/.
import { Frame } from "./PainPreviews";

const INK = "#111827", MUTED = "#6b7280", LINE = "#eef0f3", RED = "#dc2626";
const ell = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 };

const ACCOUNTS = [["Facebook Page", "Your showroom page"], ["Instagram", "Business account"], ["TikTok", "You approve each post"]];

export default function SocialScreen() {
  return (
    <Frame title="Social media" meta="Coming soon">
      {ACCOUNTS.map(([name, note], i) => (
        <div key={name} style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 14px", borderTop: i ? `1px solid ${LINE}` : "none" }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: INK, ...ell }}>{name}</div>
            <div style={{ fontSize: 11, color: MUTED, marginTop: 2, ...ell }}>{note}</div>
          </div>
          <span style={{ fontSize: 11.5, fontWeight: 700, color: RED, border: `1px solid ${RED}`, borderRadius: 99, padding: "4px 12px", whiteSpace: "nowrap" }}>Connect</span>
        </div>
      ))}
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 14px", borderTop: `1px solid ${LINE}` }}>
        <img src="/home/hatchback.webp" alt="" width={351} height={200} loading="lazy" style={{ width: 74, height: "auto", flexShrink: 0, display: "block" }} />
        <div style={{ minWidth: 0, flex: 1, fontSize: 12.5, fontWeight: 700, color: INK, ...ell }}>Perodua Myvi 1.5 AV 2021</div>
        <span style={{ fontSize: 11.5, fontWeight: 700, color: "#fff", background: RED, borderRadius: 99, padding: "6px 14px", whiteSpace: "nowrap" }}>Post car</span>
      </div>
    </Frame>
  );
}
