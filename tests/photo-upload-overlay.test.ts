// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let release = () => {};
const gate = new Promise<void>((resolve) => { release = resolve; });
const puts: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store, usePhotos: () => ({ photos: [], reload: async () => {} }), useFullSrc: () => '',
  shrinkImage: async () => ({ data: 'data:a', th: 'data:b' }), fullPhoto: async (p: any) => p,
  photoDB: { put: async (x: any) => { puts.push(x); await gate; }, remove: async () => {}, all: async () => [] } }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));

it('freezes the whole screen while a photo uploads, then closes the add window', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Photos } = await import('@/components/pages/photos');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Photos)));
    const add = [...host.querySelectorAll('button')].find((b) => /Add photos/.test(b.textContent || '')) as HTMLButtonElement;
    await act(async () => add.click());
    const form = [...document.querySelectorAll('form')].find((f) => f.querySelector('input[type=file]')) as HTMLFormElement;
    Object.defineProperty(form.querySelector('input[type=file]')!, 'files', { value: [new File(['x'], 'one.jpg', { type: 'image/jpeg' })], configurable: true });
    await act(async () => { form.requestSubmit(); });

    // the upload is still in flight: nothing behind the overlay can be used or dismissed
    expect(document.querySelector('.upload-lock')?.textContent).toContain('Uploading…');
    expect(document.querySelectorAll('form:has(input[type=file])').length).toBe(1);
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(document.body.textContent).not.toContain('Exit without saving?');

    await act(async () => { release(); });
    expect(document.querySelector('.upload-lock')).toBeNull();
    expect(document.querySelectorAll('form:has(input[type=file])').length).toBe(0);
    expect(puts).toHaveLength(1);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
