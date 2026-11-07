import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

const rows: Record<string, any[]> = { pcat: [{ id: 1, name: 'Health', created: '2026-11-01' }], word: [{ id: 2, word: 'Procrastination', weak: true, created: '2026-11-02' }], bk: [{ id: 3, title: 'Atomic Habits', created: '2026-11-03' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Lists › Overview covers what Lists holds now (Areas, Weaknesses…), not Study’s books and movies', async () => {
  const { ListsOverview } = await import('@/components/pages/lists');
  const html = renderToString(h(ListsOverview));
  for (const t of ['Areas', 'Places', 'Passwords', 'Ideas', 'Weaknesses', 'Clothing', 'Software', 'Bags (Storage)', 'Vendors (Brands)']) expect(html).toContain(t);
  for (const t of ['Books', 'Movies', 'Podcasts', 'Documentaries', 'Atomic Habits', 'Quotes']) expect(html).not.toContain(t);
  expect(html).toContain('Procrastination');
});
