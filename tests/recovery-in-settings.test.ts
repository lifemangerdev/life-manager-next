import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'fs';
import { expect, it, vi } from 'vitest';

const store: any = { S: { _trash: [{ id: 't1', section: 'todo', row: { id: 1, text: 'Lunch packing' }, deletedAt: '2026-11-22T10:00:00Z' }] }, restoreDeleted() {}, purgeDeleted() {}, readOnly: false, list: () => [] };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🗑️ no “Deleted … Undo” bar over the pages: Deleted items live in ⚙️ Settings', async () => {
  expect(readFileSync('components/Shell.tsx', 'utf8')).not.toContain('<Recovery');
  expect(readFileSync('components/pages/settings.tsx', 'utf8')).toContain('<Card title="🗑️ Deleted items"><Recovery /></Card>');
  const { Recovery } = await import('@/components/Recovery');
  const html = renderToString(h(Recovery)).replace(/<!-- -->/g, '');
  expect(html).not.toContain('recovery-bar');
  expect(html).toContain('Lunch packing');
  expect(html).toContain('🗑️ Deleted items (1)');
});
