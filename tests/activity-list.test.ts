// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { activities, activityNamed, actLists, applyToSchedules, updateRoleActivityNames } from '@/lib/activityList';
import { C, NAV } from '@/lib/config';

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
    await act(async () => setFieldValue(form.querySelector('input')!, ' reading '));
    await act(async () => form.requestSubmit());
    expect(rows.act).toBeUndefined();
    await pickMyself(form);
    await act(async () => form.requestSubmit());
    await act(async () => render());
    expect(rows.act).toEqual([expect.objectContaining({ name: 'reading', share: 'Personal', deleg: ['me'] })]);
    expect(host.querySelector('[aria-label="Start the timer on reading"]')).toBeTruthy();
    expect(C.sch.f.find((field) => field.n === 'title')?.opts?.((key: string) => rows[key] || [])).toContain('reading');
    expect(rows.sch).toHaveLength(1);
  } finally {
    delete rows.act;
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
    { id: 31, date: '2026-11-28', task: 'Morning routine › Toothbrushing', todoId: 'schsub:1:Toothbrushing', mins: 4 },
    { id: 32, date: '2026-11-29', task: 'Night routine › toothbrushing', todoId: 'schi:2', mins: 3 },
    { id: 33, date: '2026-11-29', task: 'Toothbrushing', todoId: 'hab:6', start: '23:58', end: '00:03' },
    { id: 34, date: '2026-11-30', task: 'Morning routine', todoId: 'sch:1', mins: 30 },
    { id: 35, date: '2026-11-30', task: 'Toothbrushing', todoId: '', mins: 2 },
  ];
  rows.bud = [{ id: 41, activityKey: 'toothbrushing' }, { id: 42, varOf: '41' }, { id: 43 }];
  rows.exp = [
    { id: 51, date: '2026-11-28', desc: 'Toothpaste', bud: '41', amt: 75 },
    { id: 52, date: '2026-11-29', desc: 'Brush head', bud: '42', amt: 49.5 },
    { id: 53, date: '2026-11-30', desc: 'Unrelated expense', bud: '43', amt: 900 },
  ];
  try {
    await act(async () => root.render(h(ActivityList)));
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Open Toothbrushing"]')!.click());
    const page = host.querySelector<HTMLElement>('[aria-label="Full page view"]')!;
    expect(page.querySelector('h1')?.textContent).toBe('Toothbrushing');
    expect(page.textContent).toContain('Time spent14m');
    expect(page.textContent).toContain('Money spent₹124.5');
    expect(page.textContent).toContain('Brush head');
    expect(page.textContent).not.toContain('Unrelated expense');
    expect(page.querySelectorAll('tbody tr')).toHaveLength(6);
    await act(async () => page.querySelector<HTMLButtonElement>('[aria-label="Close full page view"]')!.click());
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Open Morning routine"]')!.click());
    expect(host.querySelector('[aria-label="Full page view"]')?.textContent).toContain('Time spent30m');
  } finally {
    delete rows.tt;
    delete rows.bud;
    delete rows.exp;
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
