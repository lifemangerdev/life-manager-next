// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  adh: [{ id: 1, no: '1234' }],
  cdoc: [
    { id: 2, title: 'GST Certificate', dtype: 'GST Certificate', share: 'Work' },
    { id: 3, title: 'Office lease', dtype: 'Rent / Lease Agreement', share: 'Work' },
    { id: 4, title: 'Home insurance', share: 'Personal' },
    { id: 5, title: 'Company cheque', dtype: 'Cancelled Cheque', share: 'Work' },
    { id: 6, title: 'Personal cheque', dtype: 'Cancelled Cheque', share: 'Personal' },
    { id: 7, title: 'Home lease', dtype: 'Rent / Lease Agreement', share: 'Personal' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('💼 Work docs: a section each for GST certificate, NOC, rent / lease agreement, electricity bill, Wi-Fi bill company registration, trademark and pitch deck', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { DocsSide } = await import('@/components/pages/docs');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(DocsSide, { side: 'work' })); });
  const card = (t: string) => el.querySelector(`[aria-label="Open ${t}"]`) as HTMLElement;
  for (const t of ['GST Certificate', 'NOC', 'Rent / Lease Agreement', 'Electricity Bill', 'Wi-Fi Bill', 'Company Registration Doc', 'Trademark Doc', 'Pitch Deck', 'Proforma Invoice', 'One-page Brochure']) expect(card(t), t).toBeTruthy();
  expect(card('GST Certificate').textContent).toContain('1 saved');
  expect(card('Rent / Lease Agreement').textContent).toContain('1 saved');
  expect(card('NOC').textContent).toContain('Not added yet');
  expect(card('Cancelled Cheque').textContent).toContain('1 saved');
  // they're not counted again in My Documents, and 👤 Personal doesn't show them
  expect(card('My Documents').textContent).toContain('Not added yet');
  await act(async () => { root.render(h(DocsSide, { side: 'life', key: 'l' })); });
  expect(card('GST Certificate')).toBeNull();
  expect(card('Rent / Lease Agreement').closest('section')?.getAttribute('aria-label')).toBe('Other docs');
  expect(card('Rent / Lease Agreement').textContent).toContain('1 saved');
  expect(card('Cancelled Cheque').textContent).toContain('1 saved');
  await act(async () => card('Cancelled Cheque').click());
  expect(el.querySelector('.doc-cardx .doc-name')?.textContent).toBe('Personal cheque');
  expect(el.textContent).not.toContain('Company cheque');
  expect(card('My Documents').textContent).toContain('1 saved');
});
