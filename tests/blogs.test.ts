// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C, LEARNING_RESOURCES, NAV } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { blog: [
  { id: 1, title: 'How to start a startup', author: 'Paul Graham', site: 'paulgraham.com', status: 'To read' },
  { id: 2, title: 'On writing', status: 'Read' },
] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Study › Learning resources has a Blogs tab, last after Podcasts', () => {
  const study = NAV.find((n: any) => n.k === 'study') as any;
  const lr = study.subs.filter((s: any) => s.g === 'Learning resources').map((s: any) => s.k);
  expect(lr[lr.length - 1]).toBe('blog');
  expect(lr).toContain('pod');
  expect(LEARNING_RESOURCES.map((x) => x[0])).toContain('blog');
  expect(C.blog.sections!.flatMap(([, ns]) => ns)).toEqual(expect.arrayContaining(C.blog.f.map((f) => f.n)));
});

it('Blogs lists posts by To read / Reading / Read', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Blogs } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Blogs)); });
  const tabs = [...el.querySelectorAll('.sub button')].map((b) => b.textContent);
  expect(tabs.join(' ')).toMatch(/To read \(1\).*Reading \(0\).*Read \(1\)/);
  expect(el.textContent).toContain('How to start a startup');
  expect(el.textContent).not.toContain('On writing');
  await act(async () => { root.unmount(); });
});
