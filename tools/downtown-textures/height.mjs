// Height from a normal map (OpenGL, green up): the surface whose slopes match it best, solved with a 2D FFT.
function fft(re, im, n, inverse) {
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const step = ((inverse ? 2 : -2) * Math.PI) / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const [c, s] = [Math.cos(step * k), Math.sin(step * k)], a = i + k, b = a + len / 2;
      const [x, y] = [re[b] * c - im[b] * s, re[b] * s + im[b] * c];
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
}
function fft2(re, im, n, inverse) {
  const [r, m] = [new Float64Array(n), new Float64Array(n)];
  for (let y = 0; y < n; y++) fft(re.subarray(y * n, y * n + n), im.subarray(y * n, y * n + n), n, inverse);
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) { r[y] = re[y * n + x]; m[y] = im[y * n + x]; }
    fft(r, m, n, inverse);
    for (let y = 0; y < n; y++) { re[y * n + x] = r[y]; im[y * n + x] = m[y]; }
  }
}
/** @param rgb normal map bytes, n x n, n a power of two. Returns n x n bytes, 0 = deepest. */
export function heightFromNormal(rgb, n) {
  const make = () => new Float64Array(n * n), [pr, pi, qr, qi] = [make(), make(), make(), make()];
  for (let i = 0; i < n * n; i++) {
    const z = Math.max(0.2, rgb[i * 3 + 2] / 127.5 - 1);
    pr[i] = -(rgb[i * 3] / 127.5 - 1) / z;
    qr[i] = (rgb[i * 3 + 1] / 127.5 - 1) / z;
  }
  fft2(pr, pi, n); fft2(qr, qi, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, u = (2 * Math.PI * (x < n / 2 ? x : x - n)) / n, v = (2 * Math.PI * (y < n / 2 ? y : y - n)) / n;
    // The small constant drops slow drifts across the tile, which are errors rather than shape
    const d = u * u + v * v + 0.0008, a = u * pr[i] + v * qr[i], b = u * pi[i] + v * qi[i];
    pr[i] = b / d; pi[i] = -a / d;
  }
  fft2(pr, pi, n, true);
  const sorted = Float64Array.from(pr).sort(), low = sorted[Math.floor(n * n * 0.005)], high = sorted[Math.floor(n * n * 0.995)];
  return Buffer.from(Uint8Array.from(pr, (h) => Math.max(0, Math.min(255, Math.round(((h - low) / (high - low)) * 255)))));
}
