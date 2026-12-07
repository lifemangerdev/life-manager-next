// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const photos = [
  { id: 1, album: 'Trip', caption: 'Day one', date: '2026-12-01', th: 'data:,' },
  { id: 2, album: 'Trip', caption: 'Day two', date: '2026-12-02', th: 'data:,' },
  { id: 3, album: 'Trip', caption: 'Pinned cover', date: '2026-12-01', pinned: 1, th: 'data:,' },
  { id: 4, album: 'Family', caption: 'Birthday', date: '2026-12-03', th: 'data:,' },
];
const saved: Record<string, any> = {};
let rerender: () => void;
const store = {
  S: saved, list: () => [],
  setKey: (key: string, update: (previous: any) => any) => {
    saved[key] = update(saved[key]);
    rerender();
  },
};
vi.mock('@/lib/store', async (original) => ({
  ...(await original<object>()),
  useStore: () => store,
  usePhotos: () => ({ photos, reload: async () => {} }),
  useFullSrc: () => '',
  photoDB: { updatedAt: async () => ({ 1: '2026-12-08T00:00:00Z', 2: '2026-12-06T00:00:00Z', 4: '2026-12-07T00:00:00Z' }) },
}));

it('reorders across dates in one album and keeps the order when reopened', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { Photos } = await import('@/components/pages/photos');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  rerender = () => root.render(h(Photos));
  const click = async (name: string) => {
    const button = [...host.querySelectorAll('button')].find((button) => button.textContent === name || button.getAttribute('aria-label') === name)!;
    await act(async () => { button.click(); });
  };
  const captions = () => [...host.querySelectorAll('.jgi .jg-cap')].map((caption) => caption.textContent);
  try {
    await act(async () => rerender());
    expect(captions()).toEqual(['Pinned cover', 'Birthday', 'Day two', 'Day one']);
    await click('Trip');
    await click('Rearrange photos');
    await click('Move Day one earlier');
    expect(saved.albumPhotoOrder).toEqual({ 'album:Trip': [3, 1, 2] });
    await click('Done');
    expect(captions()).toEqual(['Pinned cover', 'Day one', 'Day two']);

    await click('Rearrange photos');
    const row = (id: number) => host.querySelector(`.album-sort-row[data-sort-id="${id}"]`)!;
    vi.stubGlobal('scrollBy', vi.fn());
    const originalHitTest = document.elementFromPoint;
    document.elementFromPoint = () => row(1);
    const pointer = (type: string, target: EventTarget, x: number, y: number) => {
      target.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
        button: 0, pointerType: 'mouse', clientX: x, clientY: y,
      }));
    };
    try {
      await act(async () => {
        pointer('pointerdown', row(2), 0, 0);
        pointer('pointermove', window, 20, -1);
        pointer('pointerup', window, 20, -1);
      });
      expect(saved.albumPhotoOrder).toEqual({ 'album:Trip': [3, 2, 1] });
    } finally {
      document.elementFromPoint = originalHitTest;
      vi.unstubAllGlobals();
    }
    await act(async () => root.render(h(Photos, { key: 'reopened' })));
    await click('Trip');
    expect(captions()).toEqual(['Pinned cover', 'Day two', 'Day one']);
    await click('Family');
    expect(captions()).toEqual(['Birthday']);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('sorts photos by name, creation date and historical update date in both directions', async () => {
  localStorage.clear();
  const { Photos } = await import('@/components/pages/photos');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  Object.assign(photos[0], { created: '2026-12-05T00:00:00Z' });
  Object.assign(photos[1], { created: '2026-12-04T00:00:00Z' });
  Object.assign(photos[3], { edited: '2026-12-09T00:00:00Z' });
  try {
    await act(async () => root.render(h(Photos)));
    const control = host.querySelector<HTMLSelectElement>('[aria-label="Sort photos"]')!;
    const order = () => [...host.querySelectorAll('.jgi .jg-cap')].map((caption) => caption.textContent);
    const choose = async (value: string) => act(async () => {
      control.value = value;
      control.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect([...control.options].map((option) => option.text)).toEqual([
      'A to Z', 'Custom', 'Date created (ascending)', 'Date created (descending)',
      'Last edited/updated (ascending)', 'Last edited/updated (descending)',
    ]);
    await choose('az');
    expect(order()).toEqual(['Pinned cover', 'Birthday', 'Day one', 'Day two']);
    await choose('created-asc');
    expect(order()).toEqual(['Pinned cover', 'Birthday', 'Day two', 'Day one']);
    await choose('created-desc');
    expect(order()).toEqual(['Pinned cover', 'Day one', 'Day two', 'Birthday']);
    await choose('edited-asc');
    expect(order()).toEqual(['Pinned cover', 'Day two', 'Day one', 'Birthday']);
    await choose('edited-desc');
    expect(order()).toEqual(['Pinned cover', 'Birthday', 'Day one', 'Day two']);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.clear();
  }
});
