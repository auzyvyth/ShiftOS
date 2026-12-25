// Signed upload links for Cloudflare R2 (CAR-VIDEO, 2026-12-25).
//
// What it is: AWS Signature V4 "query string" signing, the scheme R2 speaks (it is S3-compatible),
// written out by hand with Web Crypto so it runs the same in Deno (edge functions) and Node (tests).
// No SDK: the whole job is one HMAC chain.
//
// Who uses it: supabase/functions/car-video-upload (a seller's phone asks for a link, then PUTs the
// shrunk video straight to R2; the file never passes through Supabase or Vercel).
// Tested by: tests/r2Presign.test.mjs, against AWS's own published example signature.
//
// Signed headers: host, plus whatever the caller passes in `headers` (car-video-upload signs
// content-type and content-length, so a link for a 20 MB MP4 cannot be used for anything else).

const enc = new TextEncoder();

function hex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function sha256Hex(text) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}
async function hmac(key, text) {
  const k = await crypto.subtle.importKey("raw", typeof key === "string" ? enc.encode(key) : key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, enc.encode(text));
}

// RFC 3986 encoding, as SigV4 wants it (encodeURIComponent leaves !'()* alone).
export function uriEncode(s, keepSlash = false) {
  const out = encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  return keepSlash ? out.replace(/%2F/g, "/") : out;
}

// "20130524T000000Z"
export function amzDate(d) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * Presign one request. Returns the full https URL.
 * @param {object} o
 * @param {string} o.method       "PUT" / "GET"
 * @param {string} o.host         e.g. "<account>.r2.cloudflarestorage.com"
 * @param {string} o.path         "/bucket/key" (not yet encoded)
 * @param {string} o.region       "auto" for R2
 * @param {string} o.accessKeyId
 * @param {string} o.secretAccessKey
 * @param {number} o.expires      seconds, at most 604800
 * @param {Date}   [o.date]       signing time (tests pass a fixed one)
 * @param {Record<string,string>} [o.headers] extra headers the request MUST send with these values
 */
export async function presignUrl(o) {
  const date = o.date || new Date();
  const stamp = amzDate(date);
  const day = stamp.slice(0, 8);
  const service = "s3";
  const scope = `${day}/${o.region}/${service}/aws4_request`;
  const hdrs = { host: o.host };
  for (const [k, v] of Object.entries(o.headers || {})) hdrs[k.toLowerCase()] = String(v).trim();
  const names = Object.keys(hdrs).sort();
  const signedHeaders = names.join(";");
  const query = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${o.accessKeyId}/${scope}`,
    "X-Amz-Date": stamp,
    "X-Amz-Expires": String(o.expires),
    "X-Amz-SignedHeaders": signedHeaders,
  };
  const qs = Object.keys(query).sort().map((k) => `${uriEncode(k)}=${uriEncode(query[k])}`).join("&");
  const canonicalUri = uriEncode(o.path, true);
  const canonical = [
    o.method,
    canonicalUri,
    qs,
    names.map((n) => `${n}:${hdrs[n]}\n`).join(""),
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", stamp, scope, await sha256Hex(canonical)].join("\n");
  let key = await hmac("AWS4" + o.secretAccessKey, day);
  key = await hmac(key, o.region);
  key = await hmac(key, service);
  key = await hmac(key, "aws4_request");
  const sig = hex(await hmac(key, toSign));
  return `https://${o.host}${canonicalUri}?${qs}&X-Amz-Signature=${sig}`;
}

// The R2 address of one object in one bucket (path style; works for every bucket name).
export function r2Host(accountId) {
  return `${accountId}.r2.cloudflarestorage.com`;
}
