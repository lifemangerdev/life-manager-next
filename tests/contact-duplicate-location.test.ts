// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Crud } from '@/components/Crud';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const existing = { id: 1, name: 'Sumit Kumar', side: 'Personal', arch: true, phone2: '73555 26548' };
const add = vi.fn(), patch = vi.fn();
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => k === 'con' ? [existing] : [], add, patch, del() {}, setKey() {}, vault: 'off' }) }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));
it('locates and opens an archived personal duplicate even when adding a work contact', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  await act(async () => { root.render(h(Crud, { k: 'con', editable: true, filter: (c: any) => !c.arch, defaults: { side: 'Professional', bizRel: ['Vendor'] } })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent?.startsWith('＋ Add')) as HTMLButtonElement).click(); });
  const form = el.querySelector('form')!;
  (form.elements.namedItem('name') as HTMLInputElement).value = 'New Contact';
  (form.elements.namedItem('phone') as HTMLInputElement).value = '+91 73555 26548';
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  expect(el.textContent).toContain('Sumit Kumar');
  expect(el.textContent).toContain('Saved in: Personal · Archived · Secondary phone');
  expect(add).not.toHaveBeenCalled();
  const open = [...el.querySelectorAll('button')].find((b) => b.textContent === 'Open existing contact')!;
  await act(async () => { open.click(); });
  expect((el.querySelector('input[name="name"]') as HTMLInputElement).value).toBe('Sumit Kumar');
  expect((el.querySelector('input[name="arch"]') as HTMLInputElement).checked).toBe(true);
  expect(patch).not.toHaveBeenCalled();
  await act(async () => { root.unmount(); }); el.remove();
});
