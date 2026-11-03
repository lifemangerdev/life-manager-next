// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const add = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: () => [], add, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('an expense of 0 (or nothing) isn’t saved', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  const root = createRoot(el);
  await act(async () => { root.render(h(Crud as any, { k: 'exp', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add({ desc: 'Tea', pay: 'UPI', cat: 'Food' }); });
  const form = [...el.querySelectorAll('form')].find((f) => f.querySelector('[name="amt"]')) as HTMLFormElement;
  const amt = form.querySelector('[name="amt"]') as HTMLInputElement;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  for (const v of ['0', '', '-5']) {
    await act(async () => { set.call(amt, v); amt.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(add, v).not.toHaveBeenCalled();
    expect(el.textContent, v).toContain('Total amount must be more than 0.');
  }
  await act(async () => { root.unmount(); });
});
