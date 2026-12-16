/**
 * The dominant colour of a logo image, for the split circle a pair from two teams shows.
 *
 * The image is drawn small onto a canvas and its opaque pixels counted in coarse colour buckets; the fullest
 * bucket's average is the colour. Near-white and near-black pixels (a logo's background and outline, usually) count
 * only when the logo has nothing else. An image the browser will not let a canvas read (another origin without CORS
 * headers) or cannot load has no colour, and the caller draws that half neutral.
 */

const SAMPLE_SIZE = 32;
const cache = new Map<string, Promise<string | undefined>>();

type Bucket = { count: number; r: number; g: number; b: number };

function isBackdrop(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return min > 235 || max < 20;
}

/** RGBA pixel data → `rgb(r, g, b)` of its dominant colour, or undefined when no pixel is opaque. */
export function dominantColor(data: ArrayLike<number>): string | undefined {
  const colours = new Map<number, Bucket>();
  const backdrops = new Map<number, Bucket>();
  for (let index = 0; index + 3 < data.length; index += 4) {
    const [r, g, b, a] = [data[index], data[index + 1], data[index + 2], data[index + 3]];
    if (a < 128) continue;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const buckets = isBackdrop(r, g, b) ? backdrops : colours;
    const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
    bucket.count += 1;
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    buckets.set(key, bucket);
  }

  let best: Bucket | undefined;
  for (const bucket of (colours.size ? colours : backdrops).values()) {
    if (!best || bucket.count > best.count) best = bucket;
  }
  if (!best) return undefined;
  const channel = (sum: number) => Math.round(sum / best.count);
  return `rgb(${channel(best.r)}, ${channel(best.g)}, ${channel(best.b)})`;
}

function sample(src: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    const img = new Image();
    // asks for CORS so a cooperating server's logo can be read; a data: image needs nothing
    if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onerror = () => resolve(undefined);
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = SAMPLE_SIZE;
        canvas.height = SAMPLE_SIZE;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) return resolve(undefined);
        context.drawImage(img, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
        resolve(dominantColor(context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data));
      } catch {
        resolve(undefined); // a tainted canvas: the image is shown elsewhere, but its pixels cannot be read
      }
    };
    img.src = src;
  });
}

/** The logo's dominant colour, computed once per image address. */
export function logoDominantColor(src: string): Promise<string | undefined> {
  let pending = cache.get(src);
  if (!pending) {
    pending = sample(src);
    cache.set(src, pending);
  }
  return pending;
}
