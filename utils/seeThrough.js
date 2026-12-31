import { useEffect, useState } from 'react';
import { isSeeThroughPhoto } from './img.js';
// PAGE-HERO (2026-11-25): a .png / .webp name does NOT mean see-through. Drevo's
// stock new-car photos are .webp on a white background, and the hero stood them
// in front of the seller as a white box. So the file is opened and its corners
// read: only a photo whose corners are transparent counts as a cut-out.
// `?a=1` makes it a separate cache entry, so a copy the page already loaded
// without CORS (a car card's <img>) cannot taint the canvas.
const cache = new Map(); // url -> Promise<boolean>
// PAGE-FAST (2026-12-07): the answers are kept on the device. A photo file never changes (a new photo
// is a new URL), so "is it see-through / where is the car" is checked once per device, not on every
// visit. Without this the seller page drew the wrong hero first, then swapped once the photos had
// been downloaded and read (owner's screen recording: three different looks in four seconds).
// Public photo facts only, nothing about who looked.
const KEEP_KEY = 'xd_seethru_v1';
const KEEP_MAX = 400;
let kept = null; // { t: {url: 0|1}, b: {url: box|0} }
function keptStore() {
    if (kept)
        return kept;
    try {
        kept = JSON.parse(localStorage.getItem(KEEP_KEY) || 'null');
    }
    catch {
        kept = null;
    }
    if (!kept || typeof kept !== 'object')
        kept = {};
    kept.t = kept.t && typeof kept.t === 'object' ? kept.t : {};
    kept.b = kept.b && typeof kept.b === 'object' ? kept.b : {};
    return kept;
}
let saveTimer = null;
function keep(kind, url, v) {
    const k = keptStore();
    k[kind][url] = v;
    const keys = Object.keys(k[kind]);
    if (keys.length > KEEP_MAX)
        keys.slice(0, keys.length - KEEP_MAX).forEach((x) => { delete k[kind][x]; });
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try {
        localStorage.setItem(KEEP_KEY, JSON.stringify(k));
    }
    catch { /* full or blocked */ } }, 300);
}
// Known answer, read at once: true / false, or undefined when this device has not checked it yet.
export function knownSeeThrough(url) {
    if (!isSeeThroughPhoto(url))
        return false;
    if (typeof localStorage === 'undefined')
        return undefined;
    const v = keptStore().t[url];
    return v === undefined ? undefined : v === 1;
}
// Known box: the box, null (checked: not a cut-out), or undefined (not checked on this device).
export function knownSeeThroughBox(url) {
    if (!isSeeThroughPhoto(url))
        return null;
    if (typeof localStorage === 'undefined')
        return undefined;
    const v = keptStore().b[url];
    return v === undefined ? undefined : (v || null);
}
export function cornersTransparent(data, w, h, alphaMax = 16) {
    const at = (x, y) => data[(y * w + x) * 4 + 3];
    const pts = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1], [Math.floor(w / 2), 0]];
    return pts.filter(([x, y]) => at(x, y) <= alphaMax).length >= 3;
}
export function checkSeeThrough(url) {
    if (!isSeeThroughPhoto(url) || typeof document === 'undefined')
        return Promise.resolve(false);
    if (cache.has(url))
        return cache.get(url);
    const known = knownSeeThrough(url);
    if (known !== undefined) {
        const kp = Promise.resolve(known);
        cache.set(url, kp);
        return kp;
    }
    const p = new Promise((resolve0) => {
        const resolve = (v) => { keep('t', url, v ? 1 : 0); resolve0(v); };
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.onload = () => {
            try {
                const S = 48;
                const c = document.createElement('canvas');
                c.width = S;
                c.height = S;
                const ctx = c.getContext('2d', { willReadFrequently: true });
                ctx.drawImage(img, 0, 0, S, S);
                resolve(cornersTransparent(ctx.getImageData(0, 0, S, S).data, S, S));
            }
            catch {
                resolve(false);
            }
        };
        img.onerror = () => { cache.delete(url); resolve0(false); }; // a failed load is not an answer: not kept
        img.src = url + (url.includes('?') ? '&' : '?') + 'a=1';
    });
    cache.set(url, p);
    return p;
}
// null while checking, then true / false. An answer this device already has is there on the first render,
// and the answer is kept with the URL it is for, so a new URL never gets the old URL's answer for a render.
const firstAnswer = (url) => (isSeeThroughPhoto(url) ? (knownSeeThrough(url) ?? null) : false);
export function useSeeThrough(url) {
    const [res, setRes] = useState(() => ({ url, v: firstAnswer(url) }));
    useEffect(() => {
        let off = false;
        const now = firstAnswer(url);
        setRes({ url, v: now });
        if (now !== null)
            return undefined;
        checkSeeThrough(url).then((v) => { if (!off)
            setRes({ url, v }); });
        return () => { off = true; };
    }, [url]);
    return res.url === url ? res.v : firstAnswer(url);
}
// The answer from what this device already knows: the url, null (none is), or undefined (not all checked).
function knownFirst(list) {
    for (const u of list) {
        const k = knownSeeThrough(u);
        if (k === undefined)
            return undefined;
        if (k)
            return u;
    }
    return null;
}
// The first of `urls` that is really see-through (checked in order), else null. With `withDone`, returns
// { hit, done } so a caller can wait for the answer (done = every photo checked or one found).
export function useFirstSeeThrough(urls, withDone = false) {
    const key = urls.filter(isSeeThroughPhoto).slice(0, 8).join('|');
    const first = () => { const k = knownFirst(key ? key.split('|') : []); return { key, hit: k ?? null, done: k !== undefined }; };
    const [res, setRes] = useState(first);
    useEffect(() => {
        let off = false;
        const now = first();
        setRes(now);
        if (now.done)
            return undefined;
        const list = key.split('|');
        (async () => {
            for (const u of list) {
                if (await checkSeeThrough(u)) {
                    if (!off)
                        setRes({ key, hit: u, done: true });
                    return;
                }
            }
            if (!off)
                setRes({ key, hit: null, done: true });
        })();
        return () => { off = true; };
    }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
    const cur = res.key === key ? res : first();
    return withDone ? { hit: cur.hit, done: cur.done } : cur.hit;
}
// CAR-RING (2026-11-26): where the car actually is inside a cut-out. Photos carry different empty
// margins, so drawn at one width they came out different sizes and floated at different heights.
// Returns null (not a cut-out) or { x, y, w, h, ar }: the opaque box as fractions of the photo, and
// the photo's width / height. Pure maths in `opaqueBox` (tests/heroFrame.test.mjs covers it).
export function opaqueBox(data, w, h, alphaMin = 40) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (data[(y * w + x) * 4 + 3] >= alphaMin) {
                if (x < x0)
                    x0 = x;
                if (x > x1)
                    x1 = x;
                if (y < y0)
                    y0 = y;
                if (y > y1)
                    y1 = y;
            }
        }
    }
    if (x1 < 0)
        return null;
    return { x: x0 / w, y: y0 / h, w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h };
}
const boxCache = new Map();
export function seeThroughBox(url) {
    if (!isSeeThroughPhoto(url) || typeof document === 'undefined')
        return Promise.resolve(null);
    if (boxCache.has(url))
        return boxCache.get(url);
    const known = knownSeeThroughBox(url);
    if (known !== undefined) {
        const kp = Promise.resolve(known);
        boxCache.set(url, kp);
        return kp;
    }
    const p = new Promise((resolve0) => {
        const resolve = (v) => { keep('b', url, v || 0); resolve0(v); };
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.onload = () => {
            try {
                const ar = img.naturalWidth / Math.max(1, img.naturalHeight);
                const W = 200, H = Math.max(1, Math.round(W / ar));
                const c = document.createElement('canvas');
                c.width = W;
                c.height = H;
                const ctx = c.getContext('2d', { willReadFrequently: true });
                ctx.drawImage(img, 0, 0, W, H);
                const d = ctx.getImageData(0, 0, W, H).data;
                if (!cornersTransparent(d, W, H)) {
                    resolve(null);
                    return;
                }
                const b = opaqueBox(d, W, H);
                resolve(b && b.w > 0.2 ? { ...b, ar } : null);
            }
            catch {
                resolve(null);
            }
        };
        img.onerror = () => { boxCache.delete(url); resolve0(null); }; // a failed load is retried next time, never kept
        img.src = url + (url.includes('?') ? '&' : '?') + 'a=1';
    });
    boxCache.set(url, p);
    return p;
}
