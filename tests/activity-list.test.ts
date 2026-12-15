// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { activities, activityNamed, actLists, applyToSchedules, updateRoleActivityNames } from '@/lib/activityList';
import { C, NAV } from '@/lib/config';
import { daysAgo, today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const pic = { id: 'chk-1', url: 'https://img/brush.png' };
const rows: Record<string, any[]> = {
  sch: [{ id: 1, title: 'Morning routine', from: '07:00', to: '07:30', sub: [{ t: 'Toothbrushing', m: 3, p: pic, why: 'Keep teeth clean' }, { t: 'Bath', m: 10 }] }],
  schi: [{ id: 2, title: 'Night routine', from: '22:00', to: '22:15', minDur: 10, sub: [{ t: 'toothbrushing' }] }],
  hab: [{ id: 5, name: 'Hygiene' }, { id: 6, name: 'Toothbrushing', parent: '5', minDur: 3 }, { id: 7, name: 'Old', arch: true }],
  plc: [{ id: 10, title: 'Studio' }],
  sw: [{ id: 11, name: 'Checklist app' }],
};
const patch = vi.fn(), add = vi.fn();
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

async function pickMyself(form: HTMLFormElement) {
  await act(async () => form.querySelector<HTMLInputElement>('[aria-label="Search Assigned to"]')!.focus());
  const option = [...form.querySelectorAll('[role="option"]')].find((item) => item.textContent === '👤 Myself')!;
  await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
}

it('every activity and sub-activity, of both schedules and habits, once each by name, with where it\'s used', () => {
  const all = activities(rows);
  expect(all.map((a) => a.name)).toEqual(['Bath', 'Hygiene', 'Morning routine', 'Night routine', 'Toothbrushing']);
  const brush = all.find((a) => a.key === 'toothbrushing')!;
  expect(brush).toMatchObject({ mins: 3, photo: pic, why: 'Keep teeth clean' });
  expect(brush.uses.map((u) => [u.k, u.main, u.where])).toEqual([['sch', false, '🗓️ Morning routine'], ['schi', false, '✨ Night routine'], ['hab', false, '🎯 Hygiene']]);
  // a main activity's length: its minimum duration, else start to end
  expect(all.find((a) => a.name === 'Morning routine')!.mins).toBe(30);
  expect(all.find((a) => a.name === 'Night routine')!.mins).toBe(10);
  expect(all.find((a) => a.name === 'Hygiene')!.uses[0]).toMatchObject({ k: 'hab', main: true });
});

it('a change goes to every activity and Sub item by that name; ticks stay', () => {
  const out = applyToSchedules({ sch: rows.sch, schi: [{ ...rows.schi[0], sub: [{ t: 'Toothbrushing', d: true }] }] }, 'toothbrushing', { name: 'Brush teeth', mins: 4, photo: pic }, (_k, r) => r.photo, pic);
  expect(out.sch[0].sub).toEqual([{ t: 'Brush teeth', m: 4, p: pic, why: 'Keep teeth clean' }, { t: 'Bath', m: 10 }]);
  expect(out.schi[0].sub).toEqual([{ t: 'Brush teeth', m: 4, p: pic, d: true }]);
  // the activity itself renamed: an Ideal one takes the duration as its minimum
  const night = applyToSchedules({ schi: rows.schi }, 'night routine', { name: 'Bedtime', mins: 20, photo: null, why: 'Rest well' }, () => null, null);
  expect(night.schi[0]).toMatchObject({ title: 'Bedtime', minDur: 20, why: 'Rest well', from: '22:00', to: '22:15' });
});

it('includes skills in Activity List and offers existing activities in the Skill name picker', () => {
  const list = (key: string) => ({
    ...rows,
    sk: [{ id: 30, title: 'Drawing', notes: 'Practice shading' }, { id: 31, title: '  morning ROUTINE ' }],
  } as Record<string, any[]>)[key] || [];
  const combined = activities(actLists(list));
  expect(combined.find((a) => a.name === 'Drawing')).toMatchObject({
    notes: 'Practice shading',
    uses: [{ k: 'sk', id: 30, where: '🛠️ Skill', main: true }],
  });
  const routine = combined.filter((a) => a.key === 'morning routine');
  expect(routine).toHaveLength(1);
  expect(routine[0].uses).toEqual(expect.arrayContaining([expect.objectContaining({ k: 'sk', id: 31 })]));
  const nameField = C.sk.f.find((f) => f.n === 'title')!;
  expect(nameField.t).toBe('combo');
  expect(nameField.opts?.(list)).toEqual(expect.arrayContaining(['Drawing', 'Morning routine']));
});

it('creates an unscheduled activity and makes it available in the Schedule picker', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const { setFieldValue } = await import('@/components/Crud');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const render = () => root.render(h(ActivityList));
  add.mockImplementationOnce((key, row) => { rows[key] = [row]; });
  try {
    await act(async () => render());
    const create = [...host.querySelectorAll('button')].find((item) => item.textContent?.includes('New activity'))!;
    await act(async () => create.click());
    const form = host.querySelector<HTMLFormElement>('.act-edit')!;
    expect(form.querySelector<HTMLSelectElement>('select[name="rec"]')?.required).toBe(true);
    await act(async () => setFieldValue(form.querySelector('input')!, ' reading '));
    await act(async () => form.requestSubmit());
    expect(rows.act).toBeUndefined();
    await pickMyself(form);
    await act(async () => form.requestSubmit());
    await act(async () => render());
    expect(rows.act).toEqual([expect.objectContaining({ name: 'reading', share: 'Personal', deleg: ['me'], rec: 'Daily' })]);
    expect(host.querySelector('[aria-label="Start the timer on reading"]')).toBeTruthy();
    expect(C.sch.f.find((field) => field.n === 'title')?.opts?.((key: string) => rows[key] || [])).toContain('reading');
    expect(rows.sch).toHaveLength(1);
  } finally {
    delete rows.act;
    await act(async () => root.unmount());
    host.remove();
  }
});

