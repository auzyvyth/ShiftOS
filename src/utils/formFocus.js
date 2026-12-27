// Shared by CarForm and AddCarForm (FORM-ERR-1, owner 2026-12-02): when a form says "this is wrong",
// it must (1) say WHICH field and WHY, in words, (2) slide the page there smoothly, (3) mark the field.
// Fields opt in with a `data-field="<key>"` attribute on their wrapper.

const reduceMotion = () => {
  try { return !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches; } catch (_) { return false; }
};

const FIRST_INPUT = 'input:not([type="file"]):not([type="hidden"]):not([disabled]):not([data-proxy]), select:not([disabled]), button[data-select]:not([disabled]), button[data-datefield]:not([disabled]), textarea:not([disabled]), button[data-focus-target]';

/**
 * Smoothly bring the field `key` into the middle of the screen, then mark it.
 * - Waits up to ~1s for the field to exist (a step change renders it a moment later).
 * - Scrolls ONCE, smoothly. It never jumps: focus waits until the scroll has stopped, because
 *   focusing first opens the phone keyboard and makes the page lurch.
 * - Marks the field with a fading red ring (no ring animation under reduced motion).
 * Returns a cancel function. If the field never appears it does nothing (the message is still on screen).
 */
export function scrollToField(root, key, { focus = true, flash = true } = {}) {
  if (typeof document === "undefined" || !key) return () => {};
  let cancelled = false;
  let raf = 0;
  let timers = [];
  const started = Date.now();
  const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); };

  const find = () => {
    const scope = root || document;
    const esc = (window.CSS && CSS.escape) ? CSS.escape(key) : key;
    return scope.querySelector(`[data-field="${esc}"]`) || document.querySelector(`[data-field="${esc}"]`);
  };

  const go = (el) => {
    const smooth = !reduceMotion();
    try { el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "center", inline: "nearest" }); } catch (_) { el.scrollIntoView(); }
    // Mark the field as soon as the move starts, so the eye has something to follow.
    if (flash) ringField(el);
    if (!focus) return;
    const doFocus = () => {
      if (cancelled) return;
      const target = el.matches?.(FIRST_INPUT) ? el : el.querySelector?.(FIRST_INPUT);
      // preventScroll: the page is already where we want it.
      try { target?.focus?.({ preventScroll: true }); } catch (_) {}
    };
    if (!smooth) { doFocus(); return; }
    // Focus after the scroll settles: 'scrollend' where the browser has it, else a fixed wait.
    let done = false;
    const once = () => { if (done) return; done = true; doFocus(); };
    const scroller = el.closest?.("[data-scroll-root]") || window;
    try { scroller.addEventListener?.("scrollend", once, { once: true }); } catch (_) {}
    later(once, 700);
  };

  const tick = () => {
    if (cancelled) return;
    const el = find();
    if (el) { go(el); return; }
    if (Date.now() - started > 1000) return;
    raf = requestAnimationFrame(tick);
  };
  // One frame first: a state change that moves to another step has to paint before the field exists.
  raf = requestAnimationFrame(tick);

  return () => { cancelled = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = []; };
}

function ringField(el) {
  try {
    if (reduceMotion() || !el.animate) {
      const prev = el.style.boxShadow;
      el.style.boxShadow = "0 0 0 3px rgba(220,38,38,0.35)";
      setTimeout(() => { el.style.boxShadow = prev; }, 1600);
      return;
    }
    el.animate(
      [
        { boxShadow: "0 0 0 0 rgba(220,38,38,0)", offset: 0 },
        { boxShadow: "0 0 0 4px rgba(220,38,38,0.35)", offset: 0.25 },
        { boxShadow: "0 0 0 4px rgba(220,38,38,0.35)", offset: 0.7 },
        { boxShadow: "0 0 0 0 rgba(220,38,38,0)", offset: 1 },
      ],
      { duration: 1800, easing: "ease-out" },
    );
  } catch (_) {}
}

