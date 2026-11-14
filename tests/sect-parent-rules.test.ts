// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { sect: [{ id: 1, name: 'DLF Phase 3', city: 'Gurugram' }, { id: 2, name: 'S Block', city: 'Gurugram', parent: '1' }, { id: 3, name: 'Sector 24', city: 'Gurugram' }] };
const patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch(k: string, id: any, c: any) { patches.push([k, id, c]); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

async function openEdit(id: number) {
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'sect', editable: true, empty: 'none', parentField: 'parent', controller: (a: any) => { api = a; } })); });
  await act(async () => { api.edit(data.sect.find((r) => r.id === id)); });
  const doc = el.ownerDocument;
  const form = [...doc.querySelectorAll('form')].at(-1) as HTMLFormElement;
  return { doc, form };
}
const options = async (doc: Document, form: HTMLFormElement) => {
  const box = form.querySelector('[data-f="parent"] input[role="combobox"]') as HTMLInputElement;
  await act(async () => { box.focus(); box.dispatchEvent(new Event('focus')); box.click(); });
  return [...form.querySelectorAll('[data-f="parent"] [role="option"]')].map((o) => o.textContent);
};

it('↳ Sub-locality of never offers the sector itself', async () => {
  const { doc, form } = await openEdit(3);
  const opts = await options(doc, form);
  expect(opts.some((t) => /Sector 24/.test(t || ''))).toBe(false);
  expect(opts.some((t) => /DLF Phase 3/.test(t || ''))).toBe(true);
});

it('a sector can’t be put inside its own sub-locality (a loop), and Clear empties the pick', async () => {
  const { doc, form } = await openEdit(1);
  // pick S Block (already inside DLF Phase 3) as DLF Phase 3's parent
  const hidden = form.querySelector('input[type="hidden"][name="parent"]') as HTMLInputElement;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => { set.call(hidden, '2'); hidden.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { form.requestSubmit(); await new Promise((r) => setTimeout(r, 20)); });
  expect(doc.body.textContent).toContain('already inside this one');
  expect(patches).toEqual([]);
  // ✕ Clear
  const clear = form.querySelector('.pick-clear') as HTMLButtonElement;
  expect(clear).not.toBeNull();
  await act(async () => { clear.click(); });
  expect(hidden.value).toBe('');
});
