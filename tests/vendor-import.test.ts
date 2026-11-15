// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { matchField } from '@/lib/importRows';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  biz: [{ id: 'b1', name: 'Wayvane' }, { id: 'b2', name: 'Owala’s Kitchen' }],
  ven: [{ id: 9, name: 'Metro', share: 'Work', biz: ['b1'] }],
};
const added: any[] = [], patches: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch: (k: string, id: any, ch: any) => patches.push([k, id, ch]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📥 vendors import from pasted cells (e.g. a Notion table): name + logo link, for the businesses ticked', async () => {
  expect(matchField('ven', 'Logo')).toBe('logo');
  for (const h of ['Photo', 'Image', 'Files & media', 'Cover']) expect(matchField('ven', h), h).toBe('logo');
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('blocked'); }));
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { PlacesImport } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(PlacesImport, { k: 'ven', label: 'vendors', bizPick: ['b1'], askAll: ['bnature'] })); });
  await act(async () => { (el.querySelector('.imp-btn') as HTMLButtonElement).click(); });
  const ta = document.querySelector('.imp textarea') as HTMLTextAreaElement;
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(ta, 'Name\tFiles & media\nPaper Boat\thttps://cdn.example.com/pb.png\nMetro\thttps://cdn.example.com/metro.png');
  await act(async () => { ta.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { ([...document.querySelectorAll('.imp button')].find((b) => /Next/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  // tick Owala's Kitchen too
  const owala = [...document.querySelectorAll('.imp-biz label')].find((l) => /Owala/.test(l.textContent || ''))!.querySelector('input') as HTMLInputElement;
  await act(async () => { owala.click(); });
  const bn = document.querySelector('.imp-all input') as HTMLInputElement;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(bn, 'Manufacturer');
  await act(async () => { bn.dispatchEvent(new Event('input', { bubbles: true })); });
  const go = [...document.querySelectorAll('.imp button')].find((b) => /^Add 1/.test(b.textContent || '')) as HTMLButtonElement;
  expect(go.textContent).toContain('update 1');
  await act(async () => { go.click(); await new Promise((r) => setTimeout(r, 0)); });
  expect(added[0]).toEqual(['ven', expect.objectContaining({ name: 'Paper Boat', bnature: 'Manufacturer', share: 'Work', biz: ['b1', 'b2'], logo: expect.objectContaining({ type: 'link', url: 'https://cdn.example.com/pb.png' }) })]);
  expect(patches.find(([k, id]) => k === 'ven' && id === 9)?.[2]).toEqual(expect.objectContaining({ biz: ['b1', 'b2'], bnature: 'Manufacturer', logo: expect.objectContaining({ url: 'https://cdn.example.com/metro.png' }) }));
  vi.unstubAllGlobals();
});
