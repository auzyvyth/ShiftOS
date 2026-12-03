// SHOOT-1 shot list rules. Run: npm run test:shot
import assert from "node:assert/strict";
import { planFor, requiredIds, emptyState, shotDone, shotState, requiredLeft, canFinish, chapterProgress, nextShot, buildResult, toDraft, cleanPlate, plateOk, plateLooksUsual, vinOk, mileageOk, yearOk, CHAPTERS } from "../src/utils/shotPlan.js";

const quick = planFor("quick");
const full = planFor("full");

// The agreed counts: 15 required, 10 optional more in Full, same required list in both tiers.
// (The 4 optional wheel shots are covered by the 4 tyre shots when tyres are asked.)
assert.equal(quick.length, 15);
assert.equal(full.length, 25);
assert.ok(!full.some((x) => x.id.startsWith("wheel_")), "never a wheel AND a tyre shot of one corner");
assert.equal(requiredIds(full).length, 15);
assert.deepEqual(requiredIds(quick), requiredIds(full));
assert.ok(quick.every((x) => x.required), "Quick has no optional shot");
// Without the tyres column live there are no tyre shots and 11 required
assert.equal(planFor("quick", { tyres: false }).length, 11);
assert.equal(planFor("full", { tyres: false }).length, 25);
// by chapter: exterior 7 + 4 tyres + interior 3 + mechanical 1 (VIN)
const byChap = (p) => Object.fromEntries(CHAPTERS.map((c) => [c, p.filter((x) => x.chapter === c).length]));
assert.deepEqual(byChap(quick), { exterior: 11, interior: 3, mechanical: 1, flaws: 0 });
// ids are unique, the first shot is the hero
assert.equal(new Set(full.map((x) => x.id)).size, full.length);
assert.equal(quick[0].id, "ext_front_l34");
// plate and VIN photos are never public; everything else is
assert.deepEqual(full.filter((x) => !x.public).map((x) => x.id).sort(), ["plate", "vin"]);

// field rules
assert.equal(cleanPlate("  wxy  1234 "), "WXY 1234");
assert.ok(plateOk("W 1") && !plateOk("W") && !plateOk(""));
assert.ok(plateLooksUsual("WXY 1234") && plateLooksUsual("VBA1234A") && !plateLooksUsual("HELLO"));
assert.ok(vinOk("JTNGW3DH8K8012345"), "17-char VIN");
assert.ok(!vinOk("JTNGW3DH8K801234"), "16 chars");
assert.ok(!vinOk("JTNGW3DH8K8012I45"), "contains I");
assert.ok(mileageOk("48,210") && mileageOk("0") && !mileageOk("") && !mileageOk("abc") && !mileageOk("1234567"));

// a data shot needs its fact: photo alone is not enough
const st = emptyState("quick", "Toyota", "Alphard");
const odo = quick.find((x) => x.id === "int_odo");
st.shots.int_odo = { taken: true };
assert.equal(shotDone(odo, st), false, "photo without mileage");
st.f.mileage = "48210";
assert.equal(shotDone(odo, st), true);
// tyre: brand + size + DOT (or "cannot read")
const tyre = quick.find((x) => x.id === "tyre_fl");
st.shots.tyre_fl = { taken: true };
st.f.tyres.fl = { brand: "Michelin", size: "205/55R16", dot: "" };
assert.equal(shotDone(tyre, st), false);
st.f.tyres.fl.dotUnreadable = true;
assert.equal(shotDone(tyre, st), true);
// a required shot cannot be skipped into done
const front = quick.find((x) => x.id === "ext_front");
st.shots.ext_front = { skipped: true };
assert.equal(shotDone(front, st), false);
assert.equal(shotState(front, st), "todo");
// an optional one can
const rear = full.find((x) => x.id === "int_rear_seats");
st.shots.int_rear_seats = { skipped: true };
assert.equal(shotState(rear, st), "skipped");

// finishing needs every required shot, and nothing else
const st2 = emptyState("full", "Toyota", "Alphard");
assert.equal(canFinish(full, st2), false);
assert.equal(requiredLeft(full, st2).length, 15);
for (const x of full.filter((y) => y.required)) st2.shots[x.id] = { taken: true, url: `https://x/${x.id}.jpg` };
st2.f = { plate: "wxy 1234", vin: "jtngw3dh8k8012345", mileage: "48,210", tyres: Object.fromEntries(["fl", "fr", "rl", "rr"].map((p) => [p, { brand: "Michelin", size: "205/55R16", dot: "2424" }])) };
assert.equal(canFinish(full, st2), true);
assert.equal(nextShot(full, st2), full.find((x) => !x.required && !st2.shots[x.id]), "next is the first optional left");

// result: public photos in plan order, never the plate or VIN photo, flaws last
st2.flaws = [{ url: "https://x/flaw1.jpg" }, { url: "" }];
const res = buildResult(full, st2);
assert.equal(res.images[0], "https://x/ext_front_l34.jpg");
assert.ok(!res.images.some((u) => /plate|vin/.test(u)), "plate / VIN photo never public");
assert.equal(res.images.at(-1), "https://x/flaw1.jpg");
assert.equal(res.plate_number, "WXY 1234");
assert.equal(res.vin_number, "JTNGW3DH8K8012345");
assert.equal(res.mileage, "48210");
assert.deepEqual(res.tyres.fl, { brand: "Michelin", size: "205/55R16", dot: "2424" });

// progress
const prog = chapterProgress(full, st2);
assert.equal(prog[0].required, 11);
assert.equal(prog[0].requiredDone, 11);
assert.equal(prog[0].finished, false, "optional exterior shots still open");

