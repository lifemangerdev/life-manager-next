// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  ven: [{ id: 1, name: 'Adobe' }],
  sw: [{ id: 2, name: 'Photoshop', vendor: 'Adobe' }, { id: 3, name: 'Figma', vendor: 'Figma', isVen: true }, { id: 4, name: 'Lightroom', vendor: 'Adobe', isVen: true }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('asks "Is it a vendor also?" only until another vendor is chosen', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const open = async (r: any) => {
    const el = document.createElement('div'); document.body.append(el);
    let api: any;
    await act(async () => { createRoot(el).render(h(Crud as any, { k: 'sw', empty: '', editable: true, controller: (a: any) => (api = a) })); });
    await act(async () => { r ? api.edit(r) : api.add(); });
    return el;
  };
  const ask = (el: Element) => (el.querySelector('[data-f="isVen"]') as HTMLElement).hidden;
  expect(ask(await open(rows.sw[0]))).toBe(true); // another vendor
  expect(ask(await open(rows.sw[1]))).toBe(false); // its own name
  expect(ask(await open(rows.sw[2]))).toBe(false); // ticked: can still be unticked
  const el = await open(null);
  expect(ask(el)).toBe(false);
  const vendor = el.querySelector('[name="vendor"]') as HTMLInputElement;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => { set.call(vendor, 'Adobe'); vendor.dispatchEvent(new Event('input', { bubbles: true })); vendor.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(ask(el)).toBe(true);
  await act(async () => { set.call(vendor, ''); vendor.dispatchEvent(new Event('input', { bubbles: true })); vendor.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(ask(el)).toBe(false);
});
