// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const added: any[] = [];
const store: any = { S: {}, list: () => [], add: (k: string, r: any) => added.push([k, r]), patch() {}, setKey() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('opens Time Logger capture with T globally and keeps the shortcut out of text entry', async () => {
  const { QuickCapture } = await import('@/components/QuickCapture');
  added.length = 0;
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  try {
    await act(async () => { root.render(h(QuickCapture, { go() {} })); });
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 't', bubbles: true, cancelable: true })); });
    const box = el.querySelector<HTMLInputElement>('.qc input')!;
    expect(box).toBe(document.activeElement);
    expect(el.querySelector('[aria-label="Quick capture"]')).toBeTruthy();
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      setValue.call(box, 'workout 30 min');
      box.dispatchEvent(new Event('input', { bubbles: true }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 't', bubbles: true, cancelable: true }));
    });
    expect(box.value).toBe('workout 30 min');
    await act(async () => { (el.querySelector('form') as HTMLFormElement).requestSubmit(); });
    expect(added[0][0]).toBe('tt');
  } finally {
    await act(async () => root.unmount());
    el.remove();
  }
});

it('opens over a sheet you are writing in, and Esc takes you back to it with the sheet still open', async () => {
  const { QuickCapture } = await import('@/components/QuickCapture');
  const sheetEsc = vi.fn();
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') sheetEsc(); });
  const ed = document.createElement('div'); ed.contentEditable = 'true'; ed.tabIndex = 0; ed.textContent = 'notes'; document.body.append(ed); ed.focus();
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(QuickCapture, { go() {} })); });
  await act(async () => { (el.querySelector('.qc-fab') as HTMLElement).click(); });
  expect(el.querySelector('.qc input')).toBe(document.activeElement);
  await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
  expect(el.querySelector('.qc')).toBeNull();
  expect(sheetEsc).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(ed);
});

it('closes once saved, says where it went, and goes back to what you were writing', async () => {
  const { QuickCapture } = await import('@/components/QuickCapture');
  const ed = document.createElement('div'); ed.contentEditable = 'true'; ed.tabIndex = 0; document.body.append(ed); ed.focus();
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(QuickCapture, { go() {} })); });
  await act(async () => { (el.querySelector('.qc-fab') as HTMLElement).click(); });
  const box = el.querySelector('.qc input') as HTMLInputElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'idea: a thing'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { (el.querySelector('form') as HTMLFormElement).requestSubmit(); });
  expect(added[added.length - 1][0]).toBe('idea');
  expect(el.querySelector('.qc')).toBeNull();
  expect(el.querySelector('.paste-toast')?.textContent).toContain('Saved to Ideas');
  expect(document.activeElement).toBe(ed);
});

it('shows what is already saved and looks alike', async () => {
  const { QuickCapture } = await import('@/components/QuickCapture');
  store.list = (k: string) => (k === 'idea' ? [{ id: 1, title: 'Build a habit app' }, { id: 2, title: 'Learn guitar' }] : []);
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(QuickCapture, { go() {} })); });
  await act(async () => { (el.querySelector('.qc-fab') as HTMLElement).click(); });
  const box = el.querySelector('.qc input') as HTMLInputElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'idea: habit app'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  expect(el.querySelector('.qc-alike')?.textContent).toContain('Build a habit app');
  expect(el.querySelector('.qc-alike')?.textContent).not.toContain('guitar');
  store.list = () => [];
});

it('adds a vendor, once', async () => {
  const { QuickCapture } = await import('@/components/QuickCapture');
  store.list = (k: string) => (k === 'ven' ? [{ id: 1, name: 'Amul' }] : []);
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(QuickCapture, { go() {} })); });
  await act(async () => { (el.querySelector('.qc-fab') as HTMLElement).click(); });
  const box = el.querySelector('.qc input') as HTMLInputElement;
  const type = (v: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, v); box.dispatchEvent(new Event('input', { bubbles: true })); });
  await type('vendor: amul');
  expect(el.querySelector('.qc-err')?.textContent).toContain('already in Vendors');
  await type('vendor: Canva');
  await act(async () => { (el.querySelector('form') as HTMLFormElement).requestSubmit(); });
  expect(added[added.length - 1]).toMatchObject(['ven', { name: 'Canva', share: 'Personal' }]);
  store.list = () => [];
});
