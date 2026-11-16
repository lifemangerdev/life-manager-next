// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  ven: [{ id: 9, name: 'WeWork', bldg: 3 }],
  cowork: [{ id: 1, name: 'WeWork Cyber Hub', brand: '9', city: 'Gurugram', sect: 5, opStat: 'Operational › Seats available', phone: '98765 43210', phoneWho: 'Ramesh', web: 'https://wework.co.in' }, { id: 2, name: 'Awfis', brand: '7' }],
  sect: [{ id: 5, name: 'DLF Phase 2' }],
  mall: [{ id: 8, name: 'Ambience Mall', shops: ['9'], city: 'Gurugram' }],
  bldg: [{ id: 3, name: 'Tower B', orgs: [] }, { id: 4, name: 'Galaxy Park', dev: '9' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📍 an organization’s page shows its places: co-working it runs, what it built, where its office is', async () => {
  const { Ledger } = await import('@/components/pages/people');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Ledger, { contact: { id: 9, name: 'WeWork' }, vendor: true, onClose() {} })); });
  const t = el.querySelector('.ven-places')!.textContent || '';
  expect(t).toContain('Co-working spaces it runs (1)');
  expect(t).toContain('WeWork Cyber Hub');
  expect(t).not.toContain('Awfis');
  expect(t).toContain('Galaxy Park');
  expect(t).toContain('Office in (1)');
  expect(t).toContain('Tower B');
  // 📋 each as a proper table: name, locality, city, status, contact, website
  const cw = [...el.querySelectorAll('.ven-places-grp')].find((g) => /Co-working/.test(g.textContent || ''))!;
  expect([...cw.querySelectorAll('th')].map((x) => x.textContent)).toEqual(['Name', 'Locality', 'City', 'Status', 'Contact', 'Website']);
  expect([...cw.querySelectorAll('tbody td')].map((x) => x.textContent)).toEqual(['💻WeWork Cyber Hub', 'DLF Phase 2', 'Gurugram', 'Operational › Seats available', '98765 43210 · Ramesh', expect.stringContaining('wework.co.in')]);
  // 🛍️ and other links: malls it has a shop in
  expect(t).toContain('Malls it has a shop in (1)');
  expect(t).toContain('Ambience Mall');
});
