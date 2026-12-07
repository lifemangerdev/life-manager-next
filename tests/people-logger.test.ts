// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { PeopleLogger } from '@/components/pages/people';
import { allRoutes, parseRoute, routePath } from '@/lib/slug';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  con: [{ id: 1, name: 'Asha Rao', nick: 'Asha', cc: '+91', phone: '9000000000', org: ['ven:3'] }],
  ven: [{ id: 3, name: 'Acme Studio' }],
  peopleLog: [
    { id: 2, person: 'Asha Rao', date: '2026-11-20', notes: 'Caught up over coffee' },
    { id: 4, person: 'asha rao', date: '2026-10-10' },
    { id: 5, person: 'Ravi Shah', date: '2026-11-22T10:00:00.000Z' },
    { id: 6, person: 'Priya Patel', date: '2025-02-12' },
  ],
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
  const now = new Date();
  vi.setSystemTime(new Date(2026, 11, 3, 12));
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
    expect(contact?.textContent).toContain('Asha Rao (+91 9000000000) (Acme Studio)');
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

    const analyticsToggle = [...host.querySelectorAll('button')].find((button) => button.textContent?.trim() === '📊 Analytics')!;
    await act(async () => analyticsToggle.click());
    const analytics = host.querySelector<HTMLElement>('[aria-label="People logger analytics"]')!;
    const year = analytics.querySelector('select')!;
    const chooseYear = (value: string) => act(async () => {
      year.value = value;
      year.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await chooseYear('2026');
    expect(analytics.querySelector('[aria-label="Nov: 2 interactions"]')).toBeTruthy();
    const rankings = [...analytics.querySelectorAll('tbody tr')];
    expect(rankings).toHaveLength(2);
    expect(rankings[0].querySelector('th')?.textContent).toBe('Asha Rao');
    expect(rankings[0].querySelector('td')?.textContent).toBe('2');
    await chooseYear('2025');
    expect(analytics.querySelector('[aria-label="Feb: 1 interaction"]')).toBeTruthy();
    expect(analytics.querySelector('tbody th')?.textContent).toBe('Priya Patel');

    const calendarToggle = [...host.querySelectorAll('button')].find((button) => button.textContent?.trim() === '📅 Calendar')!;
    await act(async () => calendarToggle.click());
    const month = host.querySelector<HTMLInputElement>('input[aria-label="Interaction month"]')!;
    expect(month.value).toBe('2026-11');
    const latestDay = host.querySelector('time[datetime="2026-11-22"]')!.closest('button')!;
    expect(latestDay.getAttribute('aria-pressed')).toBe('true');
    expect(latestDay.textContent).toContain('Ravi Shah');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(month, '2026-11');
      month.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const day = host.querySelector('time[datetime="2026-11-20"]')!.closest('button')!;
    expect(day.getAttribute('aria-label')).toContain('1 interaction');
    await act(async () => day.click());
    expect(host.textContent).toContain('Caught up over coffee');
    const logOnDate = [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Log an interaction on this date'))!;
    await act(async () => logOnDate.click());
    expect(host.querySelector<HTMLInputElement>('.modal input[name="date"]')!.value).toBe('2026-11-20');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.setSystemTime(now);
    vi.useRealTimers();
  }
});