it('shares the repeat rule between Activity list, Habit Tracker and matching schedules', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const { Crud } = await import('@/components/Crud');
  const { habDueOn, occursOn } = await import('@/components/pages/planner');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const habit = { id: 35, name: 'Yoga practice', rec: 'Daily', deleg: ['me'] };
  const work = { id: 36, title: 'Yoga practice', rec: 'Daily', share: 'Work', from: '18:30', to: '19:00' };
  const schedule = { id: 37, title: 'Yoga practice', rec: 'Daily', from: '07:30', to: '08:00', deleg: ['me'] };
  const catalog = { id: 38, name: 'Yoga practice', rec: 'Daily' };
  const original = { ...rows };
  Object.assign(rows, { hab: [habit], sch: [schedule], workScheduleActivity: [work], act: [catalog] });
  const select = (form: HTMLFormElement, value: string) => act(async () => {
    const rec = form.querySelector<HTMLSelectElement>('select[name="rec"]')!;
    rec.value = value;
    rec.dispatchEvent(new Event('change', { bubbles: true }));
  });
  try {
    patch.mockClear();
    await act(async () => root.render(h(ActivityList)));
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit Yoga practice"]')!.click());
    const form = host.querySelector<HTMLFormElement>('form.act-edit')!;
    await select(form, 'Weekly');
    await act(async () => [...form.querySelectorAll('fieldset label')].find((label) => label.textContent?.trim() === 'Mon')!.querySelector('input')!.click());
    await act(async () => form.requestSubmit());
    for (const [k, id] of [['sch', 37], ['hab', 35], ['workScheduleActivity', 36], ['act', 38]] as const) {
      expect(patch).toHaveBeenCalledWith(k, id, expect.objectContaining({ rec: 'Weekly', days: ['Mon'] }));
    }
    const weekly = patch.mock.calls.find(([k, id, update]) => k === 'hab' && id === 35 && update.rec === 'Weekly')![2];
    expect(habDueOn({ ...habit, ...weekly }, '2026-12-07', [])).toBe(true);
    expect(occursOn({ ...schedule, ...weekly }, '2026-12-08')).toBe(false);

    patch.mockClear();
    let edit: (row: any) => void = () => {};
    await act(async () => root.render(h(Crud, { k: 'hab', editable: true, empty: '', controller: (api) => { edit = api.edit; } })));
    await act(async () => edit(habit));
    const habitForm = host.querySelector<HTMLFormElement>('.modal form')!;
    await select(habitForm, 'Monthly');
    await act(async () => habitForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    for (const [k, id] of [['sch', 37], ['workScheduleActivity', 36], ['act', 38]] as const) {
      expect(patch).toHaveBeenCalledWith(k, id, expect.objectContaining({ rec: 'Monthly' }));
    }

    const { setFieldValue } = await import('@/components/Crud');
    rows.hab = [{ ...habit, rec: 'Weekly', days: ['Mon'] }];
    rows.act = [{ ...catalog, rec: 'Weekly', days: ['Mon'] }];
    patch.mockClear();
    await act(async () => edit(rows.hab[0]));
    const weeklyForm = host.querySelector<HTMLFormElement>('.modal form')!;
    await act(async () => weeklyForm.querySelector<HTMLInputElement>('[data-f="days"] .msall input')!.click());
    await act(async () => weeklyForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(patch).toHaveBeenCalledWith('act', 38, expect.objectContaining({ rec: 'Weekly', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] }));

    patch.mockClear();
    await act(async () => root.render(h(ActivityList)));
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit Yoga practice"]')!.click());
    const clearDays = host.querySelector<HTMLFormElement>('form.act-edit')!;
    await act(async () => [...clearDays.querySelectorAll('fieldset label')].find((label) => label.textContent?.trim() === 'Mon')!.querySelector('input')!.click());
    await act(async () => clearDays.requestSubmit());
    expect(patch).toHaveBeenCalledWith('hab', 35, expect.objectContaining({ rec: 'Weekly', days: [] }));

    rows.act = [{ id: 39, name: 'Read poetry', rec: 'Weekly', days: ['Fri'] }];
    await act(async () => root.render(h(Crud, { key: 'hab', k: 'hab', editable: true, empty: '' })));
    await act(async () => host.querySelector<HTMLButtonElement>('.addbtn')!.click());
    const newHabitForm = host.querySelector<HTMLFormElement>('.modal form')!;
    await act(async () => setFieldValue(newHabitForm.querySelector<HTMLInputElement>('input[name="name"]')!, 'Read poetry'));
    expect(newHabitForm.querySelector<HTMLSelectElement>('select[name="rec"]')?.value).toBe('Weekly');
    expect(new FormData(newHabitForm).getAll('days')).toEqual(['Fri']);
    await act(async () => newHabitForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(add).toHaveBeenCalledWith('hab', expect.objectContaining({ name: 'Read poetry', rec: 'Weekly', days: ['Fri'] }));
    await act(async () => root.render(h(Crud, { key: 'sch', k: 'sch', editable: true, empty: '' })));
    await act(async () => host.querySelector<HTMLButtonElement>('.addbtn')!.click());
    const scheduleForm = host.querySelector<HTMLFormElement>('.modal form')!;
    await act(async () => setFieldValue(scheduleForm.querySelector<HTMLInputElement>('input[name="title"]')!, 'Read poetry'));
    await act(async () => scheduleForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(add).toHaveBeenCalledWith('sch', expect.objectContaining({ title: 'Read poetry', rec: 'Weekly', days: ['Fri'] }));
  } finally {
    delete rows.workScheduleActivity;
    delete rows.act;
    Object.assign(rows, original);
    await act(async () => root.unmount());
    host.remove();
  }
});

it('creates a linked Word when adding an activity and copies shared details', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const { setFieldValue } = await import('@/components/Crud');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  add.mockClear();
  try {
    await act(async () => root.render(h(ActivityList)));
    await act(async () => [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('New activity'))!.click());
    const form = host.querySelector<HTMLFormElement>('.act-edit')!;
    await act(async () => {
      setFieldValue(form.querySelector('input')!, 'Locksmithing');
      setFieldValue(form.querySelector('input[name="why"]')!, 'Keep locks working');
      const notes = form.querySelector('textarea')!;
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(notes, 'Practice using a training lock');
      notes.dispatchEvent(new Event('input', { bubbles: true }));
      form.querySelector<HTMLInputElement>('input[name="inWords"]')!.click();
      form.querySelector<HTMLButtonElement>('[aria-label="Add a photo from a link"]')!.click();
    });
    const link = form.querySelector<HTMLInputElement>('[aria-label="Photo link"]')!;
    await act(async () => setFieldValue(link, 'https://example.com/lock.jpg'));
    await act(async () => link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    await pickMyself(form);
    await act(async () => form.requestSubmit());
    expect(add).toHaveBeenCalledWith('act', expect.objectContaining({ name: 'Locksmithing' }));
    expect(add).toHaveBeenCalledWith('word', expect.objectContaining({
      word: 'Locksmithing', activityKey: 'locksmithing', why: 'Keep locks working',
      notes: 'Practice using a training lock', photo: expect.objectContaining({ url: 'https://example.com/lock.jpg' }),
    }));
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('updates an already linked Word and keeps it when the activity is unlinked', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const { setFieldValue } = await import('@/components/Crud');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  rows.word = [{ id: 80, word: 'Toothbrushing', activityKey: 'toothbrushing', meaning: 'Cleaning teeth', status: 'Mastered', photo: pic }];
  patch.mockClear();
  try {
    await act(async () => root.render(h(ActivityList)));
    const open = () => host.querySelector<HTMLButtonElement>('[aria-label="Edit Toothbrushing"]')!.click();
    await act(async () => open());
    let form = host.querySelector<HTMLFormElement>('.act-edit')!;
    expect(form.querySelector<HTMLInputElement>('input[name="inWords"]')!.checked).toBe(true);
    await act(async () => {
      setFieldValue(form.querySelector('input')!, 'Brush teeth');
      form.querySelector<HTMLButtonElement>('[title="Remove photo"]')!.click();
    });
    await pickMyself(form);
    await act(async () => form.requestSubmit());
    const changes = patch.mock.calls.find(([key]) => key === 'word')?.[2];
    expect(changes).toMatchObject({ word: 'Brush teeth', activityKey: 'brush teeth', photo: null });
    expect(changes).not.toHaveProperty('meaning');
    expect(changes).not.toHaveProperty('status');
    patch.mockClear();
    await act(async () => open());
    form = host.querySelector<HTMLFormElement>('.act-edit')!;
    await act(async () => form.querySelector<HTMLInputElement>('input[name="inWords"]')!.click());
    await pickMyself(form);
    await act(async () => form.requestSubmit());
    expect(patch).toHaveBeenCalledWith('word', 80, { activityKey: '', edited: expect.any(String) });
  } finally {
    delete rows.word;
    await act(async () => root.unmount());
    host.remove();
  }
});

it('searches repeat values for activities and their sub-activities', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const { setFieldValue } = await import('@/components/Crud');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const original = rows.sch;
  rows.sch = original.map((row) => ({ ...row, rec: 'Weekly', days: ['Mon'] }));
  try {
    await act(async () => root.render(h(ActivityList)));
    const search = host.querySelector<HTMLInputElement>('[aria-label="Search activities"]')!;
    await act(async () => setFieldValue(search, 'WeEkLy'));
    expect(host.querySelector('[aria-label="Edit Morning routine"]')).toBeTruthy();
    expect(host.querySelector('[aria-label="Edit Bath"]')).toBeTruthy();
    expect(host.querySelector('[aria-label="Edit Night routine"]')).toBeNull();
  } finally {
    rows.sch = original;
    await act(async () => root.unmount());
    host.remove();
  }
});

it('links an activity to an existing designation and updates the link on rename', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const { setFieldValue } = await import('@/components/Crud');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  rows.role = [
    { id: 21, name: 'Locksmith', activities: ['Night routine'] },
    { id: 22, name: 'Dentist', activities: ' toothBrushing ' },
  ];
  patch.mockClear();
  try {
    await act(async () => root.render(h(ActivityList)));
    expect(host.querySelector('[title="Find Dentist in Roles"]')?.closest('li')?.textContent).toContain('Toothbrushing');
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit Toothbrushing"]')!.click());
    const form = host.querySelector<HTMLFormElement>('.act-edit')!;
    await act(async () => form.querySelector<HTMLInputElement>('[aria-label="Search Roles / designations"]')!.focus());
    const option = [...form.querySelectorAll('[role="option"]')].find((item) => item.textContent === 'Locksmith')!;
    await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    await act(async () => setFieldValue(form.querySelector('input')!, 'Locksmithing'));
    await pickMyself(form);
    await act(async () => form.requestSubmit());
    expect(patch).toHaveBeenCalledWith('role', 21, expect.objectContaining({ activities: ['Night routine', 'Locksmithing'] }));
    expect(patch).toHaveBeenCalledWith('role', 22, expect.objectContaining({ activities: ['Locksmithing'] }));
    expect(updateRoleActivityNames(['Locksmithing', 'Night routine'], 'locksmithing', 'Locksmithing', false)).toEqual(['Night routine']);
  } finally {
    delete rows.role;
    await act(async () => root.unmount());
    host.remove();
  }
});

it('opens an activity page and totals its recorded time and linked expenses', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  rows.tt = [
    { id: 31, date: today(), task: 'Morning routine › Toothbrushing', todoId: 'schsub:1:Toothbrushing', mins: 4 },
    { id: 32, date: daysAgo(2), task: 'Night routine › toothbrushing', todoId: 'schi:2', mins: 3 },
    { id: 33, date: daysAgo(2), task: 'Toothbrushing', todoId: 'hab:6', start: '23:58', end: '00:03' },
    { id: 34, date: daysAgo(1), task: 'Morning routine', todoId: 'sch:1', mins: 30 },
    { id: 35, date: daysAgo(1), task: 'Toothbrushing', todoId: '', mins: 2 },
  ];
  rows.bud = [{ id: 41, activityKey: 'toothbrushing' }, { id: 42, varOf: '41' }, { id: 43 }];
  rows.exp = [
    { id: 51, date: today(), desc: 'Toothpaste', bud: '41', amt: 75 },
    { id: 52, date: daysAgo(2), desc: 'Brush head', bud: '42', amt: 49.5 },
    { id: 53, date: daysAgo(1), desc: 'Unrelated expense', bud: '43', amt: 900 },
  ];
  const originalSoftware = rows.sw;
  rows.act = [{ id: 61, name: 'Toothbrushing', uses: ['sw:62', 'bud:41', 'sw:999'] }];
  rows.sw = [...originalSoftware, { id: 62, name: 'Brushing timer' }, { id: 63, name: 'Unlinked app' }];
  rows.bud[0].name = 'Toothbrush';
  try {
    await act(async () => root.render(h(ActivityList)));
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Open Toothbrushing"]')!.click());
    const page = host.querySelector<HTMLElement>('[aria-label="Full page view"]')!;
    expect(page.querySelector('.activity-detail-page h1')?.textContent).toBe('Toothbrushing');
    expect(page.textContent).toContain('Related items');
    expect(page.textContent).toContain('Brushing timer');
    expect([...page.querySelectorAll('li')].find((row) => row.textContent?.includes('Toothbrush'))?.textContent).toContain('💰 Budget');
    expect(page.textContent).not.toContain('Unlinked app');
    expect(page.textContent).toContain('Time spent14m');
    expect(page.textContent).toContain('Money spent₹124.5');
    expect(page.textContent).toContain('Brush head');
    expect(page.textContent).not.toContain('Unrelated expense');
    expect(page.querySelectorAll('tbody tr')).toHaveLength(6);
    expect(page.querySelector('[aria-label^="Time Logger by"]')).not.toBeNull();
    expect(page.querySelector('[aria-label^="Money Logger expenses by"]')).not.toBeNull();
    const period = page.querySelector<HTMLSelectElement>('[aria-label="Activity analytics period"]')!;
    await act(async () => {
      period.value = 'today';
      period.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(page.textContent).toContain('Time spent4m');
    expect(page.textContent).toContain('Money spent₹75');
    expect(page.querySelectorAll('tbody tr')).toHaveLength(2);
    await act(async () => page.querySelector<HTMLButtonElement>('[aria-label="Close full page view"]')!.click());
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Open Morning routine"]')!.click());
    const morningPage = host.querySelector('[aria-label="Full page view"]');
    expect(morningPage?.textContent).toContain('Time spent30m');
    expect(morningPage?.textContent).not.toContain('Related items');
  } finally {
    delete rows.act;
    rows.sw = originalSoftware;
    delete rows.tt;
    delete rows.bud;
    delete rows.exp;
    await act(async () => root.unmount());
    host.remove();
  }
});

it('opens a standalone activity page from a Database list lookup', async () => {
  const { findInList } = await import('@/components/Crud');
  const { ActivityList } = await import('@/components/pages/activities');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  findInList('act', 'Toothbrushing');
  try {
    await act(async () => root.render(h(ActivityList)));
    expect(host.querySelector('.activity-detail-page h1')?.textContent).toBe('Toothbrushing');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('uses the Rebirth Notes template from Words and saves rich notes for each use', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  rows.wtpl = [
    { id: 1, name: 'Default', def: true, html: '<h3>Default heading</h3>' },
    { id: 2, name: 'Rebirth Notes', html: '<h3>Name</h3><p></p><h3>How to</h3><ol><li><br></li></ol>' },
  ];
  rows.word = [{ id: 81, word: 'Toothbrushing', activityKey: 'toothbrushing', status: 'Not started' }];
  patch.mockClear();
  try {
    await act(async () => root.render(h(ActivityList)));
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Rebirth Notes for Toothbrushing"]')!.click());
    const editor = host.querySelector<HTMLElement>('[role="textbox"][aria-label="Rebirth Notes"]')!;
    expect(editor.querySelector('p')?.textContent).toBe('Toothbrushing');
    expect(editor.textContent).toContain('How to');
    expect(host.querySelector<HTMLSelectElement>('[aria-label="Notes template"]')?.value).toBe('2');
    expect(patch).not.toHaveBeenCalled();
    editor.innerHTML = '<h3>How to</h3><p><b>Brush gently.</b></p><script>ignored()</script>';
    await act(async () => [...host.querySelectorAll('button')].find((button) => button.textContent === 'Save notes')!.click());
    const notes = { notesHtml: '<h3>How to</h3><p><b>Brush gently.</b></p>', notesTemplate: '2' };
    for (const [key, id] of [['sch', 1], ['schi', 2]]) {
      expect(patch).toHaveBeenCalledWith(key, id, expect.objectContaining({
        sub: expect.arrayContaining([expect.objectContaining(notes)]),
      }));
    }
    expect(patch).toHaveBeenCalledWith('hab', 6, expect.objectContaining(notes));
    expect(patch).toHaveBeenCalledWith('word', 81, expect.objectContaining({ html: notes.notesHtml, tpl: '2', status: 'Learning' }));
    expect(activityNamed({ hab: [{ id: 6, name: 'Toothbrushing', notes: 'Plain note', ...notes }] }, 'Toothbrushing'))
      .toMatchObject({ notes: 'Plain note', ...notes });
  } finally {
    delete rows.wtpl;
    delete rows.word;
    await act(async () => root.unmount());
    host.remove();
  }
});

it('starts a linked sub-activity timer and shows it running in every view', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const { NavCtx } = await import('@/components/pages/home');
  const host = document.createElement('div');
  const root = createRoot(host);
  const nav = vi.fn();
  const setKey = vi.spyOn(store, 'setKey').mockImplementation((_key, run) => { store.S.ttRun = run; });
  const render = () => root.render(h(NavCtx.Provider, { value: nav }, h(ActivityList)));
  try {
    await act(async () => render());
    const selector = '[aria-label="Start the timer on Toothbrushing"]';
    await act(async () => host.querySelector<HTMLButtonElement>(selector)!.click());
    expect(setKey).toHaveBeenCalledWith('ttRun', expect.objectContaining({
      todoId: 'schsub:1:Toothbrushing', task: 'Morning routine › Toothbrushing',
    }));
    expect(nav).not.toHaveBeenCalled();
    await act(async () => render());
    for (const [view, rowSelector] of [['List', '.actlist li'], ['Table', 'tbody tr'], ['Gallery', '.ccard']]) {
      const button = [...host.querySelectorAll('button')].find((item) => item.textContent?.endsWith(view))!;
      await act(async () => button.click());
      const running = [...host.querySelectorAll(rowSelector)].filter((row) => row.textContent?.includes('⏺ Running'));
      expect(running).toHaveLength(1);
      expect(running[0].querySelector('b')?.textContent).toBe('Toothbrushing');
      expect(host.querySelector(selector)).toBeNull();
    }
  } finally {
    delete store.S.ttRun;
    setKey.mockRestore();
    localStorage.removeItem('lifemgr-view-activity');
    await act(async () => root.unmount());
  }
});

it('Lists › Activity list shows them, and ✏️ saves everywhere (habits too)', async () => {
  expect((NAV.find((n: any) => n.k === 'lists') as any).subs.some((s: any) => s.k === 'act' && s.t === 'Activity list')).toBe(true);
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { ActivityList } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(ActivityList)); });
  expect([...el.querySelectorAll('.actlist b')].map((b) => b.textContent)).toEqual(['Bath', 'Hygiene', 'Morning routine', 'Night routine', 'Toothbrushing']);
  const schedule = [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === '🗓️ Schedule (4)')!;
  await act(async () => schedule.click());
  expect([...el.querySelectorAll('.actlist b')].map((b) => b.textContent)).toEqual(['Bath', 'Morning routine', 'Night routine', 'Toothbrushing']);
  // only the sub-activities
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '↳ Sub-activities') as HTMLElement).click(); });
  expect([...el.querySelectorAll('.actlist b')].map((b) => b.textContent)).toEqual(['Bath', 'Toothbrushing']);
  await act(async () => { (el.querySelector('[aria-label="Edit Toothbrushing"]') as HTMLElement).click(); });
  const delegatable = el.querySelector('.act-edit input[type=checkbox]') as HTMLInputElement;
  expect(delegatable).toBeTruthy();
  await act(async () => { delegatable.click(); });
  const name = el.querySelector('.act-edit input') as HTMLInputElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'Brush teeth'); name.dispatchEvent(new Event('input', { bubbles: true })); });
  const form = el.querySelector<HTMLFormElement>('.act-edit')!;
  const share = form.querySelector('select')!;
  const notes = form.querySelector('textarea')!;
  const why = form.querySelector<HTMLInputElement>('input[name="why"]')!;
  expect(why.value).toBe('Keep teeth clean');
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(why, '  Keep gums healthy  ');
    why.dispatchEvent(new Event('input', { bubbles: true }));
    share.value = 'Both';
    share.dispatchEvent(new Event('change', { bubbles: true }));
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(notes, 'Use a soft brush');
    notes.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const inBudget = form.querySelector<HTMLInputElement>('[name="inBudget"]')!;
  expect(inBudget.checked).toBe(false);
  await act(async () => inBudget.click());
  const recurring = form.querySelector<HTMLSelectElement>('[name="paymentRecurring"]')!;
  expect(recurring.required).toBe(true);
  expect(recurring.validity.valueMissing).toBe(true);
  await act(async () => {
    recurring.value = 'Monthly';
    recurring.dispatchEvent(new Event('change', { bubbles: true }));
  });
  for (const [selector, label] of [['[aria-label="Search Places"]', 'Studio'], ['[placeholder="Search your software and budget items"]', 'Checklist app']]) {
    await act(async () => form.querySelector<HTMLInputElement>(selector)!.focus());
    const option = [...form.querySelectorAll('[role="option"]')].find((item) => item.textContent?.includes(label))!;
    await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
  }
  await pickMyself(form);
  await act(async () => form.requestSubmit());
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  const details = { why: 'Keep gums healthy', share: 'Both', plc: ['10'], uses: ['sw:11'] };
  for (const [section, id] of [['sch', 1], ['schi', 2]]) {
    expect(patch).toHaveBeenCalledWith(section, id, expect.objectContaining({ sub: expect.arrayContaining([
      expect.objectContaining({ t: 'Brush teeth', m: 3, p: pic, delegatable: true, n: 'Use a soft brush', ...details }),
    ]) }));
  }
  expect(patch).toHaveBeenCalledWith('hab', 6, expect.objectContaining({ name: 'Brush teeth', minDur: 3, delegatable: true, notes: 'Use a soft brush', ...details }));
  expect(add).toHaveBeenCalledWith('bud', expect.objectContaining({
    activityKey: 'brush teeth', activitySync: true, rec: 'Monthly', name: 'Brush teeth', share: 'Both', photo: pic,
    notes: 'Use a soft brush', plc: '10',
  }));
  await act(async () => { root.unmount(); });
});

