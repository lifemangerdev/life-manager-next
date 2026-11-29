// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { activities, applyToSchedules } from '@/lib/activityList';
import { NAV } from '@/lib/config';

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
  await act(async () => { (el.querySelector('.act-edit') as HTMLFormElement).requestSubmit(); });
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
