import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';
import { contactsToCSV, contactsToVCard } from '@/lib/contacts-io';

const rows = [
  { id: 1, name: 'Online Person', metOnline: '2026-11-10', met: '2026-11-12', rel: ['Friend'] },
  { id: 2, name: 'Existing Person', met: '2026-11-10', rel: ['Cousin'], prel: ['Customer'] },
];
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ list: (k: string) => k === 'con' ? rows : [], S: { prof: {}, me: {} } }) }));

it('preserves in-person dates and counts known-since from the earliest meeting', () => {
  const known = C.con.f.find((f) => f.n === 'known')!.derive!;
  expect(known({ metOnline: '2026-11-01', met: '2026-11-10' })).toBe(known({ met: '2026-11-01' }));
  expect(known({ metOnline: '2026-11-10', met: '2026-11-01' })).toBe(known({ met: '2026-11-01' }));
  expect(known({})).toBe('—');
  expect(C.con.f.find((f) => f.n === 'met')!.l).toBe('First met in person date');
  expect(C.con.f.find((f) => f.n === 'metOnline')!.t).toBe('date');
});

it('shows online and in-person meetings separately in the journal and exports', async () => {
  const { FirstMet } = await import('@/components/pages/planner');
  const html = renderToStaticMarkup(h(FirstMet, { date: '2026-11-10' }));
  expect(html).toContain('First met online'); expect(html).toContain('Online Person');
  expect(html).toContain('First met in person'); expect(html).toContain('Existing Person');
  // their relation in brackets after the name
  expect(html).toContain('Online Person</b><span class="mu"> (Friend)</span>'); expect(html).toContain('Existing Person</b><span class="mu"> (Cousin, Customer)</span>');
  for (const output of [contactsToCSV([rows[0]]), contactsToVCard([rows[0]])]) {
    expect(output).toContain('First met online: 2026-11-10');
    expect(output).toContain('First met in person: 2026-11-12');
  }
});
