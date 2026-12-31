// Keeps a drop-down, menu or tip inside the screen on a narrow phone.
//
// A panel pinned to one side of its button (`right: 0` or `left: 0`) runs off the screen when the
// button sits near the other side. Put this on the panel itself and it is nudged sideways just
// enough to show in full; where it already fits, nothing changes.
//
//   <div ref={keepOnScreen} style={{ position: 'absolute', right: 0, ... }}>
//
// It moves the panel with the CSS `translate` property, so the panel's own `transform` still works.
// It checks left and right only, and reads no data. Used by the saved-search list
// (PriceAlertButton), the dashboard and panel bells and row menus, the "i" tip (InfoDot) and the
// Studio's duplicate/lock/delete bar. Popups built on components/popups/PopupPanel do not need it.
// Test: npm run test:keeponscreen
const EDGE = 8;

/** How far to move a panel spanning left..right on a screen `viewWidth` wide. A panel wider than
 *  the screen lines up with the left edge, where its text starts. */
export function screenShift(left, right, viewWidth, edge = EDGE) {
  if (left < edge) return edge - left;
  if (right > viewWidth - edge) return Math.max(viewWidth - edge - right, edge - left);
  return 0;
}

export function keepOnScreen(el) {
  if (!el) return;
  el.style.translate = '';
  const r = el.getBoundingClientRect();
  if (!r.width) return;
  const dx = screenShift(r.left, r.right, document.documentElement.clientWidth);
  if (!dx) return;
  // Inside a scaled-down parent one CSS pixel is smaller than one screen pixel.
  const scale = el.offsetWidth ? r.width / el.offsetWidth : 1;
  el.style.translate = `${dx / scale}px 0`;
}
