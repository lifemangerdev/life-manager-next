import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

let scope = 'all';
const rows: Record<string, any[]> = { val: [{ id: 1, name: 'Honesty' }], role: [{ id: 2, name: 'Chef' }], mood: [{ id: 3, date: today(), time: '10:00', mood: '🙂 Good' }], hab: [{ id: 4, name: 'Read' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

it('Lists › Overview has cards for Values, Activity list, Feelings, mood & urges and Roles (each only where its tab shows)', async () => {
  const { ListsOverview } = await import('@/components/pages/lists');
  let html = renderToString(h(ListsOverview));
  for (const t of ['Values', 'Activity list', 'Feelings, mood &amp; urges', 'Roles (designations)', '🙂 Good']) expect(html).toContain(t);
  scope = 'work'; html = renderToString(h(ListsOverview));
  expect(html).toContain('Roles (designations)'); expect(html).toContain('Competitors'); expect(html).not.toContain('Feelings, mood &amp; urges'); expect(html).not.toContain('Skin care');
  scope = 'life'; html = renderToString(h(ListsOverview));
  expect(html).toContain('Roles (designations)'); expect(html).not.toContain('Competitors'); expect(html).toContain('Feelings, mood &amp; urges');
});
