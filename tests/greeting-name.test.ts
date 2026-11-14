// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('the greeting uses your own name, and no name at all until you set one', async () => {
  const { Clock } = await import('@/components/Shell');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Clock)); });
  expect(el.querySelector('.gr')!.textContent).toMatch(/^🙏 Namaste, Good/);
  expect(el.textContent).not.toContain('Dev');
  store.S = { prof: {}, me: { name: 'Asha Verma' } };
  await act(async () => { root.render(h(Clock)); });
  expect(el.querySelector('.gr')!.textContent).toMatch(/^🙏 Namaste Asha Verma, Good/);
});
