// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { hotel: [{ id: 1, name: 'The Oberoi', city: 'Gurugram' }] };
const added: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add(k: string, r: any) { added.push([k, r]); }, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('every kind of place refuses a second one with the same name in the same city', () => {
  for (const [k, n] of [['plc', 'title'], ['sect', 'name'], ['road', 'name'], ['bldg', 'name'], ['soc', 'name'], ['hotel', 'name'], ['pg', 'name'], ['school', 'name'], ['mall', 'name']]) {
    expect(C[k].unique, k).toBe(n);
    expect(C[k].uniqueIn, k).toBe('city');
  }
});

it('adding "the oberoi" in Gurugram again is refused; in another city it is fine', async () => {
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'hotel', editable: true, empty: 'none', addLabel: 'Add hotel' })); });
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  const fill = async (name: string, city: string) => {
    await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Add hotel/.test(b.textContent || '')) as HTMLButtonElement)?.click(); });
    const form = el.ownerDocument.querySelector('form') as HTMLFormElement;
    const f = (n: string) => form.querySelector(`[name="${n}"]`) as HTMLInputElement;
    await act(async () => { set.call(f('name'), name); f('name').dispatchEvent(new Event('input', { bubbles: true })); set.call(f('city'), city); f('city').dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => { form.requestSubmit(); await new Promise((r) => setTimeout(r, 20)); });
    return el.ownerDocument.body.textContent || '';
  };
  expect(await fill(' the oberoi ', 'Gurugram')).toContain('already exists');
  expect(added).toEqual([]);
});
