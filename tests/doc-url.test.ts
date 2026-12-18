// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const DOC_KEYS = ['cdoc', 'adh', 'pan', 'vid', 'bcert', 'dlc', 'psp', 'msh'];

it.each(DOC_KEYS)('%s has an optional online document link', (k) => {
  const field = C[k].f.find((f) => f.n === 'url');
  expect(field).toMatchObject({ n: 'url', l: 'Document link', ic: '🔗', opt: true, web: true });
});

const data: Record<string, any[]> = {
  cdoc: [{ id: 1, title: 'Home insurance', share: 'Personal', url: 'https://example.com/policy' }],
  adh: [],
  pan: [],
  vid: [],
  psp: [],
  dlc: [],
  bcert: [],
  msh: [],
};
const store: any = {
  S: { prof: {}, me: {} },
  list: (k: string) => data[k] || [],
  add: vi.fn(),
  del: vi.fn(),
  patch: vi.fn((k: string, id: number, changes: Record<string, any>) => Object.assign(data[k].find((r) => r.id === id) || {}, changes)),
  setKey: vi.fn(),
  replaceAll: vi.fn(),
  vault: 'off',
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('shows each document link on its card and lets it be edited', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { DocsSide } = await import('@/components/pages/docs');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(DocsSide, { side: 'life' })));
    await act(async () => el.querySelector<HTMLButtonElement>('[aria-label="Open My Documents"]')!.click());
    const card = el.querySelector('.doc-cardx')!;
    const link = card.querySelector<HTMLAnchorElement>('.doc-url a')!;
    expect(link.href).toBe('https://example.com/policy');
    expect(link.textContent).toContain('Open document link');
    expect(link.target).toBe('_blank');
    expect(card.querySelector('section[aria-label="Document file"]')?.textContent).toContain('Online link');

    await act(async () => card.querySelector<HTMLButtonElement>('.doc-acts button[aria-label^="Edit"]')!.click());
    const input = document.querySelector<HTMLInputElement>('.modal input[name="url"]')!;
    expect(input.value).toBe('https://example.com/policy');
    const form = input.closest('form')!;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      setValue.call(input, 'drive.google.com/file/new');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => form.requestSubmit());
    // bare domains are completed on save, like every other web link in the app
    expect(store.patch).toHaveBeenCalledWith('cdoc', 1, expect.objectContaining({ url: 'https://drive.google.com/file/new' }));
    expect(el.querySelector<HTMLAnchorElement>('.doc-url a')!.href).toBe('https://drive.google.com/file/new');
  } finally {
    await act(async () => root.unmount());
    el.remove();
  }
});
