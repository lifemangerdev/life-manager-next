// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { schi: [{ id: 1, title: 'Morning routine', share: 'Personal', from: '07:00', to: '07:30', rec: 'Daily', cat: 'Health', sub: [{ t: 'Toothbrushing' }, { t: 'Bath' }] }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('removing a sub-activity asks first: Cancel keeps it, Delete removes it', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Crud, { k: 'schi', editable: true })); });
  await act(async () => { (el.querySelector('button[title="Edit"]') as HTMLElement).click(); });
  const subs = () => JSON.parse((el.querySelector('.chk-ed input[type=hidden]') as HTMLInputElement).value || '[]').map((x: any) => x.t);
  const dialog = () => document.querySelector('.chk-del [role="alertdialog"]');
  expect(subs()).toEqual(['Toothbrushing', 'Bath']);
  await act(async () => { (el.querySelector('.chk-ed [aria-label="Remove item"]') as HTMLElement).click(); });
  expect(dialog()?.textContent).toContain('Are you sure you want to delete “Toothbrushing”?');
  await act(async () => { ([...dialog()!.querySelectorAll('button')].find((b) => /Cancel/.test(b.textContent || '')) as HTMLElement).click(); });
  expect(dialog()).toBeNull();
  expect(subs()).toEqual(['Toothbrushing', 'Bath']);
  // the edit form is still open after cancelling
  expect(el.querySelector('.chk-ed')).toBeTruthy();
  await act(async () => { (el.querySelector('.chk-ed [aria-label="Remove item"]') as HTMLElement).click(); });
  await act(async () => { ([...dialog()!.querySelectorAll('button')].find((b) => b.textContent === 'Delete') as HTMLElement).click(); });
  expect(subs()).toEqual(['Bath']);
  await act(async () => { root.unmount(); });
});
