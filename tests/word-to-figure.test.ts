// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { relatedChanges, restoreRelated } from '@/lib/recovery';

const store = vi.hoisted(() => ({
  S: { prof: {}, me: {} },
  list: vi.fn<(key: string) => any[]>(),
  add: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
  transaction: vi.fn((action: () => void) => action()),
}));
vi.mock('@/lib/store', async (original) => ({ ...await original<object>(), useStore: () => store }));

it.each([
  { destination: 'nm', label: 'Figures', hasMatch: false },
  { destination: 'nm', label: 'Figures', hasMatch: true },
  { destination: 'ven', label: 'Organizations / Vendors', hasMatch: false },
  { destination: 'ven', label: 'Organizations / Vendors', hasMatch: true },
])('transfers the word to $label (existing entry: $hasMatch)', async ({ destination, label, hasMatch }) => {
  vi.clearAllMocks();
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  const photo = { id: 'word-1-photo', type: 'link', url: 'https://example.com/cover.jpg' };
  const words = [
    { id: 1, word: 'Ada Lovelace', pos: 'Noun', photo, meaning: 'Mathematician', html: '<p>Analytical Engine</p>', tags: ['reference'] },
    { id: 2, parent: '1', word: 'Notes on the Engine', pos: 'Noun', picTried: true },
  ];
  const logo = { id: 'ven-3-logo', type: 'link', url: 'https://example.com/logo.jpg' };
  const existing = { id: 3, name: ' ada lovelace ', notes: 'Existing notes', logo, tags: ['wholesale'] };
  const rows: Record<string, any[]> = { word: words, [destination]: hasMatch ? [existing] : [], wtpl: [{ id: 1 }] };
  store.list.mockImplementation((k) => rows[k] || []);
  const { Words } = await import('@/components/pages/lists');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(Words)));
    await act(async () => host.querySelector<HTMLButtonElement>(`button[aria-label="Move Ada Lovelace to ${label}"]`)!.click());
    expect(store.del).not.toHaveBeenCalled();
    const confirm = [...host.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find((button) => button.textContent === `Move to ${label}`);
    await act(async () => confirm!.click());
    expect(store.transaction).toHaveBeenCalledOnce();
    expect(store.patch).toHaveBeenCalledWith('word', 2, { parent: '' });
    expect(store.del).toHaveBeenCalledWith('word', 1);
    if (hasMatch) {
      expect(store.add).not.toHaveBeenCalled();
      const images = destination === 'ven' ? { logo, pics: [photo], tags: ['wholesale', 'reference'] } : { photo };
      expect(store.patch).toHaveBeenCalledWith(destination, 3, expect.objectContaining({ ...images, notes: 'Existing notes\n\nMathematician\n\nAnalytical Engine' }));
    } else {
      const images = destination === 'ven' ? { logo: photo, tags: ['reference'], share: 'Personal' } : { photo };
      expect(store.add).toHaveBeenCalledWith(destination, expect.objectContaining({ name: 'Ada Lovelace', ...images, notes: 'Mathematician\n\nAnalytical Engine' }));
      const entry = store.add.mock.calls[0][1];
      const after = { word: [{ ...words[1], parent: '' }], [destination]: [entry] };
      const restored = restoreRelated(after, relatedChanges({ word: words }, after, 'word', 1));
      expect(restored[destination]).toEqual([]);
      expect(restored.word[0].parent).toBe('1');
    }
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
