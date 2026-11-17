import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { NAV } from '@/lib/config';
const rows: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Studio' }],
  con: [{ id: 1, name: 'Alice', biz: ['7'], bizRel: 'Team', desig: ['Designer'] }],
};
const store: any = { S: { prof: {}, me: {}, teamRoles: { Director: { star: true } } }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));
it('keeps Team and Designations as Work navigation choices', () => {
  const subs = NAV.find((n) => n.k === 'rel')!.subs;
  expect(subs.find((s) => s.k === 'team')).toMatchObject({ t: 'Team', scope: 'work' });
  expect(subs.find((s) => s.k === 'designations')).toMatchObject({ t: 'Designations', scope: 'work' });
});
it('renders the company team with active, applicant, left and attendance views', async () => {
  const { Team } = await import('@/components/pages/people');
  const html = renderToString(h(Team));
  for (const text of ['Alice', 'Active', 'Applicant', 'Left', 'Attendance']) expect(html).toContain(text);
});
it('shows starred empty designations with role controls without budget links', async () => {
  const { TeamByRole } = await import('@/components/pages/people');
  const html = renderToString(h(TeamByRole, { rows: [], onOpen() {} }));
  expect(html).toContain('Director');
  expect(html).toContain('Starred designation');
  expect(html).toContain('Edit role details');
  expect(html).not.toContain('Linked budgets');
});