// draft: URLs and typed facts survive, un-uploaded photos do not
const st3 = emptyState("quick");
st3.shots.ext_front = { taken: true };                       // never uploaded
st3.shots.ext_side_l = { taken: true, url: "https://x/a.jpg" };
st3.shots.plate = { taken: true };
st3.f.plate = "WXY 1234";
const d = toDraft(st3);
assert.equal(d.state.shots.ext_front.taken, undefined);
assert.equal(d.state.shots.ext_side_l.url, "https://x/a.jpg");
assert.equal(d.state.shots.plate.factOnly, true);
const back = d.state;
assert.equal(shotDone(quick.find((x) => x.id === "plate"), back), true, "plate fact alone counts after a restore");
assert.equal(shotDone(quick.find((x) => x.id === "ext_front"), back), false, "retake the photo that never uploaded");
// Year: carried to the form so the spec table can fill engine, gearbox, body, seats.
assert.equal(yearOk("2019"), true);
assert.equal(yearOk("1979"), false);
assert.equal(yearOk(String(new Date().getFullYear() + 2)), false);
const sy = emptyState("quick", "Proton", "Iriz", 2019);
assert.equal(buildResult(quick, sy).year, "2019");
assert.equal(buildResult(quick, emptyState("quick", "Proton", "Iriz", "abc")).year, "");
// Photo tags (car page gallery): the prefix rule agrees with the shot list, and URLs round-trip.
import("../src/utils/photoTags.js").then(({ chapterOfShot, shotIdOf, shotFileName, groupPhotos }) => {
  for (const x of full.filter((s) => s.public)) assert.equal(chapterOfShot(x.id), x.kind === "tyre" ? "tyres" : x.chapter, `chapter of ${x.id}`);
  assert.equal(chapterOfShot("flaw"), "flaws");
  const u = (k) => `https://x.supabase.co/storage/v1/object/public/car-images/u1/17-abc-${shotFileName(k, 1796)}`;
  assert.equal(shotIdOf(u("ext_front_l34")), "ext_front_l34");
  assert.equal(shotIdOf(u("flaw_17")), "flaw");
  assert.equal(shotIdOf("https://x/u1/17-abc-shot-1796297575459.jpg"), null, "old untagged shoot photo");
  assert.equal(shotIdOf("https://x/u1/17-abc-IMG_2041.jpg"), null);
  assert.equal(groupPhotos(["https://x/a.jpg"]), null, "nothing tagged = plain gallery");
  const g = groupPhotos([u("int_dash"), "https://x/a.jpg", u("ext_front"), u("tyre_rl"), u("engine"), u("flaw_1")]);
  assert.deepEqual(g.map((c) => c.chapter), ["exterior", "interior", "tyres", "mechanical", "flaws", "more"]);
  assert.equal(g[0].items[0].index, 2, "keeps the photo's place in the full list");
  console.log("shotPlan: ok");
});

// ---- SHOOT-EDIT: reopen a finished shoot from the form --------------------
{
  const { seedFromForm, formHasShoot, shotUrls, mergeShootImages } = await import("../src/utils/shotPlan.js");
  const { shotIdOf } = await import("../src/utils/photoTags.js");
  const u = (id, n = 1) => `https://x.supabase.co/storage/v1/object/public/car-images/u/shot-${id}-${n}.jpg`;
  const form = {
    brand: "Proton", model: "X50", year: "2022", plate_number: "wxy 1234", vin_number: "", mileage: "48210",
    images: [u("ext_front_l34"), "https://x/plain.jpg", u("ext_front"), u("flaw", 9), u("tyre_fl")],
    tyres: { fl: { brand: "Michelin", size: "205/55R16", dot: "2423" }, fr: { brand: "Michelin", size: "205/55R16", dot: "2423" } },
    damageMap: [{ x: 1, y: 2, v: 2 }],
  };
  const st = seedFromForm(form, shotIdOf);
  assert.equal(st.tier, "full");
  assert.equal(st.shots.ext_front.url, u("ext_front"));
  assert.ok(st.shots.plate.factOnly && !st.shots.vin, "plate fact counts, empty VIN does not");
  assert.equal(st.f.mileage, "48210");
  assert.ok(st.shots.tyre_fr.factOnly && !st.shots.tyre_fr.taken, "typed tyre with no photo can be fixed");
  assert.deepEqual(st.damageMap, form.damageMap);
  assert.ok(!Object.keys(st.shots).includes("flaw"), "flaw photos are not a shot");
  assert.ok(formHasShoot(form, shotIdOf) && !formHasShoot({ images: ["https://x/a.jpg"] }, shotIdOf));
  assert.ok(formHasShoot({ images: [], tyres: { fl: { brand: "Toyo" } } }, shotIdOf));
  // retake the front: same place in the list, nothing else moves; a first-time shot goes on the end
  const plan = planFor("full");
  st.shots.ext_front = { taken: true, url: u("ext_front", 2) };
  st.shots.int_dash = { taken: true, url: u("int_dash", 3) };
  const merged = mergeShootImages(form.images, shotUrls(plan, st), [u("flaw", 10)], shotIdOf);
  assert.deepEqual(merged, [u("ext_front_l34"), "https://x/plain.jpg", u("ext_front", 2), u("flaw", 9), u("tyre_fl"), u("int_dash", 3), u("flaw", 10)]);
  // a retake started and abandoned (no url) keeps the old photo
  const st2 = seedFromForm(form, shotIdOf);
  st2.shots.ext_front = { taken: false };
  assert.deepEqual(mergeShootImages(form.images, shotUrls(plan, st2), [], shotIdOf), form.images);
  // never past 30
  assert.equal(mergeShootImages(Array.from({ length: 30 }, (_, i) => `https://x/${i}.jpg`), { int_dash: u("int_dash") }, [], shotIdOf).length, 30);
}
console.log("shotPlan edit: ok");