import { activities as acts2, applyToSchedules as apply2 } from '@/lib/activityList';
it('Activity list: notes for an activity and a sub-activity, saved everywhere only when changed', () => {
  const sch = [{ id: 1, title: 'Morning', notes: 'Start slow', why: 'Ease into the day', sub: [{ t: 'Hair oil', n: 'Coconut, 5 min', why: 'Scalp care' }, { t: 'Brush' }] }];
  const schi = [{ id: 2, title: 'Night', sub: [{ t: 'Hair oil' }] }];
  const all = acts2({ sch, schi });
  expect(all.find((a) => a.key === 'morning')).toMatchObject({ notes: 'Start slow', why: 'Ease into the day' });
  expect(all.find((a) => a.key === 'hair oil')!.notes).toBe('Coconut, 5 min');
  // changed: both Hair oil items get it
  const out = apply2({ sch, schi }, 'hair oil', { name: 'Hair oil', mins: null, photo: null, notes: 'Almond oil' }, (_k, r) => r.photo, null);
  expect(out.sch[0].sub[0].n).toBe('Almond oil');
  expect(out.schi[0].sub[0].n).toBe('Almond oil');
  // not changed: each keeps its own
  const kept = apply2({ sch, schi }, 'hair oil', { name: 'Hair oil', mins: null, photo: null }, (_k, r) => r.photo, null);
  expect(kept.sch[0].sub[0].n).toBe('Coconut, 5 min');
  expect(kept.schi[0].sub[0].n).toBeUndefined();
  expect(kept.sch[0].sub[0].why).toBe('Scalp care');
  expect(kept.schi[0].sub[0].why).toBeUndefined();
  const cleared = apply2({ sch, schi }, 'hair oil', { name: 'Hair oil', mins: null, photo: null, why: '' }, (_k, r) => r.photo, null);
  expect(cleared.sch[0].why).toBe('Ease into the day');
  expect(cleared.sch[0].sub[0].why).toBe('');
  expect(cleared.schi[0].sub[0].why).toBe('');
});

