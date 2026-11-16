// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { con: [{ id: 5, name: 'Asha', comments: [{ id: 'c1', at: '2026-11-01T10:00:00Z', text: 'Likes filter coffee' }] }] };
const patches: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch: (k: string, id: any, ch: any) => { patches.push([k, id, ch]); const r = data[k].find((x) => x.id === id); Object.assign(r, ch); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('💬 each contact’s page has Comments: dated, newest first, added there', async () => {
  const { Ledger } = await import('@/components/pages/people');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Ledger, { contact: data.con[0], onClose() {} })); });
  const sec = el.querySelector('.con-comments')!;
  expect(sec.textContent).toContain('Comments (1)');
  expect(sec.textContent).toContain('Likes filter coffee');
  const box = sec.querySelector('textarea[aria-label="New comment"]') as HTMLTextAreaElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, 'Birthday in March'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { (sec.querySelector('form') as HTMLFormElement).requestSubmit(); });
  expect(patches.at(-1)[0]).toBe('con');
  expect(patches.at(-1)[2].comments.map((c: any) => c.text)).toEqual(['Birthday in March', 'Likes filter coffee']);
});
