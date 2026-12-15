// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C, LEARNING_RESOURCES, NAV } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { wser: [
  { id: 1, title: 'The Bear', creator: 'Christopher Storer', status: 'To watch' },
  { id: 2, title: 'Severance', status: 'Watching' },
  { id: 3, title: 'Fleabag', status: 'Watched' },
] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('registers Web series as a Study learning resource with a complete schema and route', async () => {
  const study = NAV.find((n: any) => n.k === 'study') as any;
  expect(study.subs.filter((s: any) => s.g === 'Learning resources').map((s: any) => s.k)).toContain('wser');
  expect(LEARNING_RESOURCES.some(([k]) => k === 'wser')).toBe(true);
  expect(C.wser.sections!.flatMap(([, names]) => names)).toEqual(expect.arrayContaining(C.wser.f.map((field) => field.n)));
  const { parseRoute } = await import('@/lib/slug');
  expect(parseRoute('/study/web-series')).toEqual({ tab: 'study', sub: 'wser' });
});

it('shows web series in To watch / Watching / Watched status tabs', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { WebSeries } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(WebSeries)); });
  const tabs = [...el.querySelectorAll('.sub button')].map((button) => button.textContent);
  expect(tabs.join(' ')).toMatch(/To watch \(1\).*Watching \(1\).*Done \(1\)/);
  expect(el.textContent).toContain('The Bear');
  expect(el.textContent).not.toContain('Severance');
  await act(async () => { root.unmount(); });
});
