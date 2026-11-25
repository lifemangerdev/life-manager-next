// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala Kitchen', status: 'Active' }],
  ven: [],
  con: [{ id: 12, name: 'Ms Customer', side: 'Professional', biz: ['7'], bizRel: ['Customer'], phone: '9876543210', desig: 'Owner', notes: 'Orders every Friday' }],
};
const patches: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch: (k: string, id: any, ch: any) => { patches.push([k, id, ch]); Object.assign(data[k].find((x) => x.id === id), ch); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('👤 clicking a contact opens its page: details, notes, and 💬 comments you can add', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { CustomersView } = await import('@/components/WorkPage');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(CustomersView, { bizKey: '7' })); });
  await act(async () => { ([...el.querySelectorAll('[aria-label="Customer kind"] [role=tab]')][1] as HTMLButtonElement).click(); });
  // gallery card, or the table's 📄 name button
  const card = el.querySelector('.ccard.open, .line.open') as HTMLElement | null;
  await act(async () => { (card || (el.querySelector('.name-open') as HTMLElement)).click(); });
  const page = document.querySelector('.con-page') as HTMLElement;
  expect(page).toBeTruthy();
  expect(page.textContent).toContain('9876543210');
  expect(page.textContent).toContain('Orders every Friday');
  const sec = page.querySelector('.con-comments')!;
  expect(sec.textContent).toContain('Comments (0)');
  const box = sec.querySelector('textarea[aria-label="New comment"]') as HTMLTextAreaElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, 'Wants a bulk discount'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { (sec.querySelector('form') as HTMLFormElement).requestSubmit(); });
  expect(patches.at(-1)[2].comments.map((c: any) => c.text)).toEqual(['Wants a bulk discount']);
});
