// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  qt: [{ id: 1, quote: 'Keep going & keep learning', author: 'Asha' }],
  word: [{ id: 2, word: 'Resilient', pos: 'Adjective', meaning: 'Able to recover', ex: 'A resilient team' }],
  jr: [{ id: 3, date: '2026-11-10', text: 'Keep my handwritten entry.', rate: 4 }],
};
const store = {
  S: { prof: {}, me: {}, jrTemplate: '<h2>My template</h2><p>Daily notes</p>' },
  list: (key: string) => rows[key] || [],
  add() {}, patch() {}, del() {},
  setKey(key: string, value: any) { rows[key] = typeof value === 'function' ? value(rows[key]) : value; },
  vault: 'off',
};
vi.mock('@/lib/store', async (original) => ({ ...(await original<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (original) => ({ ...(await original<any>()), useScope: () => 'all' }));

it('assigns a quote and a word from their lists, preserves journal content and creates a missing daily entry', async () => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Quotes, Words } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const open = async (label: string) => {
    const button = host.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!;
    await act(async () => button.click());
  };
  const choose = async (value: string) => {
    const input = host.querySelector<HTMLInputElement>('input[name="journalDate"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };
  const submit = async () => {
    const button = host.querySelector<HTMLButtonElement>('[role="dialog"] button[type="submit"]')!;
    expect(button.textContent).toBe('Assign to journal');
    await act(async () => button.click());
  };
  try {
    localStorage.setItem('lifemgr-view-word', 'table');
    await act(async () => root.render(h(Quotes)));
    await open('Assign quote of the day');
    await choose('2026-11-10');
    await submit();
    expect(rows.jr).toHaveLength(1);
    expect(rows.jr[0]).toMatchObject({ date: '2026-11-10', rate: 4 });
    expect(rows.jr[0].html).toContain('Keep my handwritten entry.');
    expect(rows.jr[0].html).toContain('Keep going &amp; keep learning” ~ Asha');

    await act(async () => root.render(h(Words)));
    await open('Assign Resilient as word of the day');
    await choose('2026-11-11');
    await submit();
    expect(rows.jr).toHaveLength(2);
    expect(rows.jr[1].date).toBe('2026-11-11');
    expect(rows.jr[1].html).toContain('My template');
    expect(rows.jr[1].html).toContain('<b>Resilient</b> <i>(Adjective)</i> :- Able to recover');
    expect(rows.jr[1].html).toContain('A resilient team');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.removeItem('lifemgr-view-word');
  }
});
