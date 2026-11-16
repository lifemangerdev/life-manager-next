// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { con: [], ven: [{ id: 1, name: 'Blinkit' }] };
const added: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('💸 Paid to: a new name is added as a 👤 contact or a 🏪 shop / business, as you pick', async () => {
  const { Combo } = await import('@/components/Crud');
  const f = C.exp.f.find((x) => x.n === 'merch')!;
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h('form', null, h(Combo, { f, k: 'exp', initial: '' }))); });
  const input = el.querySelector('input[name="merch"]') as HTMLInputElement;
  await act(async () => { input.focus(); input.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Ravi Kumar Modi'); input.dispatchEvent(new Event('input', { bubbles: true })); });
  const opts = [...el.querySelectorAll('[role="option"]')].map((o) => o.textContent);
  expect(opts).toEqual(expect.arrayContaining(['＋ Add “Ravi Kumar Modi” as 👤 a person (Contacts)', '＋ Add “Ravi Kumar Modi” as 🏪 a shop / business (Organization)']));
  const person = [...el.querySelectorAll('[role="option"]')].find((o) => /person/.test(o.textContent || '')) as HTMLElement;
  await act(async () => { person.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  expect(added).toEqual([['con', expect.objectContaining({ name: 'Ravi Kumar Modi', side: 'Personal' })]]);
  expect(input.value).toBe('Ravi Kumar Modi');
});

it('🏢 organizations / vendors: one per name', () => {
  expect(C.ven.unique).toBe('name');
});
