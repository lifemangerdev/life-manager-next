// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schi: [{ id: 1, title: 'Wake up', from: '05:00', to: '05:30', rec: 'Daily' }],
  scho: [{ id: 2, title: 'Late breakfast', from: '10:30', to: '11:00', rec: 'Daily' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🦉 Ideal schedule (night owl): its own tab and list, beside ✨ Ideal schedule (early morning)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'owl'); localStorage.setItem('lifemgr-schi-mode', 'list'); localStorage.setItem('lifemgr-view-scho', 'table');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const { C } = await import('@/lib/config');
  expect(C.scho.f.map((f) => f.n)).toEqual(C.schi.f.map((f) => f.n));
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const tabs = [...el.querySelectorAll('.sched-which button')].map((b) => b.textContent);
  expect(tabs.slice(1, 4)).toEqual(['✨ Ideal schedule (all)', '✨ Ideal schedule (early morning)', '🦉 Ideal schedule (night owl)']);
  expect(el.textContent).toContain('Late breakfast');
  expect(el.textContent).not.toContain('Wake up');
  await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((b) => /early morning/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Wake up');
  expect(el.textContent).not.toContain('Late breakfast');
});

it('📅 the Schedule opens on Today’s schedule in the Day view; leaving it forgets the tab picked; ⚙️ Settings picks the schedule that’s on', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  localStorage.setItem('lifemgr-sched-day', 'today'); localStorage.setItem('lifemgr-schi-mode', 'day');
  store.S.prof = { schedOn: 'owl' };
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(ScheduleIdeal)); });
  expect(el.querySelector('.sched-which button[aria-selected=true]')?.textContent).toBe('📅 Today’s schedule');
  store.setKey = (k: string, v: any) => { store.S[k] = v; };
  await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((b) => /Settings/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  await act(async () => { (el.querySelector('input[name=sched-on][value=early]') as HTMLInputElement).click(); });
  expect(store.S.prof.schedOn).toBe('early');
  await act(async () => { root.unmount(); });
  expect(localStorage.getItem('lifemgr-sched-day')).toBe('today');
  expect(localStorage.getItem('lifemgr-schi-mode')).toBe('day');
  store.S.prof = {};
});

it('⏱ Now shows in the 📋 Activities view of the ideal schedules', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  localStorage.setItem('lifemgr-sched-day', 'ideal'); localStorage.setItem('lifemgr-schi-mode', 'list');
  store.S.prof = {};
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  expect(el.querySelector('.now-btn')).toBeTruthy();
  await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((b) => /night owl/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.querySelector('.now-btn')).toBeTruthy();
});

it('📅 Today’s schedule follows the schedule that’s on: night owl’s activities when night owl is on', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  store.S.prof = { schedOn: 'owl' };
  localStorage.setItem('lifemgr-schi-mode', 'list'); localStorage.setItem('lifemgr-view-scho', 'list'); localStorage.setItem('lifemgr-view-schi', 'list');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((b) => /Today’s schedule/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Late breakfast');
  expect(el.textContent).not.toContain('Wake up');
  await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((b) => /night owl/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.querySelector('button.owl-copy')).toBeNull(); // 📋 Copy from early morning: not while night owl is on
  store.S.prof = {};
});

it('shows only All and Settings in Work mode and restores the previous schedule tab when leaving Work', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const { setScope } = await import('@/lib/scope');
  localStorage.setItem('lifemgr-sched-day', 'owl');
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  const tabs = () => [...el.querySelectorAll<HTMLButtonElement>('.sched-which button')];
  const selected = () => tabs().find((button) => button.getAttribute('aria-selected') === 'true')?.textContent;
  data.schi.push({ id: 3, title: 'Team planning', share: 'Work' });
  try {
    await act(async () => {
      setScope('work');
      root.render(h(ScheduleIdeal));
    });
    expect(tabs().map((button) => button.textContent)).toEqual(['All', '⚙️ Settings']);
    expect(selected()).toBe('All');
    expect(el.textContent).not.toContain('Team planning');
    expect(el.querySelector('.ideal-both')).toBeNull();
    expect(el.textContent).not.toContain('Wake up');
    await act(async () => tabs()[1].click());
    expect(el.querySelector('input[name=sched-on]')).toBeTruthy();
    await act(async () => setScope('all'));
    expect(selected()).toBe('🦉 Ideal schedule (night owl)');
  } finally {
    await act(async () => { root.unmount(); setScope('all'); });
    data.schi.pop();
    el.remove();
  }
});

