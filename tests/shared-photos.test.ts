// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { setAccountOwner } from '@/lib/accountSession';
import { SharedPhotos } from '@/components/SharedPhotos';

const mocks = vi.hoisted(() => ({
  pending: vi.fn(),
  discard: vi.fn(),
  addListener: vi.fn(),
  read: vi.fn(),
  shrink: vi.fn(),
  put: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => 'android', isPluginAvailable: () => true },
  registerPlugin: () => mocks,
}));
vi.mock('@/lib/store', () => ({ photoDB: { put: mocks.put }, shrinkImage: mocks.shrink }));

it('imports cold-start shares only after confirmation and handles another share while open', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  setAccountOwner('photos-test');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const go = vi.fn();
  let pending = [
    { id: '100', type: 'image/jpeg', size: 4 },
    { id: '101', type: 'image/png', size: 4 },
  ];
  const remove = vi.fn(async () => {});
  let notify: (event: { failed: number }) => void = () => {};
  mocks.addListener.mockImplementation(async (_event, callback) => { notify = callback; return { remove }; });
  mocks.pending.mockImplementation(async () => ({ photos: pending }));
  mocks.discard.mockImplementation(async ({ ids }) => { pending = pending.filter((photo) => !ids.includes(photo.id)); });
  mocks.read.mockImplementation(async () => ({ data: btoa('ab') }));
  mocks.shrink.mockResolvedValue({ data: 'image', th: 'thumbnail' });
  mocks.put.mockResolvedValue(undefined);
  try {
    await act(async () => root.render(h(SharedPhotos, { go })));
    expect(host.textContent).toContain('Add 2 photos to Photos → General');
    expect(mocks.put).not.toHaveBeenCalled();
    await act(async () => [...host.querySelectorAll('button')].find((button) => button.textContent === 'Add to Photos')!.click());
    expect(mocks.read.mock.calls).toEqual([
      [{ id: '100', offset: 0 }], [{ id: '100', offset: 2 }],
      [{ id: '101', offset: 0 }], [{ id: '101', offset: 2 }],
    ]);
    expect(mocks.shrink.mock.calls.map(([file]) => [file.type, file.size])).toEqual([['image/jpeg', 4], ['image/png', 4]]);
    expect(mocks.put).toHaveBeenCalledWith(expect.objectContaining({ id: 101, album: 'General', share: 'Personal', data: 'image' }));
    expect(go).toHaveBeenCalledWith('photos', 'x');
    expect(pending).toEqual([]);

    pending = [{ id: '102', type: 'image/jpeg', size: 4 }];
    await act(async () => notify({ failed: 0 }));
    expect(host.textContent).toContain('Add 1 photo to Photos → General');
    await act(async () => [...host.querySelectorAll('button')].find((button) => button.textContent === 'Cancel')!.click());
    expect(mocks.put).toHaveBeenCalledTimes(2);
    expect(pending).toEqual([]);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    setAccountOwner('');
  }
  expect(remove).toHaveBeenCalled();
});
