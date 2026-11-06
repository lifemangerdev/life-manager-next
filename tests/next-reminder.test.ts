// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const now = new Date();
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const later = (m: number) => hhmm(new Date(now.getTime() + m * 60000));
const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const rows: Record<string, any[]> = {
  sch: [{ id: 1, title: 'Gym', from: later(90), rec: 'Daily' }],
  todo: [{ id: 2, text: 'Call the bank', due: day, dueT: later(30), status: 'Open' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [] };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('the next reminder shows at the top, and opens where it is', async () => {
  if (now.getHours() >= 22) return; // the test's reminders would fall tomorrow
  const { NextReminder } = await import('@/components/NativeAlarms');
  const go = vi.fn();
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(NextReminder, { go })); });
  expect(el.textContent).toContain('Call the bank');
  expect(el.textContent).toMatch(/in (29|30) min/);
  await act(async () => { (el.querySelector('.nextrem') as HTMLElement).click(); });
  expect(go).toHaveBeenCalledWith('todo', 'x');
});
