import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

const rows: Record<string, any[]> = {
  biz: [{ id: 1, name: 'Acme' }],
  feat: [
    { id: 1, title: 'Dark mode', biz: ['1'], status: 'In progress', side: 'Professional' },
    { id: 2, title: 'UPI payments', status: 'Released', side: 'Professional' },
    { id: 3, title: 'Export to Excel', status: 'Idea', side: 'Professional' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

it('✨ Features is a work-only Lists tab, with status tabs from Idea to Released', async () => {
  const { NAV, C, FEAT_STATUS, inScope } = await import('@/lib/config');
  const sub = NAV.find((x) => x.k === 'lists')!.subs.find((s) => s.k === 'feat');
  expect(sub).toMatchObject({ t: 'Features', scope: 'work' });
  expect(FEAT_STATUS).toEqual(['Idea', 'Planned', 'In progress', 'Testing', 'Released', 'On hold', 'Dropped']);
  expect(C.feat.f.map((f) => f.n)).toEqual(expect.arrayContaining(['title', 'biz', 'mod', 'status', 'prio', 'effort', 'why', 'target', 'rel', 'ver']));
  expect(inScope(C.feat, rows.feat[1], 'life')).toBe(false);
  expect(inScope(C.feat, rows.feat[1], 'work')).toBe(true);
  const { Features } = await import('@/components/pages/lists');
  const html = renderToString(h(Features)).replace(/<!-- -->/g, '');
  expect(html).toContain('Dark mode');
  expect(html).toMatch(/🗂️ All features \(3\)/);
  expect(html).toMatch(/🛠️ In progress \(1\)/);
  expect(html).toMatch(/🚀 Released \(1\)/);
});
