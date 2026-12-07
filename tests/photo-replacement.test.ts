// @vitest-environment jsdom
import { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const { photo, get, put, shrink } = vi.hoisted(() => ({
  photo: { id: 7, date: '2026-10-30', album: 'Family', caption: 'Birthday', tags: ['family'], con: 5, th: 'old-thumb', _lite: true },
  get: vi.fn(async () => ({ data: 'old-full' })),
  put: vi.fn(async () => {}),
  shrink: vi.fn(async () => ({ data: 'new-full', th: 'new-thumb' })),
}));

vi.mock('@/lib/store', async (original) => {
  const store = await original<typeof import('@/lib/store')>();
  Object.assign(store.photoDB, { get, put });
  return {
    ...store,
    shrinkImage: shrink,
    useStore: () => ({ S: { albumCovers: { Family: 7 } }, list: () => [] }),
    usePhotos: () => {
      const [photos, setPhotos] = useState<object[]>([photo]);
      return { photos, updatePhoto: (next: object) => setPhotos([next]) };
    },
  };
});

it('replaces the opened image and keeps the photo record and album cover', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { Photos } = await import('@/components/pages/photos');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(Photos)));
    await act(async () => host.querySelector<HTMLButtonElement>('button.th')!.click());
    const lightbox = host.querySelector('.lbp')!;
    expect(lightbox.querySelector('img')?.getAttribute('src')).toBe('old-full');
    const input = lightbox.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(['image'], 'replacement.png', { type: 'image/png' });
    Object.defineProperty(input, 'files', { value: [file] });
    const picker = vi.spyOn(input, 'click');
    lightbox.querySelectorAll('button').forEach((button) => {
      if (button.textContent === 'Replace photo') button.click();
    });
    expect(picker).toHaveBeenCalledOnce();

    shrink.mockRejectedValueOnce(new Error('Unreadable image'));
    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(put).not.toHaveBeenCalled();
    expect(lightbox.querySelector('img')?.getAttribute('src')).toBe('old-full');

    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    const { _lite, ...details } = photo;
    expect(put).toHaveBeenCalledExactlyOnceWith({ ...details, data: 'new-full', th: 'new-thumb', edited: expect.any(String) });
    expect(lightbox.querySelector('img')?.getAttribute('src')).toBe('new-full');
    expect(host.querySelector('button.th img')?.getAttribute('src')).toBe('new-thumb');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
