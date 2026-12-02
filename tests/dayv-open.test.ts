// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(Element.prototype as any).scrollIntoView = () => {};
const data: Record<string, any[]> = {
  schi: [],
  scho: [{ id: 7, title: 'Morning routine', from: '10:00', to: '11:30', rec: 'Daily', sub: [{ t: 'Brush' }, { t: 'Stretch', d: true }] }],
};
const patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch: (k: string, id: number, c: any) => patches.push([k, id, c]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🗓️ a Day-view block opens (night owl too) and shows its sub-activities', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'owl'); localStorage.setItem('lifemgr-schi-mode', 'day');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const card = [...el.querySelectorAll('.dayv-card')].find((c) => /Morning routine/.test(c.textContent || '')) as HTMLElement;
  expect(card).toBeTruthy();
  expect(card.querySelector('.dayv-subs')?.textContent).toContain('Brush');
  await act(async () => { card.click(); });
  expect(document.body.textContent).toContain('☑️ Sub-activities');
  expect(document.body.textContent).toContain('Ideal schedule (night owl)');
});

it('saves and resets an individual activity’s Day view background', async () => {
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const activity = data.scho[0];
  const patch = vi.spyOn(store, 'patch').mockImplementation((_key, _id, changes) => {
    Object.assign(activity, changes);
    root.render(h(ScheduleIdeal));
  });

  try {
    localStorage.setItem('lifemgr-sched-day', 'owl');
    localStorage.setItem('lifemgr-schi-mode', 'day');
    await act(async () => root.render(h(ScheduleIdeal)));
    const card = el.querySelector<HTMLElement>('.dayv-open')!;
    const defaultBackground = card.style.background;
    await act(async () => card.click());
    const picker = [...document.querySelectorAll<HTMLInputElement>('input[aria-label="Day view background color"]')].at(-1)!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(picker, '#123456');
      picker.dispatchEvent(new Event('input', { bubbles: true }));
      picker.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(patch).toHaveBeenCalledWith('scho', activity.id, expect.objectContaining({ dayColor: '#123456' }));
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
    expect(patch).toHaveBeenLastCalledWith('scho', activity.id, expect.objectContaining({ dayColor: '#aabbcc' }));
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
    delete activity.dayColor;
    delete activity.edited;
  }
});

it('opens the regular edit form from a Schedule activity page and saves to that schedule', async () => {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  localStorage.setItem('lifemgr-sched-day', 'owl');
  localStorage.setItem('lifemgr-schi-mode', 'day');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const { setFieldValue } = await import('@/components/Crud');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const activity = data.scho[0];
  const original = { ...activity };
  const patch = vi.spyOn(store, 'patch').mockImplementation((key, id, changes) => {
    if (key === 'scho' && id === activity.id) Object.assign(activity, changes);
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
    expect(patch).toHaveBeenCalledWith('scho', activity.id, expect.objectContaining({ title: 'Morning preparation' }));
    expect(fullPage.querySelector('h1')?.textContent).toContain('Morning preparation');
    expect(fullPage.querySelector('[aria-labelledby="edit-title"]')).toBeNull();
  } finally {
    await act(async () => root.unmount());
    el.remove();
    patch.mockRestore();
    data.scho[0] = original;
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
      h('div', { onClick: openActivity }, h(SchLine, { r: data.scho[0] })))));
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
