import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { LEGAL_META } from "../legal/legalDocs";

// Public account + data deletion page (TODO.md READY-6).
// Google Play asks every app that lets people create an account for a WEB link
// where they can ask for deletion without opening or re-installing the app
// (Play Console Help 13327111). This is that link: /delete-account.
// Everything said here about what is kept and for how long must match the
// Privacy Policy's "Retention" section (src/legal/legalDocs.js). Change both
// together. Styling mirrors PrivacyPage so the legal pages read as one set.

const S = {
  page: { minHeight: "100vh", background: "#080C14", fontFamily: "var(--xd-font-body)", color: "#e8edf5" },
  header: { borderBottom: "1px solid rgba(255,255,255,0.07)", padding: "20px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, background: "#080C14", zIndex: 10 },
  brand: { display: "flex", alignItems: "center", gap: 10, textDecoration: "none" },
  back: { fontSize: 12, color: "rgba(255,255,255,0.6)", textDecoration: "none", letterSpacing: "0.05em" },
  wrap: { maxWidth: 740, margin: "0 auto", padding: "48px 24px 80px" },
  badge: { display: "inline-block", fontSize: 10, letterSpacing: 3, textTransform: "uppercase", color: "#dc2626", fontWeight: 600, marginBottom: 12 },
  title: { fontFamily: "'Bebas Neue', sans-serif", fontSize: 42, letterSpacing: 2, color: "#fff", marginBottom: 8 },
  meta: { fontSize: 12, color: "rgba(255,255,255,0.55)", marginBottom: 32, paddingBottom: 24, borderBottom: "1px solid rgba(255,255,255,0.07)" },
  section: { marginBottom: 36 },
  h: { fontFamily: "'Bebas Neue', sans-serif", fontSize: 15, letterSpacing: 3, color: "#dc2626", marginBottom: 10, paddingTop: 8 },
  p: { fontSize: 14, color: "rgba(232,237,245,0.78)", lineHeight: 1.8, marginBottom: 10 },
  li: { fontSize: 14, color: "rgba(232,237,245,0.78)", lineHeight: 1.8, marginBottom: 6 },
  box: { background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.2)", borderRadius: 10, padding: "16px 18px", marginBottom: 36 },
  mail: { color: "#fff", fontWeight: 600, textDecoration: "underline" },
  footer: { marginTop: 48, padding: "24px 0", borderTop: "1px solid rgba(255,255,255,0.07)", display: "flex", gap: 24, flexWrap: "wrap" },
  flink: { fontSize: 12, color: "rgba(255,255,255,0.6)", textDecoration: "none" },
  langRow: { display: "flex", gap: 8, marginBottom: 32 },
  langBtn: (on) => ({ fontSize: 12, fontWeight: 600, padding: "6px 14px", borderRadius: 999, cursor: "pointer", fontFamily: "inherit", border: `1px solid ${on ? "#dc2626" : "rgba(255,255,255,0.2)"}`, background: on ? "rgba(220,38,38,0.12)" : "transparent", color: on ? "#fff" : "rgba(255,255,255,0.7)" }),
};

const COPY = {
  en: {
    title: "Delete your account",
    intro: "This page explains how to delete your account on Drevo (drevo.my) and DrevoOS, the seller app, and what happens to your data. You can do it inside the app, or ask us by email without opening the app.",
    emailHead: "Ask us by email",
    emailBody: (mail) => <>Email <a href={`mailto:${mail}?subject=Delete%20my%20account`} style={S.mail}>{mail}</a> from the email address on your account, with the subject "Delete my account". Tell us which account it is if you have more than one. You don't need the app for this.</>,
    appHead: "Delete it yourself in the app",
    app: [
      "Buyers: open your Account page and tap \"Delete my account\" at the bottom.",
      "Salesmen (Lite and Premium): open Settings and choose Delete account.",
      "Dealer owners: open Settings in your dealer dashboard and choose Delete Account.",
      "Staff added by a dealer (managers, admins, accountants, linked salesmen): your dealer manages your account, so ask your dealer owner to remove you, or email us.",
    ],
    plansHead: "Paid plans",
    plans: "Deleting your account ends any paid plan on it.",
    dataHead: "What is deleted, and when",
    data: [
      "Your account and the personal data in it are kept for 30 days after you delete it, so you can change your mind or export your data. Sign in again within those 30 days to restore it.",
      "After 30 days it is deleted. Backups are cleared within 90 days after that.",
      "Enquiries and leads you sent to a seller stay with that seller for as long as they keep their own account.",
      "Payment records may be kept longer where tax law requires.",
    ],
    more: "Full details are in our",
    privacy: "Privacy Policy",
  },
  ms: {
    title: "Padam akaun anda",
    intro: "Halaman ini menerangkan cara memadam akaun anda di Drevo (drevo.my) dan DrevoOS, aplikasi untuk penjual, serta apa yang berlaku kepada data anda. Anda boleh memadamnya di dalam aplikasi, atau meminta kami melalui e-mel tanpa membuka aplikasi.",
    emailHead: "Minta melalui e-mel",
    emailBody: (mail) => <>E-mel <a href={`mailto:${mail}?subject=Padam%20akaun%20saya`} style={S.mail}>{mail}</a> daripada alamat e-mel akaun anda, dengan subjek "Padam akaun saya". Nyatakan akaun yang mana jika anda ada lebih daripada satu. Anda tidak perlu membuka aplikasi untuk ini.</>,
    appHead: "Padam sendiri di dalam aplikasi",
    app: [
      "Pembeli: buka halaman Akaun anda dan tekan \"Delete my account\" di bahagian bawah.",
      "Jurujual (Lite dan Premium): buka Tetapan dan pilih Padam akaun (atau Delete Account).",
      "Pemilik dealer: buka Tetapan dalam papan pemuka dealer anda dan pilih Delete Account.",
      "Staf yang ditambah oleh dealer (pengurus, admin, akauntan, jurujual yang dipautkan): akaun anda diurus oleh dealer, jadi minta pemilik dealer membuang anda, atau e-mel kami.",
    ],
    plansHead: "Pelan berbayar",
    plans: "Memadam akaun anda juga menamatkan sebarang pelan berbayar padanya.",
    dataHead: "Apa yang dipadam, dan bila",
    data: [
      "Akaun anda dan data peribadi di dalamnya disimpan selama 30 hari selepas anda memadamnya, supaya anda boleh berubah fikiran atau mengeksport data anda. Log masuk semula dalam tempoh 30 hari itu untuk memulihkannya.",
      "Selepas 30 hari, ia dipadam. Salinan sandaran dibersihkan dalam masa 90 hari selepas itu.",
      "Pertanyaan dan petunjuk yang anda hantar kepada penjual kekal bersama penjual itu selagi mereka menyimpan akaun mereka.",
      "Rekod pembayaran mungkin disimpan lebih lama jika dikehendaki oleh undang-undang cukai.",
    ],
    more: "Butiran penuh dalam",
    privacy: "Polisi Privasi kami",
  },
};

export default function DeleteAccountPage() {
  const { i18n } = useTranslation();
  const [lang, setLang] = useState(i18n.language?.startsWith("ms") ? "ms" : "en");
  const c = COPY[lang];

  useEffect(() => {
    document.title = "Delete your account · Drevo";
    window.scrollTo(0, 0);
  }, []);

  return (
    <>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap');`}</style>
      <div style={S.page}>
        <header style={S.header}>
          <Link to="/" style={S.brand}>
            <img src="/drevo-logo-white.png" alt="Drevo" width="688" height="120" style={{ height: 18, width: "auto", display: "block" }} />
          </Link>
          <Link to="/" style={S.back}>{lang === "ms" ? "← Kembali ke laman utama" : "← Back to home"}</Link>
        </header>

        <div style={S.wrap}>
          <span style={S.badge}>{lang === "ms" ? "Akaun" : "Account"}</span>
          <h1 style={S.title}>{c.title}</h1>
          <p style={S.meta}>{LEGAL_META.operator} · Drevo / DrevoOS</p>

          <div style={S.langRow} role="group" aria-label="Language">
            <button type="button" style={S.langBtn(lang === "en")} aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
            <button type="button" style={S.langBtn(lang === "ms")} aria-pressed={lang === "ms"} onClick={() => setLang("ms")}>Bahasa Malaysia</button>
          </div>

          <div style={S.section}><p style={S.p}>{c.intro}</p></div>

          <div style={S.box} id="request">
            <p style={S.h}>{c.emailHead}</p>
            <p style={{ ...S.p, marginBottom: 0 }}>{c.emailBody(LEGAL_META.email)}</p>
          </div>

          <div style={S.section} id="in-app">
            <p style={S.h}>{c.appHead}</p>
            <ul style={{ paddingLeft: 18, margin: 0 }}>
              {c.app.map((line) => <li key={line} style={S.li}>{line}</li>)}
            </ul>
          </div>

          <div style={S.section} id="plans">
            <p style={S.h}>{c.plansHead}</p>
            <p style={S.p}>{c.plans}</p>
          </div>

          <div style={S.section} id="data">
            <p style={S.h}>{c.dataHead}</p>
            <ul style={{ paddingLeft: 18, margin: 0 }}>
              {c.data.map((line) => <li key={line} style={S.li}>{line}</li>)}
            </ul>
            <p style={{ ...S.p, marginTop: 14 }}>
              {c.more} <Link to="/privacy" style={S.mail}>{c.privacy}</Link>.
            </p>
          </div>

          <div style={S.footer}>
            <Link to="/privacy" style={S.flink}>Privacy Policy →</Link>
            <Link to="/terms" style={S.flink}>Terms of Service →</Link>
            <Link to="/" style={S.flink}>drevo.my</Link>
          </div>
        </div>
      </div>
    </>
  );
}
