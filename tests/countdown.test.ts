// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { fmtLeft, startCountdown } from '@/lib/countdown';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const S: any = { prof: {} };
const setKey = (k: string, v: any) => { S[k] = v; };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S, setKey }) }));

it('⏳ a countdown ticks in a chip, then says time’s up', async () => {
  expect(fmtLeft(65_000)).toBe('1:05'); expect(fmtLeft(3_725_000)).toBe('1:02:05');
  startCountdown(setKey, 10, 'Tea');
  expect(S.cdRun).toMatchObject({ name: 'Tea', mins: 10 });
  const { Countdown } = await import('@/components/Countdown');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Countdown)); });
  expect(el.querySelector('.cd-chip')?.textContent).toMatch(/(10:00|9:5\d).*Tea/);
  S.cdRun = { ...S.cdRun, end: new Date(Date.now() - 1000).toISOString() };
  await act(async () => { root.render(h(Countdown, { key: 'b' } as any)); });
  expect(el.textContent).toContain('Tea: time’s up');
});