it('syncs inline activity edits to the relevant schedules, habits and budget item', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const { setFieldValue } = await import('@/components/Crud');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  localStorage.setItem('lifemgr-view-activity', 'table');
  patch.mockClear();
  rows.bud = [{ id: 12, activityKey: 'toothbrushing', activitySync: true, name: 'Toothbrushing', cur: 50 }];
  try {
    await act(async () => root.render(h(ActivityList)));
    const row = [...host.querySelectorAll('tbody tr')].find((item) => item.textContent?.includes('Toothbrushing'))!;
    const cell = row.querySelector('[title="Double-click to edit Why"]')!;
    await act(async () => cell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
    const input = cell.querySelector<HTMLInputElement>('input[name="value"]')!;
    await act(async () => setFieldValue(input, 'Protect teeth'));
    await act(async () => input.form!.requestSubmit());
    expect(patch).toHaveBeenCalledWith('sch', 1, expect.objectContaining({
      sub: expect.arrayContaining([expect.objectContaining({ t: 'Toothbrushing', why: 'Protect teeth', m: 3, p: pic })]),
    }));
    expect(patch).toHaveBeenCalledWith('hab', 6, { why: 'Protect teeth', edited: expect.any(String) });
    const notesCell = row.querySelector('[title="Double-click to edit Notes"]')!;
    await act(async () => notesCell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
    const notes = notesCell.querySelector<HTMLTextAreaElement>('textarea')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(notes, 'Use a soft brush');
      notes.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => notes.form!.requestSubmit());
    expect(patch).toHaveBeenCalledWith('bud', 12, { notes: 'Use a soft brush', edited: expect.any(String) });
  } finally {
    delete rows.bud;
    localStorage.removeItem('lifemgr-view-activity');
    await act(async () => root.unmount());
    host.remove();
  }
});

