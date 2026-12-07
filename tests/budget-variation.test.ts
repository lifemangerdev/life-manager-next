// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { bud: [{ id: 1, name: 'Plain T-shirt', share: 'Personal', cat: 'Clothing', brands: ['Uniqlo'], material: 'Cotton', ideal: 799, qty: 1, rec: 'Yearly', color: ['Black'] }] };
const add = vi.fn((k: string, r: any) => rows[k].push(r));
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('shares item details while keeping sizing independent', async () => {
  const { BUD_VAR_LOCK } = await import('@/lib/config');
  for (const n of ['name', 'cat', 'brands', 'ideal', 'rec']) expect(BUD_VAR_LOCK).toContain(n);
  for (const n of ['photo', 'color', 'material', 'varOf']) expect(BUD_VAR_LOCK).not.toContain(n);
  for (const n of ['dimL', 'dimW', 'dimH', 'dimU', 'gross', 'tare', 'wt', 'wtU', 'vol', 'netVol', 'volU', 'baseUnit', 'baseQty', 'buyUnit', 'buyQty', 'buyQtyWork']) {
    expect(BUD_VAR_LOCK).not.toContain(n);
  }
});

it('↳＋ Variation saves its own sizing and shares item details', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'bud', empty: '', editable: true, parentField: 'varOf', childLabel: 'variation' })); });
  const btn = [...el.querySelectorAll('button')].find((b) => /Variation/.test(b.textContent || '')) as HTMLElement;
  expect(btn).toBeTruthy();
  await act(async () => { btn.click(); });
  const form = [...document.querySelectorAll('form')].pop()!;
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  const shown = [...form.querySelectorAll('[data-f]')].filter((x) => !x.classList.contains('pull-hidden') && !(x as HTMLElement).hidden).map((x) => (x as HTMLElement).dataset.f);
  expect(shown).toContain('photo');
  expect(shown).toContain('color');
  expect(shown).toContain('material');
  expect(shown).toContain('dimL');
  expect(shown).not.toContain('name');
  expect(shown).not.toContain('ideal');
  await act(async () => {
    (form.elements.namedItem('dimL') as HTMLInputElement).value = '42';
    form.requestSubmit();
    await new Promise((r) => setTimeout(r, 50));
  });
  const v = add.mock.calls.map((c) => c[1]).find((r: any) => String(r.varOf) === '1')!;
  expect(v).toBeTruthy();
  expect(v).toMatchObject({ name: 'Plain T-shirt', cat: 'Clothing', ideal: 799, rec: 'Yearly', dimL: 42 });
});
