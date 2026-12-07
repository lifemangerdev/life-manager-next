// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const t = today();
const photos = [
  { id: 1, date: t, album: 'Family', caption: 'Lunch', th: 'data:,' },
  { id: 2, date: t, album: 'Family', caption: 'Tea', th: 'data:,' },
  { id: 3, date: '2026-01-05', album: 'Family', caption: 'Trip', th: 'data:,' },
];
const puts: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store, usePhotos: () => ({ photos, reload: async () => {} }), useFullSrc: () => '',
  shrinkImage: async (f: File) => { if (f.name === 'bad.heic') throw new Error('bad.heic is in a format this browser can’t open'); return { data: 'data:a', th: 'data:b' }; },
  fullPhoto: async (p: any) => p, photoDB: { put: async (x: any) => { puts.push(x); }, remove: async () => {} } }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));

it('🖼️ like Google / Apple Photos: grouped by day, whole photos in rows; ⬇️ Download; a photo that can’t be read doesn’t stop the rest', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Photos } = await import('@/components/pages/photos');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Photos)); });
  expect([...el.querySelectorAll('.jg-day h4')].map((x) => x.textContent)).toEqual(['Today · 2', expect.stringMatching(/5 Jan,? 2026 · 1/)]);
  expect((el.querySelector('.jgi') as HTMLElement).style.flexGrow).not.toBe('');
  await act(async () => { (el.querySelector('.jgi') as HTMLButtonElement).click(); });
  expect([...document.querySelectorAll('button')].some((b) => b.textContent === '⬇️ Download')).toBe(true);
  // upload: one good, one unreadable
  await act(async () => { ([...document.querySelectorAll('button')].find((b) => /Add photos/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const form = [...document.querySelectorAll('form')].find((f) => f.querySelector('input[type=file]')) as HTMLFormElement;
  Object.defineProperty(form.querySelector('input[type=file]'), 'files', { value: [new File(['x'], 'ok.jpg', { type: 'image/jpeg' }), new File(['x'], 'bad.heic', { type: 'image/heic' })], configurable: true });
  await act(async () => { form.requestSubmit(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  expect(puts.length).toBe(1);
  expect(document.body.textContent).toContain('1 added ✓ · 1 not added: bad.heic is in a format');
});

it('suggests existing albums in Add photos and accepts a new album name', async () => {
  const { Photos } = await import('@/components/pages/photos');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  store.S.albumList = ['Empty album'];
  const openAdd = async () => {
    const button = [...host.querySelectorAll('button')].find((entry) => /Add photos/.test(entry.textContent || ''))!;
    await act(async () => { button.click(); });
    return host.querySelector<HTMLFormElement>('form:has(input[name="album"])')!;
  };
  const setText = (input: HTMLInputElement, value: string) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  try {
    await act(async () => root.render(h(Photos)));
    const form = await openAdd();
    const album = form.querySelector<HTMLInputElement>('input[name="album"]')!;
    await act(async () => { album.focus(); });
    expect([...form.querySelectorAll('[role="option"]')].map((option) => option.textContent)).toEqual(['Empty album', 'Family']);
    await act(async () => { setText(album, 'fam'); });
    const family = form.querySelector('[role="option"]')!;
    expect(family.textContent).toBe('Family');
    await act(async () => { family.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); });
    expect(album.value).toBe('Family');
    await act(async () => {
      setText(form.querySelector<HTMLInputElement>('[name="url"]')!, 'https://example.test/photo.jpg');
      form.requestSubmit();
    });
    expect(puts.at(-1)).toMatchObject({ album: 'Family' });

    const next = await openAdd();
    await act(async () => {
      setText(next.querySelector<HTMLInputElement>('[name="album"]')!, 'Winter trip');
      setText(next.querySelector<HTMLInputElement>('[name="url"]')!, 'https://example.test/second.jpg');
      next.requestSubmit();
    });
    expect(puts.at(-1)).toMatchObject({ album: 'Winter trip' });
  } finally {
    delete store.S.albumList;
    await act(async () => root.unmount());
    host.remove();
  }
});
