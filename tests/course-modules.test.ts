// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  crs: [
    { id: 1, title: 'React course', status: 'In progress', lang: 'Hindi', inst: 'Dan' },
    { id: 2, title: 'Hooks module', status: 'In progress', parent: '1' },
  ],
  video: [
    { id: 10, title: 'Intro', crs: '1', status: 'Watched' },
    { id: 11, title: 'useState', crs: '2', status: 'To watch' },
    { id: 12, title: 'Unrelated', status: 'To watch' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a video can go in a course or one of its modules', () => {
  const f = C.video.f.find((x) => x.n === 'crs')!;
  expect(f.ref).toBe('crs');
  expect(f.rl!(rows.crs[1])).toBe('↳ Hooks module');
  expect(f.rl!(rows.crs[0])).toBe('React course');
});

it('modules sit under their course, and the course counts its videos and its modules\'', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Courses } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Courses)); });
  const text = el.textContent || '';
  expect(text).toContain('1/2 watched');
  expect(text).toContain('0/1 watched');
  expect([...el.querySelectorAll('.subof')].map((x) => x.textContent)).toEqual(['↳ under React course']);
  expect(el.querySelector('[title^="Add a module"]')).toBeTruthy();
  // ▶️ each course / module lists its own videos inside its card
  const lists = [...el.querySelectorAll('.subvids')].map((u) => [u.getAttribute('aria-label'), u.textContent]);
  expect(lists).toEqual([['Videos in React course', '✅ Intro'], ['Videos in Hooks module', '▶️ useState']]);
  // ▶ the timer is among the buttons shown on hover, on each course and module
  expect(el.querySelectorAll('.cact [aria-label^="Start timer for"]').length).toBe(2);
  await act(async () => { root.unmount(); });
});

it('a course platform is picked from Software and Vendors (or typed)', () => {
  const f = C.crs.f.find((x) => x.n === 'plat')!;
  expect(f.t).toBe('combo');
  expect((f.from as any[]).map((x) => x[0])).toEqual(['sw', 'ven', 'crs']);
});

it('picking a course / module on a video fills a blank language and creator (a module, from its course)', async () => {
  const { Videos } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Videos)); });
  const addBtn = [...el.querySelectorAll('button')].find((b) => /^＋|Add/.test((b.textContent || '').trim())) as HTMLElement;
  await act(async () => { addBtn.click(); });
  const form = el.querySelector('form')!;
  const crs = form.elements.namedItem('crs') as HTMLInputElement;
  crs.value = '2';
  await act(async () => { crs.dispatchEvent(new CustomEvent('chips:changed', { bubbles: true, detail: 'crs' })); });
  expect((form.elements.namedItem('lang') as HTMLInputElement).value).toBe('Hindi');
  expect((form.elements.namedItem('creator') as HTMLInputElement).value).toBe('Dan');
  await act(async () => { root.unmount(); });
});

it('a video without a cover takes its course\'s (a module\'s video, from the course)', async () => {
  rows.crs[0].photo = { id: 'crs-1-photo', url: 'https://img/react.png' };
  store.patch = vi.fn();
  const { Videos } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Videos)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  const got = store.patch.mock.calls.filter((c: any[]) => c[0] === 'video').map((c: any[]) => [c[1], c[2].photo?.url]);
  expect(got).toEqual([[10, 'https://img/react.png'], [11, 'https://img/react.png']]);
  await act(async () => { root.unmount(); });
  delete rows.crs[0].photo; store.patch = () => {};
});

it('a course asks its 🛠️ Skills (from Study › Skills), in More info', () => {
  const f = C.crs.f.find((x) => x.n === 'skills')!;
  expect(f.t).toBe('links');
  expect((f.links as any[])[0][0]).toBe('sk');
  expect(C.crs.sections![1]).toEqual(['ℹ️ More info', ['inst', 'plat', 'lang', 'price', 'skills']]);
});

it('a course\'s Skills and each skill\'s Learned from stay in step', async () => {
  const { syncBackLinks } = await import('@/lib/backlinks');
  const data: Record<string, any[]> = { sk: [{ id: 3, title: 'React', from: ['bk:7'] }], crs: [{ id: 1, title: 'React course' }] };
  const p = (k: string, id: any, ch: any) => { data[k] = data[k].map((r) => (r.id === id ? { ...r, ...ch } : r)); };
  // added on the course: the skill now lists the course too, its book kept
  syncBackLinks((k) => data[k], p, 'crs', 'skills', 'from', { id: 1 }, { id: 1, skills: ['sk:3'] });
  expect(data.sk[0].from).toEqual(['bk:7', 'crs:1']);
  // taken off: gone from the skill as well
  syncBackLinks((k) => data[k], p, 'crs', 'skills', 'from', { id: 1, skills: ['sk:3'] }, { id: 1, skills: [] });
  expect(data.sk[0].from).toEqual(['bk:7']);
});
