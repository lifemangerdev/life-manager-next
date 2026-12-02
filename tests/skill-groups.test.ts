// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const items = [
  { id: 1, title: 'Typography', status: 'Learning' },
  { id: 2, title: 'Prototyping', status: 'Learning' },
  { id: 3, title: 'Bookkeeping', status: 'Learning', skillGroup: 'Finance' },
];

let skills: typeof items = items;
vi.mock('@/lib/store', async (original) => ({
  ...await original<object>(),
  useStore: () => ({
    S: { prof: {} },
    list: (key: string) => key === 'sk' ? skills : [],
    setKey: (_key: string, update: (rows: typeof items) => typeof items) => { skills = update(skills); },
  }),
}));

it('groups only the selected skills and shows the group in the Skills view', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  localStorage.setItem('lifemgr-view-sk', 'table');
  const { Skills } = await import('@/components/pages/lists');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const button = (label: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.includes(label))!;
  try {
    await act(async () => root.render(createElement(Skills)));
    const rows = [...host.querySelectorAll('tbody tr')];
    await act(async () => rows.filter((row) => /Typography|Prototyping/.test(row.textContent || '')).forEach((row) => row.querySelector<HTMLInputElement>('input[aria-label="Select"]')!.click()));
    await act(async () => button('Group selected').click());
    const input = host.querySelector<HTMLInputElement>('input[aria-label="Skill group"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Design');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => button('Apply to 2').click());
    expect(skills.map((skill) => skill.skillGroup)).toEqual(['Design', 'Design', 'Finance']);
    expect(host.querySelector('.selbar')).toBeNull();
    await act(async () => root.render(createElement(Skills)));

    await act(async () => button('By group').click());
    const group = [...host.querySelectorAll('.role-c')].find((card) => card.querySelector('h4')?.textContent?.startsWith('Design'))!;
    expect(group.textContent).toContain('Typography');
    expect(group.textContent).toContain('Prototyping');
    expect(group.textContent).not.toContain('Bookkeeping');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.removeItem('lifemgr-view-sk');
    vi.unstubAllGlobals();
    skills = items;
  }
});
