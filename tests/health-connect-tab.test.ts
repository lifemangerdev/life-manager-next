import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

const rows: Record<string, any[]> = { hday: [{ id: 1, date: today(), dist: 4.2, acal: 300, hrAvg: 80, hrRest: 60, src: 'hc' }], stp: [{ id: 2, date: today(), steps: 6400, src: 'hc' }] };
const store: any = { S: { prof: { hc: 'on' }, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('❤️ Physical › Health Connect shows the day read and how to connect (Android app)', async () => {
  const { HealthConnectTab } = await import('@/components/HealthConnectTab');
  const html = renderToString(h(HealthConnectTab));
  expect(html).toContain('Health Connect (Google Fit)');
  expect(html).toContain('6,400');
  expect(html).toContain('4.2 km');
  expect(html).toContain('Sync Fit with Health Connect');
  expect(html).toContain('Daily health');
});
