import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

const rows: Record<string, any[]> = { prob: [{ id: 1, title: 'Late-night scrolling', kind: '🚫 No habit (a habit to stop)', status: '🔴 Active', share: 'Personal' }, { id: 2, title: 'Credit card debt', status: '✅ Solved', share: 'Personal' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🧱 Problems opens on 🔴 Active (the solved one is under 🕰️ Past)', async () => {
  const { Problems } = await import('@/components/pages/lists');
  const html = renderToString(h(Problems));
  expect(html).toContain('🔴 Active');
  expect(html).toContain('🕰️ Past');
  expect(html).toContain('Late-night scrolling');
  expect(html).not.toContain('Credit card debt');
  expect(html).toContain('1 active');
});
