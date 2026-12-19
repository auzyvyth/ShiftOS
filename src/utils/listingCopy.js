// The text a seller copies out of a listing: the WhatsApp post (buildCopyText)
// and the plain facts (buildListingFacts). Pure functions, kept out of
// CarForm.jsx so a page that only needs the text does not download the whole
// form, its photo drag-and-drop and the chassis decoder (~66 KB gz).
import { HIGH_VALUE_THRESHOLD } from "./financing.js";

// Reads a free-text "specs"/"features" box into the pieces the post shows.
//
// The old reader cut every line at every comma. Sellers type three kinds of
// text into these boxes, and only one of them is a comma list:
//   - a comma list ("Sunroof, 360 camera, HUD") → one bullet per item;
//   - a list already one per line, often pasted with "- " or "**bold**"
//     markdown → one bullet per line, the line kept whole;
//   - sentences ("Sharp, aggressive, and fully loaded.") → kept as written.
// Cutting all of it at commas gave bullets like "Sharp" / "aggressive" /
// "and fully loaded.", "Auction grade: (5" / "A)", "304PS" / "400Nm" and
// "• - Glass sunroof".
//
// Returns entries { kind: "item" | "text" | "heading" | "gap", text }.
// "item" is a bullet, "text" a sentence, "heading" a short title line,
// "gap" a blank line between groups (never first, last or doubled).
const DIVIDER_LINE = /^[\s━─═_=~*-]{3,}$/;
const BULLET_MARK = /^(?:[-*•·▪◦‣–—]|\d{1,2}[.)])\s+/;
const BARE_NUMBER = /^[\d.,/]+\s*[a-z%°]{0,4}$/i; // "2024", "866KM", "304PS"
const words = (s) => s.split(/\s+/).filter(Boolean).length;

// Commas inside numbers ("28,595") and brackets ("(5,A)") are not list breaks.
function commaPieces(line) {
  const kept = [];
  const mask = (m) => { kept.push(m); return `\uE000${kept.length - 1}\uE000`; };
  const masked = line
    .replace(/\([^()]*\)|\[[^[\]]*\]/g, mask)
    .replace(/\d,(?=\d)/g, mask);
  const unmask = (s) => s.replace(/\uE000(\d+)\uE000/g, (_, i) => kept[Number(i)]);
  return masked.split(",").map((p) => unmask(unmask(p)).trim()).filter(Boolean);
}

