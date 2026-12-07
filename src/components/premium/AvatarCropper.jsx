import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { X, Minus, Plus } from "lucide-react";
import { useModalHistory } from "../../hooks/useModalHistory";
import { AVATAR_ZOOM, AVATAR_OUT, cropSource, clampPan, cropCss, avatarAdvice } from "../../utils/avatarCrop";

// AVATAR-SQUARE (owner, 2026-12-06). Opens BEFORE a profile photo is saved. The photo is always saved as a
// SQUARE; every surface draws it inside a circle, so the frame shows that circle (the dark corners are what
// gets hidden) and the seller moves and zooms until it looks right. Cancel = nothing is saved.
// One component for signup, Lite and Premium settings. theme="light" is the signup page, "dark" the panels.

const THEMES = {
  dark: { card: "#111318", text: "#f3f4f6", muted: "#9ca3af", raised: "#181b21", accent: "#dc2626", onAccent: "#fff", frame: "#0b0c0f" },
  light: { card: "#ffffff", text: "#111827", muted: "#6b7280", raised: "#f3f4f6", accent: "#dc2626", onAccent: "#fff", frame: "#e5e7eb" },
};

export default function AvatarCropper({ file, theme = "dark", busy = false, onApply, onCancel }) {
  const { t } = useTranslation();
  const tr = (k, fb, o) => t(`avatarCrop.${k}`, { defaultValue: fb, ...o });
  const C = THEMES[theme] || THEMES.dark;
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  const [nat, setNat] = useState(null);      // { w, h } of the picked photo
  const [zoom, setZoom] = useState(AVATAR_ZOOM.def);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const frameRef = useRef(null);
  const imgRef = useRef(null);
  const drag = useRef(null);

  useModalHistory(true, onCancel);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const css = nat ? cropCss(nat, zoom, pan) : null;
  const advice = nat ? avatarAdvice(nat) : null;
  const working = busy || saving;

  const setZoomClamped = (z) => {
    const v = Math.min(AVATAR_ZOOM.max, Math.max(AVATAR_ZOOM.min, z));
    setZoom(v);
    if (nat) setPan((p) => clampPan(nat, v, p));
  };
  const onPointerDown = (e) => {
    if (!nat || working) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, from: pan };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || !nat) return;
    const F = frameRef.current?.clientWidth || 1;
    // The photo follows the finger. pan counts FRAME widths (one frame = the kept square), so a drag of
    // dx screen px is dx / frame width, whatever the zoom.
    setPan(clampPan(nat, zoom, { x: d.from.x + (e.clientX - d.x) / F, y: d.from.y + (e.clientY - d.y) / F }));
  };
  const endDrag = () => { drag.current = null; };
  const onKeyDown = (e) => {
    const step = 0.04;
    const dir = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (dir && nat) { e.preventDefault(); setPan((p) => clampPan(nat, zoom, { x: p.x + dir[0], y: p.y + dir[1] })); }
    if (e.key === "+" || e.key === "=") setZoomClamped(zoom + 0.2);
    if (e.key === "-") setZoomClamped(zoom - 0.2);
  };

  const apply = async () => {
    if (!nat || !imgRef.current) return;
    setSaving(true);
    try {
      const { sx, sy, size } = cropSource(nat, zoom, pan);
      const canvas = document.createElement("canvas");
      canvas.width = AVATAR_OUT;
      canvas.height = AVATAR_OUT;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff"; // a see-through photo gets a white square, the file is a JPEG
      ctx.fillRect(0, 0, AVATAR_OUT, AVATAR_OUT);
      ctx.drawImage(imgRef.current, sx, sy, size, size, 0, 0, AVATAR_OUT, AVATAR_OUT);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
      if (!blob) throw new Error("no_blob");
      await onApply(blob);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const pill = (on) => ({ height: 42, padding: "0 20px", borderRadius: 99, border: "none", cursor: working ? "wait" : "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 600, background: on ? C.accent : C.raised, color: on ? C.onAccent : C.muted, opacity: working ? 0.7 : 1 });
  const round = { width: 34, height: 34, borderRadius: 99, border: "none", background: C.raised, color: C.text, display: "grid", placeItems: "center", cursor: "pointer", flex: "none" };

  return createPortal(
    <div onClick={working ? undefined : onCancel} style={{ position: "fixed", inset: 0, zIndex: 10050, background: "rgba(0,0,0,0.65)", backdropFilter: "blur(4px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={tr("title", "Adjust your photo")}
        style={{ width: "100%", maxWidth: 420, maxHeight: "92vh", overflowY: "auto", background: C.card, color: C.text, borderRadius: 20, padding: 20, boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 6 }}>
          <p style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>{tr("title", "Adjust your photo")}</p>
          <button type="button" onClick={onCancel} disabled={working} aria-label={tr("cancel", "Cancel")} style={round}><X size={16} /></button>
        </div>
        <p style={{ margin: "0 0 14px", fontSize: 13, color: C.muted, lineHeight: 1.5 }}>
          {tr("hint", "Your photo is shown as a circle. Drag it to move, and zoom until your face sits inside the circle.")}
        </p>

        <div ref={frameRef} tabIndex={0} onKeyDown={onKeyDown} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}
          style={{ position: "relative", width: "100%", aspectRatio: "1 / 1", borderRadius: 14, overflow: "hidden", background: C.frame, touchAction: "none", outline: "none", userSelect: "none", WebkitUserSelect: "none", cursor: nat ? (drag.current ? "grabbing" : "grab") : "default" }}>
          <img ref={imgRef} src={url} alt="" draggable={false}
            onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            onError={() => setFailed(true)}
            style={{ position: "absolute", maxWidth: "none", height: "auto", userSelect: "none", pointerEvents: "none", ...(css || { width: "100%", left: 0, top: 0, opacity: 0 }) }} />
          {/* The circle: what stays is inside the ring, the dim corners are hidden on the page. */}
          <div style={{ position: "absolute", inset: 0, boxSizing: "border-box", borderRadius: "50%", boxShadow: "0 0 0 999px rgba(0,0,0,0.58)", border: "2px solid rgba(255,255,255,0.9)", pointerEvents: "none" }} />
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14 }}>
          <button type="button" onClick={() => setZoomClamped(zoom - 0.25)} disabled={working || zoom <= AVATAR_ZOOM.min} aria-label={tr("smaller", "Smaller")} style={round}><Minus size={16} /></button>
          <input type="range" min={AVATAR_ZOOM.min} max={AVATAR_ZOOM.max} step={0.01} value={zoom} disabled={working} aria-label={tr("zoom", "Zoom")}
            onChange={(e) => setZoomClamped(Number(e.target.value))} style={{ flex: 1, accentColor: C.accent, minWidth: 0 }} />
          <button type="button" onClick={() => setZoomClamped(zoom + 0.25)} disabled={working || zoom >= AVATAR_ZOOM.max} aria-label={tr("bigger", "Bigger")} style={round}><Plus size={16} /></button>
        </div>

        {/* How it will look on the page: the same crop, round, at a small size. */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 14 }}>
          <div style={{ position: "relative", width: 56, height: 56, borderRadius: "50%", overflow: "hidden", background: C.frame, flex: "none" }}>
            {css && <img src={url} alt="" draggable={false} style={{ position: "absolute", maxWidth: "none", height: "auto", ...css }} />}
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: C.muted, lineHeight: 1.45 }}>{tr("onPage", "This is how it shows on your page, in chat and on your cards.")}</p>
        </div>

        {advice === "small" && <p style={{ margin: "12px 0 0", fontSize: 12.5, color: C.muted }}>{tr("small", "This photo is small, so it may look blurry. A bigger photo looks sharper.")}</p>}
        {failed && <p role="alert" style={{ margin: "12px 0 0", fontSize: 12.5, color: "#f87171" }}>{tr("failed", "Couldn't use this photo. Try another one.")}</p>}

        <div style={{ display: "flex", gap: 8, marginTop: 18, justifyContent: "flex-end" }}>
          <button type="button" onClick={onCancel} disabled={working} style={pill(false)}>{tr("cancel", "Cancel")}</button>
          <button type="button" onClick={apply} disabled={working || !nat} style={pill(true)}>{working ? tr("saving", "Saving...") : tr("use", "Use this photo")}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
