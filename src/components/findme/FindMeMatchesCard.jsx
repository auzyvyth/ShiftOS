import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Search, ChevronRight } from "lucide-react";
import { supabase } from "../../supabaseClient";
import { premiumDark as P } from "../../theme/tokens";
import { postTitle, postBudget, postPlace, postAge, postTags } from "../../utils/findMe";
import FindMeActive from "./FindMeActive";

// FINDME-2 (2026-12-20): "Buyers looking for your cars".
// FINDME-8 (owner, 21 Dec 2026): on PREMIUM it left the dashboard and is now the first section of
// the Assistant (src/components/assistant/AssistantFeed.jsx, fed by SalesmanPremium.jsx through
// useFindMeMatches + FindMeMatchesList below). LITE has no Assistant, so Lite's dashboard keeps
// this card (salesmanLite/DashboardTab.jsx). Every row is an active request (the RPC returns only
// open, unexpired ones), so every row carries the active icon (FindMeActive.jsx).
// Open Find me posts this seller matches: "buying this month" first,
// then same state, then newest (order set in find_me_my_matches, migration 20261221b).
//
// Where things connect:
//   - FINDME-7 (owner, 21 Dec, migration 20261223b): for now EVERY active seller is
//     alerted for EVERY request and this card lists every open request, those that
//     match their stock first (`_find_me_seller_matches`, kept for smarter matching later).
//     `find_me_my_matches()` feeds this card and `trg_find_me_alert_sellers` sends the
//     bell + push when a post goes up. Never re-implement the rule here.
//   - The push opens the seller's home (push_home_path): on Lite this card is what they
//     land on; on Premium the Assistant icon beside the bell carries a dot while a request
//     is listed (hasQuietDot in assistantRules.js). Tapping a row opens /find-me/<id> (src/pages/FindMePage.jsx), where
//     "I have it" -> find_me_reply opens the chat.
//   - Renders nothing when there is no match, or when the RPC is missing (before
//     the migration is applied), so it is safe to ship ahead of the SQL.

// One fetch, shared by the card (Lite) and the Assistant (Premium). `enabled` false = no call.
export function useFindMeMatches(enabled = true) {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    supabase.rpc("find_me_my_matches").then(({ data, error }) => {
      if (alive && !error) setRows(data || []);
    });
    return () => { alive = false; };
  }, [enabled]);
  return rows;
}

// The rows alone, so the Assistant can draw them under its own section title.
// onOpen (optional) runs before the link navigates, e.g. to close the Assistant.
export function FindMeMatchesList({ rows, onOpen }) {
  const { t } = useTranslation();
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {rows.map((r) => (
        <Link key={r.id} to={`/find-me/${r.id}`} className="pd-press ld-press" onClick={onOpen}
          style={{ display: "flex", alignItems: "center", gap: 12, background: P.raised, borderRadius: P.radius.row, padding: "12px 14px", textDecoration: "none", color: P.text, minWidth: 0 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 600, overflowWrap: "anywhere", minWidth: 0 }}>{postTitle(r)}</p>
              <FindMeActive color={P.up} />
            </div>
            <p style={{ margin: "3px 0 0", fontSize: 12, color: P.textSec, overflowWrap: "anywhere" }}>
              {[postPlace(r), postBudget(r), postAge(r.created_at)].join(" · ")}
            </p>
            <p style={{ margin: "3px 0 0", fontSize: 12, color: P.textMuted }}>
              {/* FINDME-3: "buying this month" first, the one a seller calls today. */}
              {postTags(r).map((tg, i) => (
                <span key={tg} style={{ color: i === 0 && r.buy_when === "this_month" ? P.accentText : P.textSec, fontWeight: 600, marginRight: 8 }}>{tg}</span>
              ))}
              {r.same_state && <span style={{ color: P.up, fontWeight: 600, marginRight: 8 }}>{t("fmCard.nearYou")}</span>}
              {t("fmCard.seats", { n: r.reply_count })}
            </p>
          </div>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 2, flexShrink: 0, fontSize: 13, fontWeight: 700, color: r.i_replied ? P.textSec : P.accentText }}>
            {r.i_replied ? t("fmCard.answered") : t("fmCard.answer")} <ChevronRight size={16} aria-hidden />
          </span>
        </Link>
      ))}
    </div>
  );
}

// Lite's dashboard card.
export default function FindMeMatchesCard({ isMobile }) {
  const { t } = useTranslation();
  const rows = useFindMeMatches();

  if (!rows.length) return null;

  return (
    <section style={{ background: P.card, borderRadius: P.radius.card, padding: isMobile ? 18 : 22, color: P.text, minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
        <Search size={18} color={P.accentText} aria-hidden />
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{t("fmCard.title")}</h3>
      </div>
      <p style={{ margin: "0 0 14px", fontSize: 13, color: P.textSec, lineHeight: 1.5 }}>{t("fmCard.sub")}</p>
      <FindMeMatchesList rows={rows} />
    </section>
  );
}
