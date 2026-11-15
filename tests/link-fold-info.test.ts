// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  wcat: [{ id: 7, name: 'Logistics' }, { id: 8, name: 'Kitchen' }],
  bcat: [{ id: 1, name: 'Kitchen' }],
  pcat: [{ id: 3, name: 'Health', photo: { url: 'https://example.com/h.jpg' } }],
  con: [{ id: 1, name: 'Ravi', side: 'Professional', wcat: 'Kitchen' }],
};
const added: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
const pick = (form: HTMLFormElement, name: string, v: string) => {
  const el = form.elements.namedItem(name) as HTMLSelectElement;
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(el, v);
  el.dispatchEvent(new Event('change', { bubbles: true }));
};

it('🔗 adding a business category offers the business areas not linked yet; picking one names it (so they’re linked)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'bcat', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  const form = el.querySelector('form') as HTMLFormElement;
  const opts = [...(form.elements.namedItem('link') as HTMLSelectElement).options].map((o) => o.value).filter(Boolean);
  expect(opts).toEqual(['Logistics']);
  await act(async () => { pick(form, 'link', 'Logistics'); });
  expect((form.elements.namedItem('name') as HTMLInputElement).value).toBe('Logistics');
  await act(async () => { form.requestSubmit(); });
  expect(added[0]).toEqual(['bcat', expect.objectContaining({ name: 'Logistics' })]);
  expect('link' in added[0][1]).toBe(false);
  // editing doesn't ask it
  await act(async () => { api.edit(data.bcat[0]); });
  expect(document.querySelector('form [name="link"]')).toBeNull();
});

it('ℹ️ a gallery’s info can be switched off: cards show just photo and name', async () => {
  localStorage.setItem('lifemgr-view-pcat', 'gallery');
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'pcat', empty: '', editable: true })); });
  const tog = el.querySelector('.info-tog') as HTMLButtonElement;
  expect(tog.textContent).toContain('Info on');
  await act(async () => { tog.click(); });
  expect(el.querySelector('.cgrid.noinfo')).not.toBeNull();
  expect(localStorage.getItem('lifemgr-noinfo-pcat')).toBe('1');
});

it('⊟ a category page’s sections fold, all at once too', async () => {
  const { CategoryPage, workAreaGroups } = await import('@/components/CategoryPage');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(CategoryPage, { cat: { name: 'Kitchen' }, kind: '🧩 Business area', groups: workAreaGroups(), onBack() {} })); });
  expect(el.textContent).toContain('Ravi');
  const all = [...el.querySelectorAll('button')].find((b) => /Collapse all/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { all.click(); });
  expect(el.textContent).not.toContain('Ravi');
  const exp = [...el.querySelectorAll('button')].find((b) => /Expand all/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { exp.click(); });
  expect(el.textContent).toContain('Ravi');
});

it('ℹ️ the list view has the info switch too: off, each line is just its photo and name', async () => {
  localStorage.setItem('lifemgr-view-pcat', 'list'); localStorage.removeItem('lifemgr-noinfo-pcat');
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'pcat', empty: '', editable: true })); });
  const tog = el.querySelector('.info-tog') as HTMLButtonElement;
  expect(tog).toBeTruthy();
  await act(async () => { tog.click(); });
  expect(el.querySelector('.lines.noinfo')).not.toBeNull();
});
