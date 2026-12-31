// Shared plumbing for Drevo's own popups (dropdowns, date and colour pickers, dialogs), which
// replace the browser's native ones everywhere. Touches: every file in components/popups.

let layer = null;
/** One container on <body> for all popups. Its events stop here, so a page's own "clicked outside"
 *  listeners never treat a tap on a popup as a tap outside the panel that opened it. */
export function popupLayer() {
    if (!layer) {
        layer = document.createElement('div');
        layer.setAttribute('data-popup-layer', '');
        for (const type of ['mousedown', 'pointerdown', 'touchstart', 'click', 'keydown', 'focusin']) {
            layer.addEventListener(type, (e) => e.stopPropagation());
        }
    }
    // In full screen only the full-screen element's own children are painted.
    const host = document.fullscreenElement || document.body;
    if (layer.parentNode !== host)
        host.appendChild(layer);
    return layer;
}
/** Phones get a bottom sheet, bigger screens a panel under the field. */
export const isPhone = () => !!window.matchMedia?.('(max-width: 767px), (pointer: coarse) and (max-height: 500px)').matches;
/** 'light' or 'dark', read from the surface a popup opens over. Buttons painted in a brand colour
 *  are skipped: they are not the surface. */
export function toneOf(el) {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
        const m = getComputedStyle(n).backgroundColor.match(/[\d.]+/g);
        if (!m || (m[3] !== undefined && Number(m[3]) < 0.5))
            continue;
        const [r, g, b] = m.map(Number);
        if (Math.max(r, g, b) - Math.min(r, g, b) > 70)
            continue;
        return 0.299 * r + 0.587 * g + 0.114 * b > 140 ? 'light' : 'dark';
    }
    return 'dark';
}
/** The change event shape callers already read (e.target.value). */
export function fieldEvent(value, { name, id, type } = {}) {
    const target = { value, name, id, type };
    return { target, currentTarget: target, preventDefault() { }, stopPropagation() { } };
}
/** A field's visible name, used as the sheet's heading. */
export function fieldTitle(el, ...preferred) {
    const given = preferred.find(Boolean);
    if (given)
        return given;
    if (!el)
        return '';
    const label = el.labels?.[0] || (el.previousElementSibling?.tagName === 'LABEL' ? el.previousElementSibling : null);
    if (!label)
        return '';
    const copy = label.cloneNode(true);
    copy.querySelectorAll('button, input, svg, select').forEach((x) => x.remove());
    return copy.textContent.trim().slice(0, 60);
}
