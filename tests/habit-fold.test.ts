// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { hab: [
  { id: 1, name: 'Morning routine', rec: 'Daily', log: {} },
  { id: 2, name: 'Brush teeth', rec: 'Daily', parent: 1, log: {} },
  { id: 3, name: 'Drink water', rec: 'Daily', parent: 1, log: {} },
  { id: 4, name: 'Read', rec: 'Daily', log: {} },
] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a habit’s sub-habits fold away in the tracker, one or all at once', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Habits } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Habits)); });
  // in the tracker (the top-habits picker lists every habit, whatever is folded)
  const shows = (name: string) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if ((n.textContent || '').includes(name) && !n.parentElement?.closest('select')) return true;
    return false;
  };
  const btn = (pred: (b: HTMLButtonElement) => boolean) => [...el.querySelectorAll('button')].find(pred) as HTMLButtonElement;
  expect(shows('Brush teeth')).toBe(true);
  // ▾ on the main habit folds its sub-habits
  await act(async () => { btn((b) => b.classList.contains('hab-fold')).click(); });
  expect(shows('Brush teeth')).toBe(false);
  expect(shows('Drink water')).toBe(false);
  expect(shows('Read')).toBe(true);
  // ⊞ Expand all brings them back
  await act(async () => { btn((b) => /Expand all/.test(b.textContent || '')).click(); });
  expect(shows('Brush teeth')).toBe(true);
  await act(async () => { btn((b) => /Collapse all/.test(b.textContent || '')).click(); });
  expect(shows('Drink water')).toBe(false);
});

it('collapses and expands all sub-habits in Manage', async () => {
  localStorage.clear();
  const { Habits } = await import('@/components/pages/planner');
  rows.hab.push({ id: 5, name: 'Rinse', rec: 'Daily', parent: 2, log: {} });
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  const click = (label: RegExp) => act(async () => {
    [...el.querySelectorAll('button')].find((button) => label.test(button.textContent ?? ''))!.click();
  });
  try {
    await act(async () => root.render(h(Habits)));
    await click(/Manage/);
    const table = () => el.querySelector('tbody')?.textContent;
    expect(table()).toContain('Brush teeth');
    expect(table()).toContain('Rinse');
    await click(/Collapse all/);
    expect(table()).toContain('Morning routine');
    expect(table()).toContain('Read');
    expect(table()).not.toContain('Brush teeth');
    expect(table()).not.toContain('Drink water');
    expect(table()).not.toContain('Rinse');
    await click(/Expand all/);
    expect(table()).toContain('Brush teeth');
    expect(table()).toContain('Drink water');
    expect(table()).toContain('Rinse');
    await act(async () => { el.querySelector<HTMLButtonElement>('[aria-label="Open habit: Brush teeth"]')!.click(); });
    const page = el.querySelector('.activity-detail-page')!;
    expect(page.querySelector('h1')?.textContent).toBe('Brush teeth');
    expect(page.querySelector('.activity-detail-sections')?.textContent).toContain('Rinse');
    await act(async () => { page.querySelector<HTMLButtonElement>('.act-page-link')!.click(); });
    expect(page.querySelector('h1')?.textContent).toBe('Rinse');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    rows.hab.pop();
  }
});
