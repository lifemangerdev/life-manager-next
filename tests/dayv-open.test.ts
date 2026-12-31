// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(Element.prototype as any).scrollIntoView = () => {};
const data: Record<string, any[]> = {
  plc: [{ id: 71, title: 'Home' }],
  room: [{ id: 74, name: 'Bathroom', plc: '71' }],
  con: [{ id: 75, name: 'Asha' }],
  bud: [{ id: 72, name: 'Toothbrush' }],
  act: [{ id: 73, name: 'Brush', plc: ['room:74'], uses: ['bud:72'], why: 'To keep teeth clean', deleg: ['75'] }],
  schi: [],
  schos: [{ id: 7, title: 'Morning routine', from: '10:00', to: '11:30', rec: 'Daily', sub: [{ t: 'Brush', m: 15 }, { t: 'Stretch', m: 50, d: true, s: 1 }] }],
};
const patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch: (k: string, id: number, c: any) => patches.push([k, id, c]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🗓️ a Day-view block opens (night owl too) and shows its sub-activities', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'owlself'); localStorage.setItem('lifemgr-schi-mode', 'day');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const bands = [...el.querySelectorAll('.dayv-period')].map((band) => [band.textContent, band.classList[1]]);
  expect(bands).toEqual([
    ['Early morning', 'schedule-morning'], ['Morning', 'schedule-morning'], ['Afternoon', 'schedule-afternoon'],
    ['Evening', 'schedule-evening'], ['Night', 'schedule-night'], ['Late night', 'schedule-night'],
  ]);
  const card = [...el.querySelectorAll('.dayv-card')].find((c) => /Morning routine/.test(c.textContent || '')) as HTMLElement;
  expect(card).toBeTruthy();
  const sentence = 'Do Brush in Bathroom for 15 min (0.25 hr) at Home using Toothbrush to keep teeth clean. Assigned to Asha';
  expect(card.querySelector('.dayv-subs')?.textContent).toContain(sentence);
  expect(card.querySelector('[aria-label="Edit Brush in Activity List"]')).not.toBeNull();
  expect(card.querySelector('.dayv-subs > .chk-nested')?.textContent).toContain('Stretch');
  await act(async () => { card.click(); });
  expect(document.body.textContent).toContain('☑️ Sub-activities (1h 5m)');
  expect(document.querySelector('.chk-schedule-list')?.textContent).toContain(sentence);
  expect(document.body.textContent).toContain('Ideal schedule (night owl) (self-dependent)');
});

it('saves and resets an individual activity’s Day view background', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const activity = data.schos[0];
  activity.activityColor = '#345678';
  const patch = vi.spyOn(store, 'patch').mockImplementation((_key, _id, changes) => {
    Object.assign(activity, changes);
    root.render(h(ScheduleIdeal));
  });

  try {
    localStorage.setItem('lifemgr-sched-day', 'owlself');
    localStorage.setItem('lifemgr-schi-mode', 'day');
    await act(async () => root.render(h(ScheduleIdeal)));
    const card = el.querySelector<HTMLElement>('.dayv-open')!;
    const defaultBackground = card.style.background;
    expect(defaultBackground).toBe('rgb(52, 86, 120)');
    await act(async () => card.click());
    const picker = [...document.querySelectorAll<HTMLInputElement>('input[aria-label="Day view background color"]')].at(-1)!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(picker, '#123456');
      picker.dispatchEvent(new Event('input', { bubbles: true }));
      picker.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(patch).toHaveBeenCalledWith('schos', activity.id, expect.objectContaining({ dayColor: '#123456' }));
    expect(card.style.background).toBe('rgb(18, 52, 86)');
    expect(card.style.color).toBe('rgb(255, 255, 255)');

    const section = picker.closest('section')!;
    const hex = section.querySelector<HTMLInputElement>('[aria-label="Background hex code"]')!;
    const apply = [...section.querySelectorAll('button')].find((button) => button.textContent === 'Apply hex')!;
    expect(hex.value).toBe('#123456');
    const type = (value: string) => act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(hex, value);
      hex.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await type('#zzzzzz');
    expect(apply.disabled).toBe(true);
    expect(card.style.background).toBe('rgb(18, 52, 86)');
    await type('ABC');
    await act(async () => apply.click());
    expect(patch).toHaveBeenLastCalledWith('schos', activity.id, expect.objectContaining({ dayColor: '#aabbcc' }));
    expect(picker.value).toBe('#aabbcc');
    expect(card.style.background).toBe('rgb(170, 187, 204)');
    expect(card.style.color).toMatch(/rgb\(0, 0, 0\)/);

    const reset = [...document.querySelectorAll('button')].find((button) => button.textContent === 'Reset to default')!;
    await act(async () => reset.click());
    expect(card.style.background).toBe(defaultBackground);
  } finally {
    await act(async () => root.unmount());
    el.remove();
    patch.mockRestore();
    delete activity.activityColor;
    delete activity.dayColor;
    delete activity.edited;
  }
});

