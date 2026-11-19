// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a habit without a start time can be given a time of day; a start time decides it otherwise', async () => {
  const tod = C.hab.f.find((f) => f.n === 'tod')!;
  expect(tod.derive!({ todSet: ['🌅 Morning', '🌇 Evening'] })).toEqual(['🌅 Morning', '🌇 Evening']);
  expect(tod.derive!({ todSet: '🌇 Evening' })).toEqual(['🌇 Evening']); // saved before it allowed several
  expect(tod.derive!({ from: '08:00', todSet: '🌇 Evening' })).toEqual(['🌅 Morning']);
  expect(tod.derive!({})).toEqual([]);
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'hab', empty: '', editable: true })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /^＋/.test(b.textContent || '')) as HTMLElement).click(); });
  const box = el.querySelector('[data-f="todSet"]') as HTMLElement;
  expect(box.hidden).toBe(false);
  expect(box.closest('.fm')).toBeNull();
  expect(box.textContent).toContain('Afternoon');
  expect(box.querySelectorAll('input[type="checkbox"][name="todSet"]').length).toBe(5);
  const from = el.querySelector('[name="from"]') as HTMLInputElement;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => { set.call(from, '08:00'); from.dispatchEvent(new Event('input', { bubbles: true })); from.dispatchEvent(new Event('change', { bubbles: true })); });
  // the start time fills it in (still shown, to see and change)
  expect(box.hidden).toBe(false);
  expect([...box.querySelectorAll('input[name="todSet"]:checked')].map((i: any) => i.value)).toEqual(['🌅 Morning']);
});
