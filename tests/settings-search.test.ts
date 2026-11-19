// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { boxMatches, SettingsFold } from '@/components/SettingsFold';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('🔎 Settings search keeps the matching boxes and hides the rest', async () => {
  expect(boxMatches('🔊 Habit sound · Same as personal', 'habit sound')).toBe(true);
  expect(boxMatches('Theme · Dark', 'habit')).toBe(false);
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(SettingsFold, null, h('div', { className: 'card' }, h('h3', null, 'Reminders'), h('p', null, 'Habit sound')), h('div', { className: 'card' }, h('h3', null, 'Theme'), h('p', null, 'Dark')))); });
  const box = el.querySelector('input.set-search') as HTMLInputElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'habit'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  const cards = [...el.querySelectorAll('.card')];
  expect(cards.map((c) => c.classList.contains('sf-miss'))).toEqual([false, true]);
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'zzz'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(el.querySelector('.set-nohit')).toBeTruthy();
});
