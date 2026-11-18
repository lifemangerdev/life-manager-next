// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  ven: Array.from({ length: 40 }, (_, i) => ({ id: i + 1, name: `Meesho shop ${i}` })),
  con: [{ id: 900, name: 'Ravi' }, { id: 901, name: 'Me', self: true }],
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' }) }));

it('🤝 Delegate to: 👤 Me is first, even with many vendors, and typing "me" finds it first', async () => {
  const { RefMany } = await import('@/components/Crud');
  const { C } = await import('@/lib/config');
  const f = C.goal.f.find((x) => x.n === 'deleg')!;
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h('form', null, h(RefMany, { f, initial: [] }))); });
  const box = el.querySelector('input[type=search]') as HTMLInputElement;
  await act(async () => { box.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
  expect(el.querySelector('.sug-list li')?.textContent).toBe('👤 Me');
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'me'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(el.querySelector('.sug-list li')?.textContent).toBe('👤 Me');
});
