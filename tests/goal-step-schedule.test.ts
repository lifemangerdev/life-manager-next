// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const store = vi.hoisted(() => {
  const goals: any[] = [];
  return {
    S: { prof: {}, me: {} },
    list: (key: string) => key === 'goal' ? goals : [],
    add: (_key: string, row: any) => { goals.push(row); },
    patch: (_key: string, id: number, changes: any) => { Object.assign(goals.find((row) => row.id === id), changes); },
  };
});
vi.mock('@/lib/store', async (original) => ({ ...(await original<object>()), useStore: () => store }));
vi.mock('@/lib/util', async (original) => ({ ...(await original<object>()), today: () => '2026-11-28' }));

it('saves and edits a subtask schedule from a goal and shows it in Calendar', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  const { Crud } = await import('@/components/Crud');
  const { Calendar } = await import('@/components/pages/planner');
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  let api: { add: () => void; edit: (row: any) => void } | undefined;
  const set = async (input: HTMLInputElement | HTMLTextAreaElement, value: string) => {
    await act(async () => {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')!.set!.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };
  const submit = async (form: HTMLFormElement) => act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  try {
    await act(async () => root.render(h(Crud, { k: 'goal', editable: true, controller: (value) => { api = value; } })));
    await act(async () => api!.add());
    const form = document.querySelector<HTMLFormElement>('form:has([name="steps"])')!;
    await set(form.querySelector<HTMLInputElement>('input[name="title"]')!, 'Launch');
    await set(form.querySelector<HTMLTextAreaElement>('textarea[name="why"]')!, 'Reach customers');
    await set(form.querySelector<HTMLTextAreaElement>('.chk-txt')!, 'Write brief');
    const date = form.querySelector<HTMLInputElement>('.chk-schedule input[type="date"]')!;
    const time = form.querySelector<HTMLInputElement>('.chk-schedule input[type="time"]')!;
    expect(form.querySelector('[data-f="steps"] .field-label')?.textContent).toContain('Sub goals/todo');
    expect(form.querySelector<HTMLSelectElement>('.chk-schedule select')?.value).toBe('Todo');
    expect(time.disabled).toBe(true);
    await set(date, '2026-11-28');
    await set(time, '14:15');
    await submit(form);
    const goal = store.list('goal')[0];
    expect(goal.steps).toEqual([{ t: 'Write brief', kind: 'Todo', date: '2026-11-28', time: '14:15' }]);

    await act(async () => api!.edit(goal));
    const edit = document.querySelector<HTMLFormElement>('form:has([name="steps"])')!;
    const editedTime = edit.querySelector<HTMLInputElement>('.chk-schedule input[type="time"]')!;
    expect(editedTime.value).toBe('14:15');
    await set(editedTime, '15:30');
    const type = edit.querySelector<HTMLSelectElement>('.chk-schedule select')!;
    await act(async () => { type.value = 'Goal'; type.dispatchEvent(new Event('change', { bubbles: true })); });
    await submit(edit);
    expect(goal.steps[0]).toMatchObject({ time: '15:30', kind: 'Goal' });

    await act(async () => root.render(h(Calendar)));
    expect(el.querySelector('.cal')?.textContent).toMatch(/3:30\s*pm Write brief/i);

    await act(async () => root.render(h(GoalsOverview, { open() {} })));
    const todaySection = el.querySelector('section[aria-label="Today"]')!;
    expect(todaySection.textContent).toContain('Goals (1)');
    expect(todaySection.textContent).toContain('Write brief');
    expect(todaySection.textContent).toContain('↳ Launch');
    const done = todaySection.querySelector<HTMLInputElement>('input[aria-label="Mark “Write brief” completed"]')!;
    await act(async () => { done.click(); });
    expect(goal.steps[0]).toMatchObject({ d: true, kind: 'Goal', date: '2026-11-28' });
  } finally {
    await act(async () => root.unmount());
    el.remove();
  }
});
