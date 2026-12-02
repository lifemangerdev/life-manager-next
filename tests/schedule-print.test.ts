// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const { printTables, scope } = vi.hoisted(() => ({
  printTables: vi.fn(),
  scope: { current: 'life' },
}));
const activities = [
  { id: 1, title: 'Review proposal', cat: 'Work', share: 'Work', from: '09:00' },
  { id: 2, title: 'Call family', cat: 'Relationships', share: 'Personal', from: '10:00' },
  { id: 3, title: 'Review calendar', share: 'Both', from: '11:00' },
];

vi.mock('@/lib/print', () => ({ printTables }));
vi.mock('@/lib/scope', async (original) => ({ ...(await original<object>()), useScope: () => scope.current }));
vi.mock('@/lib/store', async (original) => ({
  ...(await original<object>()),
  useStore: () => ({ S: { prof: {}, me: {} }, list: (key: string) => key === 'sch' ? activities : [] }),
}));

it('prints the current schedule with the active mode and search applied', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const { ScheduleWeek } = await import('@/components/pages/planner');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);

  const print = () => {
    const button = [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Print schedule'));
    expect(button).toBeDefined();
    act(() => button!.click());
    const sections = printTables.mock.lastCall?.[2];
    return sections[0].rows.map((row: string[]) => row[2]);
  };

  try {
    await act(async () => root.render(createElement(ScheduleWeek)));
    expect(print()).toEqual(['Call family', 'Review calendar']);

    scope.current = 'work';
    await act(async () => root.render(createElement(ScheduleWeek)));
    expect(print()).toEqual(['Review proposal', 'Review calendar']);

    const search = el.querySelector<HTMLInputElement>('input[aria-label="Search"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, 'proposal');
      search.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(print()).toEqual(['Review proposal']);
  } finally {
    await act(async () => root.unmount());
    el.remove();
    vi.unstubAllGlobals();
  }
});
