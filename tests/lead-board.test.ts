// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  ven: [
    { id: 1, name: 'Ram Rami Ji', share: 'Work', lstat: 'Not contacted', phone: '9138603497', bnature: ['Tiffin service'], created: '2026-11-23T10:24:00Z' },
    { id: 2, name: 'Pankaj Dewan', share: 'Work', lstat: 'Interested lead › Hot lead', phone: '9810317007' },
    { id: 3, name: 'Tushar Rana', share: 'Work', lstat: 'Interested lead › Warm lead' },
    { id: 4, name: 'Shruti', share: 'Work', isLead: true },
    { id: 5, name: 'A customer', share: 'Work', lstat: 'Customer' },
  ],
  sect: [],
};
const patch = vi.fn((k: string, id: any, ch: any) => Object.assign(data[k].find((x) => x.id === id), ch));
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch, setKey() {}, vault: 'off' }) }));

it('📋 Leads › Board: a column per lead status with its count; tick, open, and drag a card to another status', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { LeadsView } = await import('@/components/WorkPage');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(LeadsView)); });
  await act(async () => { ([...el.querySelectorAll('[aria-label="View"] button')].find((b) => b.textContent?.includes('Board')) as HTMLButtonElement).click(); });
  const cols = [...el.querySelectorAll('.lead-col')];
  expect(cols.map((c) => c.getAttribute('aria-label'))).toEqual(['Not contacted (1)', 'Not reachable (0)', 'Interested (1)', 'Hot lead (1)', 'Warm lead (1)', 'Cold lead (0)', 'Not interested (0)']);
  const card = (n: string) => [...el.querySelectorAll('.lead-card')].find((c) => c.textContent?.includes(n)) as HTMLElement;
  expect(card('Ram Rami Ji').textContent).toContain('Tiffin service');
  expect(card('Ram Rami Ji').textContent).toContain('9138603497');
  expect(el.textContent).not.toContain('A customer');
  // tick
  await act(async () => { (card('Shruti').querySelector('input') as HTMLInputElement).click(); });
  expect(card('Shruti').classList.contains('picked')).toBe(true);
  // drag Ram Rami Ji to Hot lead
  const dt = { data: '', setData(_t: string, v: string) { this.data = v; }, getData() { return this.data; }, effectAllowed: '' };
  const fire = (node: Element, type: string) => { const e = new Event(type, { bubbles: true, cancelable: true }) as any; e.dataTransfer = dt; node.dispatchEvent(e); };
  await act(async () => { fire(card('Ram Rami Ji'), 'dragstart'); fire(cols[3], 'dragover'); fire(cols[3], 'drop'); });
  expect(patch).toHaveBeenCalledWith('ven', 1, expect.objectContaining({ lstat: 'Interested lead › Hot lead' }));
  // open to edit
  await act(async () => { (card('Pankaj Dewan').querySelector('.lead-open') as HTMLButtonElement).click(); });
  expect((document.querySelector('form input[name="name"]') as HTMLInputElement)?.value).toBe('Pankaj Dewan');
});
