// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const exercisePhoto = { url: 'https://example.com/exercise.jpg', name: 'Exercise' };
const planPhoto = { url: 'https://example.com/plan.jpg', name: 'Plan' };
const data: Record<string, any[]> = { wp: [
  { id: 1, day: 'Mon', phase: 'Workout', etype: 'Physical exercise', ex: 'Squat', mus: 'Legs' },
  { id: 2, day: 'Tue', phase: 'Workout', etype: 'Physical exercise', ex: 'Lunges', mus: 'Legs', photo: planPhoto },
], exer: [
  { id: 3, name: 'Bench press', mus: 'Chest' },
  { id: 4, name: 'squat', mus: 'Legs', photo: exercisePhoto },
  { id: 5, name: 'Lunges', mus: 'Legs', photo: exercisePhoto },
] };
const add = vi.fn();
const store: any = {
  S: { prof: {}, me: {}, wpDays: { Mon: ['Quads', 'Hamstrings'], Sun: ['Back'] } },
  list: (key: string) => data[key] || [],
  add,
  del() {},
  patch() {},
  setKey() {},
  replaceAll() {},
  vault: 'off',
};
vi.mock('@/lib/store', async (original) => ({ ...(await original<any>()), useStore: () => store }));

it('🏋️ Workout plan tab offers Table, Gallery, and List views with weekday dividers', async () => {
  localStorage.clear();
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Workout } = await import('@/components/pages/health');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Workout)); });
  const tab = [...el.querySelectorAll<HTMLButtonElement>('[role="tablist"][aria-label="Workout plan"] button')]
    .find((button) => button.textContent?.includes('Workout plan'))!;
  await act(async () => { tab.click(); });
  expect([...el.querySelectorAll<HTMLButtonElement>('button')].some((button) => button.textContent?.trim() === 'Full plan')).toBe(true);
  await act(async () => { [...el.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.trim() === 'Full plan')!.click(); });
  const views = [...el.querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="View"] button')];
  expect(views.slice(0, 3).map((button) => button.textContent?.trim())).toEqual(['☰ Table', '▦ Gallery', '¶ List']);
  await act(async () => { views[1].click(); });
  expect(views[1].getAttribute('aria-pressed')).toBe('true');
  expect(el.querySelector('img.cph[alt="Squat"]')?.getAttribute('src')).toBe(exercisePhoto.url);
  expect(el.querySelector('img.cph[alt="Lunges"]')?.getAttribute('src')).toBe(planPhoto.url);
  for (const label of ['Monday', 'Tuesday']) {
    const labels = [...el.querySelectorAll<HTMLElement>('.day-divider > span:first-child')];
    expect(labels.map((heading) => heading.textContent?.trim())).toContain(label);
  }
  for (const index of [0, 1, 2]) {
    const buttons = [...el.querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="View"] button')];
    await act(async () => { buttons[index].click(); });
    const labels = [...el.querySelectorAll<HTMLElement>('.day-divider > span:first-child')];
    expect(labels.map((label) => label.textContent?.trim())).toHaveLength(7);
    for (const [day, muscles] of [['Monday', 'Quads, Hamstrings'], ['Tuesday', 'Legs'], ['Sunday', 'Back']]) {
      const heading = labels.find(label => label.textContent?.trim() === day)!;
      expect(heading.nextElementSibling?.className).toBe('day-divider-muscles');
      expect(heading.nextElementSibling?.textContent).toContain(muscles);
    }
    const wednesday = labels.find(label => label.textContent?.trim() === 'Wednesday')!;
    expect(wednesday.nextElementSibling?.className).toBe('day-divider-action');
    expect(el.querySelector('button[aria-label="Add exercise to Sunday"]')).toBeTruthy();
  }
  add.mockClear();
  const addSunday = el.querySelector<HTMLButtonElement>('.day-divider[aria-label="Sunday workout plan"] button[aria-label="Add exercise to Sunday"]')!;
  expect(addSunday).toBeTruthy();
  await act(async () => { addSunday.click(); });
  const picker = el.querySelector<HTMLInputElement>('input[aria-label="Add exercise to Sunday"]')!;
  expect(picker).toBeTruthy();
  await act(async () => { picker.focus(); });
  const option = [...el.querySelectorAll<HTMLElement>('[role="option"]')].find((item) => item.textContent?.includes('Bench press'))!;
  await act(async () => { option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  expect(add).toHaveBeenCalledWith('wp', expect.objectContaining({ day: 'Sun', ex: 'Bench press', mus: 'Chest', etype: 'Physical exercise' }));
  await act(async () => { root.unmount(); });
}, 90000);