it('creates and saves a custom schedule and its activities under the selected business or job', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const { setScope } = await import('@/lib/scope');
  const originalAdd = store.add;
  const originalPatch = store.patch;
  const originalSchedules = data.schi;
  data.schi = [...originalSchedules, { id: 10, title: 'Old business schedule', share: 'Work', biz: ['1'] }];
  data.biz = [{ id: 1, name: 'Studio', status: 'Active' }];
  data.wk = [{ id: 1, company: 'Acme', role: 'Designer', status: 'Current' }];
  store.add = (key: string, row: any) => { data[key] = [...(data[key] || []), row]; };
  store.patch = (key: string, id: number, update: object) => { data[key] = data[key].map((row) => row.id === id ? { ...row, ...update } : row); };
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  const button = (label: string) => [...el.querySelectorAll<HTMLButtonElement>('button')]
    .find((item) => item.textContent?.trim() === label)!;
  const click = (label: string) => act(async () => button(label).click());
  try {
    await act(async () => { setScope('work'); root.render(h(ScheduleIdeal)); });
    expect(el.querySelector('.ideal-both')).toBeNull();
    await click('🏢 Studio');
    expect(el.querySelector('.ideal-both')).toBeNull();
    expect(el.textContent).not.toContain('Old business schedule');
    await click('＋ New schedule tab');
    const form = el.querySelector('form')!;
    const input = form.querySelector('input')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Client days');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => form.requestSubmit());
    await act(async () => root.render(h(ScheduleIdeal)));
    expect(data.workSchedule).toMatchObject([{ name: 'Client days', owner: 'biz:1' }]);
    expect(button('Client days').getAttribute('aria-selected')).toBe('true');
    const addActivity = el.querySelector<HTMLButtonElement>('.addbtn')!;
    await act(async () => addActivity.click());
    const activity = el.querySelector('form')!;
    const fields = new FormData(activity);
    expect(fields.get('scheduleId')).toBe(String(data.workSchedule[0].id));
    expect(fields.get('share')).toBe('Work');
    activity.querySelector<HTMLInputElement>('[name=title]')!.value = 'Client calls';
    await act(async () => activity.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(data.workScheduleActivity).toMatchObject([{ title: 'Client calls', scheduleId: String(data.workSchedule[0].id) }]);
    await click('💼 Acme · Designer');
    expect(button('Client days')).toBeUndefined();
    expect(el.textContent).not.toContain('Client calls');
    await click('🏢 Studio');
    expect(button('Client days')).toBeTruthy();
    expect(el.textContent).toContain('Client calls');
    await click('Client days');
    await click('✏️ Rename tab');
    const rename = el.querySelector('form')!;
    const name = rename.querySelector('input')!;
    expect(name.value).toBe('Client days');
    const id = data.workSchedule[0].id;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'Client meetings');
      name.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => rename.requestSubmit());
    await act(async () => root.render(h(ScheduleIdeal)));
    expect(data.workSchedule[0]).toMatchObject({ id, owner: 'biz:1', name: 'Client meetings' });
    expect(button('Client meetings').getAttribute('aria-selected')).toBe('true');
    expect(el.textContent).toContain('Client calls');
    Object.assign(data.workScheduleActivity[0], { rec: 'Daily', from: '10:00', to: '11:00', done: true, ticks: { '2026-12-03': true } });
    await click('📋 Duplicate tab');
    const duplicate = el.querySelector('form')!;
    expect(duplicate.querySelector('input')?.value).toBe('Client meetings copy');
    await act(async () => duplicate.requestSubmit());
    expect(data.workSchedule).toMatchObject([
      { id, name: 'Client meetings' },
      { owner: 'biz:1', name: 'Client meetings copy' },
    ]);
    expect(button('Client meetings copy').getAttribute('aria-selected')).toBe('true');
    const [original, copy] = data.workScheduleActivity;
    expect(copy).toMatchObject({ title: 'Client calls', rec: 'Daily', from: '10:00', to: '11:00', scheduleId: String(data.workSchedule[1].id) });
    expect(copy.id).not.toBe(original.id);
    expect(copy.done).toBeUndefined();
    expect(copy.ticks).toBeUndefined();
    expect(original.done).toBe(true);
    await click('Client meetings');
    await click('All');
    expect(el.textContent).toContain('Client calls');
    expect(el.querySelector('.ideal-both')).toBeNull();
    await click('🗂️ All work');
    expect(el.textContent).toContain('Client calls');
    expect(el.querySelector('.ideal-both')).toBeNull();
  } finally {
    await act(async () => { root.unmount(); setScope('all'); });
    history.replaceState(null, '', window.location.pathname);
    el.remove();
    store.add = originalAdd;
    store.patch = originalPatch;
    data.schi = originalSchedules;
    for (const key of ['biz', 'wk', 'workSchedule', 'workScheduleActivity']) delete data[key];
  }
});

