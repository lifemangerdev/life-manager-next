import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { readFileSync } from 'fs';
import { expect, it, vi } from 'vitest';

const rows: Record<string, any[]> = {
  prob: [
    { id: 1, title: 'Scrolling at night', status: '🔴 Active', sev: 'Medium', since: '2026-10-01', area: 'Health', share: 'Personal' },
    { id: 2, title: 'Late rent', status: '🔴 Active', sev: 'Critical', share: 'Personal' },
    { id: 3, title: 'Old debt', status: '✅ Solved', share: 'Personal' },
  ],
};
const store: any = { S: { prof: {}, me: {}, clothing: {}, clothingBottom: {}, clothingFoot: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));
const text = (html: string) => html.replace(/<!-- -->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

it('🧱 🏠 Overview shows the active problems, worst first', async () => {
  const { ActiveProblemsPanel } = await import('@/components/pages/lists');
  const t = text(renderToString(h(ActiveProblemsPanel, { onOpen() {} })));
  expect(t).toContain('Active problems · 2');
  expect(t.indexOf('Late rent')).toBeLessThan(t.indexOf('Scrolling at night'));
  expect(t).not.toContain('Old debt');
});

it('👕 🏠 Overview shows today’s grooming plan (or how to set it up)', async () => {
  const { GroomingTodayPanel } = await import('@/components/pages/lists');
  const t = text(renderToString(h(GroomingTodayPanel, { onOpen() {} })));
  expect(t).toContain('Today’s grooming');
  expect(t).toContain('No grooming plan for today yet');
  const home = readFileSync('components/pages/home.tsx', 'utf8');
  expect(home).toContain("<GroomingTodayPanel onOpen={() => nav('lists', 'cloth')} />");
  expect(home).toContain("<ActiveProblemsPanel onOpen={() => nav('lists', 'prob')} />");
});

it('🧩 a problem’s life area is a chip in the gallery', () => {
  const src = readFileSync('components/pages/lists.tsx', 'utf8');
  expect(src).toContain("cardTop={areaChip} galleryHide={['area']}");
});
