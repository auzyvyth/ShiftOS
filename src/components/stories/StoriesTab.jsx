// Dealer dashboard > Leads / CRM > Stories (Drevo Stories, IDEA-55, dealers only).
// One row per won deal of the last 18 months; "Make a story" opens the editor (StoryEditor.jsx).
// Everything goes through the dealer_story_* database functions (migration 20261206a), which allow the
// owner, or a manager/admin with the Storefront switch on (_storefront_editor). Light dashboard look
// (premiumLight): white card on a shadow, grey rows, one red button per row at most.
import { useCallback, useEffect, useState } from "react";
import { BookOpen, ChevronRight } from "lucide-react";
import { supabase } from "../../supabaseClient";
import { premiumLight as PL } from "../../theme/tokens";
import { cdnImg } from "../../utils/img";
import { monthLabel } from "../../utils/storyRules";
import StoryEditor, { storyErrorText } from "./StoryEditor";

const card = { background: PL.card, borderRadius: PL.radius.card, boxShadow: PL.shadow, padding: 20, minWidth: 0 };

// The one status word per deal. The word carries the meaning; the pill is always grey.
export function dealStatus(d) {
  if (!d.story_id) return { word: "Not started", tone: PL.textMuted };
  if (d.status === "published") return { word: d.edited_at ? "Live, edits not on the page yet" : "Live", tone: PL.up };
  if (d.withdrawn_at) return { word: "Buyer said no", tone: PL.accentText };
  if (d.ok_publish) return { word: "Buyer said yes", tone: PL.up };
  if (d.asked) return { word: "Waiting for the buyer", tone: PL.textSec };
  return { word: d.status === "unpublished" ? "Taken off the site" : "Draft", tone: PL.textSec };
}

export default function StoriesTab() {
  const [deals, setDeals] = useState(null);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);
  const [starting, setStarting] = useState(null);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.rpc("dealer_story_deals");
    if (e) { setError(storyErrorText(e)); setDeals((d) => d || []); return; }
    setError("");
    setDeals(Array.isArray(data) ? data : []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const open = async (d) => {
    if (d.story_id) { setOpenId(d.story_id); return; }
    setStarting(d.lead_id);
    const { data, error: e } = await supabase.rpc("dealer_story_start", { p_lead: d.lead_id });
    setStarting(null);
    if (e || !data) { setError(storyErrorText(e)); return; }
    setOpenId(data);
    load();
  };

  return (
    <div style={{ display: "grid", gap: 16, minWidth: 0 }}>
      <div style={{ ...card, display: "flex", gap: 14, alignItems: "flex-start" }}>
        <span className="pl-well" style={{ width: 40, height: 40, borderRadius: 12, background: PL.raised, display: "grid", placeItems: "center", flexShrink: 0 }}>
          <BookOpen size={18} color={PL.text} />
        </span>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: PL.text }}>Turn a sale into a story on your website</div>
          <p style={{ margin: "4px 0 0", fontSize: 13.5, color: PL.textSec, maxWidth: 680, lineHeight: 1.55 }}>
            A story shows the car, your inspection grades, the work you did and the handover steps, with your photos and your own words.
            It goes live only when four checks pass, and only after the buyer says yes on their own link. Their name, number, price and loan never show.
          </p>
        </div>
      </div>

      {error && <div className="pl-note-bad" style={{ padding: "12px 14px", borderRadius: 12, fontSize: 13.5 }}>{error}</div>}

      <div style={card}>
        <div style={{ fontSize: 13, fontWeight: 700, color: PL.text, marginBottom: 12 }}>
          Won deals {deals ? <span style={{ color: PL.textMuted, fontWeight: 500 }}>· {deals.length}</span> : null}
        </div>
        {deals === null && <div style={{ padding: 24, textAlign: "center", color: PL.textMuted, fontSize: 13 }}>Loading...</div>}
        {deals && deals.length === 0 && !error && (
          <div style={{ padding: 24, textAlign: "center", color: PL.textMuted, fontSize: 13.5 }}>
            No won deals in the last 18 months. A story starts from a deal marked Won on a car marked Sold.
          </div>
        )}
        <div style={{ display: "grid", gap: 8 }}>
          {(deals || []).map((d) => {
            const st = dealStatus(d);
            return (
              <button key={d.lead_id} type="button" onClick={() => open(d)} disabled={starting === d.lead_id}
                style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", background: PL.raised, border: "none",
                  borderRadius: PL.radius.row, padding: 10, cursor: "pointer", fontFamily: "inherit", minWidth: 0 }}>
                {d.photo
                  ? <img src={cdnImg(d.photo, 160, 60)} alt="" width="64" height="48" style={{ width: 64, height: 48, objectFit: "cover", borderRadius: 8, flexShrink: 0, background: PL.hover }} />
                  : <span style={{ width: 64, height: 48, borderRadius: 8, background: PL.hover, flexShrink: 0 }} />}
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 14, fontWeight: 600, color: PL.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.car || "Car"}</span>
                  <span style={{ display: "block", fontSize: 12.5, color: PL.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {[d.buyer_name, d.sold_at && `sold ${monthLabel(String(d.sold_at).slice(0, 7))}`].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: st.tone, background: PL.card, borderRadius: 999, padding: "4px 10px", whiteSpace: "nowrap", flexShrink: 0 }}
                  className="sty-status">{starting === d.lead_id ? "Opening..." : st.word}</span>
                <ChevronRight size={16} color={PL.textMuted} style={{ flexShrink: 0 }} />
              </button>
            );
          })}
        </div>
      </div>

      {openId && <StoryEditor storyId={openId} onClose={() => { setOpenId(null); load(); }} onChanged={load} />}
    </div>
  );
}
