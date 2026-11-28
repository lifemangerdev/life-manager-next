// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => {
  const goals = [
    { id: 1, title: 'Publish the app', share: 'Work', steps: [{ t: 'Submit verification documents' }, { t: 'Check approval', date: '2026-11-28', time: '15:00' }, { t: 'Draft release notes', d: true }, { t: 'Launch milestone', kind: 'Goal' }] },
    { id: 2, title: 'Archived goal', share: 'Work', arch: true, steps: [{ t: 'Archived checklist entry' }] },
  ];
  return {
    goals,
    patch: vi.fn((key: string, id: number, update: object) => {
      if (key === 'goal') Object.assign(goals.find((goal) => goal.id === id)!, update);
    }),
  };
});
vi.mock('@/lib/store', async (original) => ({
  ...(await original<object>()),
  useStore: () => ({
    S: { prof: {}, me: {} },
    list: (key: string) => key === 'goal' ? fixture.goals : [],
    patch: fixture.patch,
  }),
}));
vi.mock('@/lib/scope', async (original) => ({ ...(await original<object>()), useScope: () => 'work' }));

it('lists existing goal subtasks in Todo and marks them complete on the original goal', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  const { Goals } = await import('@/components/pages/goals');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(Goals)));
    const todo = [...el.querySelectorAll<HTMLButtonElement>('.goals-main-level button')].find((button) => button.textContent?.includes('Todo'))!;
    await act(async () => todo.click());
    const rows = () => el.querySelector('.goal-todo-steps')!;
    expect(rows().textContent).toContain('Submit verification documents');
    expect(rows().textContent).toContain('Check approval');
    expect(rows().textContent).toMatch(/3:00\s*pm/i);
    expect(rows().textContent).not.toContain('Archived checklist entry');
    expect(rows().textContent).not.toContain('Draft release notes');
    expect(rows().textContent).not.toContain('Launch milestone');

    await act(async () => rows().querySelector<HTMLButtonElement>('button')!.click());
    expect(el.querySelector('#edit-title')?.textContent).toContain('Publish the app');
    await act(async () => [...el.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent === 'Cancel')!.click());
    await act(async () => [...el.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent === 'Exit')!.click());

    const checkbox = [...rows().querySelectorAll<HTMLInputElement>('input')].find((input) => input.parentElement?.textContent === 'Submit verification documents')!;
    await act(async () => checkbox.click());
    expect(fixture.patch).toHaveBeenCalledWith('goal', 1, expect.objectContaining({
      steps: expect.arrayContaining([expect.objectContaining({ t: 'Submit verification documents', d: true })]),
    }));
    await act(async () => root.render(h(Goals)));
    expect(rows().textContent).not.toContain('Submit verification documents');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    history.replaceState(null, '', '/');
  }
});