it('confirms deletion and removes only the selected custom schedule and its activities', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const { setScope } = await import('@/lib/scope');
  const { del, patchProfile, transaction } = store;
  const profile = store.S.prof;
  store.S.prof = { activeWorkSchedules: { 'biz:1': '31', 'biz:2': '32' } };
  store.del = (key: string, id: number) => { data[key] = data[key].filter((row) => row.id !== id); };
  store.patchProfile = (changes: object) => { store.S.prof = { ...store.S.prof, ...changes }; };
  store.transaction = vi.fn((action: () => void) => action());
  data.biz = [{ id: 1, name: 'Studio', status: 'Active' }, { id: 2, name: 'Shop', status: 'Active' }];
  data.workSchedule = [{ id: 31, owner: 'biz:1', name: 'Office days' }, { id: 32, owner: 'biz:2', name: 'Shop hours' }];
  data.workScheduleActivity = [
    { id: 41, scheduleId: '31', title: 'Office call', share: 'Work' },
    { id: 42, scheduleId: 31, title: 'Inactive call', share: 'Work', off: true },
    { id: 43, scheduleId: '32', title: 'Open shop', share: 'Work' },
  ];
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  const button = (label: string) => [...el.querySelectorAll('button')].find((item) => item.textContent?.trim() === label);
  const click = (label: string) => act(async () => button(label)!.click());
  try {
    await act(async () => { setScope('work'); root.render(h(ScheduleIdeal)); });
    await click('🏢 Studio');
    await click('Office days');
    await click('🗑️ Delete tab');
    expect(el.textContent).toContain('“Office days” and its 2 activities');
    await click('Cancel');
    expect(data.workSchedule).toHaveLength(2);
    expect(data.workScheduleActivity).toHaveLength(3);
    await click('🗑️ Delete tab');
    await click('Delete tab');
    expect(store.transaction).toHaveBeenCalledTimes(1);
    expect(data.workSchedule.map((row) => row.id)).toEqual([32]);
    expect(data.workScheduleActivity.map((row) => row.id)).toEqual([43]);
    expect(store.S.prof.activeWorkSchedules).toEqual({ 'biz:2': '32' });
    expect(button('Office days')).toBeUndefined();
    expect(button('All')?.getAttribute('aria-selected')).toBe('true');
  } finally {
    await act(async () => { root.unmount(); setScope('all'); });
    history.replaceState(null, '', window.location.pathname);
    el.remove();
    Object.assign(store, { del, patchProfile, transaction });
    store.S.prof = profile;
    for (const key of ['biz', 'workSchedule', 'workScheduleActivity']) delete data[key];
  }
});

