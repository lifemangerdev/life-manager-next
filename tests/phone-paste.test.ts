// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Crud, splitPhoneNumber } from '@/components/Crud';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const add = vi.fn();
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: () => [], add, patch() {}, del() {}, setKey() {}, vault: 'off' }) }));
it('separates pasted country codes and national numbers', () => {
  expect(splitPhoneNumber('+91 78059 38787', '+44')).toEqual({ code: '+91', number: '7805938787' });
  expect(splitPhoneNumber('0091 78059 38787')).toEqual({ code: '+91', number: '7805938787' });
  expect(splitPhoneNumber('078059-38787')).toEqual({ code: '+91', number: '7805938787' });
  expect(splitPhoneNumber('+44 (20) 7946 0000')).toEqual({ code: '+44', number: '2079460000' });
  expect(splitPhoneNumber('+971 50 123 4567')).toEqual({ code: '+971', number: '501234567' });
});
it('pastes complete formatted numbers without maxlength truncation and saves separate country codes', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  await act(async () => { root.render(h(Crud, { k: 'con', editable: true, defaults: { side: 'Personal' } })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent?.startsWith('＋ Add')) as HTMLButtonElement).click(); });
  const form = el.querySelector('form')!;
  const code = form.elements.namedItem('cc') as HTMLSelectElement;
  await act(async () => { code.value = '+44'; code.dispatchEvent(new Event('change', { bubbles: true })); });
  for (const [field, text] of [['phone', '+91 78059 38787'], ['phone2', '+44 (20) 7946 0000']]) {
    const input = form.elements.namedItem(field) as HTMLInputElement;
    const paste = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(paste, 'clipboardData', { value: { getData: () => text } });
    await act(async () => { input.dispatchEvent(paste); });
    expect(paste.defaultPrevented).toBe(true);
  }
  expect(code.value).toBe('+91');
  expect((form.elements.namedItem('phone') as HTMLInputElement).value).toBe('7805938787');
  (form.elements.namedItem('name') as HTMLInputElement).value = 'Test Contact';
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  expect(add.mock.calls.find(([k]) => k === 'con')?.[1]).toMatchObject({ cc: '+91', phone: '7805938787', cc2: '+44', phone2: '2079460000' });
  await act(async () => { root.unmount(); }); el.remove();
});
