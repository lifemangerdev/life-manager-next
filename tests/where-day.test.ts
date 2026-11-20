import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

// noon, so the stays below (from midnight to 01:30) are over, whenever the test runs
vi.useFakeTimers({ toFake: ['Date'] });
vi.setSystemTime(new Date(new Date().setHours(12, 0, 0, 0)));
const t = today(), at = (hm: string) => new Date(`${t}T${hm}:00`).getTime();
const rows: Record<string, any[]> = {
  stay: [{ id: 1, from: at('00:00'), to: at('00:40'), lat: 28.5, lon: 77.3 }, { id: 2, from: at('01:00'), to: at('01:30'), lat: 28.6, lon: 77.4, name: 'City Mall', named: true }],
  plc: [],
};
const store: any = { S: { prof: { locTrack: 'on' }, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📍 Places › Analytics shows the day’s stays in order, with time on the move between', async () => {
  const { WhereMyDay } = await import('@/components/WhereMyDay');
  const html = renderToString(h(WhereMyDay));
  expect(html).toContain('Where I spent my day');
  expect(html).toContain('City Mall');
  expect(html).toContain('On the move');
  expect(html).toContain('Save as a place');
  rows.stay = [];
  store.S.prof = {};
  expect(renderToString(h(WhereMyDay))).toContain('Location history');
});
