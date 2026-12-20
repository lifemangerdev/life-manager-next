// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C, NAV } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'all';
const data: Record<string, any[]> = {
  biz: [{ id: 'b1', name: 'Owala’s Kitchen', status: 'Active' }],
  wk: [{ id: 3, company: 'Acme', role: 'Designer' }],
  val: [{ id: 1, name: 'Honesty' }, { id: 2, name: 'Customer first', biz: 'b1' }, { id: 3, name: 'Craft', biz: 'wk:3' }],
  fcat: [{ id: 1, name: 'Diet', subs: [] }],
  bud: [{ id: 5, name: 'Milk', cat: 'Diet' }, { id: 6, name: 'Rice', cat: 'Diet › Grocery' }, { id: 7, name: 'Fuel', cat: 'Travel' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

it('💎🚫 Values and Un-values ask Related to, then business or job for Work / Both', () => {
  for (const k of ['val', 'uval']) {
    const fields = C[k].f;
    expect(fields.slice(1, 3).map((field) => field.n)).toEqual(['share', 'biz']);
    expect(fields[1]).toMatchObject({ l: 'Related to', ic: '👥', o: ['Personal', 'Work', 'Both'] });
    expect(fields[2]).toMatchObject({ l: 'Which business or job ?', ic: '🏢', many: true, showWhen: ['share', ['Work', 'Both']] });
    const fd = new FormData();
    fd.append('share', 'Work');
    expect(fields[2].needWhen?.(fd)).toBe(true);
    fd.set('share', 'Personal');
    expect(fields[2].needWhen?.(fd)).toBe(false);
  }
});

it('💎 Lists › Values: a tab for Personal, each business and each job (and All)', async () => {
  expect(NAV.find((n) => n.k === 'lists')!.subs.some((s) => s.k === 'val')).toBe(true);
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-val', 'table'); // (Values open as a gallery; the table is picked here)
  const { Values } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Values)); });
  const tabs = [...el.querySelectorAll('[role="tab"]')].map((t) => t.textContent);
  expect(tabs).toEqual(['🗂️ All (3)', '👤 Personal (1)', '🏢 Owala’s Kitchen (1)', expect.stringMatching(/^💼 .*Designer.* \(1\)$/)]);
  // opens on All
  expect(el.textContent).toContain('Honesty');
  const kitchen = [...el.querySelectorAll('[role="tab"]')].find((t) => /Owala/.test(t.textContent || '')) as HTMLButtonElement;
  await act(async () => { kitchen.click(); });
  const names = [...el.querySelectorAll('td.tname')].map((x) => x.textContent);
  expect(names.join()).toContain('Customer first');
  expect(names.join()).not.toContain('Honesty');
});

it('in 👤 Personal mode, only your own values', async () => {
  scope = 'life';
  const { Values } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Values)); });
  expect(el.querySelectorAll('[role="tab"]').length).toBe(0);
  expect(el.textContent).toContain('Honesty');
  expect(el.textContent).not.toContain('Customer first');
  scope = 'all';
});

it('🏷️ a finance category’s gallery card lists its budget items', async () => {
  localStorage.setItem('lifemgr-view-fcat', 'gallery');
  const { Categories } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Categories)); });
  const card = el.querySelector('.ccard') as HTMLElement;
  expect(card.textContent).toContain('Budget items (2)');
  expect(card.textContent).toContain('Milk');
  expect(card.textContent).not.toContain('Fuel');
});

it('💎 Values open as a gallery', async () => {
  localStorage.removeItem('lifemgr-view-val');
  const { Values } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Values)); });
  expect(el.querySelector('.cgrid .ccard')).not.toBeNull();
});

it('💎 Values gallery starts with ℹ️ Info off, and no 💎 before the names', async () => {
  localStorage.removeItem('lifemgr-view-val'); localStorage.removeItem('lifemgr-noinfo-val');
  const { Values } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Values)); });
  expect(el.querySelector('.cgrid.noinfo')).not.toBeNull();
  expect(el.querySelector('.cgrid')!.textContent).not.toContain('💎');
});
