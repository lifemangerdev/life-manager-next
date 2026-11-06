// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const now = new Date();
const later = (m: number) => { const d = new Date(now.getTime() + m * 60000); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const store: any = { S: { prof: {} }, list: (k: string) => (k === 'sch' ? [{ id: 1, title: 'Gym', from: later(40), to: later(100), rec: 'Daily' }] : []) };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🔔 shows in front of Up next when a reminder will ring for it', async () => {
  if (now.getHours() >= 22) return; // the activity would fall tomorrow
  const { NowNext } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(NowNext, { onOpen() {} })); });
  expect(el.textContent).toMatch(/Up next:\s*🔔/);
  // with the current schedule's reminders off, no bell
  store.S = { prof: { remSch: 'off' } };
  await act(async () => { root.render(h(NowNext, { onOpen() {} })); });
  expect(el.textContent).not.toContain('🔔');
});
