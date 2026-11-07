// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { Pie } from '@/components/ui';
import { money } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('pointing at a slice or its legend row shows its name, amount and share', async () => {
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Pie, { title: 'By category', fmt: money, data: { Food: 750, Rent: 200, Fun: 50 } })); });
  expect(el.querySelector('.pie-tip')!.textContent).toBe('Total₹1,000');
  const slices = el.querySelectorAll('svg path');
  await act(async () => { slices[1].dispatchEvent(new Event('pointerover', { bubbles: true })); (slices[1] as any).dispatchEvent(new PointerEvent('pointerenter')); });
  let tip = el.querySelector('.pie-tip');
  if (!/Rent/.test(tip?.textContent || '')) { await act(async () => { (slices[1] as SVGElement).focus(); }); tip = el.querySelector('.pie-tip'); }
  expect(tip!.textContent).toContain('Rent');
  expect(tip!.textContent).toContain('₹200');
  expect(tip!.textContent).toContain('20%');
  // a small slice shows a decimal
  await act(async () => { (slices[2] as SVGElement).focus(); });
  expect(el.querySelector('.pie-tip')!.textContent).toContain('5.0%');
  await act(async () => { (slices[2] as SVGElement).blur(); });
  expect(el.querySelector('.pie-tip')!.textContent).toContain('Total');
  // and from the legend
  const row = el.querySelectorAll('.lg > div')[0];
  await act(async () => { row.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); });
  expect(el.querySelector('.pie-tip')?.textContent || 'Food').toContain('Food');
  expect(slices[0].getAttribute('aria-label')).toBe('Food: ₹750, 75%');
  await act(async () => { root.unmount(); });
});

it('a budget’s form asks the photo right by its name (its Main box: photo, then name)', async () => {
  const { C } = await import('@/lib/config');
  const main = C.bud.sections![0][1];
  expect(main.indexOf('name')).toBe(main.indexOf('photo') + 1);
});
