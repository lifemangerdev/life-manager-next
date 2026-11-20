// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const later = new Date(Date.now() + 60 * 60000), hm = `${String(later.getHours()).padStart(2, '0')}:${String(later.getMinutes()).padStart(2, '0')}`;
const S: any = { prof: {} };
const data: Record<string, any[]> = { schi: [{ id: 1, title: 'Read', from: hm, rec: 'Daily' }] };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' }) }));

it('🔔 after Up next: beep and voice, beep only, or 🔕', async () => {
  if (later.getDate() !== new Date().getDate()) return; // past midnight: nothing more today
  const { NowNext } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(NowNext, { onOpen: () => {} })); });
  expect(el.querySelector('.nn-bell')?.textContent?.trim()).toBe('🔔🗣️');
  S.prof = { remSpeak: 'off' };
  await act(async () => { root.render(h(NowNext, { onOpen: () => {}, key: 2 } as any)); });
  expect(el.querySelector('.nn-bell')?.textContent?.trim()).toBe('🔔');
  S.prof = { reminders: 'off' };
  await act(async () => { root.render(h(NowNext, { onOpen: () => {}, key: 3 } as any)); });
  expect(el.querySelector('.nn-bell.off')?.textContent?.trim()).toBe('🔕 reminders off');
  // quiet hours (not the Do not disturb switch) say so, with the hours
  S.prof = { dndFrom: '00:00', dndTo: '23:59' };
  await act(async () => { root.render(h(NowNext, { onOpen: () => {}, key: 4 } as any)); });
  expect(el.querySelector('.nn-why')?.textContent).toMatch(/^quiet hours /);
});