it('shares the saved drag order between workout views and keeps drops within the original day', async () => {
  localStorage.clear();
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { todayName, weekDays } = await import('@/lib/util');
  const day = todayName();
  const other = weekDays().find((d) => d !== day)!;
  const previous = data.wp;
  data.wp = [
    { id: 1, day, ex: 'Squat', mus: 'Legs', phase: 'Workout' },
    { id: 2, day, ex: 'Bench press', mus: 'Chest', phase: 'Workout' },
    { id: 3, day: other, ex: 'Lunges', mus: 'Legs', phase: 'Workout' },
  ];
  const patch = vi.fn((_key: string, id: number, changes: object) => {
    data.wp = data.wp.map((row) => row.id === id ? { ...row, ...changes } : row);
  });
  store.patch = patch;
  const { Workout } = await import('@/components/pages/health');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const render = () => root.render(h(Workout));
  const click = async (button: HTMLElement) => { await act(async () => { button.click(); }); };
  const tab = (name: string) => [...el.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((button) => button.textContent?.includes(name))!;
  const views = () => [...el.querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="View"] button')];
  const rows = () => [...el.querySelectorAll<HTMLElement>('[data-row-drag]')].filter((row) => !row.closest('.crud-popups-only'));
  const order = () => rows().filter((row) => row.dataset.dragGroup === day).map((row) => Number(row.dataset.dragId));
  const item = (id: number) => rows().find((row) => Number(row.dataset.dragId) === id)!;
  const drop = async (source: number, target: number) => {
    await act(async () => {
      item(source).dispatchEvent(new Event('dragstart', { bubbles: true }));
      item(target).dispatchEvent(new Event('dragover', { bubbles: true, cancelable: true }));
      item(target).dispatchEvent(new Event('drop', { bubbles: true, cancelable: true }));
      item(source).dispatchEvent(new Event('dragend', { bubbles: true }));
      render();
    });
  };
  try {
    await act(async () => { render(); });
    await click(tab('Workout plan'));
    await click([...el.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.trim() === 'Full plan')!);
    expect(order()).toEqual([2, 1]);
    await drop(2, 3);
    expect(patch).not.toHaveBeenCalled();
    await drop(2, 1);
    expect(order()).toEqual([1, 2]);
    expect(patch.mock.calls.map(([, id]) => id)).toEqual([1, 2]);
    for (const view of [1, 2]) {
      await click(views()[view]);
      expect(order()).toEqual([1, 2]);
    }
    const grip = item(1).querySelector('button[aria-label="Reorder Squat"]')!;
    const originalHit = document.elementFromPoint;
    document.elementFromPoint = () => item(2);
    try {
      await act(async () => {
        grip.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
        grip.dispatchEvent(new MouseEvent('pointermove', { bubbles: true }));
        grip.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, button: 0 }));
        render();
      });
    } finally {
      document.elementFromPoint = originalHit;
    }
    expect(order()).toEqual([2, 1]);
    await click(tab('Manage plan'));
    expect(order()).toEqual([2, 1]);
    await click(tab('Workout plan'));
    await click([...el.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Full plan')!);
    expect(order()).toEqual([2, 1]);
    await click([...el.querySelectorAll('button')].find((button) => button.textContent?.trim() === 'Week at a glance')!);
    expect(order()).toEqual([2, 1]);
    await click(tab('Today'));
    expect(order()).toEqual([2, 1]);
    await drop(2, 1);
    expect(order()).toEqual([1, 2]);
    await click(tab('Manage plan'));
    expect(order()).toEqual([1, 2]);
  } finally {
    await act(async () => { root.unmount(); });
    el.remove();
    data.wp = previous;
    store.patch = () => {};
  }
}, 90000);