it.each(['row', 'detail'])('opens and saves the Activity List popup from the Schedule sub-activity %s', async (entry) => {
  await import('@/components/pages/activities');
  const { ChecklistView, ListCtx, ScheduleSubActivityPage } = await import('@/components/Crud');
  const { NavCtx } = await import('@/lib/navigation');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const onClose = vi.fn();
  const nav = vi.fn();
  patch.mockClear();
  try {
    const content = entry === 'row'
      ? h(ListCtx.Provider, { value: { k: 'sch', scheduleSummary: true } }, h(ChecklistView, { v: rows.sch[0].sub }))
      : h(ScheduleSubActivityPage, { item: { t: 'Bath' }, parent: 'Morning routine', onClose });
    await act(async () => root.render(h(NavCtx.Provider, { value: nav }, content)));
    const editButton = entry === 'row'
      ? host.querySelector<HTMLButtonElement>('[aria-label="Edit Bath in Activity List"]')!
      : [...document.querySelectorAll<HTMLButtonElement>('.fullv-bar button')].find((button) => button.textContent?.includes('Edit'))!;
    await act(async () => editButton.click());
    const form = document.querySelector<HTMLFormElement>('.schedule-sub-editor .act-edit')!;
    expect(form.querySelector('input')?.value).toBe('Bath');
    expect(nav).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => {
      const notes = form.querySelector('textarea')!;
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(notes, 'Use warm water');
      notes.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await pickMyself(form);
    await act(async () => form.requestSubmit());
    expect(patch).toHaveBeenCalledWith('sch', 1, expect.objectContaining({
      sub: expect.arrayContaining([expect.objectContaining({ t: 'Bath', n: 'Use warm water' })]),
    }));
    expect(document.querySelector('.schedule-sub-editor')).toBeNull();
    expect(entry === 'detail' ? document.querySelector('.activity-detail-page h1')?.textContent : host.textContent).toContain('Bath');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('shows linked schedule steps and sub-habits on activity pages', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const original = { ...rows };
  rows.sch = [{ id: 1, title: 'Morning routine', sub: [
    { t: 'Toothbrushing' }, { t: 'Rinse', s: 1 }, { t: 'Bath' },
  ] }];
  rows.hab = [
    { id: 5, name: 'Morning routine' },
    { id: 6, name: 'toothbrushing', parent: '5' },
    { id: 7, name: 'Drink water', parent: '5' },
    { id: 8, name: 'Archived step', parent: '5', arch: true },
  ];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const click = (selector: string) => act(async () => host.querySelector<HTMLButtonElement>(selector)!.click());
  const subActivities = () => [...host.querySelectorAll<HTMLElement>('[aria-label="Full page view"] h3')]
    .find((heading) => heading.textContent?.includes('Sub-activities'))?.parentElement;
  try {
    await act(async () => root.render(h(ActivityList)));
    await click('[aria-label="Open Morning routine"]');
    expect([...subActivities()!.querySelectorAll('li')].map((item) => item.textContent)).toEqual(['Toothbrushing', 'Bath', 'Drink water']);
    await act(async () => subActivities()!.querySelector<HTMLButtonElement>('li button')!.click());
    expect(host.querySelector('[aria-label="Full page view"] h1')?.textContent).toBe('Toothbrushing');
    expect([...subActivities()!.querySelectorAll('li')].map((item) => item.textContent)).toEqual(['Rinse']);
    await act(async () => subActivities()!.querySelector<HTMLButtonElement>('li button')!.click());
    expect(subActivities()).toBeUndefined();
  } finally {
    Object.assign(rows, original);
    await act(async () => root.unmount());
    host.remove();
  }
});

it('shows one Me choice and preserves older Myself assignments', async () => {
  const { RefMany } = await import('@/components/Crud');
  const { ASSIGNED_TO, delegName } = await import('@/lib/config');
  const { exportCell } = await import('@/components/crud/listTools');
  const original = rows.con;
  rows.con = [{ id: 70, name: 'Me', self: true }, { id: 71, name: 'Asha' }];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const picker = (initial: string[], key: string) => h('form', { key }, h(RefMany, { f: ASSIGNED_TO, initial }));
  try {
    await act(async () => root.render(picker([], 'new')));
    await act(async () => host.querySelector<HTMLInputElement>('[aria-label="Search Assigned to"]')!.focus());
    expect([...host.querySelectorAll('[role="option"]')].map((option) => option.textContent)).toEqual(['👤 Me', 'Asha', '💻 Checklist app']);
    await act(async () => root.render(picker(['me', '70', '71'], 'existing')));
    expect(new FormData(host.querySelector('form')!).getAll('deleg')).toEqual(['70', '71']);
    expect(delegName(store.list, ['me', '70', '71'])).toBe('Me, Asha');
    expect(exportCell(ASSIGNED_TO, { deleg: ['me', '70', '71'] }, store.list)).toBe('Me, Asha');
  } finally {
    if (original) rows.con = original; else delete rows.con;
    await act(async () => root.unmount());
    host.remove();
  }
});

it('shows the delete confirmation actions in every Activity List view', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const original = rows.act;
  rows.act = [{ id: 74, name: 'Delete candidate' }];
  const del = vi.spyOn(store, 'del');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const open = () => act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Delete Delete candidate from Activity list"]')!.click());
  try {
    await act(async () => root.render(h(ActivityList)));
    for (const view of ['List', 'Table', 'Gallery']) {
      await act(async () => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="View"] button')]
        .find((button) => button.textContent?.endsWith(view))!.click());
      await open();
      const actions = host.querySelector('[role="dialog"] .modal-act')!;
      expect([...actions.querySelectorAll('button')].map((button) => button.textContent)).toEqual(['Cancel', 'Delete from Activity list']);
      await act(async () => actions.querySelector<HTMLButtonElement>('button')!.click());
      expect(del).not.toHaveBeenCalled();
    }
    await open();
    await act(async () => host.querySelector<HTMLButtonElement>('[role="dialog"] .modal-act .btn')!.click());
    expect(del).toHaveBeenCalledWith('act', 74);
    expect(host.querySelector('[role="dialog"]')).toBeNull();
  } finally {
    if (original) rows.act = original; else delete rows.act;
    del.mockRestore();
    await act(async () => root.unmount());
    host.remove();
  }
});

it('shows saved activity details, descriptions and Rebirth Notes on the activity page', async () => {
  const { ActivityList } = await import('@/components/pages/activities');
  const original = { ...rows };
  rows.act = [{
    id: 80, name: 'Visit the workshop', cat: 'Work', share: 'Work', biz: ['21'], deleg: ['22'],
    rec: 'Weekly', days: ['Mon', 'Wed'], start: '2026-12-01', minDur: 45, plc: ['10'], delegatable: true,
    why: 'Check the equipment', notes: 'Bring the tool kit',
    notesHtml: '<p><strong>Inspect the drill first</strong></p><script>invalid</script>',
  }];
  rows.biz = [{ id: 21, name: 'Workshop Co' }];
  rows.con = [{ id: 22, name: 'Asha' }];
  rows.role = [{ id: 23, name: 'Technician', activities: ['Visit the workshop'] }];
  rows.bud = [{ id: 24, name: 'Workshop visit budget', activityKey: 'visit the workshop', rec: 'Monthly' }];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(ActivityList)));
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Open Visit the workshop"]')!.click());
    const page = host.querySelector('.activity-detail-page')!;
    const details = Object.fromEntries([...page.querySelectorAll('dt')].map((label) =>
      [label.textContent, label.nextElementSibling?.textContent]));
    expect(details).toMatchObject({
      'Related to': 'Work', 'Business or job': 'Workshop Co', 'Roles / designations': 'Technician',
      'Assigned to': 'Asha', 'Delegatable': 'Yes', 'Repeats': 'Weekly · Mon, Wed',
      'Planned duration': '45m', 'Places': 'Studio', 'Why': 'Check the equipment',
      'Linked budget items': 'Workshop visit budget', 'Payment frequency': 'Monthly',
    });
    expect(details['Life area']).toContain('Work');
    expect(page.textContent).toContain('Bring the tool kit');
    expect(page.querySelector('.rt strong')?.textContent).toBe('Inspect the drill first');
    expect(page.querySelector('script')).toBeNull();
  } finally {
    for (const key of ['act', 'biz', 'con', 'role', 'bud']) {
      if (original[key]) rows[key] = original[key];
      else delete rows[key];
    }
    await act(async () => root.unmount());
    host.remove();
  }
});

