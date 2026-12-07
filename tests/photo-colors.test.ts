// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { colorsInPixels } from '@/lib/photoColors';

const rgba = (...runs: [count: number, red: number, green: number, blue: number, alpha: number][]) =>
  new Uint8ClampedArray(runs.flatMap(([count, ...pixel]) => Array.from({ length: count }, () => pixel).flat()));
const thumbnails = new Map([
  ['data:,red', rgba([100, 230, 24, 30, 255])],
  ['data:,blue', rgba([100, 24, 75, 230, 255])],
  ['data:,gray', rgba([100, 128, 128, 128, 255])],
]);
const photos = [
  { id: 1, title: 'Castle', caption: 'Castle', date: '2026-12-04', album: 'Trip', th: 'data:,red' },
  { id: 2, caption: 'Sea', date: '2026-12-04', album: 'Trip', th: 'data:,blue' },
  { id: 3, caption: 'Red sign in black and white', date: '2026-12-04', album: 'Trip', th: 'data:,gray' },
];
vi.mock('@/lib/store', async (original) => ({
  ...(await original<object>()),
  useStore: () => ({ S: {}, list: () => [] }),
  usePhotos: () => ({ photos, reload: async () => {} }),
  useFullSrc: () => '',
}));

it('recognizes secondary colors while ignoring transparent pixels and stray colors', () => {
  expect(colorsInPixels(rgba(
    [90, 245, 245, 245, 255],
    [8, 235, 30, 40, 255],
    [1, 30, 230, 40, 255],
    [30, 30, 40, 240, 0],
  ))).toEqual(['white', 'red']);
});

it('matches photo pixels and text in the same Photos search', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  class SampleImage {
    naturalWidth = 10;
    naturalHeight = 10;
    onload: (() => void) | null = null;
    srcValue = '';
    set src(value: string) {
      this.srcValue = value;
      queueMicrotask(() => this.onload?.());
    }
    removeAttribute() {}
  }
  vi.stubGlobal('Image', SampleImage);
  const canvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
    let source = '';
    return {
      drawImage: (image: SampleImage) => { source = image.srcValue; },
      getImageData: () => ({ data: thumbnails.get(source) }),
    } as unknown as CanvasRenderingContext2D;
  });
  const { Photos } = await import('@/components/pages/photos');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Photos)));
    const input = host.querySelector<HTMLInputElement>('[aria-label="Search photos"]')!;
    const search = (text: string) => act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const names = () => [...host.querySelectorAll('.jg-cap')].map((element) => element.textContent);
    await search('red');
    expect(names()).toEqual(['Red sign in black and white', 'Castle']);
    await search('red castle');
    expect(names()).toEqual(['Castle']);
    await search('blue');
    expect(names()).toEqual(['Sea']);
    await search('grey');
    expect(names()).toEqual(['Red sign in black and white']);
    expect(canvas).toHaveBeenCalledTimes(3);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    canvas.mockRestore();
    vi.unstubAllGlobals();
  }
});
