import React, { useEffect, useRef } from "react";
import { createPixelCar, carLayout } from "./pixelCar";

const FRAME_MS = 1000 / 30; // 30 fps: smooth enough, kind to phone batteries

// The login artwork: beside the card on desktop, the loading screen on phones.
// Decorative only. With "reduce motion" on, it paints one still frame and never
// starts the loop. `from` = seconds into the animation to start at.
export default function LoginArt({ className, inset = 0, breakpoint = 860, from = 0 }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!ctx) return undefined;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    let car = null;
    let width = 0;
    let height = 0;
    let raf = 0;
    let last = 0;
    let clock = from;
    let pointer = null;

    const rect = (x, y, w, h, colour, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = colour;
      ctx.fillRect(x, y, w, h);
    };

    const paint = () => {
      if (!car) return;
      ctx.clearRect(0, 0, width, height);
      car.draw(clock, rect, pointer);
      ctx.globalAlpha = 1;
    };

    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (now - last < FRAME_MS - 2) return;
      // A hidden tab stops the loop; cap the step so it resumes where it was.
      clock += last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      paint();
    };

    const start = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (reduce.matches) {
        clock = 0.9;
        paint();
      } else raf = requestAnimationFrame(tick);
    };

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const covered = window.innerWidth > breakpoint ? inset : 0;
      car = createPixelCar({ width, height, ...carLayout(width, height, covered) });
      paint();
    };

    const move = (e) => {
      const box = canvas.getBoundingClientRect();
      pointer = { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const leave = () => { pointer = null; };

    const watcher = new ResizeObserver(resize);
    watcher.observe(canvas);
    resize();
    start();
    reduce.addEventListener?.("change", start);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", leave, { passive: true });
    window.addEventListener("pointercancel", leave, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);

    return () => {
      cancelAnimationFrame(raf);
      watcher.disconnect();
      reduce.removeEventListener?.("change", start);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", leave);
      window.removeEventListener("pointercancel", leave);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [inset, breakpoint, from]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