it('opens the regular edit form from a Schedule activity page and saves to that schedule', async () => {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  localStorage.setItem('lifemgr-sched-day', 'owlself');
  localStorage.setItem('lifemgr-schi-mode', 'day');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const { setFieldValue } = await import('@/components/Crud');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const activity = data.schos[0];
  const original = { ...activity };
  const patch = vi.spyOn(store, 'patch').mockImplementation((key, id, changes) => {
    if (key === 'schos' && id === activity.id) Object.assign(activity, changes);
    root.render(h(ScheduleIdeal));
  });

  try {
    await act(async () => root.render(h(ScheduleIdeal)));
    await act(async () => el.querySelector<HTMLElement>('.dayv-open')!.click());
    const fullPage = el.querySelector('.fullv')!;
    const edit = [...fullPage.querySelectorAll('button')].find((button) => button.textContent === '✏️ Edit')!;
    await act(async () => edit.click());
    const form = fullPage.querySelector<HTMLFormElement>('[aria-labelledby="edit-title"] form')!;
    const name = form.elements.namedItem('title') as HTMLInputElement;
    expect(name.value).toBe('Morning routine');
    await act(async () => setFieldValue(name, 'Morning preparation'));
    await act(async () => form.querySelector<HTMLInputElement>('[aria-label="Search Assigned to"]')!.focus());
    const myself = [...form.querySelectorAll('[role="option"]')].find((option) => option.textContent === '👤 Myself')!;
    await act(async () => myself.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    await act(async () => form.requestSubmit());
    expect(patch).toHaveBeenCalledWith('schos', activity.id, expect.objectContaining({ title: 'Morning preparation' }));
    expect(fullPage.querySelector('h1')?.textContent).toContain('Morning preparation');
    expect(fullPage.querySelector('[aria-labelledby="edit-title"]')).toBeNull();
  } finally {
    await act(async () => root.unmount());
    el.remove();
    patch.mockRestore();
    data.schos[0] = original;
  }
});

it('starts a Schedule timer without opening the activity or Time Tracker', async () => {
  const { SchLine } = await import('@/components/pages/planner');
  const { NavCtx } = await import('@/lib/navigation');
  const setKey = vi.spyOn(store, 'setKey');
  const navigate = vi.fn();
  const openActivity = vi.fn();
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(NavCtx.Provider, { value: navigate },
      h('div', { onClick: openActivity }, h(SchLine, { r: data.schos[0] })))));
    await act(async () => el.querySelector<HTMLButtonElement>('.sch-play')!.click());
    expect(setKey).toHaveBeenCalledWith('ttRun', expect.objectContaining({ task: 'Morning routine' }));
    expect(navigate).not.toHaveBeenCalled();
    expect(openActivity).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount());
    el.remove();
    setKey.mockRestore();
  }
});

it.each(['day', 'list'] as const)('opens the activity editor directly from Today’s %s view', async (view) => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const oldSchedule = data.schi;
  data.schi = [{ id: 27, title: 'Plan the day', from: '08:00', to: '09:00', rec: 'Daily' }];
  const previousProfile = store.S.prof;
  store.S.prof = { dayHorizon: ['04:00', '09:00', '12:00', '16:00', '21:00', '00:00'] };
  localStorage.setItem('lifemgr-sched-day', 'today');
  localStorage.setItem('lifemgr-schi-mode', view);
  localStorage.setItem('lifemgr-view-schi', 'list');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(ScheduleIdeal)));
    if (view === 'list') {
      expect(host.querySelector('[role="separator"].schedule-morning')?.textContent).toBe('Early morning');
    }
    const target = host.querySelector<HTMLButtonElement>('[aria-label="Edit Plan the day"]')!;
    expect(target).not.toBeNull();
    await act(async () => target.click());
    const dialog = host.querySelector<HTMLElement>('[aria-labelledby="edit-title"]')!;
    expect(dialog.querySelector<HTMLInputElement>('input[name="title"]')?.value).toBe('Plan the day');
    expect(host.querySelector('.fullv')).toBeNull();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    data.schi = oldSchedule;
    store.S.prof = previousProfile;
  }
});

