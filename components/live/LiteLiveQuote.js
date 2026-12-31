import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
// LITE-TASTE in Live (owner, 2026-12-22: "make it 5 minutes, and make the button visible, always").
// A Lite seller presenting on their OWN page (LivePresenter `basic`) gets:
//   - LiteQuoteSheet: the "Hantar sebut harga" pop-up behind the Receipt button in the presenter's bottom
//     nav (always there on the Cars screen). It makes a quote link from the car and figures on screen
//     (LivePresenter leadFromCar -> quoteArgsFor, src/utils/liveLeads.js) with the DB function create_quote,
//     which counts the month's free quotes (_quote_gate, migration 20261226a, limit lite_quote_limit()).
//     The message is copied for the seller to paste in the viewer's DM; nothing is sent from here.
//     LITE-QUOTE-LEAD (owner, 2026-12-22: "it should save to leads once it's made"): once the quote is made, the
//     viewer is saved to Leads with the car and figures (`onSaveLead` = LivePresenter saveViewerLead, the same save
//     Premium's Save lead uses). So the viewer's name is now needed. A failed save never loses the quote: the
//     message is still copied and the sheet says to add the lead by hand.
//   - LiteQuoteHint: a one-time card after LITE_QUOTE_HINT_MS of Live, pointing at that button.
//     Seen once per device (LITE_QUOTE_HINT_KEY). The report's "Cuba Sebut Harga Live" card uses the same 5 min.
// Reads: my_plan_allowances() through usePlanAllowances (passed in as `allowance`, reloaded via onUsed).
// Words: i18n liteTaste.liveQuote.* in en.json + ms.json, read with the presenter's own language (`lang`).
// Design rules (owner): white card, colour only on the border, no pill, no badge.
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { supabase } from '../../supabaseClient.js';
import { SITE_URL } from '../../config/site.js';
import { quoteArgsFor } from '../../utils/liveLeads.js';
import { quoteFigures, quoteMessage, saveQuoteToken } from '../../utils/quoteMaths.js';
import { isLiteQuoteLimit } from '../../hooks/usePlanAllowances.js';
import { carLabel } from '../../utils/liveMaths.js';
export const LITE_QUOTE_HINT_MS = 5 * 60 * 1000;
export const LITE_QUOTE_HINT_KEY = 'xd_live_quote_hint_seen';
export function liteQuoteHintSeen() {
    try {
        return localStorage.getItem(LITE_QUOTE_HINT_KEY) === '1';
    }
    catch {
        return true;
    }
}
export function markLiteQuoteHintSeen() {
    try {
        localStorage.setItem(LITE_QUOTE_HINT_KEY, '1');
    }
    catch { /* private mode: it shows again next Live */ }
}
const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('en-MY');
export function LiteQuoteSheet({ entry, lang, me, allowance, onUsed, onClose, onSaveLead = null }) {
    const { i18n } = useTranslation();
    const tr = (k, o) => i18n.t(`liteTaste.liveQuote.${k}`, { lng: lang, ...o });
    const [handle, setHandle] = useState(entry?.handle || '');
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState(null); // { text, copied, lead: 'saved' | 'failed' | null }
    const [err, setErr] = useState('');
    const left = Number(allowance?.quotes_left) || 0;
    const limit = Number(allowance?.quote_limit) || 0;
    const args = quoteArgsFor({ ...entry, handle });
    const named = handle.trim().replace(/^@+/, '').length > 0; // a lead needs a name
    const usedUp = left <= 0 || err === 'limit';
    const make = async () => {
        if (!args || busy || !named)
            return;
        setErr('');
        setBusy(true);
        try {
            const { data, error } = await supabase.rpc('create_quote', args);
            if (error)
                throw error;
            if (!data?.token)
                throw new Error('no_token');
            if (me?.id)
                saveQuoteToken(me.id, data.id, data.token);
            const url = `${SITE_URL}/q/${data.token}`;
            // The monthly from the price the server used: the buyer's page works from that one.
            const price = Number(data.price) > 0 ? Number(data.price) : Number(entry.car?.selling_price) || 0;
            const fx = quoteFigures({ price, rebate: args.p_rebate, insurance: args.p_insurance, deposit: args.p_deposit, years: args.p_years, rate: args.p_rate, basis: args.p_basis });
            const text = quoteMessage({ lang, car: carLabel(entry.car), monthly: fx.monthly, years: args.p_years, url, buyer: handle });
            let copied = false;
            try {
                await navigator.clipboard.writeText(text);
                copied = true;
            }
            catch { /* show the text to copy by hand */ }
            // The quote exists now: save the viewer to Leads. Its failure is said, never thrown (the quote stands).
            let lead = null;
            if (onSaveLead) {
                try {
                    await onSaveLead({ ...entry, handle }, text);
                    lead = 'saved';
                }
                catch (e) {
                    console.error('liteLiveQuote lead:', e);
                    lead = 'failed';
                }
            }
            setMsg({ text, copied, lead });
        }
        catch (e) {
            if (isLiteQuoteLimit(e))
                setErr('limit');
            else {
                console.error('liteLiveQuote:', e);
                setErr('fail');
            }
        }
        finally {
            setBusy(false);
            onUsed?.();
        }
    };
    return (_jsx("div", { className: "lp-confirm", role: "dialog", "aria-modal": "true", "aria-labelledby": "lp-lq-h", onClick: (e) => { if (e.target === e.currentTarget)
            onClose(); }, children: _jsxs("div", { className: "lp-confirm-card", children: [_jsx("h2", { id: "lp-lq-h", children: tr('title') }), msg ? (_jsxs(_Fragment, { children: [_jsx("p", { children: msg.copied ? tr('copied') : tr('manual') }), msg.lead === 'saved' && _jsx("p", { className: "lp-lead-tip", children: tr('leadSaved', { name: handle.trim() }) }), msg.lead === 'failed' && _jsx("p", { className: "lp-lead-tip", style: { color: '#b91c1c' }, children: tr('leadFailed') }), !msg.copied && _jsx("textarea", { className: "lp-lq-text", readOnly: true, value: msg.text, rows: 5, onFocus: (e) => e.target.select() }), _jsx("div", { className: "lp-confirm-btns", children: _jsx("button", { type: "button", className: "lp-confirm-keep", onClick: onClose, children: tr('done') }) })] })) : usedUp ? (_jsxs(_Fragment, { children: [_jsx("p", { children: tr('usedUp', { limit }) }), _jsx("div", { className: "lp-confirm-btns", children: _jsx("button", { type: "button", className: "lp-confirm-keep", onClick: onClose, children: tr('close') }) })] })) : (_jsxs("form", { onSubmit: (e) => { e.preventDefault(); make(); }, children: [_jsxs("label", { className: "lp-flat-in", children: [_jsx("span", { children: tr('who') }), _jsx("input", { type: "text", value: handle, placeholder: "@", maxLength: 40, autoComplete: "off", onChange: (e) => setHandle(e.target.value) })] }), _jsx("p", { className: "lp-lead-sum", children: args
                                ? tr('what', { car: `#${entry.n} ${carLabel(entry.car)}`, monthly: fmt(entry.monthly), years: entry.years })
                                : tr('noLoan') }), _jsx("p", { className: "lp-lead-tip", children: tr('leadNote') }), _jsx("p", { className: "lp-lead-tip", children: tr('left', { left, limit }) }), err === 'fail' && _jsx("p", { className: "lp-lead-tip", style: { color: '#b91c1c' }, children: tr('fail') }), _jsxs("div", { className: "lp-confirm-btns", children: [_jsx("button", { type: "button", className: "lp-confirm-end", onClick: onClose, children: tr('cancel') }), _jsx("button", { type: "submit", className: "lp-confirm-keep", disabled: !args || busy || !named, children: busy ? tr('busy') : tr('make') })] })] }))] }) }));
}
export function LiteQuoteHint({ lang, onOpen, onClose }) {
    const { i18n } = useTranslation();
    const tr = (k) => i18n.t(`liteTaste.liveQuote.${k}`, { lng: lang });
    return (_jsxs("div", { className: "lp-lq-hint", role: "status", children: [_jsx("button", { type: "button", className: "lp-lq-x", onClick: onClose, "aria-label": tr('close'), children: _jsx(X, { size: 16 }) }), _jsx("b", { children: tr('hintTitle') }), _jsx("span", { children: tr('hintBody') }), _jsx("button", { type: "button", className: "lp-lq-try", onClick: onOpen, children: tr('hintCta') })] }));
}
