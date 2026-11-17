// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const S: any = { prof: {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S, add() {}, setKey(k: string, v: any) { S[k] = v; } }) }));

it('⏺ a timer running 5+ minutes chimes once with a "still running" card', async () => {
  const { TimerNudge } = await import('@/components/TimerNudge');
  const mount = async () => { const el = document.createElement('div'); document.body.append(el); await act(async () => { createRoot(el).render(h(TimerNudge)); }); return el; };
  S.ttRun = { task: 'Reading', start: new Date(Date.now() - 2 * 60_000).toISOString() };
  expect((await mount()).textContent).toBe('');
  S.ttRun = { task: 'Reading', start: new Date(Date.now() - 6 * 60_000).toISOString() };
  const el = await mount();
  expect(el.textContent).toContain('Timer still running'); expect(el.textContent).toContain('Reading');
  // the same timer doesn't ring again
  expect((await mount()).textContent).toBe('');
});
