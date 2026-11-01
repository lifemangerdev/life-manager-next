// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { bud: [{ id: 1, name: 'Headphones', share: 'Personal', cat: 'Tech', ideal: 30000, idealName: 'Sony XM5', min: 1500, minName: 'Boat 450 https://shop.example.com/boat', cur: 8000 }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('asks an optional name beside each price, and shows those given', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  const root = createRoot(el);
  await act(async () => { root.render(h(Crud as any, { k: 'bud', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  for (const n of ['idealName', 'minName', 'curName']) {
    const box = el.querySelector(`[name="${n}"]`) as HTMLInputElement;
    expect(box, n).toBeTruthy();
    expect(box.required).toBe(false);
    expect(box.closest('.fm')).toBeNull();
  }
  await act(async () => { root.unmount(); });
  const { Budget } = await import('@/components/pages/finance');
  const el2 = document.createElement('div'); document.body.append(el2);
  const r2 = createRoot(el2);
  await act(async () => { r2.render(h(Budget)); });
  const text = el2.textContent!;
  expect(text).toContain('Sony XM5');
  expect(text).toContain('Boat 450');
  const a = el2.querySelector('a[href="https://shop.example.com/boat"]');
  expect(a).toBeTruthy();
  await act(async () => { r2.unmount(); });
});
