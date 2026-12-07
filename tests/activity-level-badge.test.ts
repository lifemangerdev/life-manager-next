// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schi: [
    { id: 1, title: 'Morning routine', from: '05:00', photo: { url: 'https://example.com/morning.jpg' }, sub: [{ t: 'Brush teeth' }, { t: 'Stretch', g: '7' }] },
    { id: 2, title: 'Stretch', from: '18:00', deleg: ['role:12'] },
  ],
  con: [{ id: 7, name: 'Asha Rao' }],
  role: [{ id: 11, name: 'Routine coordinator', activities: ['Morning routine'] }, { id: 12, name: 'Fitness coach' }],
  hab: [],
};
const store: any = {
  S: { prof: {} }, list: (k: string) => data[k] || [],
  add() {}, del(k: string, id: number) { data[k] = data[k].filter((row) => row.id !== id); }, patch() {},
  setKey(k: string, update: (previous: string[] | undefined) => string[]) { store.S[k] = update(store.S[k]); },
  replaceAll() {}, vault: 'off',
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/components/ui', async (o) => ({ ...(await o<any>()), useScopedList: () => (k: string) => data[k] || [] }));

it('each activity says whether it is a main activity, a sub-activity, or both', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ActivityList)); });
  const badge = (n: string) => [...el.querySelectorAll('.actlist li')].find((li) => li.querySelector('b')!.textContent === n)!.querySelector('.act-level')!.textContent;
  expect(badge('Morning routine')).toBe('🧩 Main activity');
  expect(badge('Brush teeth')).toBe('↳ Sub-activity');
  expect(badge('Stretch')).toBe('🧩 Main + ↳ Sub');
  expect(el.querySelector('.actlist img.logo')).toBeTruthy();
  const hasHoverActions = (row: Element) => {
    for (const action of ['Edit Morning routine', 'Archive Morning routine', 'Start the timer on Morning routine']) {
      expect(row.querySelector(`.act-row-action[aria-label="${action}"]`)).toBeTruthy();
    }
  };
  hasHoverActions(el.querySelector('.actlist .act-timer-row:has([aria-label="Open Morning routine"])')!);
  const gallery = [...el.querySelectorAll('button')].find((button) => button.textContent?.includes('Gallery'))!;
  await act(async () => gallery.click());
  expect(el.querySelector('.cgrid[data-k="activity"] img.cph.fit')?.getAttribute('src')).toBe('https://example.com/morning.jpg');
  hasHoverActions(el.querySelector('.ccard[data-rid="morning routine"]')!);
  const filter = [...el.querySelectorAll('button')].find((button) => button.textContent?.trim() === '🔎 Filter')!;
  await act(async () => filter.click());
  const photo = el.querySelector<HTMLSelectElement>('select[aria-label="Filter by Has photo"]')!;
  await act(async () => {
    photo.value = 'Yes';
    photo.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const galleryNames = () => [...el.querySelectorAll('.cgrid[data-k="activity"] .act-page-link')].map((button) => button.textContent);
  expect(galleryNames()).toEqual(['Morning routine']);
  const clear = [...el.querySelectorAll('button')].find((button) => button.textContent?.includes('Clear filters'))!;
  await act(async () => clear.click());
  expect(galleryNames()).toEqual(['Brush teeth', 'Morning routine', 'Stretch']);

  const assignee = el.querySelector<HTMLSelectElement>('select[aria-label="Filter by Assigned to"]')!;
  expect([...assignee.options].find((option) => option.value === '7')?.textContent).toBe('Asha Rao');
  await act(async () => {
    assignee.value = '7';
    assignee.dispatchEvent(new Event('change', { bubbles: true }));
  });
  expect(galleryNames()).toEqual(['Stretch']);
  const search = el.querySelector<HTMLInputElement>('input[aria-label="Search activities"]')!;
  const typeSearch = (value: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, value);
    search.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await typeSearch('fitness coach');
  expect(galleryNames()).toEqual(['Stretch']);
  await typeSearch('routine coordinator');
  expect(galleryNames()).toEqual([]);
  await act(async () => clear.click());
  expect(galleryNames()).toEqual(['Morning routine']);

  await typeSearch('');
  const info = el.querySelector<HTMLButtonElement>('button.info-tog')!;
  expect(info.textContent).toContain('Info on');
  await act(async () => info.click());
  expect(info.textContent).toContain('Info off');
  expect(localStorage.getItem('lifemgr-activity-noinfo')).toBe('true');
  expect(el.querySelector('.act-level')).toBeNull();
  expect(galleryNames()).toEqual(['Brush teeth', 'Morning routine', 'Stretch']);
  const table = [...el.querySelectorAll('[aria-label="View"] button')].find((button) => button.textContent?.includes('Table')) as HTMLButtonElement;
  await act(async () => table.click());
  hasHoverActions(el.querySelector('tr.act-timer-row:has([aria-label="Open Morning routine"])')!);
  expect(el.querySelector('thead')?.textContent).not.toContain('Roles');
  expect(el.querySelector('[aria-label="Delete Stretch from Activity list"]')).toBeTruthy();
  await act(async () => info.click());
  expect(el.querySelector('thead')?.textContent).toContain('Roles');
});

it('deletes saved activities and can remove and restore schedule-linked activities from the list', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  data.act = [{ id: 35, name: 'Plan errands' }];
  const click = (label: string) => act(async () => {
    [...el.querySelectorAll('button')].find((button) =>
      button.getAttribute('aria-label') === label || button.textContent?.trim() === label)!.click();
  });
  const entry = (name: string) => el.querySelector(`.act-page-link[aria-label="Open ${name}"]`);
  try {
    await act(async () => root.render(h(ActivityList)));
    await click('Delete Plan errands from Activity list');
    await click('Cancel');
    expect(entry('Plan errands')).toBeTruthy();
    await click('Archive Plan errands');
    await act(async () => root.render(h(ActivityList)));
    expect(entry('Plan errands')).toBeNull();
    expect(data.act).toHaveLength(1);
    await click('Restore Plan errands to Activity list');
    await act(async () => root.render(h(ActivityList)));
    expect(entry('Plan errands')).toBeTruthy();
    await click('Delete Plan errands from Activity list');
    await click('Delete from Activity list');
    expect(entry('Plan errands')).toBeNull();
    expect(data.act).toEqual([]);

    await click('Delete Stretch from Activity list');
    await click('Delete from Activity list');
    expect(entry('Stretch')).toBeNull();
    expect(data.schi.map((row) => row.title)).toEqual(['Morning routine', 'Stretch']);
    await click('Restore Stretch to Activity list');
    await act(async () => root.render(h(ActivityList)));
    expect(entry('Stretch')).toBeTruthy();
  } finally {
    await act(async () => root.unmount());
    delete store.S.activityListRemoved;
    delete data.act;
    el.remove();
  }
});
