// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  biz: [{ id: 7, name: 'North Studio' }],
  wk: [{ id: 7, company: 'South Labs', role: 'Designer' }],
  goal: [
    { id: 1, title: 'Finish the studio launch', share: 'Work', biz: ['7'], by: today() },
    { id: 2, title: 'Set the shared milestone', share: 'Work', biz: ['7', 'wk:7'] },
    { id: 3, title: 'Plan a personal trip', share: 'Personal' },
    { id: 4, title: 'Restore the archived job goal', share: 'Work', biz: ['wk:7'], arch: true },
    { id: 5, title: 'Review all business plans', share: 'Work', biz: ['*'] },
  ],
  todo: [{ id: 1, text: 'Send the designs', work: '7', due: today() }],
  bud: [{ id: 1, name: 'Studio camera', share: 'Work', biz: ['7'], important: true, urgent: true }],
};
const store: any = { S: {}, list: (key: string) => rows[key] || [], add() {}, patch() {}, del() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (original) => ({ ...(await original<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (original) => ({ ...(await original<any>()), useScope: () => 'all' }));

it('filters the All tab by each business or job, includes shared entries, and remembers the selection', async () => {
  const { GoalsOverview } = await import('@/components/pages/goals');
  const host = document.body.appendChild(document.createElement('div'));
  let root = createRoot(host);
  const pref = 'lifemgr-goals-work-visibility';
  localStorage.removeItem(pref);
  const render = () => act(async () => root.render(h(GoalsOverview, { open() {} })));
  const toggle = (name: string) => [...host.querySelectorAll('label')].find((label) => label.textContent?.includes(name))!
    .querySelector<HTMLInputElement>('input')!;
  try {
    await render();
    const assertVisible = (text: string) => expect(host.textContent).toContain(text);
    const assertHidden = (text: string) => expect(host.textContent).not.toContain(text);
    const business = toggle('North Studio');
    const job = toggle('South Labs');
    expect([business.checked, job.checked]).toEqual([true, true]);
    assertVisible('studio launch');
    assertVisible('Studio camera');

    await act(async () => business.click());
    assertHidden('studio launch');
    assertHidden('Studio camera');
    assertVisible('shared milestone');
    assertVisible('Send the designs');
    expect([...host.querySelectorAll('select[aria-label="Whose statement"] option')].map((option) => option.textContent)).toEqual(['👤 Personal', '💼 South Labs · Designer']);

    await act(async () => job.click());
    assertHidden('shared milestone');
    assertHidden('Send the designs');
    assertHidden('archived job goal');
    assertHidden('all business plans');
    assertVisible('personal trip');
    await act(async () => root.unmount());
    root = createRoot(host);
    await render();
    expect([toggle('North Studio').checked, toggle('South Labs').checked]).toEqual([false, false]);

    await act(async () => [...host.querySelectorAll('button')].find((button) => button.textContent === 'Show all')!.click());
    assertVisible('studio launch');
    assertVisible('archived job goal');
    assertVisible('all business plans');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.removeItem(pref);
  }
});
