import assert from "node:assert/strict";
import { colourSlug, cleanColourImages, colourPhotoFor, modelColourNames, matchColourFile } from "../src/utils/colourPhotos.js";

assert.equal(colourSlug("  Armour  Silver! "), "armour-silver");
assert.deepEqual(cleanColourImages(null), {});
assert.deepEqual(cleanColourImages([1, 2]), {}, "an array is not a map");
assert.deepEqual(cleanColourImages({ "Snow White": "https://x/a.webp", Bad: "javascript:1", "": "https://x/b" }), { "Snow White": "https://x/a.webp" });
assert.equal(colourPhotoFor({ "Snow White": "https://x/a.webp" }, "snow  white"), "https://x/a.webp", "case and spaces ignored");
assert.equal(colourPhotoFor({ "Snow White": "https://x/a.webp" }, "Jet Grey"), null);
assert.equal(colourPhotoFor(undefined, "Snow White"), null);

const rows = [{ specs: { colours: ["Armour Silver", "Jet Grey"] } }, { specs: { colours: ["jet grey", "Snow White"] } }, { specs: null }, {}];
assert.deepEqual(modelColourNames(rows), ["Armour Silver", "Jet Grey", "Snow White"], "union, no duplicates, first spelling kept");

const cols = ["Grey", "Jet Grey", "Snow White", "Armour Silver"];
assert.equal(matchColourFile("proton-x70_armour-silver.png", cols), "Armour Silver");
assert.equal(matchColourFile("Snow White front.WEBP", cols), "Snow White");
assert.equal(matchColourFile("x70 jet grey.png", cols), "Jet Grey", "the longer colour wins");
assert.equal(matchColourFile("x70 grey.png", cols), "Grey");
assert.equal(matchColourFile("x70 greyish.png", cols), null, "whole words only");
assert.equal(matchColourFile("IMG_2231.png", cols), null);
console.log("colourPhotos ok");
