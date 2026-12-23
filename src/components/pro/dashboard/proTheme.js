// PRO-DASH: colours of the Seller Pro dashboard (owner, 2026-12-23: follow his warm, dark
// reference 1-to-1, including its shading and round buttons). Only used by the files in this
// folder and pages/salesmanPremium/ProDashboardTab.jsx; the rest of Premium keeps premiumDark.
export const W = {
  panel: 'linear-gradient(135deg,#1b130f 0%,#120d0b 100%)',
  side: 'linear-gradient(180deg,#965228 0%,#5c3019 30%,#1e140f 58%,#110c0a 100%)',
  live: 'linear-gradient(135deg,#c47030 0%,#8c4a20 45%,#1a100b 100%)',
  tip: '#2a1d16',
  panelSolid: '#17100d', // the menu; same as --sp-card in theme/proSkin.css
  text: '#f4f1ee',
  sec: '#beb4ac',
  muted: '#8f847c',
  line: 'rgba(255,255,255,0.08)',
  soft: 'rgba(255,255,255,0.08)',
  orange: '#ea792d',
  green: '#4ade80',
  red: '#f87171',
  radius: 22,
};

export const panel = { background: W.panel, borderRadius: W.radius, padding: 18, minWidth: 0, color: W.text };
export const title = { margin: 0, fontSize: 17, fontWeight: 500, color: W.text, display: 'flex', alignItems: 'center', gap: 8 };
export const figure = { fontSize: 24, fontWeight: 500, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' };
export const chip = {
  height: 34, padding: '0 12px', borderRadius: 12, border: `1px solid ${W.line}`, background: W.soft,
  color: W.text, fontSize: 12.5, fontWeight: 500, fontFamily: 'inherit', cursor: 'pointer',
};