/**
 * Turn a thrown save error into words a person can act on, and say which field it is about when we can.
 * Never returns a raw database message as the only text. `t` is optional (the Lite/Premium form passes
 * its translator, the dealer form is English only).
 * Returns { message, fieldKey?, detail? }.
 */
export function friendlySaveError(err, t) {
  const tr = (key, fallback, vars) => {
    if (typeof t !== "function") return fallback.replace(/\{\{(\w+)\}\}/g, (_, k) => (vars && vars[k] != null ? vars[k] : ""));
    return t(key, { defaultValue: fallback, ...(vars || {}) });
  };
  const msg = String(err?.message || err?.error_description || "");
  const low = msg.toLowerCase();
  const code = err?.code || "";

  if (err?.name === "AbortError" || /timeout|timed out|statement timeout/.test(low) || code === "57014") {
    return { message: tr("formErrors.timeout", "The server took too long. Nothing was lost: check your signal and press the button again.") };
  }
  if (/failed to fetch|networkerror|network request failed|load failed|offline/.test(low)) {
    return { message: tr("formErrors.network", "No connection to the server. Nothing was lost: check your signal and press the button again.") };
  }
  if (code === "23505" || /duplicate key/.test(low)) {
    return { message: tr("formErrors.duplicate", "This car is already in your stock (same plate or chassis number). Check the plate and chassis number."), fieldKey: /vin|chassis/.test(low) ? "vin_number" : "plate_number" };
  }
  if (code === "23514" || /violates check constraint/.test(low)) {
    return { message: tr("formErrors.checkFailed", "One of the numbers is outside what we accept (for example a price, year or mileage). Check the highlighted figures."), fieldKey: /year/.test(low) ? "year" : /mileage/.test(low) ? "mileage" : /price/.test(low) ? "sellingPrice" : undefined };
  }
  if (code === "22003" || /out of range|numeric field overflow/.test(low)) {
    return { message: tr("formErrors.tooBig", "A number is too large. Check the price and mileage.") };
  }
  if (code === "22P02" || /invalid input syntax/.test(low)) {
    return { message: tr("formErrors.badValue", "A field has a value we cannot read (letters where a number should be). Check the numbers.") };
  }
  if (code === "23502") {
    const col = msg.match(/column "?([a-z_]+)"?/i)?.[1];
    const names = { brand: "Brand", model: "Model", year: "Year", mileage: "Mileage", colour: "Colour", selling_price: "Selling price", base_price: "Base price", state: "State", city: "City" };
    const keys = { brand: "brand", model: "model", year: "year", mileage: "mileage", colour: "colour", selling_price: "sellingPrice", base_price: "basePrice", state: "state", city: "city" };
    const nice = col ? (names[col] || col.replace(/_/g, " ")) : "";
    return { message: nice ? tr("formErrors.required", "{{field}} is required. Fill it in and try again.", { field: nice }) : tr("formErrors.requiredGeneric", "A required field is empty. Review the form."), fieldKey: col ? keys[col] : undefined };
  }
  if (code === "42501" || low.includes("row-level security")) {
    return { message: tr("formErrors.blocked", "Your account is not allowed to save this right now. If this is unexpected, contact support.") };
  }
  if (code === "413" || /payload too large|entity too large|exceeded the maximum allowed size/.test(low)) {
    return { message: tr("formErrors.fileTooLarge", "A file is too large. Use a smaller photo or document and try again.") };
  }
  if (/mime type|not supported|invalid.*type/.test(low)) {
    return { message: tr("formErrors.fileType", "That file type is not accepted. Use a JPG, PNG or WebP photo, or a PDF for documents.") };
  }
  // Anything else: say it plainly, keep the original text as the detail so support can read it.
  return {
    message: tr("formErrors.unknown", "We could not save this car. Nothing was lost: your answers are still here, so press the button again. If it keeps happening, tell support what is shown below."),
    detail: msg || undefined,
  };
}

/** Remove every half-finished car-form draft from this device (called on sign-out). */
export function clearFormDrafts() {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && (k.startsWith("carform_draft_") || k.startsWith("addcarform_draft_"))) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch (_) {}
}
