import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// HARDEN (24 Dec 2026): a crash stays inside one part of the page.
//
// Without this, any render error anywhere was caught only by the one boundary in main.jsx, which
// swaps the WHOLE app for the crash screen. Wrap a part in this and the rest of the page keeps working.
//
//   <SectionBoundary name="chat-bubble">          a short line + "Try again" where the part was
//   <SectionBoundary name="one-tap" silent>       nothing at all (pop-ups and extras)
//   resetKey={activeTab}                          a new key (another tab, another chat) tries again
//   onError={closeIt}                             tell the parent (close a sheet, show a toast)
//   onClose={closeIt}                             adds a "Close" button to the line (full screens)
//   extra={backButton}                            kept beside the line, so there is still a way out
//
// Panels that draw a tab with a plain function (renderLeads()) must pass it as
// <Deferred render={renderLeads} />: a boundary only catches errors from components BELOW it, not
// from a function its own parent calls while rendering.
//
// Used by: App.jsx (global pop-ups), SalesmanPremium.jsx, SalesmanLite.jsx (tabs), chat/ChatThread.jsx
// (the chat and each message), pages/salesmanPremium/ProDashboardTab.jsx, MarketplacePage.jsx.
// Errors go to error_logs (Console > Errors) with code `section_boundary` and the part's name.
import React, { Component } from 'react';
import i18n from 'i18next';
import { logError } from '../utils/logError.js';
import { isChunkLoadError, claimAutoReload, hardReload } from '../utils/chunkReload.js';
export const Deferred = ({ render }) => render();
export default class SectionBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { error: null, key: props.resetKey };
    }
    static getDerivedStateFromError(error) { return { error }; }
    static getDerivedStateFromProps(props, state) {
        return props.resetKey === state.key ? null : { error: null, key: props.resetKey };
    }
    componentDidCatch(error) {
        // Old code after a release (a lazy file that is gone): reload once, as main.jsx does.
        if (isChunkLoadError(error?.message) && navigator.onLine !== false && claimAutoReload()) {
            hardReload();
            return;
        }
        logError(error, { code: 'section_boundary', context: this.props.name || 'section' });
        this.props.onError?.(error);
    }
    retry = () => {
        if (isChunkLoadError(this.state.error?.message)) {
            hardReload();
            return;
        }
        this.setState({ error: null });
    };
    render() {
        if (!this.state.error)
            return this.props.children;
        if (this.props.silent)
            return null;
        return (_jsxs("div", { role: "alert", style: { display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 10, padding: 14, margin: '6px 0', border: '1px solid rgba(128,128,128,0.45)', borderRadius: 8, fontSize: 13, ...this.props.style }, children: [this.props.extra, _jsx("span", { children: i18n.t('sectionError.text') }), _jsx("button", { type: "button", onClick: this.retry, style: { height: 34, padding: '0 14px', borderRadius: 8, border: '1px solid currentColor', background: 'transparent', color: 'inherit', font: 'inherit', fontWeight: 600, cursor: 'pointer' }, children: i18n.t('sectionError.retry') }), this.props.onClose && (_jsx("button", { type: "button", onClick: this.props.onClose, style: { height: 34, padding: '0 14px', borderRadius: 8, border: '1px solid currentColor', background: 'transparent', color: 'inherit', font: 'inherit', cursor: 'pointer' }, children: i18n.t('sectionError.close') }))] }));
    }
}