it('saves a shared activity color on matching schedule activities', async () => {
  const { ActivityListEditPopup } = await import('@/components/pages/activities');
  const { setFieldValue } = await import('@/components/Crud');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  patch.mockClear();
  try {
    const render = () => root.render(h(ActivityListEditPopup, { name: 'Morning routine', onClose() {} }));
    await act(async () => render());
    const form = host.querySelector<HTMLFormElement>('.act-edit')!;
    await pickMyself(form);
    const color = form.querySelector<HTMLInputElement>('input[type="color"]')!;
    await act(async () => { setFieldValue(color, '#345678'); color.dispatchEvent(new Event('change', { bubbles: true })); });
    await act(async () => form.requestSubmit());
    expect(patch).toHaveBeenCalledWith('sch', 1, expect.objectContaining({ activityColor: '#345678' }));
    const reset = [...form.querySelectorAll('button')].find(button => button.textContent === 'Use default color')!;
    expect(reset).toBeTruthy();
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('applies a shared color to linked schedule blocks and sub-activities without replacing local overrides', () => {
  const source = { schi: [{ id: 13, title: 'Walk', dayColor: '#abcdef', sub: [{ t: 'Walk', d: true }] }] };
  const colored = applyToSchedules(source, 'walk', { activityColor: '#345678' }, () => null, null);
  expect(colored.schi[0]).toMatchObject({ activityColor: '#345678', dayColor: '#abcdef', sub: [{ t: 'Walk', d: true, activityColor: '#345678' }] });
  expect(activities(colored)[0].activityColor).toBe('#345678');
  const reset = applyToSchedules(colored, 'walk', { activityColor: '' }, () => null, null);
  expect(reset.schi[0]).toMatchObject({ activityColor: '', dayColor: '#abcdef', sub: [{ activityColor: '' }] });
});
