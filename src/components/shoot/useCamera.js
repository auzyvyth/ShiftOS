import { useCallback, useEffect, useRef, useState } from "react";

// One camera stream for the whole shoot (opened once, kept while the seller walks the shot list, so a
// shot never waits for the camera to start). Falls back to the phone's own camera app when the browser
// refuses the stream: the caller shows a button wired to a file input with capture="environment".
const MAX_SIDE = 2400;

export function useCamera(active) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  // The photo is taken from ONE hidden video that lives for the whole shoot. The on-screen preview is a new
  // element on every screen and can be frameless for a moment after a screen change; grabbing from it made
  // the shutter do nothing now and then (owner, 2026-12-03: "the shoot button doesn't work").
  const grabRef = useRef(null);
  const [ready, setReady] = useState(false);
  // Callback ref: the <video> is remounted on every screen change, so a new element must pick up the
  // stream that is already running instead of staying black.
  const setVideo = useCallback((el) => {
    videoRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
      el.play?.().catch?.(() => {});
    }
  }, []);
  const [err, setErr] = useState(null); // null | "denied" | "unavailable"
  const [attempt, setAttempt] = useState(0);
  // Ask again (after the seller allowed the camera in the browser's site settings).
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const [landscape, setLandscape] = useState(() => typeof window !== "undefined" && window.innerWidth > window.innerHeight);

  useEffect(() => {
    const f = () => setLandscape(window.innerWidth > window.innerHeight);
    window.addEventListener("resize", f);
    window.addEventListener("orientationchange", f);
    return () => { window.removeEventListener("resize", f); window.removeEventListener("orientationchange", f); };
  }, []);

  useEffect(() => {
    if (!active) return undefined;
    let cancelled = false;
    setReady(false);
    setErr(null);
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error("no api"), { name: "NotSupportedError" });
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 2560 }, height: { ideal: 1920 } },
          audio: false,
        });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        const g = document.createElement("video");
        g.muted = true; g.playsInline = true; g.setAttribute("playsinline", ""); g.setAttribute("aria-hidden", "true");
        Object.assign(g.style, { position: "fixed", left: "0", top: "0", width: "2px", height: "2px", opacity: "0", pointerEvents: "none", zIndex: "-1" });
        g.srcObject = stream;
        document.body.appendChild(g);
        g.play().catch(() => {});
        grabRef.current = g;
        const v = videoRef.current;
        if (v) { v.srcObject = stream; await v.play().catch(() => {}); }
        setReady(true);
      } catch (e) {
        if (!cancelled) setErr(e?.name === "NotAllowedError" || e?.name === "SecurityError" ? "denied" : "unavailable");
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (grabRef.current) { grabRef.current.srcObject = null; grabRef.current.remove(); grabRef.current = null; }
    };
  }, [active, attempt]);

  // Grab the current frame as a JPEG File. `crop43`: cut the middle 4:3 out of a wider or taller frame
  // (listing photos are landscape 4:3). Data shots keep the whole frame.
  const capture = useCallback(async (crop43) => {
    // Right after a screen change the <video> is a new element with no frame yet: wait for a real frame
    // (readyState 2+, up to 3 s, restarting a paused preview) instead of capturing nothing or a black frame.
    const live = (el) => el && el.readyState >= 2 && el.videoWidth > 0;
    const pick = () => (live(grabRef.current) ? grabRef.current : live(videoRef.current) ? videoRef.current : null);
    let v = pick();
    for (let i = 0; i < 60 && !v; i++) {
      for (const el of [grabRef.current, videoRef.current]) if (el && el.paused && streamRef.current) el.play?.().catch?.(() => {});
      await new Promise((r) => setTimeout(r, 50));
      v = pick();
    }
    if (!v) return null;
    let sx = 0, sy = 0, sw = v.videoWidth, sh = v.videoHeight;
    // Cut the middle 4:3 out of the frame: exactly what the preview (object-cover in a 4:3 box) shows,
    // so an upright phone saves the same wide picture the seller framed.
    if (crop43) {
      if (sw / sh > 4 / 3) { const w = Math.round(sh * 4 / 3); sx = Math.round((sw - w) / 2); sw = w; }
      else { const h = Math.round(sw * 3 / 4); sy = Math.round((sh - h) / 2); sh = h; }
    }
    const k = Math.min(1, MAX_SIDE / Math.max(sw, sh));
    const c = document.createElement("canvas");
    c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    c.getContext("2d").drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height);
    // A canvas re-encode carries no EXIF, so no GPS position leaves the phone with the photo.
    return new Promise((resolve) => c.toBlob((b) => resolve(b ? new File([b], `shot-${Date.now()}.jpg`, { type: "image/jpeg" }) : null), "image/jpeg", 0.9));
  }, []);

  return { videoRef: setVideo, ready, err, landscape, capture, retry };
}
