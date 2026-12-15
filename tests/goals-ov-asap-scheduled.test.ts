// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  bud: [
    { id: 1, name: 'Printer ink', important: true, urgent: true, stock: false, cur: 150 },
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
  const line = asap.querySelector('.ov-asap-row > .ov-asap-line')!;
  expect([...line.children].map(child => child.className)).toEqual([
    'ov-asap-name', 'mu ov-row-category', 'ov-control', 'ov-buyasap-acts',
  ]);
  expect(line.querySelector('.ov-asap-title')?.textContent).toBe('Printer ink');
  expect(line.querySelector('input[type=date]')?.getAttribute('aria-label')).toBe('Deadline for Printer ink');
  expect(line.querySelector('[aria-label="Bought"]')).toBeTruthy();
  expect(line.querySelector('[aria-label="Archive Printer ink"]')).toBeTruthy();
  expect(asap.textContent).not.toContain('Milk');
  expect(asap.textContent).not.toContain('Gift');
  expect(sec(/TODAY/).textContent).toContain('Buy Milk');
  expect(sec(/✅ Todo/).textContent).toContain('Buy Gift');
});

it('reorders Buy ASAP using the Budget order and preserves a scheduled purchase’s slot', async () => {
  const { GoalsOverview } = await import('@/components/pages/goals');
  const original = data.bud;
  data.bud = [
    { id: 1, name: 'Printer ink', important: true, urgent: true, asapOrder: 2, ord: 10 },
    { id: 2, name: 'Milk', important: true, urgent: true, asapOrder: 1, due: today() },
    { id: 3, name: 'Paper', important: true, urgent: true, asapOrder: 0, ord: 12 },
  ];
  const patch = vi.spyOn(store, 'patch').mockImplementation((key, id, fields) => {
    data[String(key)] = data[String(key)].map((row) => row.id === id ? { ...row, ...(fields as object) } : row);
  });
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const render = () => act(async () => root.render(h(GoalsOverview, { open() {} })));
  const items = () => Array.from(host.querySelectorAll('[data-sort-group="buy-asap"] .ov-open'));
  try {
    await render();
    expect(items().map((button) => button.textContent)).toEqual(['⚡ Paper', '⚡ Printer ink']);
    await act(async () => {
      items()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, bubbles: true }));
    });
    expect(data.bud.map(({ asapOrder }) => asapOrder)).toEqual([0, 1, 2]);
    expect(patch).not.toHaveBeenCalledWith('bud', 2, expect.anything());
    expect(data.bud.map(({ ord }) => ord)).toEqual([10, undefined, 12]);
    await render();
    expect(items().map((button) => button.textContent)).toEqual(['⚡ Printer ink', '⚡ Paper']);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    patch.mockRestore();
    data.bud = original;
  }
});
