import assert from 'node:assert/strict';
import { Image, decode } from 'https://deno.land/x/imagescript@1.3.0/mod.ts';
import { dHash, isInformative } from './hash.ts';
import { MAX_BYTES, readImageBytes, thumbnailUrl } from './image.ts';

function picture(width = 180, height = 160, brighten = 0) {
  const bitmap = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const v = 110 + 35 * Math.sin(x / width * 18 + y / height * 5) + 25 * Math.cos(y / height * 17);
    const offset = (y * width + x) * 4;
    bitmap.set([v + brighten, v + brighten + 5, v + brighten + 12, 255], offset);
  }
  return { width, height, bitmap };
}
const distance = (a: string, b: string) => [...a].filter((bit, i) => bit !== b[i]).length;
Deno.test('fingerprints tolerate resize and brightness and reject uninformative images', () => {
  const hash = dHash(picture());
  assert.equal(hash.length, 64);
  assert(isInformative(hash));
  assert(distance(hash, dHash(picture(90, 80))) <= 4);
  assert(distance(hash, dHash(picture(180, 160, 20))) <= 4);
  assert.equal(isInformative('0'.repeat(64)), false);
  assert.equal(isInformative('1'.repeat(64)), false);
  assert.equal(isInformative('101'), false);
  assert.throws(() => dHash(picture(8, 8)));
  assert.throws(() => dHash({ width: 10, height: 8, bitmap: new Uint8ClampedArray(1) }));
});
Deno.test('JPEG recompression retains perceptual fingerprint', async () => {
  const source = picture();
  const image = new Image(source.width, source.height);
  image.bitmap.set(source.bitmap);
  const bytes = await image.encodeJPEG(40);
  const decoded = await decode(bytes);
  assert(decoded instanceof Image);
  assert(distance(dHash(source), dHash(decoded)) <= 4);
});
Deno.test('downloads reject arbitrary hosts and enforce streaming byte limit', async () => {
  const thumb = thumbnailUrl('https://example.test/storage/v1/object/public/vehicle-images/photo.heic', 'example.test');
  assert(thumb.includes('/storage/v1/render/image/public/'));
  assert(thumb.includes('width=256'));
  assert.equal(thumbnailUrl('https://other.test/photo.jpg', 'example.test'), 'https://other.test/photo.jpg');
  await assert.rejects(() => readImageBytes('http://example.test/image.jpg', ['example.test']), /host/);
  await assert.rejects(() => readImageBytes('https://evil.test/image.jpg', ['example.test']), /host/);
  const original = globalThis.fetch;
  try {
    globalThis.fetch = (() => Promise.resolve(new Response(new Uint8Array(MAX_BYTES + 1)))) as typeof fetch;
    await assert.rejects(() => readImageBytes('https://example.test/image.jpg', ['example.test']), /too large/);
    globalThis.fetch = (() => Promise.resolve(new Response(new Uint8Array(1), { headers: { 'content-length': String(MAX_BYTES + 1) } }))) as typeof fetch;
    await assert.rejects(() => readImageBytes('https://example.test/image.jpg', ['example.test']), /too large/);
  } finally { globalThis.fetch = original; }
});
