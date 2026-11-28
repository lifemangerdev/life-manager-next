// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const store = vi.hoisted(() => {
  const notes = [
    { id: 1, title: 'Campaign brief', share: 'Work', tags: ['planning', 'Marketing'] },
    { id: 2, title: 'Private draft', share: 'Personal', tags: ['marketing'] },
    { id: 3, title: 'Finance notes', share: 'Work', tags: ['remarketing'] },
  ];
  return {
    S: { prof: {}, me: {} },
    list: (key: string) => key === 'note' ? notes : [],
    add: (_key: string, note: typeof notes[number]) => { notes.push(note); },
  };
});
vi.mock('@/lib/store', async (original) => ({ ...(await original<object>()), useStore: () => store }));

it('shows notes with the marketing tag and saves new notes to the shared collection', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  const { MarketingNotes, Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(MarketingNotes)));
    expect(el.textContent).toContain('Campaign brief');
    expect(el.textContent).toContain('Private draft');
    expect(el.textContent).not.toContain('Finance notes');

    const add = [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Add note'))!;
    await act(async () => add.click());
    const form = document.querySelector<HTMLFormElement>('form:has(input[name="tags"])')!;
    expect(form.querySelector<HTMLInputElement>('[name="tags"]')?.value).toBe('marketing');
    form.querySelector<HTMLInputElement>('[name="title"]')!.value = 'Launch checklist';
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(store.list('note')).toContainEqual(expect.objectContaining({ title: 'Launch checklist', tags: ['marketing'], share: 'Work' }));

    await act(async () => root.render(h(Notes)));
    expect(el.textContent).toContain('Launch checklist');
    expect(el.textContent).toContain('Finance notes');
  } finally {
    await act(async () => root.unmount());
    el.remove();
  }
});
