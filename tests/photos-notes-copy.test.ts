// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const photos = [
  { id: 1, date: '2026-01-01', album: 'Family', caption: 'Diwali', notes: 'At Nani’s house', th: 'data:image/png;base64,AAAA' },
  { id: 2, date: '2026-02-01', album: 'Family', caption: 'Holi', th: 'data:image/png;base64,AAAA' },
];
const put = vi.fn(async () => {});
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store, usePhotos: () => ({ photos, reload: async () => {} }), useFullSrc: () => '', fullPhoto: async (p: any) => p, photoDB: { put, remove: async () => {} } }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('🗒️ each photo can have notes: shown on it, searched, and edited', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Photos } = await import('@/components/pages/photos');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Photos)); });
  const search = el.querySelector('input[aria-label="Search photos"]') as HTMLInputElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, 'nani'); search.dispatchEvent(new Event('input', { bubbles: true })); });
  expect([...el.querySelectorAll('button.th span.jg-cap')].map((x) => x.textContent)).toEqual(['Diwali']);
  await act(async () => { (el.querySelector('button.th') as HTMLButtonElement).click(); });
  expect(el.querySelector('.lbp .pnotes')?.textContent).toContain('At Nani’s house');
  await act(async () => { ([...el.querySelectorAll('.lbp button')].find((b) => /Edit details/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const form = el.querySelector('form.pedit') as HTMLFormElement;
  (form.elements.namedItem('notes') as HTMLTextAreaElement).value = 'At Nani’s house, Lucknow';
  await act(async () => { form.requestSubmit(); });
  expect(put).toHaveBeenCalledWith(expect.objectContaining({ id: 1, notes: 'At Nani’s house, Lucknow' }));
});

it('📋 a photo tile has a Copy photo button (shown on hover) that copies the picture', async () => {
  const write = vi.fn(async () => {});
  Object.defineProperty(navigator, 'clipboard', { value: { write, writeText: vi.fn(async () => {}) }, configurable: true });
  (globalThis as any).ClipboardItem = class { constructor(public items: any) {} };
  // the image draws at once in this test
  const RealImage = window.Image;
  (window as any).Image = class { onload: any; onerror: any; naturalWidth = 2; naturalHeight = 2; crossOrigin = ''; set src(_v: string) { setTimeout(() => this.onload(), 0); } };
  HTMLCanvasElement.prototype.getContext = (() => ({ drawImage() {} })) as any;
  HTMLCanvasElement.prototype.toBlob = function (cb: any) { cb(new Blob(['x'], { type: 'image/png' })); };
  const { Photos } = await import('@/components/pages/photos');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Photos)); });
  const btn = el.querySelector('button.th .pcopy') as HTMLElement;
  expect(btn.getAttribute('aria-label')).toBe('Copy photo');
  await act(async () => { btn.click(); await new Promise((r) => setTimeout(r, 10)); });
  expect(write).toHaveBeenCalledTimes(1);
  // the picture and its caption, together
  const item = (write.mock.calls[0] as any)[0][0].items;
  expect(Object.keys(item)).toEqual(['image/png', 'text/plain']);
  expect(await (item['text/plain'] as Blob).text()).toBe('Holi'); // the first tile: the newest
  // copying doesn't open the photo
  expect(el.querySelector('.lbp')).toBeNull();
  expect(btn.textContent).toBe('✓');
  (window as any).Image = RealImage;
});

it('← → move between photos when one is open (not while typing), and ‹ › buttons do too', async () => {
  const { Photos } = await import('@/components/pages/photos');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Photos)); });
  const tiles = [...el.querySelectorAll('button.th')] as HTMLButtonElement[];
  const first = tiles[0].querySelector('.jg-cap')!.textContent, second = tiles[1].querySelector('.jg-cap')!.textContent;
  await act(async () => { tiles[0].click(); });
  const shown = () => el.querySelector('.lbp img')?.getAttribute('alt');
  expect(shown()).toBe(first);
  await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })); });
  expect(shown()).toBe(second);
  // the last one: → stays
  await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' })); });
  expect(shown()).toBe(second);
  await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' })); });
  expect(shown()).toBe(first);
  await act(async () => { (el.querySelector('.lb-nav.next') as HTMLButtonElement).click(); });
  expect(shown()).toBe(second);
  expect(el.querySelector('.lb-nav.next')).toBeNull();
});
