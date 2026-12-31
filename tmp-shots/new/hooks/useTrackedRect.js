import { useEffect, useState } from "react";
// ONE way every tour / intro / coach ring finds where its button is (2026-12-02).
//
// The rings used to be measured four different ways (once, on drawer scroll only,
// every 150-200ms, every frame) and three of them went wrong the same ways:
// - measured while a drawer or sheet was still sliding in, so the ring landed on
//   the empty background where the button WAS at that instant, and stayed there;
// - not re-measured when the page scrolled (or only 5 times a second), so the
//   ring stayed on screen while the button scrolled away, then jumped;
// - kept the last position after the button left the screen or was replaced.
//
// This is what tour libraries do (Floating UI's autoUpdate with animationFrame,
// Driver.js, Shepherd): read the button's box on EVERY frame while the ring is up
// (one getBoundingClientRect, cheap), and re-render only when it moved. On top:
// - the first time it is shown, wait until the box holds still for 3 frames, so
//   a sliding drawer is never outlined mid-move;
// - no ring when the button is gone, has no size, or is fully off screen, rather
//   than an outline on whatever is there now;
// - the node is looked up by selector each frame, so a list re-render that swaps
//   the element does not leave the ring on a dead one.
//
// `selector` = a CSS selector (or null to stop). Returns a rect
// { top, left, width, height, right, bottom } in viewport px, or null.
const STILL_FRAMES = 3;
const round = (n) => Math.round(n * 2) / 2;
const same = (a, b) => !!a && !!b && a.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;
export function readRect(el) {
    if (!el || !el.isConnected)
        return null;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height)
        return null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw)
        return null; // fully off screen
    const top = round(r.top);
    const left = round(r.left);
    const width = round(r.width);
    const height = round(r.height);
    return { top, left, width, height, right: left + width, bottom: top + height };
}
export function useTrackedRect(selector, active = true) {
    const [rect, setRect] = useState(null);
    useEffect(() => {
        if (!active || !selector || typeof window === "undefined") {
            setRect(null);
            return undefined;
        }
        let raf = 0;
        let shown = false;
        let prev = null;
        let still = 0;
        const loop = () => {
            let el = null;
            try {
                el = document.querySelector(selector);
            }
            catch {
                el = null;
            }
            const next = readRect(el);
            if (!next) {
                shown = false;
                prev = null;
                still = 0;
                setRect((p) => (p === null ? p : null));
            }
            else if (!shown) {
                still = same(next, prev) ? still + 1 : 0;
                prev = next;
                if (still >= STILL_FRAMES - 1) {
                    shown = true;
                    setRect(next);
                }
            }
            else {
                setRect((p) => (same(p, next) ? p : next));
            }
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [selector, active]);
    return rect;
}
