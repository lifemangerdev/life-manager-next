// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { cowork: [{ id: 1, name: 'WeWork Cyber Hub', brand: 'WeWork' }, { id: 2, name: 'Awfis Udyog Vihar', brand: 'Awfis' }, { id: 3, name: 'New place' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('✏️ bulk “Set a field” offers the values already used (e.g. a co-working space’s brand / operator)', async () => {
  const { BulkSet } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(BulkSet, { k: 'cowork', rows: [data.cowork[2]] })); });
  const pick = el.querySelector('select[aria-label="Field to set"]') as HTMLSelectElement;
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(pick, 'brand');
  await act(async () => { pick.dispatchEvent(new Event('change', { bubbles: true })); });
  const input = el.querySelector('input[aria-label="New Brand / operator"]') as HTMLInputElement;
  const dl = el.querySelector(`#${input.getAttribute('list')}`) as HTMLDataListElement;
  expect([...dl.options].map((o) => o.value)).toEqual(['Awfis', 'WeWork']);
});
