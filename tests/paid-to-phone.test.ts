// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { con: [{ id: 1, name: 'Ravi Kumar', cc: '+91', phone: '98765 43210' }, { id: 2, name: 'Asha' }], ven: [{ id: 3, name: 'Blinkit', phone: '1800' }], exp: [] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('🏪 Paid to shows a contact’s phone number in brackets after the name, and finds them by it', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud, { k: 'exp', editable: true })); });
  await act(async () => { ([...document.querySelectorAll('button')].find((b) => /Add/.test(b.textContent || '')) as HTMLElement).click(); });
  const box = document.querySelector('[data-f="merch"] input:not([type="hidden"])') as HTMLInputElement;
  const type = async (v: string) => act(async () => { box.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, v); box.dispatchEvent(new Event('input', { bubbles: true })); });
  await type('ra');
  const opt = () => [...document.querySelectorAll('[data-f="merch"] [role="option"]')].map((o) => o.textContent || '');
  expect(opt().find((t) => t.includes('Ravi Kumar'))).toContain('Ravi Kumar (+91 98765 43210)');
  // by number, spaces or not
  await type('9876543');
  expect(opt().some((t) => t.includes('Ravi Kumar'))).toBe(true);
  // a vendor's number isn't shown, and a contact without one has no brackets
  await type('');
  expect(opt().find((t) => t.startsWith('Blinkit'))).not.toContain('1800');
  expect(opt().find((t) => t.startsWith('Asha'))).not.toContain('(');
});

it('👤 Refunded to (Money Out › Refund given) shows a contact’s number in brackets after the name', async () => {
  const { C } = await import('@/lib/config');
  const f = C.rfd.f.find((x) => x.n === 'con')!;
  expect(f.rl!({ name: 'Ravi Kumar', cc: '+91', phone: '98765 43210' })).toBe('Ravi Kumar (+91 98765 43210)');
  expect(f.rl!({ name: 'Asha' })).toBe('Asha');
});
