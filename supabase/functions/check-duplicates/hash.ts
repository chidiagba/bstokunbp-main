/** 64-bit difference hash; no runtime dependencies so it can be unit tested. */
export function dHash(img: { width: number; height: number; bitmap: Uint8ClampedArray }): string {
  const W = 9, H = 8;
  const { width, height, bitmap } = img;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < W || height < H || bitmap.length !== width * height * 4) {
    throw new Error('Invalid or too-small image');
  }
  const sums = new Float64Array(W * H);
  const counts = new Uint32Array(W * H);
  for (let y = 0; y < height; y++) {
    const gy = Math.min(H - 1, Math.floor(y * H / height));
    for (let x = 0; x < width; x++) {
      const gx = Math.min(W - 1, Math.floor(x * W / width));
      const i = (y * width + x) * 4;
      sums[gy * W + gx] += 0.299 * bitmap[i] + 0.587 * bitmap[i + 1] + 0.114 * bitmap[i + 2];
      counts[gy * W + gx]++;
    }
  }
  let bits = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W - 1; x++) {
      bits += sums[y * W + x] / counts[y * W + x] > sums[y * W + x + 1] / counts[y * W + x + 1] ? '1' : '0';
    }
  }
  return bits;
}

export function isInformative(bits: string): boolean {
  if (!/^[01]{64}$/.test(bits)) return false;
  const ones = [...bits].filter(c => c === '1').length;
  return ones >= 8 && ones <= 56;
}
