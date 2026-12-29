import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

const rows: Record<string, any[]> = { bk: [{ id: 1, title: 'Atomic Habits', status: 'Reading', created: '2026-11-05' }], qt: [{ id: 2, quote: 'Stay hungry', fav: true, created: '2026-11-06' }], word: [{ id: 3, word: 'Serendipity', created: '2026-11-07' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Study has an Overview first, and Quotes moved in from Lists (its old address still opens it)', async () => {
  const { NAV } = await import('@/lib/config');
  const study = NAV.find((n) => n.k === 'study')!, lists = NAV.find((n) => n.k === 'lists')!;
  expect(study.subs[0]).toMatchObject({ k: 'ov', t: 'Overview' });
  expect(study.subs.some((s) => s.k === 'qt')).toBe(true);
  expect(lists.subs.some((s) => s.k === 'qt')).toBe(false);
  const { parseRoute } = await import('@/lib/slug');
  expect(parseRoute('/lists/quotes')).toEqual({ tab: 'study', sub: 'qt' });
  expect(parseRoute('/study/quotes')).toEqual({ tab: 'study', sub: 'qt' });
  const { StudyOverview } = await import('@/components/pages/lists');
  const html = renderToString(h(StudyOverview));
  for (const t of ['Words', 'Subjects', 'Skills', 'Formal Educational Institutes', 'Quotes', 'Books', 'Movies', 'Podcasts', 'Recently added', 'Serendipity', 'Stay hungry']) expect(html).toContain(t);
});
