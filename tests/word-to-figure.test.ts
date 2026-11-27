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

it.each([false, true])('transfers the word to Figures, including a same-name match (%s)', async (hasMatch) => {
  vi.clearAllMocks();
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  const photo = { id: 'word-1-photo', type: 'link', url: 'https://example.com/cover.jpg' };
  const words = [
    { id: 1, word: 'Ada Lovelace', pos: 'Noun', photo, meaning: 'Mathematician', html: '<p>Analytical Engine</p>' },
    { id: 2, parent: '1', word: 'Notes on the Engine', pos: 'Noun', picTried: true },
  ];
  const existing = { id: 3, name: ' ada lovelace ', notes: 'Existing notes' };
  const rows: Record<string, any[]> = { word: words, nm: hasMatch ? [existing] : [], wtpl: [{ id: 1 }] };
  store.list.mockImplementation((k) => rows[k] || []);
  const { Words } = await import('@/components/pages/lists');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(Words)));
    await act(async () => host.querySelector<HTMLButtonElement>('button[aria-label="Move Ada Lovelace to Figures"]')!.click());
    expect(store.del).not.toHaveBeenCalled();
    const confirm = [...host.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find((button) => button.textContent === 'Move to Figures');
    await act(async () => confirm!.click());
    expect(store.transaction).toHaveBeenCalledOnce();
    expect(store.patch).toHaveBeenCalledWith('word', 2, { parent: '' });
    expect(store.del).toHaveBeenCalledWith('word', 1);
    if (hasMatch) {
      expect(store.add).not.toHaveBeenCalled();
      expect(store.patch).toHaveBeenCalledWith('nm', 3, expect.objectContaining({ photo, notes: 'Existing notes\n\nMathematician\n\nAnalytical Engine' }));
    } else {
      expect(store.add).toHaveBeenCalledWith('nm', expect.objectContaining({ name: 'Ada Lovelace', photo, notes: 'Mathematician\n\nAnalytical Engine' }));
      const figure = store.add.mock.calls[0][1];
      const after = { word: [{ ...words[1], parent: '' }], nm: [figure] };
      const restored = restoreRelated(after, relatedChanges({ word: words }, after, 'word', 1));
      expect(restored.nm).toEqual([]);
      expect(restored.word[0].parent).toBe('1');
    }
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
