// The concierge's look: the Premium renewal pop-up's (components/premium/RenewSheet.jsx), full screen
// and DARK ONLY (owner, 2027-01-01, approved mockup). Used by Concierge.jsx and ConciergePosters.jsx.
export const CONCIERGE_CSS = `
.cg{position:fixed;inset:0;z-index:1000;color:#f4f5f8;font-family:var(--xd-font-body,Outfit,system-ui,sans-serif);
  background:radial-gradient(420px 220px at 50% -40px,rgba(225,29,42,.20),rgba(225,29,42,0) 70%),linear-gradient(#121419,#0c0d11)}
.cg *{box-sizing:border-box}
.cg button{font-family:inherit}
.cg-col{max-width:480px;height:100%;margin:0 auto;display:flex;flex-direction:column}
.cg-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:calc(26px + env(safe-area-inset-top)) 20px 12px}
.cg-brand{display:flex;align-items:center;gap:8px;font-size:10.5px;letter-spacing:.22em;font-weight:700;color:#a3a9b5}
.cg-gem{width:18px;height:18px;border-radius:6px;background:linear-gradient(135deg,#ff3b47,#9f1019);box-shadow:0 0 14px rgba(225,29,42,.55);display:grid;place-items:center;color:#fff}
.cg-count{margin-left:auto;font-family:'Bebas Neue',Outfit,sans-serif;font-size:15px;letter-spacing:.08em;color:#fff;background:rgba(225,29,42,.16);padding:3px 10px 1px;border-radius:999px;box-shadow:inset 0 0 0 1px rgba(225,29,42,.45)}
.cg-title{font-size:25px;font-weight:700;margin:12px 0 6px;line-height:1.18;letter-spacing:-.02em}
.cg-body{font-size:13.5px;color:#a3a9b5;line-height:1.55;margin:0;overflow-wrap:anywhere}
.cg-label{margin-top:16px;font-size:10px;letter-spacing:.18em;font-weight:700;color:#ff6b6b;text-transform:uppercase}
.cg-list{margin-top:8px;display:flex;flex-direction:column;gap:7px}
.cg-row{display:flex;gap:12px;align-items:center;width:100%;border:0;border-radius:16px;padding:8px 12px;min-height:56px;color:inherit;text-align:left;cursor:pointer;
  background:linear-gradient(180deg,#171a21,#13161c);box-shadow:inset 0 1px 0 rgba(255,255,255,.04)}
.cg-row.hero{padding:13px 12px;background:linear-gradient(135deg,#221318,#15171d 60%);box-shadow:inset 0 0 0 1px rgba(225,29,42,.28)}
.cg-thumb{width:58px;height:40px;border-radius:11px;background:#1f222a;object-fit:cover;flex:none;display:grid;place-items:center;color:#ff6b6b}
.cg-txt{min-width:0;flex:1}
.cg-ft{display:block;font-size:14px;font-weight:600;line-height:1.3;overflow-wrap:anywhere}
.cg-fs{display:block;font-size:11.8px;color:#a3a9b5;margin-top:2px;line-height:1.4;overflow-wrap:anywhere}
.cg-tag{margin-left:auto;font-size:10px;letter-spacing:.1em;font-weight:700;color:#ff6b6b;flex:none}
.cg-open{padding:10px 12px 4px}
.cg-kv{display:flex;justify-content:space-between;gap:10px;padding:5px 0}
.cg-kv b{font-size:13px;font-weight:600;text-align:right;min-width:0}
.cg-btn{display:block;width:100%;min-height:44px;border:0;border-radius:999px;font-size:14px;font-weight:700;cursor:pointer;color:#fff;margin-top:10px;padding:0 16px}
.cg-red{background:linear-gradient(180deg,#f0303c,#c3121d);box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 10px 28px rgba(225,29,42,.38)}
.cg-ghosts{display:flex;justify-content:center;flex-wrap:wrap;gap:6px;margin-top:4px}
.cg-ghost{background:transparent;border:0;color:#a3a9b5;font-size:13.5px;font-weight:600;min-height:44px;padding:0 12px;cursor:pointer}
.cg-card{margin-top:14px;border-radius:18px;padding:13px 14px;display:flex;align-items:center;gap:12px;
  background:linear-gradient(135deg,rgba(225,29,42,.14),rgba(225,29,42,.03));box-shadow:inset 0 0 0 1px rgba(225,29,42,.32)}
.cg-big{display:block;font-family:'Bebas Neue',Outfit,sans-serif;font-size:32px;line-height:1;margin-top:3px;overflow-wrap:anywhere}
.cg-done{margin-top:8px;font-size:12.5px;color:#a3a9b5;display:flex;align-items:center;gap:8px}
.cg-done span{min-width:0;flex:1}
.cg-poster{margin-top:16px;display:flex;align-items:stretch;gap:14px;padding:12px;border-radius:18px;background:linear-gradient(180deg,#171a21,#13161c)}
.cg-frame{position:relative;width:120px;height:150px;flex:none;border:0;padding:0;border-radius:12px;overflow:hidden;background:#0a0c11;cursor:pointer}
.cg-frame img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;transition:opacity 260ms ease}
.cg-bars{display:flex;gap:3px;margin-top:2px}
.cg-bars i{width:6px;height:14px;border-radius:3px;background:#2a2d35}
.cg-bars i.on{background:linear-gradient(#ff4a55,#b4141f)}
.cg-foot{display:flex;align-items:center;justify-content:flex-end;gap:12px;padding:14px 18px calc(44px + env(safe-area-inset-bottom))}
.cg-foot .cg-btn{flex:1;margin:0;min-height:54px;font-size:15.5px}
.cg-x{width:58px;height:58px;flex:none;border:0;border-radius:999px;background:rgba(255,255,255,.08);color:#fff;display:grid;place-items:center;cursor:pointer}
@keyframes cg-in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
.cg-a{animation:cg-in .45s cubic-bezier(.22,.9,.24,1) .15s backwards}
.cg-b{animation:cg-in .45s cubic-bezier(.22,.9,.24,1) .35s backwards}
.cg-c{animation:cg-in .45s cubic-bezier(.22,.9,.24,1) .55s backwards}
@media (prefers-reduced-motion: reduce){.cg-a,.cg-b,.cg-c{animation:none}.cg-frame img{transition:none}}
`;
