// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { biz: [{ id: 1, name: 'Studio' }], plc: [{ id: 3, title: 'Home' }], con: [{ id: 8, name: 'Ravi' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('✍️ a todo reads as a sentence: Do … on or before … in … by me / who it’s delegated to … to …', async () => {
  const { TodoSentence } = await import('@/components/pages/planner');
  const render = async (r: any) => { const el = document.createElement('div'); document.body.append(el); await act(async () => { createRoot(el).render(h(TodoSentence, { r })); }); return el.textContent || ''; };
  expect(await render({ text: 'Clear Paisabazaar debt', due: '2026-12-31', dueT: '18:00', plc: 3, why: 'to be debt-free' })).toMatch(/^Clear Paisabazaar debt on or before 31 Dec 2026, 6:00 (pm|PM) in Home by me to be debt-free$/);
  expect(await render({ text: 'File GST', due: '2026-12-20', deleg: '8' })).toMatch(/by Ravi$/);
  expect(await render({ text: 'Send invoice', work: 'biz:1' })).toBe('Send invoice by me for Studio');
  expect(await render({ text: 'Just a name' })).toBe('');
});
