// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const added: any[] = [];
const data: Record<string, any[]> = { con: [{ id: 1, name: 'Ravi Kumar' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
const type = async (input: HTMLInputElement, v: string) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, v);
  await act(async () => { input.dispatchEvent(new Event('input', { bubbles: true })); });
};

it('＋ Create shows inside the dropdown only when what’s typed isn’t a choice, and creates it', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'cowork', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  const wrap = document.querySelector('form [data-f="founder"]') as HTMLElement;
  expect(wrap.querySelector('.refadd-btn')).toBeNull();
  const box = wrap.querySelector('input[role="combobox"]') as HTMLInputElement;
  await act(async () => { box.focus(); box.dispatchEvent(new FocusEvent('focus')); });
  await type(box, 'ravi kumar');
  expect(wrap.querySelector('.sug-create')).toBeNull();
  await type(box, 'Neha Sharma');
  const create = wrap.querySelector('.sug-create') as HTMLElement;
  expect(create.textContent).toContain('Create “Neha Sharma”');
  await act(async () => { create.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  expect(added).toEqual([['con', expect.objectContaining({ name: 'Neha Sharma' })]]);
});