it('filters All work activities and the day view with one checkbox per custom tab', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const { setScope } = await import('@/lib/scope');
  data.biz = [{ id: 1, name: 'Studio', status: 'Active' }, { id: 2, name: 'Shop', status: 'Active' }];
  data.workSchedule = [{ id: 31, owner: 'biz:1', name: 'Office days' }, { id: 32, owner: 'biz:2', name: 'Shop hours' }];
  data.workScheduleActivity = [
    { id: 41, scheduleId: '31', title: 'Office call', share: 'Work', rec: 'Daily', from: '09:00', to: '10:00' },
    { id: 42, scheduleId: '32', title: 'Open shop', share: 'Work', rec: 'Daily', from: '11:00', to: '12:00' },
  ];
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  const button = (label: string) => [...el.querySelectorAll('button')].find((item) => item.textContent?.trim() === label)!;
  const click = (label: string) => act(async () => button(label).click());
  try {
    await act(async () => { setScope('work'); root.render(h(ScheduleIdeal)); });
    const controls = [...el.querySelectorAll('fieldset')].find((field) => field.querySelector('legend')?.textContent === 'Show schedules')!;
    const [office, shop] = controls.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    expect([office.checked, shop.checked]).toEqual([true, true]);
    expect(office.labels?.[0].textContent).toContain('Office days');
    expect(shop.labels?.[0].textContent).toContain('Shop hours');
    expect(el.textContent).toContain('Office call');
    expect(el.textContent).toContain('Open shop');
    await act(async () => office.click());
    expect(el.textContent).not.toContain('Office call');
    expect(el.textContent).toContain('Open shop');
    await click('🕒 Day');
    const blocks = () => [...el.querySelectorAll('.dayv-card b')].map((card) => card.textContent);
    expect(blocks()).toEqual(['Open shop']);
    await act(async () => shop.click());
    expect(blocks()).toEqual([]);
    await act(async () => office.click());
    expect(blocks()).toEqual(['Office call']);
  } finally {
    await act(async () => { root.unmount(); setScope('all'); });
    history.replaceState(null, '', window.location.pathname);
    el.remove();
    for (const key of ['biz', 'workSchedule', 'workScheduleActivity']) delete data[key];
  }
});

it('toggles Personal and Work schedule reminders individually and together', async () => {
  const { ScheduleSettings } = await import('@/components/pages/planner');
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  const saved = store.S.prof;
  const patchProfile = store.patchProfile;
  store.S.prof = {};
  store.patchProfile = (changes: Record<string, unknown>) => {
    store.S.prof = { ...store.S.prof, ...changes };
    root.render(h(ScheduleSettings));
  };
  const switches = () => [...el.querySelectorAll<HTMLInputElement>('[aria-label="Schedule reminders"] input')];
  const checked = () => switches().map((control) => control.checked);
  try {
    await act(async () => root.render(h(ScheduleSettings)));
    expect(checked()).toEqual([true, true, true]);
    await act(async () => switches()[2].click());
    expect(checked()).toEqual([false, true, false]);
    await act(async () => switches()[0].click());
    expect(checked()).toEqual([true, true, true]);
    await act(async () => switches()[0].click());
    expect(checked()).toEqual([false, false, false]);
    await act(async () => switches()[2].click());
    expect(checked()).toEqual([false, false, true]);
  } finally {
    await act(async () => root.unmount());
    el.remove();
    store.S.prof = saved;
    store.patchProfile = patchProfile;
  }
});

