// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { ttRun: { task: 'Deep work', cat: 'Work', start: new Date(Date.now() - 65000).toISOString() } }, list: () => [], add() {}, setKey() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('opens with just the name and clock, and Esc leaves it', async () => {
  const { Running } = await import('@/components/pages/timer');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Running)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Focus/.test(b.textContent || '')) as HTMLElement).click(); });
  const v = document.querySelector('.tt-focus')!;
  expect(v.querySelector('.tt-focus-name')!.textContent).toBe('Deep work');
  expect(v.querySelector('.tt-focus-clock')!.textContent).toMatch(/^00:01:0\d$/);
  expect(v.querySelectorAll('button').length).toBe(1);
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
  expect(document.querySelector('.tt-focus')).toBeNull();
});
