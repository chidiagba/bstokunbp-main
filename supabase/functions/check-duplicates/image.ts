import { decode, Image } from 'https://deno.land/x/imagescript@1.3.0/mod.ts';
import { imageSize } from 'npm:image-size@2.0.2';
import { dHash } from './hash.ts';

export const MAX_BYTES = 15 * 1024 * 1024;

export async function readImageBytes(raw: string, allowedHosts: string[]): Promise<Uint8Array> {
  const url = new URL(raw);
  if (url.protocol !== 'https:' || url.username || url.password || !allowedHosts.includes(url.host.toLowerCase())) {
    throw new Error('Image host not allowed');
  }
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(12000), headers: { Accept: 'image/jpeg' } });
  if (!response.ok) throw new Error(`Download failed (HTTP ${response.status})`);
  if (Number(response.headers.get('content-length') || 0) > MAX_BYTES) {
    await response.body?.cancel();
    throw new Error('Image too large');
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Empty image');
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) throw new Error('Image too large');
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => undefined); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

export function thumbnailUrl(raw: string, storageHost: string): string {
  const url = new URL(raw);
  if (url.host === storageHost && url.pathname.startsWith('/storage/v1/object/public/')) {
    url.pathname = url.pathname.replace('/storage/v1/object/public/', '/storage/v1/render/image/public/');
    url.search = new URLSearchParams({ width: '256', height: '256', resize: 'contain', quality: '80' }).toString();
  }
  return url.toString();
}

export async function hashImageFromUrl(raw: string, allowedHosts: string[], storageHost?: string): Promise<string> {
  // Hosted Edge Functions have a tight CPU budget. Let Storage decode/resize
  // full-resolution photos (including legacy HEIC) before fingerprinting.
  const target = storageHost ? thumbnailUrl(raw, storageHost) : raw;
  const bytes = await readImageBytes(target, allowedHosts);
  const size = imageSize(bytes);
  if (!size.width || !size.height || size.width * size.height > 16000000) throw new Error('Image dimensions exceed scan limit');
  if (!size.type || !['jpg', 'png', 'gif', 'tiff'].includes(size.type)) throw new Error('Photo format needs JPEG conversion');
  const decoded = await decode(bytes);
  const img = decoded instanceof Image ? decoded : decoded[0];
  if (!img) throw new Error('Could not decode photo');
  if (img.width > 256) img.resize(256, Image.RESIZE_AUTO);
  if (img.height > 256) img.resize(Image.RESIZE_AUTO, 256);
  return dHash(img);
}
