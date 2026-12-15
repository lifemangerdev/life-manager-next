// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { searchData } from '@/lib/search';
import { allRoutes, parseRoute, routePath } from '@/lib/slug';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const collection = 'activityAchievementLog';
const entries: { id?: number; title: string; type: string; date: string; notes?: string; goalId?: string }[] = [];
let goals: any[] = [];
const list = (key: string) => key === collection ? entries : key === 'goal' ? goals : [];
const add = vi.fn((key, row) => { if (key === collection) entries.push(row); });

vi.mock('@/lib/store', async (original) => ({
  ...(await original<any>()),
  useStore: () => ({ S: { prof: {}, me: {} }, list, add, del() {}, patch() {}, setKey() {}, vault: 'off' }),
}));

it('opens from Lists, saves an achievement, and finds it in app search', async () => {
  const path = routePath('lists', collection);
  expect(path).toBe('/lists/activity-failures-achievements-logger');
  expect(parseRoute('/lists/activity-and-achievements-logger')).toEqual({ tab: 'lists', sub: collection });
  expect(parseRoute('/personal/lists/activity-and-achievements-logger')).toEqual({ tab: 'lists', sub: collection });
  expect(allRoutes().map((slug) => '/' + slug.join('/'))).toEqual(expect.arrayContaining([
    path, '/lists/activity-and-achievements-logger', '/personal/lists/activity-and-achievements-logger', '/work/lists/activity-and-achievements-logger',
  ]));
  expect(parseRoute(path)).toEqual({ tab: 'lists', sub: collection });
  const { ActivityAchievementsLogger } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(ActivityAchievementsLogger)));
    expect(host.textContent).toContain('No activities, failures, or achievements logged yet.');
    await act(async () => host.querySelector<HTMLButtonElement>('button.addbtn')!.click());
    const form = host.querySelector<HTMLFormElement>('.modal form')!;
    const title = form.elements.namedItem('title') as HTMLInputElement;
    const type = form.elements.namedItem('type') as HTMLSelectElement;
    expect([...type.options].map(({ value }) => value)).toEqual(['Activity', 'Failure', 'Achievement']);
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(title, 'Finished the first draft');
      title.dispatchEvent(new Event('input', { bubbles: true }));
      type.value = 'Achievement';
      type.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await act(async () => form.requestSubmit());
    expect(add).toHaveBeenCalledWith(collection, expect.objectContaining({
      title: 'Finished the first draft', type: 'Achievement', date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    }));
    expect(host.textContent).toContain('Finished the first draft');
    expect(searchData(list, ['first', 'draft'])).toContainEqual(expect.objectContaining({
      tab: 'lists', sub: collection, name: 'Finished the first draft',
    }));
  } finally {
    await act(async () => root.unmount());
    host.remove();
    entries.length = 0;
  }
});

it('adds completed goals as achievements once, skipping todos and archived goals', async () => {
  const { ActivityAchievementsLogger } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const previousGoals = goals;
  goals = [
    { id: 1, title: 'Finish the course', status: 'Completed', kind: 'Goal', why: 'Learn something new' },
    { id: 2, title: 'Completed task', status: 'Completed', kind: 'Todo' },
    { id: 3, title: 'Archived goal', status: 'Completed', kind: 'Goal', arch: true },
  ];
  try {
    await act(async () => root.render(createElement(ActivityAchievementsLogger)));
    const importButton = [...host.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.includes('Add completed goals'))!;
    expect(importButton.textContent).toContain('(1)');
    await act(async () => importButton.click());
    expect(add).toHaveBeenCalledWith(collection, expect.objectContaining({
      title: 'Finish the course',
      type: 'Achievement',
      goalId: '1',
      share: 'Personal',
      notes: 'Learn something new',
    }));
    expect(entries).toHaveLength(1);
    await act(async () => root.render(createElement(ActivityAchievementsLogger)));
    expect([...host.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.includes('Add completed goals'))?.disabled).toBe(true);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    entries.length = 0;
    goals = previousGoals;
  }
});

it.each([false, true])('opens in List view and remembers later view choices (mobile: %s)', async (mobile) => {
  const { ActivityAchievementsLogger } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  let root = createRoot(host);
  const previousMatchMedia = window.matchMedia;
  window.matchMedia = vi.fn().mockReturnValue({ matches: mobile, addEventListener() {}, removeEventListener() {} });
  const keys = ['lifemgr-view-activityAchievementLog', 'lifemgr-view-m-activityAchievementLog', 'lifemgr-viewreset-activityAchievementLog'];
  const saved = keys.map((key) => localStorage.getItem(key));
  localStorage.setItem(keys[0], 'table');
  localStorage.setItem(keys[1], 'gallery');
  localStorage.removeItem(keys[2]);
  entries.push({ id: 42, title: 'Logged a milestone', type: 'Achievement', date: '2026-12-06' });
  const viewButton = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="View"] button')]
    .find((button) => button.textContent?.endsWith(label))!;
  try {
    await act(async () => root.render(createElement(ActivityAchievementsLogger)));
    expect(viewButton('List').getAttribute('aria-pressed')).toBe('true');
    await act(async () => viewButton('Table').click());
    await act(async () => root.unmount());
    root = createRoot(host);
    await act(async () => root.render(createElement(ActivityAchievementsLogger)));
    expect(viewButton('Table').getAttribute('aria-pressed')).toBe('true');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    entries.length = 0;
    window.matchMedia = previousMatchMedia;
    keys.forEach((key, i) => saved[i] === null ? localStorage.removeItem(key) : localStorage.setItem(key, saved[i]!));
  }
});
