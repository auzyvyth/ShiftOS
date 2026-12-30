// AD-COST: Analytics > Ad cost. The seller makes one link per paid ad, types what they have
// spent, and sees what each WhatsApp tap cost. Shown by ./AnalyticsTab.jsx.
// Data: hooks/useSellerAds.js (table seller_ads, function get_my_ad_stats).
// Links and maths: utils/adLink.js.
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { premiumDark as PD, panelType as T } from "../../theme/tokens";
import { adLink, costPerTap, parseSpend } from "../../utils/adLink";
import { SITE_URL } from "../../config/site";

const CARD = { background: PD.card, borderRadius: PD.radius.card, padding: 16 };
const EYEBROW = { fontSize: T.size.xs, fontWeight: T.weight.semibold, color: PD.textMuted, textTransform: "uppercase", letterSpacing: T.track.label };
const NUM = { fontVariantNumeric: "tabular-nums" };
const MUTED = { margin: 0, fontSize: T.size.sm, color: PD.textMuted, lineHeight: 1.5 };
// 16px so an iPhone does not zoom into the field.
const INPUT = { width: "100%", minWidth: 0, minHeight: 44, boxSizing: "border-box", padding: "10px 12px", borderRadius: 10, border: "none", background: PD.raised, color: PD.text, fontSize: 16, fontFamily: "inherit" };
const BUTTON = { minHeight: 40, padding: "0 14px", borderRadius: PD.radius.pill, border: "none", background: PD.raised, color: PD.text, fontSize: T.size.sm, fontWeight: T.weight.semibold, fontFamily: "inherit", cursor: "pointer" };
// The red key: no background here, or it paints over .lk-red (pages/salesmanLite/keys.css).
const RED = { ...BUTTON, background: undefined, color: undefined };

const money = (n) => `RM ${Number(n).toLocaleString("en-MY", { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2 })}`;