it('archives a schedule sub-activity with its nested steps and restores it from the same activity page', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  const original = data.schos;
  const activity = original[0];
  const setKey = vi.spyOn(store, 'setKey').mockImplementation((...args: unknown[]) => {
    const [key, update] = args as [string, (rows: any[]) => any[]];
    if (key !== 'schos') return;
    data.schos = update(data.schos);
    root.render(h(ScheduleIdeal));
  });
  const click = async (button: HTMLElement) => act(async () => button.click());
  try {
    localStorage.setItem('lifemgr-sched-day', 'owlself');
    localStorage.setItem('lifemgr-schi-mode', 'day');
    await act(async () => root.render(h(ScheduleIdeal)));
    await click(el.querySelector<HTMLElement>('.dayv-open')!);
    const list = () => el.querySelector<HTMLElement>('.actday .chk-schedule-list');
    const brush = [...list()!.querySelectorAll<HTMLButtonElement>('.chk-item-open')].find((button) => button.textContent === 'Brush')!;
    await click(brush);
    const details = [...document.querySelectorAll<HTMLElement>('.activity-detail-page')].at(-1)!;
    const archive = [...details.querySelectorAll('button')].find((button) => button.textContent?.includes('Archive sub-activity'))!;
    await click(archive);
    expect(data.schos[0].sub).toEqual([]);
    expect(data.schos[0].archivedSubs[0].items).toEqual(activity.sub);
    expect(list()).toBeNull();
    const archived = el.querySelector<HTMLDetailsElement>('.actday .schedule-sub-archive')!;
    expect(archived.querySelector('summary')?.textContent).toContain('Archived sub-activities (2)');
    await click(archived.querySelector('summary')!);
    await click(archived.querySelector<HTMLButtonElement>('[aria-label="Restore Brush"]')!);
    expect(data.schos[0].sub).toEqual(activity.sub);
    expect(data.schos[0].archivedSubs).toEqual([]);
    expect(list()?.textContent).toContain('Brush');
    expect(list()?.querySelector('.chk-nested')?.textContent).toContain('Stretch');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    data.schos = original;
    setKey.mockRestore();
  }
});

it('creates and assigns a contact and organization from the Schedule activity editor', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const { setFieldValue } = await import('@/components/Crud');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const before = { con: data.con, ven: data.ven, schi: data.schi };
  data.schi = [{ id: 80, title: 'Meet the team', from: '08:00', to: '09:00', rec: 'Daily', deleg: ['75'] }];
  data.ven = [];
  const add = vi.spyOn(store, 'add').mockImplementation((...args: unknown[]) => {
    const [key, row] = args as [string, any];
    data[key] = [...(data[key] || []), row];
    root.render(h(ScheduleIdeal));
  });
  try {
    localStorage.setItem('lifemgr-sched-day', 'today');
    localStorage.setItem('lifemgr-schi-mode', 'day');
    await act(async () => root.render(h(ScheduleIdeal)));
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit Meet the team"]')!.click());
    const form = host.querySelector<HTMLFormElement>('[aria-labelledby="edit-title"] form')!;
    const search = form.querySelector<HTMLInputElement>('[aria-label="Search Assigned to"]')!;
    await act(async () => { search.focus(); setFieldValue(search, 'Neha'); });
    const actions = () => [...form.querySelectorAll('.sug-create')];
    expect(actions().map((option) => option.textContent)).toEqual([
      '＋ Create “Neha” as a new contact', '＋ Create “Neha” as a new organization',
    ]);
    await act(async () => actions()[0].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })));
    const contact = data.con.at(-1);
    expect(contact).toMatchObject({ name: 'Neha', side: 'Personal' });

    await act(async () => {
      setFieldValue(search, 'Studio North');
      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    });
    await act(async () => search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })));
    const organization = data.ven[0];
    expect(organization).toMatchObject({ name: 'Studio North', share: 'Personal', orgType: 'N/A' });

    const assignments = ['75', String(contact.id), `ven:${organization.id}`];
    expect(new FormData(form).getAll('deleg')).toEqual(assignments);
    expect(form.querySelector('.refms-chips')?.textContent).toContain('Studio North');
    await act(async () => form.requestSubmit());
    expect(patches.at(-1)).toEqual(['schi', 80, expect.objectContaining({ deleg: assignments })]);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    Object.assign(data, before);
    add.mockRestore();
  }
});

it('uses the shared activity color in Schedule Analytics pies and bars', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  data.schos[0].activityColor = '#345678';
  try {
    localStorage.setItem('lifemgr-sched-day', 'owlself');
    localStorage.setItem('lifemgr-chart-sched-an-schos', 'pie');
    await act(async () => root.render(h(ScheduleIdeal)));
    const analytics = [...el.querySelectorAll<HTMLButtonElement>('[aria-label="Schedule view"] button')]
      .find(button => button.textContent?.includes('Analytics'))!;
    await act(async () => analytics.click());
    expect(el.querySelector('svg [aria-label^="Morning routine:"]')?.getAttribute('fill')).toBe('#345678');
    const bar = [...el.querySelectorAll('button')].find(button => button.textContent === '▤ Bar')!;
    await act(async () => bar.click());
    expect(el.querySelector<HTMLElement>('.hb-row[aria-label^="Morning routine:"] i')?.style.background).toBe('rgb(52, 86, 120)');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    delete data.schos[0].activityColor;
    localStorage.removeItem('lifemgr-chart-sched-an-schos');
  }
});
