// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Goals } from '@/components/pages/goals';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  goal: Array.from({ length: 14 }, (_, i) => ({ id: i + 1, title: `Goal ${i + 1}`, share: 'Personal', notes: i === 13 ? 'needle' : '' })),
  todo: [{ id: 1, text: 'Parent task', share: 'Personal' }, { id: 2, parent: 1, text: 'Needle sub-task', share: 'Personal' }, { id: 3, text: 'Needle work task', share: 'Work', biz: [1] }],
  bud: [{ id: 1, name: 'Urgent purchase', tags: ['needle'], important: true, urgent: true, share: 'Personal' }],
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {}, mission: { vision: 'Needle destination' } }, list: (k: string) => rows[k] || [], patch() {}, add() {}, del() {}, setKey() {}, vault: 'off' }) }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));
it('searches the All overview across sections, preserves sub-task context and clears results', async () => {
  localStorage.clear();
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  await act(async () => root.render(h(Goals)));
  await act(async () => (el.querySelector('.goals-main-level button') as HTMLButtonElement).click());
  const input = el.querySelector('input[aria-label="Search Vision and Goals"]') as HTMLInputElement;
  const type = async (value: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await type(' NeEdLe ');
  const overview = el.querySelector('.goals-ov')!;
  expect(overview.textContent).toContain('Goal 14');
  expect(overview.textContent).not.toContain('Goal 1 ');
  expect(overview.textContent).toContain('Parent task');
  expect(overview.textContent).toContain('Needle sub-task');
  expect(overview.textContent).not.toContain('Needle work task');
  expect(overview.textContent).toContain('Urgent purchase');
  expect(overview.textContent).toContain('Needle destination');
  await type('no-such-match');
  expect(overview.textContent).toContain('No goals match this search.');
  expect(overview.textContent).toContain('No tasks match this search.');
  await act(async () => ([...el.querySelectorAll('button')].find((b) => b.textContent === 'Clear search') as HTMLButtonElement).click());
  expect(input.value).toBe('');
  expect(overview.textContent).toContain('Goal 1');
  await act(async () => root.unmount()); el.remove();
});
