// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const rows = Array.from({ length: 600 }, (_, i) => ({
  id: i + 1,
  word: `Word ${i + 1}`,
  meaning: 'a meaning with several useful words',
  pos: '',
  photo: null,
  picTried: false,
  arch: false,
}));

vi.mock('@/lib/store', async (original) => ({
  ...(await original<object>()),
  useStore: () => ({
    S: {},
    list: (key: string) => key === 'word' ? rows : key === 'wtpl' ? [{ id: 1 }] : [],
    setKey: (key: string, change: (current: any[]) => any[]) => {
      if (key === 'word') {
        const next = change(rows);
        rows.splice(0, rows.length, ...next);
      }
    },
    add() {}, del() {}, patch() {}, transaction(fn: () => void) { fn(); }, readOnly: false,
  }),
}));
vi.mock('@/lib/wordpos', () => ({ posFor: vi.fn(async (todo: any[]) => new Map(todo.map((r) => [r.id, 'Noun']))) }));
vi.mock('@/lib/autoimage', () => ({ findImage: vi.fn(async () => null) }));

it('opens Words with info off and finishes the cleanup buttons', async () => {
  localStorage.clear();
  const { posFor } = await import('@/lib/wordpos');
  const { findImage } = await import('@/lib/autoimage');
  const { Words } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  await act(async () => { root.render(h(Words)); });

  expect([...host.querySelectorAll('.info-tog')].some((b) => b.textContent === 'ℹ️ Info off')).toBe(true);

  const byText = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.startsWith(text))!;
  await act(async () => { byText('🧠 Fill parts of speech').click(); });
  expect(posFor).toHaveBeenCalledTimes(1);
  expect((posFor as any).mock.calls[0][0]).toHaveLength(500);
  expect(host.textContent).toContain('Filled parts of speech for 500 words.');
  expect(host.textContent).toContain('🧠 Fill parts of speech');

  await act(async () => { byText('🖼️ Find cover photos').click(); });
  expect(findImage).toHaveBeenCalledTimes(8);
  expect(host.textContent).toContain('Checked cover photos for 8 words.');
  expect(host.textContent).not.toContain('⏹ Stop');

  await act(async () => { byText('📥 Import').click(); });
  expect(host.textContent).toContain('Import');
  await act(async () => { byText('＋ Add many').click(); });
  expect(host.textContent).toContain('Add many');
  await act(async () => { byText('📄 Templates').click(); });
  expect(host.textContent).toContain('Templates');

  await act(async () => { root.unmount(); });
  host.remove();
});
