// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { con: [{ id: 1, name: 'Asha', grateful: 'Taught me to code' }, { id: 2, name: 'Ravi' }] };
const patch = vi.fn((k: string, id: number, c: any) => { rows.con = rows.con.map((r) => (r.id === id ? { ...r, ...c } : r)); });
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], patch };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('shows what was said with edit and delete, and no empty boxes', async () => {
  const { GratefulContacts } = await import('@/components/pages/people');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  const draw = async () => { await act(async () => { root.render(h(GratefulContacts)); }); };
  await draw();
  expect(el.querySelector('textarea')).toBeNull();
  expect(el.textContent).toContain('Taught me to code');
  await act(async () => { (el.querySelector('[title="Edit"]') as HTMLElement).click(); });
  const box = el.querySelector('textarea') as HTMLTextAreaElement;
  expect(box.value).toBe('Taught me to code');
  box.value = 'Taught me everything';
  await act(async () => { el.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  expect(patch.mock.calls[0][2].grateful).toBe('Taught me everything');
  await draw();
  expect(el.querySelector('textarea')).toBeNull();
  // cancel leaves it as it was
  await act(async () => { (el.querySelector('[title="Edit"]') as HTMLElement).click(); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === 'Cancel') as HTMLElement).click(); });
  expect(patch).toHaveBeenCalledTimes(1);
  // delete asks, and only clears the note: the contact stays
  await act(async () => { (el.querySelector('[title="Delete"]') as HTMLElement).click(); });
  expect(patch).toHaveBeenCalledTimes(1);
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === 'Yes') as HTMLElement).click(); });
  expect(rows.con.find((c) => c.id === 1)).toMatchObject({ name: 'Asha', grateful: '' });
  await draw();
  expect(el.textContent).not.toContain('Taught me');
  await act(async () => { root.unmount(); });
});
