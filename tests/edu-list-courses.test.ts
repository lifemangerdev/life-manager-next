// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';
import { C } from '@/lib/config';
import { applyFilters } from '@/components/crud/listTools';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const eduRows: any[] = [
  { id: 1, name: 'Delhi Public School', kind: 'School', status: 'Past', course: ['10th', '12th Science'], from: 2008, to: 2018 },
  { id: 2, name: 'Delhi University', kind: 'College', status: 'Past', course: 'B.Com', from: 2018, to: 2021 }, // legacy single-text value
  { id: 3, name: 'Live Institute', kind: 'College', status: 'Current', course: [], from: 2024 },
  { id: 4, name: 'No years school', kind: 'School', status: 'Current', course: '', from: '', to: '' },
];
const addMock = vi.fn();
const list = (k: string) => (k === 'edu' ? eduRows : []);

vi.mock('@/lib/store', async (o) => ({
  ...(await o<any>()),
  useStore: () => ({ S: { prof: {}, me: {} }, list, add: addMock, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' }),
}));

const typeInto = async (input: HTMLInputElement, value: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

beforeEach(() => {
  localStorage.clear();
  addMock.mockClear();
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false });
});

it('🏫 🎓 Class / course is an optional multi-select field that filters and suggests past courses', () => {
  const f = C.edu.f.find((x) => x.n === 'course')!;
  expect(f.l).toBe('Class / course');
  expect(f.ic).toBe('🎓');
  expect(f.t).toBe('chips');
  expect(f.opt).toBe(true);
  expect(f.filter).toBe(true);
  expect(f.o).toEqual(expect.arrayContaining(['10th', '12th Science', 'B.Com', 'MBA']));
  expect(f.from).toEqual(expect.arrayContaining([['edu', 'course']]));

  // filters match each picked course as well as legacy single-string courses
  const courseF = C.edu.f.filter((x) => x.n === 'course');
  expect(applyFilters(courseF, eduRows, { course: '12th Science' }, list, false).map((r) => r.id)).toEqual([1]);
  expect(applyFilters(courseF, eduRows, { course: 'B.Com' }, list, false).map((r) => r.id)).toEqual([2]);
});

it('📚 Study › Educational Institutes opens in List view by default and shows 📅 From ~ To', async () => {
  // even a browser that previously kept Table view gets moved to the new default once
  localStorage.setItem('lifemgr-view-edu', 'table');
  const { Education } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Education)); });

  const viewGroup = el.querySelector('[role="group"][aria-label="View"]')!;
  const pressed = [...viewGroup.querySelectorAll('button')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent);
  expect(pressed).toEqual(['¶ List']);
  expect(el.querySelector('.lines')).not.toBeNull();

  const lines = [...el.querySelectorAll('.lines > .line')].map((line) => ({
    name: line.querySelector('.line-t')?.textContent || '',
    chips: [...line.querySelectorAll('.line-m')].map((m) => (m.textContent || '').replace(/\s+/g, ' ').trim()),
  }));
  expect(lines.length).toBe(4);

  // from + to together as "📅 2008 ~ 📅 2018" (not two separate 📅 chips)
  expect(lines[0].chips.some((c) => c.includes('📅 2008 ~ 📅 2018'))).toBe(true);
  expect(lines[0].chips.some((c) => /^📅 (2008|2018)$/.test(c))).toBe(false);
  expect(lines[0].chips.join(' ')).toContain('10th');
  expect(lines[0].chips.join(' ')).toContain('12th Science');

  // legacy string course + its year range
  expect(lines[1].chips.some((c) => c.includes('📅 2018 ~ 📅 2021'))).toBe(true);
  expect(lines[1].chips.join(' ')).toContain('B.Com');

  // only From set, and no years at all
  expect(lines[2].chips.some((c) => c.includes('📅 2024'))).toBe(true);
  expect(lines[3].chips.some((c) => c.includes('📅'))).toBe(false);

  await act(async () => { root.unmount(); });
  el.remove();
});