function isSentence(line) {
  const core = line.replace(/[\s\p{Extended_Pictographic}\uFE0F*_]+$/u, "");
  const n = words(core);
  if (/[.!?]["')\]]*$/.test(core) && n >= 4) {
    // "PB, BC, AW, HUD." is still a list, just with a full stop.
    const pieces = commaPieces(core.replace(/[.!?]+$/, ""));
    return !(pieces.length >= 4 && pieces.every((p) => words(p) <= 3));
  }
  if (/[a-z0-9)][.!?]\s+["'(]?[A-Z]/.test(core) && n >= 6) return true; // two sentences
  return n >= 14 && commaPieces(core).filter((p) => words(p) > 5).length >= 2;
}

// One line of a comma list → its items, or the line whole when cutting it would
// break one fact in two ("Adaptive dampers: Comfort, Sport", "304PS, 400Nm",
// "2024, unregistered Japan recond").
function listItems(line) {
  const pieces = commaPieces(line);
  if (pieces.length < 2) return pieces;
  if (/^[^,]*:/.test(line)) return [line.replace(/,\s*$/, "")];
  if (pieces.length <= 3 && pieces.some((p) => BARE_NUMBER.test(p))) return [line];
  pieces[pieces.length - 1] = pieces[pieces.length - 1].replace(/\.+$/, ""); // "…, alloy wheels."
  return pieces.filter(Boolean);
}

export function parseListText(raw) {
  const out = [];
  const gap = () => { if (out.length && out[out.length - 1].kind !== "gap") out.push({ kind: "gap", text: "" }); };
  for (const rawLine of String(raw || "").split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line || DIVIDER_LINE.test(line)) { gap(); continue; }
    const hashHeading = /^#{1,6}\s+/.test(line);
    line = line.replace(/^#{1,6}\s+/, "");
    const bullet = BULLET_MARK.test(line);
    line = line
      .replace(BULLET_MARK, "")
      .replace(/\*\*(.+?)\*\*/g, "*$1*") // markdown bold → WhatsApp bold
      .replace(/__(.+?)__/g, "_$1_")
      .trim();
    if (!line) continue;
    const allBold = /^\*[^*]+\*:?$/.test(line);
    if (!bullet && (hashHeading || (allBold && words(line) <= 6) || (/:$/.test(line) && words(line) <= 5))) {
      gap();
      out.push({ kind: "heading", text: allBold ? line : `*${line.replace(/\*/g, "")}*` });
    } else if (bullet) {
      out.push({ kind: "item", text: line });
    } else if (isSentence(line) || /^(?:#\S+\s*)+$/.test(line)) { // a sentence, or a row of hashtags
      out.push({ kind: "text", text: line });
    } else {
      listItems(line).forEach((t) => out.push({ kind: "item", text: t }));
    }
  }
  // A label left blank at the end ("Owners:") is dropped too.
  const last = () => out[out.length - 1];
  while (out.length && (last().kind === "gap" || (last().kind === "heading" && /:\*?$/.test(last().text)))) out.pop();
  return out;
}

// The section lines for one box, indented like the rest of the post.
function sectionLines(raw) {
  return parseListText(raw).map((e) =>
    e.kind === "gap" ? "" : e.kind === "item" ? `   • ${e.text}` : `   ${e.text}`,
  );
}

// The box as one line of facts: items and sentences, no headings or markup.
function factLine(raw) {
  return parseListText(raw)
    .filter((e) => e.kind === "item" || e.kind === "text")
    .map((e) => e.text.replace(/[*_]/g, ""))
    .join("; ");
}

// ─── Copy formatter (also exported for DashboardPage use) ────────────────────
export function buildCopyText(l) {
  const condLabel =
    { used: "Used", recon: "Recon", new: "New" }[l.condition] ||
    l.condition ||
    "";
  const condEmoji = { used: "🚗", recon: "✨", new: "🆕" }[l.condition] || "🚗";

  const hasDiscount =
    l.original_price && l.selling_price && l.original_price > l.selling_price;
  const discountPct = hasDiscount
    ? Math.round(
        ((l.original_price - l.selling_price) / l.original_price) * 100,
      )
    : 0;
  const isHot = discountPct >= 3;

  // Auto hashtags — built only from the listing's own name + features, never
  // generic budget tags ("#keretamurah" = "cheap car", "#keretabekas" = "used
  // car") that undersell the listing regardless of its price point.
  const brand = (l.brand || "").toLowerCase().replace(/\s+/g, "");
  const model = (l.model || "").toLowerCase().replace(/\s+/g, "");
  const isHighValue = Number(l.selling_price) > HIGH_VALUE_THRESHOLD;
  // Tags come from short feature ITEMS only: a sentence or a long item made
  // tags like "#adaptivesportsseatsplus18wayelectricwithmemory".
  const featureTags = parseListText(l.features)
    .filter((e) => e.kind === "item")
    .map((e) => `#${e.text.toLowerCase().replace(/[^a-z0-9]+/g, "")}`)
    .filter((f) => f.length > 1 && f.length <= 25);
  const tags = [...new Set([`#${brand}`, `#${model}`, ...featureTags])].filter((t) => t.length > 1).join(" ");

  const lines = [];
  lines.push(`━━━━━━━━━━━━━━━━━━━━`);
  lines.push(
    `${condEmoji} ${l.year || ""} ${l.brand || ""} ${l.model || ""}${l.variant ? " " + l.variant : ""} (${condLabel})`,
  );
  lines.push(`━━━━━━━━━━━━━━━━━━━━`);
  lines.push("");

  // Core info
  if (l.year) lines.push(`📅 Year        : ${l.year}`);
  if (l.registration_date)
    lines.push(`📋 Reg Date    : ${l.registration_date}`);
  if (l.mileage)
    lines.push(`🔢 Mileage     : ${Number(l.mileage).toLocaleString()} km`);
  if (l.engine_cc)
    lines.push(`⚙️  Engine      : ${Number(l.engine_cc).toLocaleString()}cc`);
  if (l.transmission) lines.push(`🔧 Transmission: ${l.transmission}`);
  if (l.fuel_type) lines.push(`⛽ Fuel        : ${l.fuel_type}`);
  if (l.body_type) lines.push(`🚘 Body Type   : ${l.body_type}`);
  if (l.colour) lines.push(`🎨 Colour      : ${l.colour}`);
  if (l.state || l.city)
    lines.push(
      `📍 Location    : ${[l.city, l.state].filter(Boolean).join(", ")}`,
    );
  if (l.vin_number) lines.push(`🔑 VIN         : ${l.vin_number}`);
  lines.push("");

  // Pricing
  lines.push(`💰 PRICING`);
  lines.push(`━━━━━━━━━━━━━━━━━━━━`);
  if (hasDiscount) {
    lines.push(`   Was  : RM ${Number(l.original_price).toLocaleString()}`);
    lines.push(
      `   Now  : RM ${Number(l.selling_price).toLocaleString()} ${isHot ? "🔥" : ""}`,
    );
    lines.push(
      `   Save : RM ${Number(l.original_price - l.selling_price).toLocaleString()} (${discountPct}% off)`,
    );
  } else {
    lines.push(`   Price: RM ${Number(l.selling_price).toLocaleString()}`);
  }
  lines.push("");

  // Features
  if (l.features && l.features.trim()) {
    lines.push(`✨ FEATURES`);
    lines.push(`━━━━━━━━━━━━━━━━━━━━`);
    lines.push(...sectionLines(l.features));
    lines.push("");
  }

  // Specs
  if (l.specs && l.specs.trim()) {
    lines.push(`🔩 SPECS`);
    lines.push(`━━━━━━━━━━━━━━━━━━━━`);
    lines.push(...sectionLines(l.specs));
    lines.push("");
  }

  // About / Options
  if (l.options && l.options.trim()) {
    lines.push(`📋 ABOUT THIS CAR`);
    lines.push(`━━━━━━━━━━━━━━━━━━━━`);
    // Every line indented, not just the first; runs of blank lines become one.
    l.options.trim().replace(/\n{3,}/g, "\n\n").split(/\r?\n/)
      .forEach((x) => lines.push(x.trim() ? `   ${x.trim()}` : ""));
    lines.push("");
  }

  lines.push(`📞 DM or WhatsApp to enquire!`);
  lines.push(
    isHighValue
      ? `Viewing by appointment · Bank financing available`
      : `Loan available ✅ Trade-in welcome ✅`,
  );
  lines.push("");
  lines.push(tags);
  lines.push(`━━━━━━━━━━━━━━━━━━━━`);

  return lines.join("\n");
}

// The same listing, as a plain fact sheet for an AI to write from.
//
// buildCopyText above is the finished WhatsApp post — dividers, emoji, a CTA.
// Feeding that to a model wastes tokens on decoration and invites it to copy
// the layout instead of writing something new. This is the same SOURCE FIELDS,
// stripped to labelled facts.
//
// It exists because the AI caption writer was being handed four things (name,
// price, mileage, and a comma-joined transmission/colour/fuel/body string)
// while the human-written copy carried the variant, condition, recon grade,
// features, specs, the seller's own description and the location. The model
// was writing about a car it had barely been told about.
//
// Empty fields are omitted rather than sent as "unknown" — a blank invites the
// model to fill it in, which is exactly what must not happen with a car spec.
export function buildListingFacts(l) {
  const condLabel =
    { used: "Used", recon: "Recon", new: "New" }[l.condition] || l.condition || "";
  const out = [];
  const add = (k, v) => { if (v !== null && v !== undefined && String(v).trim() !== "") out.push(`${k}: ${v}`); };

  add("Car", [l.year, l.brand, l.model, l.variant].filter(Boolean).join(" "));
  add("Condition", condLabel);
  if (l.is_recon) {
    add("Recon import", l.import_country || "yes");
    add("Auction grade", l.auction_grade);
    add("Interior grade", l.interior_grade);
  }
  add("Price", l.selling_price ? `RM ${Number(l.selling_price).toLocaleString("en-MY")}` : null);
  if (l.original_price && l.selling_price && Number(l.original_price) > Number(l.selling_price)) {
    add("Was priced", `RM ${Number(l.original_price).toLocaleString("en-MY")}`);
    add("Discount", `RM ${Number(l.original_price - l.selling_price).toLocaleString("en-MY")}`);
  }
  add("Mileage", l.mileage ? `${Number(l.mileage).toLocaleString()} km` : null);
  add("Registered", l.registration_date);
  add("Engine", l.engine_cc ? `${Number(l.engine_cc).toLocaleString()}cc` : null);
  add("Horsepower", l.horsepower ? `${l.horsepower} hp` : null);
  add("Transmission", l.transmission);
  add("Fuel", l.fuel_type);
  add("Body type", l.body_type);
  add("Colour", l.colour);
  add("Seats", l.seats);
  add("Previous owners", l.previous_owners);
  add("Location", [l.city, l.state].filter(Boolean).join(", "));
  add("Warranty", l.warranty_months ? `${l.warranty_months} months` : null);
  add("Features", factLine(l.features));
  add("Specs", factLine(l.specs));
  add("Seller's description", String(l.options || "").trim() || null);
  if (Array.isArray(l.included_services) && l.included_services.length) {
    add("Included with purchase", l.included_services.map((s) => s?.name || s).filter(Boolean).join(", "));
  }
  return out.join("\n");
}
