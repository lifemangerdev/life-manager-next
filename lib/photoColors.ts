import { useEffect, useRef, useState } from 'react';

const COLORS = ['black', 'white', 'gray', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink', 'brown'] as const;
type PhotoColor = typeof COLORS[number];
const colorTerms = new Map<string, PhotoColor>(COLORS.map((color) => [color, color]));
colorTerms.set('grey', 'gray');
colorTerms.set('violet', 'purple');
colorTerms.set('cyan', 'teal');
colorTerms.set('turquoise', 'teal');

export const photoColorTerm = (word: string) => colorTerms.get(word);

function pixelColor(red: number, green: number, blue: number): PhotoColor {
  const max = Math.max(red, green, blue), min = Math.min(red, green, blue);
  const light = (max + min) / 510;
  const range = max - min;
  if (light < 0.10) return 'black';
  if (light > 0.92) return 'white';
  const saturation = range / (255 - Math.abs(max + min - 255));
  if (saturation < 0.15) return 'gray';
  const hue = (360 + 60 * (max === red ? (green - blue) / range : max === green ? (blue - red) / range + 2 : (red - green) / range + 4)) % 360;
  if (hue >= 345 || hue < 16) return light >= 0.67 ? 'pink' : 'red';
  if (hue < 49 && light < 0.46) return 'brown';
  if (hue < 44) return 'orange';
  if (hue < 72) return 'yellow';
  if (hue < 161) return 'green';
  if (hue < 199) return 'teal';
  if (hue < 251) return 'blue';
  if (hue < 303) return 'purple';
  return 'pink';
}

/** Ignore transparent pixels and colors that appear only in a few stray pixels. */
export function colorsInPixels(pixels: Uint8ClampedArray) {
  const counts = new Map<PhotoColor, number>();
  let visible = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 128) continue;
    const color = pixelColor(pixels[i], pixels[i + 1], pixels[i + 2]);
    counts.set(color, (counts.get(color) || 0) + 1);
    visible++;
  }
  return [...counts].filter(([, count]) => count >= Math.max(2, visible * 0.025)).map(([color]) => color);
}

function colorsInImage(src: string, signal: AbortSignal): Promise<PhotoColor[]> {
  return new Promise((resolve) => {
    const image = new Image();
    const finish = (colors: PhotoColor[] = []) => {
      clearTimeout(timeout);
      signal.removeEventListener('abort', cancel);
      image.onload = image.onerror = null;
      resolve(colors);
    };
    const cancel = () => { finish(); image.removeAttribute('src'); };
    const timeout = setTimeout(cancel, 5000);
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) return cancel();
    if (/^https?:/i.test(src)) image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.onerror = cancel;
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 64 / Math.max(image.naturalWidth, image.naturalHeight));
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) return finish();
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        finish(colorsInPixels(ctx.getImageData(0, 0, canvas.width, canvas.height).data));
      } catch { finish(); }
    };
    image.src = src;
  });
}

type PhotoSource = { id: string | number; th?: string; data?: string; url?: string };
const sourceOf = (photo: PhotoSource) => photo.th || photo.data || photo.url || '';

export function usePhotoColors(photos: PhotoSource[], enabled: boolean) {
  const cache = useRef(new Map<PhotoSource['id'], { src: string; colors: PhotoColor[] }>());
  const [, refresh] = useState(0);
  const entryFor = (photo: PhotoSource) => {
    const entry = cache.current.get(photo.id);
    return entry?.src === sourceOf(photo) ? entry : undefined;
  };
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const pending = photos.filter((photo) => sourceOf(photo) && cache.current.get(photo.id)?.src !== sourceOf(photo));
    const scan = async () => {
      for (let offset = 0; offset < pending.length && !controller.signal.aborted; offset += 4) {
        await Promise.all(pending.slice(offset, offset + 4).map(async (photo) => {
          const src = sourceOf(photo);
          const colors = await colorsInImage(src, controller.signal);
          if (!controller.signal.aborted) cache.current.set(photo.id, { src, colors });
        }));
        if (!controller.signal.aborted) refresh((version) => version + 1);
      }
    };
    void scan();
    return () => controller.abort();
  }, [photos, enabled]);
  return {
    scanning: enabled && photos.some((photo) => sourceOf(photo) && !entryFor(photo)),
    hasColor: (photo: PhotoSource, color: PhotoColor) => !!entryFor(photo)?.colors.includes(color),
  };
}
