// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  video: [
    { id: 1, title: 'Long talk', status: 'To watch', prio: 'Must', tags: ['ai', 'work'] },
    { id: 2, title: 'Quick tip', status: 'Watched', tags: ['ai'] },
    { id: 3, title: 'Lecture', status: 'To watch', crs: '9' },
  ],
  crs: [{ id: 9, title: 'React course' }],
};
const patch = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const cards = (el: Element) => [...el.querySelectorAll('.role-c')].map((g) => [g.querySelector('h4')!.textContent!.replace(/\d+$/, '').trim(), [...g.querySelectorAll('.role-n')].map((n) => n.lastElementChild!.textContent)]);

it('every list has 🗂️ Group by: any dropdown, tags or link field, as cards; dragging (here: the API) sets the value', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Crud, { k: 'video', editable: true })); });
  await act(async () => { ([...el.querySelectorAll('.vtog button')].find((b) => /Group by/.test(b.textContent || '')) as HTMLElement).click(); });
  const pick = el.querySelector('.gb-pick select') as HTMLSelectElement;
  const opts = [...pick.options].map((o) => o.value);
  expect(opts).toEqual(expect.arrayContaining(['status', 'prio', 'tags', 'crs']));
  const by = async (n: string) => { await act(async () => { pick.value = n; pick.dispatchEvent(new Event('change', { bubbles: true })); }); };

  await by('status');
  // in the field's own order, empty ones too (to drop into)
  expect(cards(el)).toEqual([['To watch', ['Lecture', 'Long talk']], ['In progress', []], ['Watched', ['Quick tip']]]);

  await by('tags');
  expect(cards(el)).toEqual([['ai', ['Long talk', 'Quick tip']], ['work', ['Long talk']], ['No tags', ['Lecture']]]);

  await by('crs');
  expect(cards(el).map(([g]) => g)).toEqual(['React course', 'No course / module']);
  // remembered for this list
  expect(localStorage.getItem('lifemgr-groupby-video')).toBe('crs');
  await act(async () => { root.unmount(); });
});
