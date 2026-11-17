// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const t = today();
const gym: any = { id: 2, title: 'Gym', from: '06:00', to: '07:00', rec: 'Daily', dayNote: { [t]: 'Legs day' } };
const patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => (k === 'schi' ? [gym] : []), add() {}, del() {}, patch(k: string, id: number, c: any) { patches.push([k, id, c]); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📝 a day’s description is kept for that day only, and old ones are dropped', async () => {
  const { dayDesc, withDayDesc } = await import('@/components/pages/planner');
  expect(dayDesc(gym, t)).toBe('Legs day');
  expect(withDayDesc({ dayNote: { '2020-01-01': 'old', [t]: 'x' } }, t, '  Arms ', t)).toEqual({ [t]: 'Arms' });
  expect(withDayDesc({ dayNote: { [t]: 'x' } }, t, '', t)).toEqual({});
});

it('📝 Today’s schedule Day view: the description shows on the block, and its page edits it', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'today'); localStorage.setItem('lifemgr-schi-mode', 'day');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const block = [...el.querySelectorAll('.dayv-card')].find((b) => /Gym/.test(b.textContent || '')) as HTMLElement;
  expect(block.querySelector('.dayv-desc')?.textContent).toContain('Legs day');
  await act(async () => { block.click(); });
  const box = document.querySelector('textarea.actday-desc') as HTMLTextAreaElement;
  expect(box.value).toBe('Legs day');
  await act(async () => { box.value = 'Legs + core'; box.dispatchEvent(new FocusEvent('blur', { bubbles: true })); box.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
  expect(patches.at(-1)).toMatchObject(['schi', 2, { dayNote: { [t]: 'Legs + core' } }]);
});
