// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const patches: any[] = [];
const rows: Record<string, any[]> = { schi: [{ id: 1, title: 'Gym', from: '06:00', to: '07:00', rec: 'Daily', cat: 'Health', sub: [{ t: 'Warm up' }, { t: 'Stretch after the workout', s: 1, d: true, p: { url: 'https://example.test/stretch.jpg' } }] }] };
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch: (k: string, id: number, c: any) => patches.push([k, id, c]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('✓ the ideal list ticks only in its Yesterday and Today tabs', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'ideal'); localStorage.setItem('lifemgr-schi-mode', 'list'); localStorage.setItem('lifemgr-view-schi', 'list');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(ScheduleIdeal)); });
  const tab = (re: RegExp) => [...el.querySelectorAll('[role=tablist][aria-label=Day] button')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab(/^All/).click(); });
  // All: no done tick, sub-activities can't be ticked, but ▶ stays
  expect(el.querySelector('.done-ck, .three-tick, .ttick')).toBeNull();
  expect(el.querySelector('.chk-cyc')).toBeNull();
  expect(el.querySelector('button[aria-label="Start timer for Warm up"]')).toBeTruthy();
  const subActivities = [...el.querySelectorAll('.chk-schedule-list > li > .chk-item-line .chk-t')];
  expect(subActivities.map((label) => label.textContent)).toEqual(['Do Warm up', 'Do Stretch after the workout']);
  const firstLevel = subActivities[0].closest('li')!;
  const secondLevel = subActivities[1].closest('li')!;
  expect(firstLevel.querySelector('.schedule-depth-marker')?.textContent).toBe('-');
  expect(secondLevel.querySelector('.schedule-depth-marker')?.textContent).toBe('- -');
  expect(firstLevel.querySelector('.chk-fold-i')).not.toBeNull();
  expect(secondLevel.classList.contains('chk-nested')).toBe(true);
  expect(secondLevel.classList.contains('sub')).toBe(false);
  expect(secondLevel.querySelector('.chk-item-line > .logo')).not.toBeNull();
  expect(secondLevel.querySelector('.chk-fold-i')?.textContent).toBe('↳');
  const fold = firstLevel.querySelector<HTMLButtonElement>('button.chk-fold-i')!;
  await act(async () => { fold.click(); });
  expect(el.querySelector('.chk-schedule-list > li.chk-nested')).toBeNull();
  await act(async () => { fold.click(); });
  await act(async () => { tab(/Today/).click(); });
  const subPatches = () => patches.filter(([, , changes]) => changes.sub);
  const before = subPatches().length;
  await act(async () => { el.querySelector<HTMLButtonElement>('.chk-item-open')!.click(); });
  expect(document.querySelector('.fullv h1')?.textContent).toBe('Warm up');
  expect(subPatches()).toHaveLength(before);
  await act(async () => { document.querySelector<HTMLButtonElement>('button[aria-label="Close full page view"]')!.click(); });
  await act(async () => { el.querySelector<HTMLButtonElement>('.chk-cyc')!.click(); });
  expect(document.querySelector('.fullv h1')).toBeNull();
  expect(subPatches().at(-1)?.[2].sub[0]).toMatchObject({ t: 'Warm up', d: true });
  await act(async () => { root.unmount(); });
  el.remove();
});

it('shows current Activity List details on a previously linked schedule sub-activity', async () => {
  const { ChecklistView, ListCtx } = await import('@/components/Crud');
  const sub = { t: 'Stretch after the workout', p: { url: 'https://example.test/old.jpg' }, c: 'Health', d: true, m: 8, n: 'Stretch before leaving' };
  const activity = {
    id: 2, name: 'Stretch after the workout', photo: { url: 'https://example.test/current.jpg' },
    cat: 'Fitness', notes: 'Use the floor mat', notesHtml: '<p><strong>Stretch gently</strong></p>',
    why: 'Improve mobility', share: 'Work', biz: ['7'], deleg: ['9'], delegatable: true,
  };
  rows.act = [activity];
  rows.biz = [{ id: 7, name: 'Fitness Studio' }];
  rows.con = [{ id: 9, name: 'Alex' }];
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  const render = () => root.render(h(ListCtx.Provider, { value: { k: 'schi' } as any },
    h(ChecklistView, { v: [sub], row: { title: 'Gym', cat: 'Health' } })));
  try {
    await act(async () => render());
    expect(el.querySelector('img.logo')?.getAttribute('src')).toBe(activity.photo.url);
    expect(el.querySelector('.chk-cat-t')?.textContent).toContain('Fitness');
    await act(async () => el.querySelector<HTMLButtonElement>('.chk-item-open')!.click());
    const page = document.querySelector('.activity-detail-page')!;
    const fact = (title: string) => [...page.querySelectorAll('dt')].find((dt) => dt.textContent === title)?.nextElementSibling?.textContent;
    expect(page.querySelector('img.prj-cover')?.getAttribute('src')).toBe(activity.photo.url);
    expect(page.textContent).toContain('Description / notes');
    expect(page.textContent).toContain('Stretch before leaving');
    expect(page.textContent).toContain('Use the floor mat');
    expect(page.textContent).toContain('Rebirth Notes');
    expect(page.querySelector('.rt strong')?.textContent).toBe('Stretch gently');
    expect(fact('Purpose')).toBe('Improve mobility');
    expect(fact('Business or job')).toBe('Fitness Studio');
    expect(fact('Assigned to')).toContain('Alex');
    expect(fact('Duration')).toBe('8m');
    activity.cat = 'Mobility';
    activity.photo = { url: 'https://example.test/new.jpg' };
    await act(async () => render());
    expect(fact('Category')).toContain('Mobility');
    expect(page.querySelector('img.prj-cover')?.getAttribute('src')).toBe(activity.photo.url);
    expect(sub).toMatchObject({ c: 'Health', d: true, m: 8 });
  } finally {
    await act(async () => root.unmount());
    el.remove();
    delete rows.act;
    delete rows.biz;
    delete rows.con;
  }
});
