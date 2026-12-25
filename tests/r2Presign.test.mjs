// CAR-VIDEO: the R2 upload link signer (supabase/functions/_shared/r2Presign.js).
// Checked against AWS's own published presigned-URL example (S3 docs, "Authenticating Requests:
// Using Query Parameters"), so a wrong byte in the HMAC chain fails here, not on a seller's phone.
import assert from 'node:assert/strict';
import { presignUrl, uriEncode, amzDate } from '../supabase/functions/_shared/r2Presign.js';
import { isDirectVideoUrl, videoKey } from '../supabase/functions/_shared/carVideo.js';

const url = await presignUrl({
  method: 'GET',
  host: 'examplebucket.s3.amazonaws.com',
  path: '/test.txt',
  region: 'us-east-1',
  accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
  secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  expires: 86400,
  date: new Date('2013-05-24T00:00:00Z'),
});
assert.ok(url.endsWith('X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404'), url);
assert.ok(url.includes('X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request'));

// Signed extra headers are listed in X-Amz-SignedHeaders, sorted.
const put = await presignUrl({
  method: 'PUT', host: 'acc.r2.cloudflarestorage.com', path: '/drevo-videos/cars/u1/a.mp4', region: 'auto',
  accessKeyId: 'k', secretAccessKey: 's', expires: 600, date: new Date('2026-12-25T00:00:00Z'),
  headers: { 'Content-Type': 'video/mp4', 'Content-Length': 20971520 },
});
assert.ok(put.includes('X-Amz-SignedHeaders=content-length%3Bcontent-type%3Bhost'), put);
assert.ok(put.startsWith('https://acc.r2.cloudflarestorage.com/drevo-videos/cars/u1/a.mp4?'));

assert.equal(uriEncode("a b/c(d)*", true), 'a%20b/c%28d%29%2A');
assert.equal(amzDate(new Date('2026-12-25T10:11:12.345Z')), '20261225T101112Z');

// Which video_url values are our own uploaded files (play in a <video>, can be posted), and which
// are YouTube / TikTok / Instagram links (embed only).
assert.equal(isDirectVideoUrl('https://video.drevo.my/cars/u1/abc.mp4'), true);
assert.equal(isDirectVideoUrl('https://pub-123.r2.dev/cars/u1/abc.MP4?x=1'), true);
assert.equal(isDirectVideoUrl('https://www.youtube.com/watch?v=abc'), false);
assert.equal(isDirectVideoUrl('http://video.drevo.my/a.mp4'), false);
assert.equal(isDirectVideoUrl('javascript:alert(1)//.mp4'), false);
assert.equal(isDirectVideoUrl(''), false);
assert.equal(isDirectVideoUrl(null), false);

assert.match(videoKey('11111111-2222-3333-4444-555555555555', new Date('2026-12-25T00:00:00Z'), 'abcd1234'), /^cars\/11111111-2222-3333-4444-555555555555\/202612\/[a-z0-9]+-abcd1234\.mp4$/);

console.log('r2Presign: all passed');
