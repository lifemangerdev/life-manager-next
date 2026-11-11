// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Budget } from '@/components/pages/finance';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  sw: [{ id: 7, name: 'Supabase', share: 'Both', photo: { url: 'https://example.com/supabase.png' } }, { id: 8, name: 'Other software', share: 'Work' }],
  biz: [{ id: 1, name: 'Business', status: 'Active' }],
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], patch() {}, add() {}, del() {}, setKey() {}, vault: 'off' }) }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));
it('suggests software from the budget Name field in Work mode and links the selected software', async () => {
  localStorage.clear();
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  await act(async () => root.render(h(Budget)));
  await act(async () => ([...el.querySelectorAll('button')].find((b) => b.textContent?.startsWith('＋ Add')) as HTMLButtonElement).click());
  const form = [...document.querySelectorAll('form')].at(-1)!;
  const name = form.querySelector('input[name=name]') as HTMLInputElement;
  await act(async () => {
    name.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'supa');
    name.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const choice = [...form.querySelectorAll('.sug-list li')].find((x) => x.textContent?.includes('Supabase'))!;
  expect(choice.textContent).toContain('Software');
  await act(async () => choice.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
  expect(name.value).toBe('Supabase');
  expect((form.elements.namedItem('sw') as HTMLSelectElement).value).toBe('7');
  const sw = form.elements.namedItem('sw') as HTMLSelectElement;
  await act(async () => { sw.value = '8'; sw.dispatchEvent(new Event('change', { bubbles: true })); });
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'Custom subscription');
    name.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(sw.value).toBe('8');
  await act(async () => root.unmount()); el.remove();
});
