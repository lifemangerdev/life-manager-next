// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { hab: [{ id: 1, name: 'Meditate', rec: 'Daily', from: '06:00' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Manage habits: the table keeps Name fixed when scrolling sideways', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-hab', 'table');
  const { Habits } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Habits as any)); });
  const manage = [...el.querySelectorAll('button')].find((b) => /🎯 Manage/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { manage.click(); });
  const table = el.querySelector('table');
  expect(table?.classList.contains('freeze')).toBe(true);
  expect(table!.querySelector('td.tname')?.textContent).toContain('Meditate');
});
