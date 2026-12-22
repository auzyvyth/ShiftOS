// Console > Accounts > a solo seller: log a Pro payment (SELLER-SOCIAL step 3, 2026-12-22).
//
// What it is: one row under the Premium payment buttons. Shows whether the seller has Pro and
// until when, how many social accounts they paid for, and logs a payment the owner received by
// WhatsApp / transfer: months, accounts (2 included, RM20 each extra) and the amount.
// Shown by: src/components/platform/AccountsTab.jsx (solo sellers only).
// Reads: public.pro_subscriptions (superadmin may read every row). Writes: record_pro_payment(),
// revoke_pro() (migration 20261228b, superadmin only). A Pro payment also moves Premium forward
// by the same months (Pro includes Premium). Before the migration runs, it says so and does nothing.
// Price suggestions come from PLAN_CONFIG.salesman_full (proPrice, proExtraAccount).
import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "../../supabaseClient";
import { PLAN_CONFIG } from "../../utils/planConfig";

const PF = PLAN_CONFIG.salesman_full;
const fmt = (iso) => new Date(iso).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" });

export default function ProPaymentRow({ account, btn }) {
  const [row, setRow] = useState(undefined); // undefined = loading, false = not set up, null = none
  const [months, setMonths] = useState("1");
  const [accounts, setAccounts] = useState("2");
  const [amount, setAmount] = useState(String(PF.proPrice));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("pro_subscriptions").select("paid_until, accounts, payments, amount_total").eq("user_id", account.id).maybeSingle();
    setRow(error ? false : data || null);
  }, [account.id]);
  useEffect(() => { load(); }, [load]);

  // The usual amount for what is picked: price x months, plus each account over the included ones.
  const suggest = (m, a) => String(Math.max(1, Number(m) || 1) * (PF.proPrice + Math.max(0, (Number(a) || 0) - PF.proAccountsIncluded) * PF.proExtraAccount));

  if (row === false) return <p style={{ margin: "8px 0 0", fontSize: 12, color: "#6b7280" }}>Pro: not switched on yet (migration 20261228b still has to be applied).</p>;
  if (row === undefined) return null;

  const active = row && new Date(row.paid_until).getTime() > Date.now();
  const m = Number(months), a = Number(accounts), amt = Number(amount);
  const ok = Number.isInteger(m) && m >= 1 && m <= 12 && Number.isInteger(a) && a >= 1 && a <= 6 && amount !== "" && amt >= 0 && !busy;
  const name = account.full_name || account.slug || "this seller";

  const log = async () => {
    if (!window.confirm(`Log RM${amt} Pro for ${m} month${m === 1 ? "" : "s"} and ${a} social accounts for ${name}? Pro and Premium both move forward ${m} month${m === 1 ? "" : "s"}.`)) return;
    setBusy(true); setNote("");
    const { error } = await supabase.rpc("record_pro_payment", { p_user: account.id, p_months: m, p_accounts: a, p_amount: amt });
    setBusy(false);
    setNote(error ? `Not logged: ${error.message}` : "Pro payment logged.");
    if (!error) load();
  };
  const revoke = async () => {
    if (!window.confirm(`Take Pro away from ${name} now? Their auto-posting stops. Premium is not changed.`)) return;
    setBusy(true); setNote("");
    const { error } = await supabase.rpc("revoke_pro", { p_user: account.id });
    setBusy(false);
    setNote(error ? `Not removed: ${error.message}` : "Pro removed.");
    if (!error) load();
  };

  return (
    <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.06)", fontSize: 12.5 }}>
      <p style={{ margin: "0 0 6px", color: active ? "#4ade80" : "#9ca3af" }}>
        {active ? `Pro until ${fmt(row.paid_until)}, ${row.accounts} social accounts (${row.payments} payment${row.payments === 1 ? "" : "s"}, RM${Number(row.amount_total)} total)` : row ? `Pro ended ${fmt(row.paid_until)}` : "No Pro"}
      </p>
      <div style={{ display: "flex", gap: 7, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ color: "#6b7280" }}>Log Pro</span>
        <input type="number" min="1" max="12" step="1" className="adm-input" value={months} style={{ width: 56 }}
          onChange={(e) => { setMonths(e.target.value); setAmount(suggest(e.target.value, accounts)); }} aria-label="Months" />
        <span style={{ color: "#6b7280" }}>months,</span>
        <input type="number" min="1" max="6" step="1" className="adm-input" value={accounts} style={{ width: 52 }}
          onChange={(e) => { setAccounts(e.target.value); setAmount(suggest(months, e.target.value)); }} aria-label="Social accounts" />
        <span style={{ color: "#6b7280" }}>accounts, RM</span>
        <input type="number" min="0" step="1" className="adm-input" value={amount} style={{ width: 72 }} onChange={(e) => setAmount(e.target.value)} aria-label="Amount received" />
        <button disabled={!ok} onClick={log} style={btn("good", !ok)}>{busy ? "Logging..." : "Log Pro payment"}</button>
        {active && <button disabled={busy} onClick={revoke} style={btn("bad", busy)}>Remove Pro</button>}
      </div>
      {note && <p style={{ margin: "6px 0 0", color: /^Not/.test(note) ? "#f87171" : "#4ade80" }}>{note}</p>}
    </div>
  );
}
