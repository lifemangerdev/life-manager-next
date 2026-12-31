// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView ||= () => {};
const row = { id: 1, title: 'Morning routine', from: '10:00', to: '11:30', rec: 'Daily' };
const night = { id: 2, title: 'Night shift', from: '22:00', to: '02:00', rec: 'Daily' };
const data: Record<string, any[]> = { schi: [row, night], scha: [row, night] };
const patch = vi.fn();
vi.mock('@/lib/store', async original => ({
  ...(await original<any>()),
  useStore: () => ({ S: { prof: {} }, list: (k: string) => data[k] || [], patch, add() {}, setKey() {} }),
}));

it.each(['today', 'assist'])('resizes Schedule blocks in the %s Day view', async (tab) => {
  window.matchMedia = vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as any;
  localStorage.clear();
  localStorage.setItem('lifemgr-sched-day', tab);
  localStorage.setItem('lifemgr-schi-mode', 'day');
  const k = tab === 'today' ? 'schi' : 'scha';
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  patch.mockClear();
  try {
    await act(async () => root.render(h(ScheduleIdeal)));
    const handle = (edge: string, title = row.title) => host.querySelector<HTMLButtonElement>(`[aria-label="Resize ${edge} time for ${title}"]`)!;
    const start = handle('start');
    const end = handle('end');
    const card = start.closest<HTMLElement>('.dayv-card')!;
    const hour = parseFloat(host.querySelector<HTMLElement>('.dayv-grid')!.style.height) / 24;
    start.setPointerCapture = vi.fn();
    const pointer = (type: string, y: number) => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientY: y });
      Object.defineProperty(event, 'pointerId', { value: 1 });
      start.dispatchEvent(event);
    };
    const originalTop = parseFloat(card.style.top);
    await act(async () => { pointer('pointerdown', 100); pointer('pointermove', 100 + hour / 2); });
    expect(parseFloat(card.style.top)).toBeCloseTo(originalTop + hour / 2);
    expect(patch).not.toHaveBeenCalled();
    expect(card.querySelector('.dayv-resize-duration')?.textContent).toBe('1h');
    expect(card.title).toContain('60 min (1 hr)');
    expect(host.querySelector('.cn')?.textContent).toContain('2 timed · 300 min');
    await act(async () => { pointer('pointerup', 100 + hour / 2); start.click(); });

    const expected = (from: string, to: string) => tab === 'today'
      ? { times: { [today()]: { from, to } } }
      : expect.objectContaining({ from, to });
    expect(patch).toHaveBeenLastCalledWith(k, row.id, expected('10:30', '11:30'));
    expect(host.querySelector('.fullv')).toBeNull();
    const changes = patch.mock.lastCall![2];
    data[k][0] = { ...row, ...changes };
    await act(async () => root.render(h(ScheduleIdeal)));
    expect(card.querySelector('.dayv-sentence')?.textContent).toContain('for 60 min (1 hr)');
    expect(host.querySelector('.cn')?.textContent).toContain('2 timed · 300 min');
    expect(card.querySelector('.dayv-resize-duration')).toBeNull();
    data[k][0] = row;
    await act(async () => root.render(h(ScheduleIdeal)));

    await act(async () => end.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })));
    expect(patch).toHaveBeenLastCalledWith(k, row.id, expected('10:00', '11:35'));

    await act(async () => { pointer('pointerdown', 100); pointer('pointermove', 130); pointer('pointercancel', 130); });
    expect(parseFloat(card.style.top)).toBeCloseTo(originalTop);
    expect(patch).toHaveBeenCalledTimes(2);

    const overnightStart = handle('start', night.title);
    const overnightEnd = handle('end', night.title);
    expect(overnightStart.closest('.dayv-card')).not.toBe(overnightEnd.closest('.dayv-card'));
    await act(async () => overnightEnd.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })));
    expect(patch).toHaveBeenLastCalledWith(k, night.id, expected('22:00', '01:55'));

    patch.mockClear();
    card.setPointerCapture = vi.fn();
    const drag = (type: string, y: number) => {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientY: y });
      Object.defineProperty(event, 'pointerId', { value: 2 });
      card.dispatchEvent(event);
    };
    const originalHeight = parseFloat(card.style.height);
    await act(async () => { drag('pointerdown', 100); drag('pointermove', 100 + hour / 2); });
    expect(parseFloat(card.style.top)).toBeCloseTo(originalTop + hour / 2);
    expect(parseFloat(card.style.height)).toBeCloseTo(originalHeight);
    expect(card.querySelector('.dayv-sentence')?.textContent).toContain('from 10:30 am to 12:00 pm');
    expect(patch).not.toHaveBeenCalled();
    await act(async () => {
      drag('pointerup', 100 + hour / 2);
      card.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    });
    expect(patch).toHaveBeenCalledExactlyOnceWith(k, row.id, expected('10:30', '12:00'));
    expect(host.querySelector('.fullv')).toBeNull();

    const move = card.querySelector<HTMLButtonElement>('.dayv-move')!;
    await act(async () => move.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })));
    expect(patch).toHaveBeenLastCalledWith(k, row.id, expected('09:55', '11:25'));
    await act(async () => card.click());
    expect(host.querySelector('.fullv')).toBeTruthy();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    data[k][0] = row;
    localStorage.clear();
  }
});