it('opens Schedule in the Activities view chosen in Settings after a temporary Day view switch', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const savedProfile = store.S.prof;
  const savedPatchProfile = store.patchProfile;
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  const render = () => root.render(h(ScheduleIdeal));
  const viewButtons = () => [...el.querySelectorAll<HTMLButtonElement>('[aria-label="Schedule view"] button')];
  store.S.prof = {};
  store.patchProfile = (changes: Record<string, unknown>) => {
    store.S.prof = { ...store.S.prof, ...changes };
    render();
  };
  localStorage.setItem('lifemgr-sched-day', 'today');
  localStorage.setItem('lifemgr-schi-mode', 'day');
  try {
    await act(async () => render());
    await act(async () => [...el.querySelectorAll<HTMLButtonElement>('.sched-which button')]
      .find((button) => button.textContent?.includes('Settings'))!.click());
    const openings = [...el.querySelectorAll<HTMLButtonElement>('[aria-label="Schedule opening view"] button')];
    expect(openings[0].getAttribute('aria-pressed')).toBe('true');
    await act(async () => openings[1].click());
    expect(store.S.prof.scheduleOpeningView).toBe('list');
    expect(openings[1].getAttribute('aria-pressed')).toBe('true');
    await act(async () => [...el.querySelectorAll<HTMLButtonElement>('.sched-which button')]
      .find((button) => button.textContent?.includes('Today’s schedule'))!.click());
    expect(viewButtons().find((button) => button.getAttribute('aria-pressed') === 'true')?.textContent).toContain('Activities');
    await act(async () => viewButtons().find((button) => button.textContent?.includes('Day'))!.click());
    expect(viewButtons().find((button) => button.getAttribute('aria-pressed') === 'true')?.textContent).toContain('Day');
    await act(async () => root.render(null));
    await act(async () => render());
    expect(viewButtons().find((button) => button.getAttribute('aria-pressed') === 'true')?.textContent).toContain('Activities');
  } finally {
    await act(async () => root.unmount());
    store.S.prof = savedProfile;
    store.patchProfile = savedPatchProfile;
    el.remove();
  }
});

it('applies the saved collapse or expand default in Day and Activities views', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  (Element.prototype as any).scrollIntoView ||= () => {};
  const previousProfile = store.S.prof;
  const previousPatchProfile = store.patchProfile;
  const previousSchedule = data.schi;
  data.schi = [{ id: 1, title: 'Morning routine', from: '05:00', to: '07:00', rec: 'Daily', sub: [{ t: 'Warm up' }, { t: 'Stretch', s: 1 }] }];
  store.S.prof = {};
  localStorage.setItem('lifemgr-sched-day', 'today');
  localStorage.setItem('lifemgr-schi-mode', 'day');
  localStorage.setItem('lifemgr-view-schi', 'list');
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  const render = () => root.render(h(ScheduleIdeal));
  const click = (selector: string, label: string) => act(async () => {
    [...el.querySelectorAll<HTMLButtonElement>(selector)].find((button) => button.textContent?.includes(label))!.click();
  });
  const toggle = () => el.querySelector<HTMLInputElement>('.dayv-subtog input')!;
  store.patchProfile = (changes: Record<string, unknown>) => {
    store.S.prof = { ...store.S.prof, ...changes };
    render();
  };
  try {
    await act(async () => render());
    await click('.sched-which button', 'Settings');
    await click('[aria-label="Default sub-activity action"] button', 'Collapse all');
    expect(store.S.prof.scheduleFoldDefault).toBe('collapse');
    await click('.sched-which button', 'Today’s schedule');
    expect(toggle().checked).toBe(false);
    await act(async () => toggle().click());
    expect(el.querySelector('.dayv-subs')?.textContent).toContain('Stretch');
    await act(async () => root.render(null));
    await act(async () => render());
    expect(toggle().checked).toBe(false);
    await click('[aria-label="Schedule view"] button', 'Activities');
    expect(el.querySelector('.chk-folded')).not.toBeNull();
    await click('.sched-which button', 'Settings');
    await click('[aria-label="Default sub-activity action"] button', 'Expand all');
    expect(store.S.prof.scheduleFoldDefault).toBe('expand');
    await click('.sched-which button', 'Today’s schedule');
    expect(el.querySelector('.chk-schedule-list .chk-nested')?.textContent).toContain('Stretch');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    data.schi = previousSchedule;
    store.S.prof = previousProfile;
    store.patchProfile = previousPatchProfile;
  }
});
