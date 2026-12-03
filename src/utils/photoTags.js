// SHOOT-1: which shot a photo is, so the car page can show the gallery the way it was taken
// (Exterior / Interior / Mechanical / Flaws, the Cars & Bids layout). No database column: the shoot
// names each file `shot-<shotId>-<time>.jpg` before upload (ShootFlow startUpload), and the storage
// path keeps that name, so the tag travels inside the photo's own URL. Photos from the plain photo
// picker (or taken before this) have no tag and show under "More photos".
// Kept tiny and import-free on purpose: the car page reads it. `npm run test:shot` checks that
// chapterOfShot agrees with the shot list in shotPlan.js for every shot.

// The gallery's groups. Tyres are their own group on the car page (owner, 2026-12-03) though the shoot
// takes them during the exterior walk-around.
export const PHOTO_CHAPTERS = ["exterior", "interior", "tyres", "mechanical", "flaws"];

// The file name the shoot gives a photo. `flaw_<n>` keys all become "flaw".
export const shotFileName = (key, now = Date.now()) =>
  `shot-${String(key).startsWith("flaw_") ? "flaw" : String(key).replace(/[^a-z0-9_]/g, "")}-${now}.jpg`;

// The shot id inside a photo URL, or null. An untagged shoot photo (`shot-1796...jpg`) is null.
export function shotIdOf(url) {
  const m = String(url || "").match(/shot-([a-z][a-z0-9_]*)-\d+\.[a-z]+(?:[?#]|$)/i);
  return m ? m[1].toLowerCase() : null;
}

export function chapterOfShot(id) {
  if (!id) return null;
  if (id === "flaw") return "flaws";
  if (/^tyre_/.test(id)) return "tyres";
  if (/^(ext_|wheel_)/.test(id)) return "exterior";
  if (/^int_/.test(id)) return "interior";
  if (["engine", "underbody", "spare"].includes(id)) return "mechanical";
  return null;
}

// [{ chapter, items: [{ url, index }] }] in chapter order, untagged photos last as "more".
// Null when no photo is tagged: the page then shows its plain gallery, unchanged.
export function groupPhotos(urls) {
  const list = Array.isArray(urls) ? urls : [];
  const by = {};
  let tagged = 0;
  list.forEach((url, index) => {
    const ch = chapterOfShot(shotIdOf(url)) || "more";
    if (ch !== "more") tagged++;
    (by[ch] = by[ch] || []).push({ url, index, shot: shotIdOf(url) });
  });
  if (!tagged) return null;
  return [...PHOTO_CHAPTERS, "more"].filter((c) => by[c]?.length).map((chapter) => ({ chapter, items: by[chapter] }));
}