function AddForm({ onAdd, onClose }) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [platform, setPlatform] = useState("meta");
  const [spend, setSpend] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    const amount = parseSpend(spend);
    if (!name.trim() || busy) return;
    if (amount === null) { setProblem(t("salesmanPremium.adCost.badSpend")); return; }
    setBusy(true);
    const ok = await onAdd({ name: name.trim().slice(0, 80), platform, spend: amount });
    setBusy(false);
    if (ok) onClose(); else setProblem(t("salesmanPremium.adCost.saveError"));
  };

  return (
    <form onSubmit={submit} style={{ ...CARD, display: "flex", flexDirection: "column", gap: 12 }}>
      <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span style={EYEBROW}>{t("salesmanPremium.adCost.name")}</span>
        <input style={INPUT} value={name} maxLength={80} autoFocus onChange={(e) => setName(e.target.value)} placeholder={t("salesmanPremium.adCost.namePlaceholder")} />
      </label>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span style={EYEBROW}>{t("salesmanPremium.adCost.where")}</span>
        <div style={{ display: "flex", gap: 8 }}>
          {[["meta", "Facebook / Instagram"], ["google", "Google"]].map(([key, label]) => (
            <button key={key} type="button" aria-pressed={platform === key} onClick={() => setPlatform(key)}
              style={{ ...BUTTON, flex: 1, background: platform === key ? PD.hover : PD.raised, color: platform === key ? PD.text : PD.textMuted }}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span style={EYEBROW}>{t("salesmanPremium.adCost.spend")}</span>
        <input style={INPUT} value={spend} inputMode="decimal" onChange={(e) => setSpend(e.target.value)} placeholder="0" />
      </label>
      {problem && <p role="alert" style={{ ...MUTED, color: PD.accentText }}>{problem}</p>}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" className="lk-red" disabled={busy || !name.trim()}
          style={{ ...RED, flex: 1, opacity: busy || !name.trim() ? 0.6 : 1 }}>
          {t("salesmanPremium.adCost.save")}
        </button>
        <button type="button" onClick={onClose} style={BUTTON}>{t("salesmanPremium.adCost.cancel")}</button>
      </div>
    </form>
  );
}

function AdRow({ ad, stats, slug, onSpend, onRemove }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [removing, setRemoving] = useState(false);
  const [problem, setProblem] = useState("");
  const link = adLink(SITE_URL, slug, ad.platform, ad.code);
  const visitors = stats?.visitors || 0;
  const tappers = stats?.tappers || 0;
  const spend = Number(ad.spend_rm) || 0;
  const per = costPerTap(spend, tappers);

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { setProblem(link); } // clipboard blocked: show the link so it can be copied by hand
  };
  const saveSpend = async (e) => {
    e.preventDefault();
    const amount = parseSpend(value);
    if (amount === null) { setProblem(t("salesmanPremium.adCost.badSpend")); return; }
    if (await onSpend(ad.id, amount)) { setEditing(false); setProblem(""); }
    else setProblem(t("salesmanPremium.adCost.saveError"));
  };
  const remove = async () => {
    if (!removing) { setRemoving(true); setTimeout(() => setRemoving(false), 4000); return; }
    if (!(await onRemove(ad.id))) setProblem(t("salesmanPremium.adCost.saveError"));
  };

  return (
    <div style={CARD}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: T.size.base, fontWeight: T.weight.semibold, color: PD.text, overflowWrap: "anywhere" }}>{ad.name}</p>
          <p style={{ ...MUTED, ...NUM, marginTop: 2 }}>
            {ad.platform === "google" ? "Google" : "Facebook / Instagram"} · {t("salesmanPremium.adCost.spent", { amount: money(spend) })}
          </p>
          <p style={{ ...MUTED, ...NUM }}>{t("salesmanPremium.adCost.counts", { visitors, taps: tappers })}</p>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          {per !== null ? (
            <>
              <p style={{ ...NUM, margin: 0, fontSize: T.size.lg, fontWeight: T.weight.bold, color: PD.text }}>{money(per.toFixed(2))}</p>
              <p style={MUTED}>{t("salesmanPremium.adCost.perTap")}</p>
            </>
          ) : (
            <p style={MUTED}>{t(tappers > 0 ? "salesmanPremium.adCost.noSpend" : "salesmanPremium.adCost.noTaps")}</p>
          )}
        </div>
      </div>

      {editing ? (
        <form onSubmit={saveSpend} style={{ display: "flex", gap: 8, marginTop: 12 }}>
          <input style={INPUT} value={value} inputMode="decimal" autoFocus aria-label={t("salesmanPremium.adCost.spend")} onChange={(e) => setValue(e.target.value)} />
          <button type="submit" style={BUTTON}>{t("salesmanPremium.adCost.save")}</button>
          <button type="button" style={BUTTON} onClick={() => { setEditing(false); setProblem(""); }}>{t("salesmanPremium.adCost.cancel")}</button>
        </form>
      ) : (
        <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          <button type="button" className="lk-red" onClick={copy} style={RED}>
            {t(copied ? "salesmanPremium.adCost.copied" : "salesmanPremium.adCost.copy")}
          </button>
          <button type="button" style={BUTTON} onClick={() => { setValue(spend ? String(spend) : ""); setEditing(true); }}>
            {t("salesmanPremium.adCost.editSpend")}
          </button>
          <button type="button" style={{ ...BUTTON, marginLeft: "auto", background: "transparent", color: removing ? PD.accentText : PD.textMuted }} onClick={remove}>
            {t(removing ? "salesmanPremium.adCost.removeConfirm" : "salesmanPremium.adCost.remove")}
          </button>
        </div>
      )}
      {problem && <p role="alert" style={{ ...MUTED, marginTop: 8, color: PD.accentText, overflowWrap: "anywhere" }}>{problem}</p>}
    </div>
  );
}

export default function AdCostTab({ data, slug, isMobile }) {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  const { ads, stats, error, add, setSpend, remove, reload } = data;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: isMobile ? "100%" : 560 }}>
      <div style={CARD}>
        <p style={{ ...EYEBROW, margin: "0 0 8px" }}>{t("salesmanPremium.adCost.title")}</p>
        <p style={{ margin: 0, fontSize: T.size.base, color: PD.textSec, lineHeight: 1.6 }}>{t("salesmanPremium.adCost.intro")}</p>
        <p style={{ ...MUTED, marginTop: 8 }}>{t("salesmanPremium.adCost.hint")}</p>
        {!adding && (
          <button type="button" className="lk-red" onClick={() => setAdding(true)} style={{ ...RED, marginTop: 12 }}>
            {t("salesmanPremium.adCost.add")}
          </button>
        )}
      </div>

      {adding && <AddForm onAdd={add} onClose={() => setAdding(false)} />}

      {error && (
        <div style={{ ...CARD, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          <p role="alert" style={MUTED}>{t("salesmanPremium.adCost.loadError")}</p>
          <button type="button" style={BUTTON} onClick={reload}>{t("sectionError.retry")}</button>
        </div>
      )}

      {ads.map((ad) => (
        <AdRow key={ad.id} ad={ad} stats={stats[ad.code]} slug={slug} onSpend={setSpend} onRemove={remove} />
      ))}

      {!error && ads.length === 0 && !adding && <p style={{ ...MUTED, padding: "0 4px" }}>{t("salesmanPremium.adCost.empty")}</p>}
      {ads.length > 0 && <p style={{ ...MUTED, padding: "0 4px" }}>{t("salesmanPremium.adCost.note")}</p>}
    </div>
  );
}
