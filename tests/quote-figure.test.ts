// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { nm: [{ id: 1, name: 'Rumi', roles: ['Poet'] }], qt: [] };
const add = vi.fn((k: string, r: any) => { rows[k] = [...(rows[k] || []), r]; });
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('🗣️ Said by offers ＋ Create figure for a new name, and saving the quote adds that figure', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { C } = await import('@/lib/config');
  expect(C.qt.f.find((f) => f.n === 'author')!.create).toBe('figure');
  const { Quotes } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Quotes)); });
  await act(async () => { ([...document.querySelectorAll('button')].find((b) => /Add quote/i.test(b.textContent || '')) as HTMLElement).click(); });
  const form = document.querySelector('.modal-bg form') as HTMLFormElement;
  const set = async (sel: string, v: string) => {
    const inp = form.querySelector(sel) as HTMLInputElement;
    await act(async () => { inp.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(inp, v); inp.dispatchEvent(new Event('input', { bubbles: true })); });
    return inp;
  };
  await set('[name="quote"]', 'Be the change');
  const who = form.querySelector('[data-f="author"] input:not([type="hidden"])') as HTMLInputElement;
  await act(async () => { who.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(who, 'Mahatma Gandhi'); who.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(document.body.textContent).toContain('Create figure “Mahatma Gandhi”');
  await act(async () => { form.requestSubmit(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  expect(rows.qt.at(-1)).toMatchObject({ quote: 'Be the change', author: 'Mahatma Gandhi' });
  expect(rows.nm.map((p) => p.name)).toContain('Mahatma Gandhi');
});
