// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { adh: [{ id: 1, no: '1234' }], psp: [{ id: 2, no: 'P1', updated: true }], msh: [{ id: 3, qual: '10th' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey(k: string, value: unknown) { store.S[k] = value; }, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🪪 Docs is one page divided into Government docs and Other docs', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { DocsSide } = await import('@/components/pages/docs');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(DocsSide, { side: 'life' })); });
  const boxes = [...el.querySelectorAll('.dgrp-box')];
  expect(boxes.map((b) => b.querySelector('h2')?.textContent)).toEqual(['🏛️ Government docs (2)', '📁 Other docs (1)']);
  expect(boxes[0].textContent).toContain('Passport'); expect(boxes[1].textContent).toContain('Marksheets');
  expect([...el.querySelectorAll('.dgrp-jump a')].length).toBe(2);
  // each document type is a card: saved or not yet; one opens as its page
  const aadhaar = el.querySelector('[aria-label="Open Aadhaar Card"]') as HTMLButtonElement;
  expect(aadhaar.textContent).toContain('1 saved');
  expect(aadhaar.textContent).toContain('1 to update');
  expect(el.querySelector('[aria-label="Open Passport"]')?.textContent).not.toContain('to update');
  expect((el.querySelector('[aria-label="Open Voter ID"]') as HTMLElement).textContent).toContain('Not added yet');
  await act(async () => { aadhaar.click(); });
  const previews = document.querySelector('.doc-cardx .doc-previews')!;
  expect(previews.textContent).toContain('No document');
  expect(previews.textContent).toContain('No front photo');
  expect(previews.textContent).toContain('No back photo');
  expect(document.querySelector('.doc-cardx .doc-tags')?.textContent).toContain('Needs update');
  const edit = el.querySelector<HTMLButtonElement>('.doc-acts button[aria-label^="Edit"]')!;
  await act(async () => edit.click());
  expect(document.querySelector<HTMLInputElement>('.modal input[name="updated"]')?.checked).toBe(false);
});

it('🏛️ government docs are separate for Personal and Work', async () => {
  data.cdoc = [{ id: 7, title: 'GST certificate', share: 'Work', gov: true }, { id: 8, title: 'Office rent agreement', share: 'Work' }, { id: 9, title: 'Home insurance', share: 'Personal' }];
  const { DocsSide } = await import('@/components/pages/docs');
  const render = async (side: string) => { const el = document.createElement('div'); document.body.append(el); await act(async () => { createRoot(el).render(h(DocsSide, { side } as any)); }); return [...el.querySelectorAll('.dgrp-box')]; };
  const work = await render('work');
  // 💼 work mode has no 🏛️ Government docs: the one ticked Government is in My Documents
  expect(work.map((b) => b.querySelector('h2')?.textContent)).toEqual(['💼 Business docs (0)', '📁 Other docs (2)']);
  expect(work.map((b) => b.textContent).join(' ')).not.toContain('Aadhaar');
  expect(work[1].textContent).toContain('My Documents✅ 2 saved');
  const life = await render('life');
  expect(life[0].textContent).toContain('Aadhaar'); expect(life[0].textContent).not.toContain('Business Government Docs');
  expect(life[1].textContent).toContain('My Documents✅ 1 saved');
});

it('shows the photo alongside the PDF on an opened document card', async () => {
  const { DocsSide } = await import('@/components/pages/docs');
  const { attDB } = await import('@/lib/store');
  const docscan = await import('@/lib/docscan');
  const docImage = { id: 'photo', url: 'https://example.com/document.jpg', type: 'image/jpeg' };
  const docPdf = { id: 'pdf', name: 'Policy.pdf', type: 'application/pdf' };
  const old = data.cdoc;
  data.cdoc = [{ id: 10, title: 'Policy', share: 'Personal', docImage, docPdf }];
  using get = vi.spyOn(attDB, 'get').mockResolvedValue({ ...docPdf, data: 'data:application/pdf;base64,AA==' });
  const page = { getViewport: () => ({ width: 100, height: 100 }), render: () => ({ promise: Promise.resolve() }) };
  const getDocument = () => ({ promise: Promise.resolve({ getPage: async () => page }), destroy: async () => {} });
  using pdfjs = vi.spyOn(docscan, 'pdfjs').mockResolvedValue({ getDocument } as unknown as Awaited<ReturnType<typeof docscan.pdfjs>>);
  using context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as CanvasRenderingContext2D);
  using dataUrl = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,AA==');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(DocsSide, { side: 'life' })));
    await act(async () => el.querySelector<HTMLButtonElement>('[aria-label="Open My Documents"]')!.click());
    const card = el.querySelector('.doc-cardx')!;
    expect(card.querySelector('img[alt="First page preview"]')?.getAttribute('src')).toBe('data:image/jpeg;base64,AA==');
    expect(card.querySelector('img[alt="Front photo"]')?.getAttribute('src')).toBe(docImage.url);
  } finally {
    await act(async () => root.unmount());
    el.remove();
    data.cdoc = old;
  }
});

it('renames and recolors a folder without changing the documents it contains', async () => {
  const { DocsSide } = await import('@/components/pages/docs');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(DocsSide, { side: 'life' })));
    await act(async () => el.querySelector<HTMLButtonElement>('[aria-label="Open Passport"]')!.click());
    const edit = Array.from(el.querySelectorAll('button')).find((button) => button.textContent?.includes('Edit folder'))!;
    await act(async () => edit.click());
    const form = document.querySelector<HTMLFormElement>('[role="dialog"] form:has(input[type="color"])')!;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      const name = form.querySelector<HTMLInputElement>('input:not([type="color"])')!;
      setValue.call(name, 'Travel IDs');
      name.dispatchEvent(new Event('input', { bubbles: true }));
      const color = form.querySelector<HTMLInputElement>('input[type="color"]')!;
      setValue.call(color, '#275dad');
      color.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => form.requestSubmit());
    expect(store.S.docFolderStyles).toEqual({ psp: { name: 'Travel IDs', color: '#275dad' } });
    const folder = el.querySelector<HTMLButtonElement>('[aria-label="Open Travel IDs"]')!;
    expect(folder.style.borderColor).toBe('rgb(39, 93, 173)');
    expect(el.querySelector('.doc-cardx .doc-name')?.textContent).toContain('Passport');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    delete store.S.docFolderStyles;
  }
});
