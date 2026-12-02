import React from "react";
import { useTranslation } from "react-i18next";

// BM | EN switch. Malay is listed first (it is the site's main language). The
// press goes through i18n.changeLanguage, which remembers it (src/i18n/config.js)
// and useLanguageAccountSync copies it to the account.
export default function LanguageToggle({ className = "", onChange }) {
  const { i18n } = useTranslation();
  const current = (i18n.resolvedLanguage || i18n.language || "ms").toLowerCase().startsWith("en") ? "en" : "ms";
  const pick = (lng) => {
    if (lng === current) return;
    i18n.changeLanguage(lng);
    onChange?.(lng);
  };
  return (
    <div className={`mh-lang ${className}`} role="group" aria-label="Bahasa / Language">
      <button type="button" lang="ms" className={`mh-lang-btn${current === "ms" ? " on" : ""}`} aria-pressed={current === "ms"} aria-label="Bahasa Melayu" onClick={() => pick("ms")}>BM</button>
      <button type="button" lang="en" className={`mh-lang-btn${current === "en" ? " on" : ""}`} aria-pressed={current === "en"} aria-label="English" onClick={() => pick("en")}>EN</button>
    </div>
  );
}
