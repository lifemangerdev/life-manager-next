// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  bud: [
    { id: 1, name: 'Printer ink', important: true, urgent: true, stock: false },
    { id: 2, name: 'Milk', important: true, urgent: true, stock: false, due: today() },
    { id: 3, name: 'Gift', important: true, urgent: true, stock: false, due: '2099-01-01' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('⚡ Buy ASAP (All tab) leaves out scheduled items: they show on their day, or in ✅ Todo', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GoalsOverview, { open() {} })); });
  const sec = (re: RegExp) => [...el.querySelectorAll('section.ov-sec')].find((s) => re.test(s.querySelector('h3')?.textContent || '')) as HTMLElement;
  const asap = sec(/Buy ASAP/);
  expect(asap.querySelector('h3')!.textContent).toContain('(1)');
  expect(asap.textContent).toContain('Printer ink');
  expect(asap.textContent).not.toContain('Milk');
  expect(asap.textContent).not.toContain('Gift');
  expect(sec(/TODAY/).textContent).toContain('Buy Milk');
  expect(sec(/✅ Todo/).textContent).toContain('Buy Gift');
});
