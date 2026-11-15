// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  ven: [{ id: 9, name: 'WeWork', bldg: 3 }],
  cowork: [{ id: 1, name: 'WeWork Cyber Hub', brand: '9', city: 'Gurugram' }, { id: 2, name: 'Awfis', brand: '7' }],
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
});