it('🎓 Add institute form lets you pick multiple classes / courses and type new ones without adding rows to Institute list', async () => {
  const { Education } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Education)); });

  await act(async () => { (el.querySelector('button.addbtn') as HTMLButtonElement).click(); });
  const form = (el.querySelector('form') || document.querySelector('form')) as HTMLFormElement;
  expect(form).toBeTruthy();
  const box = form.querySelector('[data-chips="course"]') as HTMLElement;
  expect(box).toBeTruthy();
  const input = box.querySelector('input[role="combobox"]') as HTMLInputElement;

  await act(async () => { input.focus(); });
  const optionNamed = (label: string) => [...box.querySelectorAll<HTMLElement>('[role="option"]')].find((o) => o.textContent?.trim().startsWith(label));
  expect(optionNamed('B.Com')).toBeTruthy();
  expect(optionNamed('12th Science')).toBeTruthy();

  // pick two suggestions from the dropdown — it stays open for multi-selection
  await act(async () => { optionNamed('B.Com')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); });
  await act(async () => { input.focus(); });
  await act(async () => { optionNamed('12th Science')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); });

  expect([...box.querySelectorAll('.tag')].map((t) => t.textContent)).toEqual([expect.stringContaining('B.Com'), expect.stringContaining('12th Science')]);

  // type a course not in the suggestions and press Enter
  await typeInto(input, 'CA Final');
  await act(async () => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); });

  expect(new FormData(form).getAll('course')).toEqual(['B.Com', '12th Science', 'CA Final']);
  // multi-selecting courses never creates new rows in the edu collection
  expect(addMock.mock.calls.filter(([k]) => k === 'edu')).toEqual([]);

  await act(async () => { root.unmount(); });
  el.remove();
});

it('🏫 Page is renamed to Formal Educational Institutes and old URL still opens it', async () => {
  const { NAV } = await import('@/lib/config');
  const study = NAV.find((n) => n.k === 'study')!;
  expect(study.subs.find((s) => s.k === 'edu')?.t).toBe('Formal Educational Institutes');
  const { routePath, parseRoute } = await import('@/lib/slug');
  expect(routePath('study', 'edu')).toBe('/study/formal-educational-institutes');
  expect(parseRoute('/study/formal-educational-institutes')).toEqual({ tab: 'study', sub: 'edu' });
  expect(parseRoute('/study/educational-institutes')).toEqual({ tab: 'study', sub: 'edu' });
});

it('↕ Sorting offers start ~ end year (ascending) and (descending) and orders rows by them', async () => {
  const { Education, EDU_YEAR_SORTS } = await import('@/components/pages/lists');
  expect(EDU_YEAR_SORTS.map(([k, l]) => [k, l])).toEqual([
    ['years-asc', 'start ~ end year (ascending)'],
    ['years-desc', 'start ~ end year (descending)'],
  ]);

  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Education)); });

  const sel = el.querySelector('select[aria-label="Sort by"]') as HTMLSelectElement;
  expect(sel).toBeTruthy();
  const labels = [...sel.querySelectorAll('option')].map((o) => o.textContent);
  expect(labels).toContain('↕ start ~ end year (ascending)');
  expect(labels).toContain('↕ start ~ end year (descending)');

  const choose = async (val: string) => {
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(sel, val);
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
  };
  const names = () => [...el.querySelectorAll('.lines > .line')].map((line) => {
    const t = (line.querySelector('.line-t')?.textContent || '').trim();
    return ['Delhi Public School', 'Delhi University', 'Live Institute', 'No years school'].find((n) => t.includes(n)) || t;
  });

  await choose('c:years-asc');
  // 2008 (DPS) < 2018 (Delhi Univ) < 2024 (Live); "No years school" (no from) last
  expect(names()).toEqual(['Delhi Public School', 'Delhi University', 'Live Institute', 'No years school']);

  await choose('c:years-desc');
  // 2024 (Live) > 2018 (Delhi Univ) > 2008 (DPS); blank from stays last
  expect(names()).toEqual(['Live Institute', 'Delhi University', 'Delhi Public School', 'No years school']);

  await act(async () => { root.unmount(); });
  el.remove();
});
