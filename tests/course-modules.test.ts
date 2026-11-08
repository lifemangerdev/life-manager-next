// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  crs: [
    { id: 1, title: 'React course', status: 'In progress' },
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
  // ▶ the timer is among the buttons shown on hover, on each course and module
  expect(el.querySelectorAll('.cact [aria-label^="Start timer for"]').length).toBe(2);
  await act(async () => { root.unmount(); });
});

it('a course platform is picked from Software and Vendors (or typed)', () => {
  const f = C.crs.f.find((x) => x.n === 'plat')!;
  expect(f.t).toBe('combo');
  expect((f.from as any[]).map((x) => x[0])).toEqual(['sw', 'ven', 'crs']);
});
