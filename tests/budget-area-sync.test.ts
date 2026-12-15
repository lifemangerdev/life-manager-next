// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Budget } from '@/components/pages/finance';
import { budgetAreaChanges } from '@/lib/budgetAreaSync';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { fcat: [{ id: 1, name: 'Diet', subs: ['Grocery'] }, { id: 2, name: 'Sleep', subs: [] }, { id: 3, name: 'Unmatched', subs: [] }], pcat: [{ id: 1, name: 'Diet' }, { id: 2, name: 'Sleep' }, { id: 3, name: 'Study' }] };
const list = (k: string) => rows[k] || [];
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], patch() {}, add() {}, del() {}, setKey() {}, vault: 'off' }) }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));
it('matches names in both directions, keeps finance subcategories and leaves work and unmatched names alone', () => {
  expect(budgetAreaChanges(list, { cat: ' diet ', area: 'Sleep' })).toEqual({ area: 'Diet' });
  expect(budgetAreaChanges(list, { cat: 'Sleep', area: 'Diet' }, 'area')).toEqual({ cat: 'Diet' });
  expect(budgetAreaChanges(list, { cat: 'Diet › Grocery', area: 'Diet' }, 'area')).toEqual({});
  expect(budgetAreaChanges(list, { cat: 'Diet', area: 'Sleep', share: 'Work' })).toEqual({});
  expect(budgetAreaChanges(list, { cat: 'Unmatched', area: 'Sleep' })).toEqual({});
});
it('syncs a changed Category or Area in the personal add budget form, including replacing an earlier choice', async () => {
  localStorage.clear(); const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  await act(async () => root.render(h(Budget)));
  await act(async () => ([...el.querySelectorAll('button')].find((b) => b.textContent?.startsWith('＋ Add')) as HTMLButtonElement).click());
  const form = [...document.querySelectorAll('form')].at(-1)!;
  const category = form.querySelector('select[aria-label="Category"]') as HTMLSelectElement;
  const area = form.elements.namedItem('area') as HTMLSelectElement;
  const select = async (box: HTMLSelectElement, value: string) => act(async () => { box.value = value; box.dispatchEvent(new Event('change', { bubbles: true })); });
  await select(category, 'Diet'); expect(area.value).toBe('Diet');
  await select(area, 'Sleep'); expect((form.elements.namedItem('cat') as HTMLInputElement).value).toBe('Sleep');
  await select(category, 'Diet'); expect(area.value).toBe('Diet');
  await select(category, 'Unmatched'); expect(area.value).toBe('Diet');
  await act(async () => root.unmount()); el.remove();
});
it('opens an existing personal budget with matched fields and syncs an edited life area back to Category', async () => {
  rows.bud = [{ id: 9, name: 'Existing item', share: 'Personal', cat: 'Diet', area: 'Sleep', rec: 'Monthly', kind: 'Service' }];
  localStorage.clear(); localStorage.setItem('lifemgr-view-bud', 'table');
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  await act(async () => root.render(h(Budget)));
  const edit = el.querySelector('button[title="Edit"]') as HTMLButtonElement;
  await act(async () => edit.click());
  const form = [...document.querySelectorAll('form')].at(-1)!;
  const area = form.elements.namedItem('area') as HTMLSelectElement;
  expect(area.value).toBe('Diet');
  await act(async () => { area.value = 'Sleep'; area.dispatchEvent(new Event('change', { bubbles: true })); });
  expect((form.elements.namedItem('cat') as HTMLInputElement).value).toBe('Sleep');
  await act(async () => root.unmount()); el.remove(); delete rows.bud;
});

it('shows what blocked Add and keeps the Budget form open', async () => {
  localStorage.clear();
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Budget)));
    const open = [...host.querySelectorAll('button')].find(button => button.textContent?.startsWith('＋ Add'))!;
    await act(async () => open.click());
    const dialog = host.querySelector('[role="dialog"]')!;
    const form = dialog.querySelector('form')!;
    const add = form.querySelector<HTMLButtonElement>('.modal-act button:not([type])')!;
    const recurring = form.elements.namedItem('rec') as HTMLSelectElement;
    recurring.value = '';
    await act(async () => add.click());
    const alert = dialog.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Name');
    expect(alert?.textContent).toContain('Payment recurring');
    expect(alert?.textContent).not.toContain('Variation value');
    expect(alert?.nextElementSibling?.contains(add)).toBe(true);
    expect(add.disabled).toBe(false);
    (form.elements.namedItem('name') as HTMLInputElement).value = 'Travel adapter';
    recurring.value = 'One-time';
    await act(async () => add.click());
    expect(host.querySelector('[role="dialog"]')).toBeNull();
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
