// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { PeopleLogger } from '@/components/pages/people';
import { allRoutes, parseRoute, routePath } from '@/lib/slug';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  con: [{ id: 1, name: 'Asha Rao', nick: 'Asha' }],
  peopleLog: [{ id: 2, person: 'Asha Rao', date: '2026-11-20', notes: 'Caught up over coffee' }],
};
const add = vi.fn();
vi.mock('@/lib/store', async (original) => ({
  ...(await original<any>()),
  useStore: () => ({
    S: { prof: {}, me: {} }, list: (key: string) => rows[key] || [],
    add, del() {}, patch() {}, setKey() {}, vault: 'off',
  }),
}));

it('has its own Relationships page and supports previous People logger links', () => {
  const route = { tab: 'rel', sub: 'peopleLog' };
  for (const [scope, prefix] of [['all', ''], ['life', '/personal'], ['work', '/work']] as const) {
    const path = routePath(route.tab, route.sub, scope);
    expect(path).toBe(`${prefix}/relationships/people-logger`);
    expect(parseRoute(path)).toEqual(route);
    expect(parseRoute(`${prefix}/relationships/my-contacts`, '?tab=people-logger')).toEqual(route);
    expect(allRoutes()).toContainEqual(path.split('/').filter(Boolean));
  }
});

it('shows saved interactions and saves a new interaction with a cleared time', async () => {
  localStorage.clear();
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(PeopleLogger)));
    expect(host.textContent).toContain('Caught up over coffee');
    await act(async () => host.querySelector<HTMLButtonElement>('button.addbtn')!.click());
    const person = host.querySelector<HTMLInputElement>('.modal input[name="person"]')!;
    await act(async () => {
      person.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(person, 'Asha');
      person.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const contact = [...host.querySelectorAll<HTMLElement>('.modal [role="option"]')]
      .find((button) => button.textContent?.includes('Asha Rao'));
    expect(contact).toBeDefined();
    await act(async () => contact!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    const time = host.querySelector<HTMLInputElement>('.modal input[name="time"]')!;
    expect(time.value).toMatch(/^\d{2}:\d{2}$/);
    await act(async () => host.querySelector<HTMLButtonElement>('.modal [aria-label="Clear time"]')!.click());
    expect(time.value).toBe('');
    expect(add).not.toHaveBeenCalled();
    await act(async () => host.querySelector<HTMLFormElement>('.modal form')!.requestSubmit());
    expect(add).toHaveBeenCalledWith('peopleLog', expect.objectContaining({
      person: 'Asha Rao', time: '', date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    }));
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
