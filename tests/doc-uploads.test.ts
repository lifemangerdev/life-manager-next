// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { ASK_FIRST, C } from '@/lib/config';
import { FilePick, readFileField } from '@/components/Crud';
import { attDB } from '@/lib/store';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it.each(['adh', 'pan', 'vid', 'bcert', 'dlc', 'psp', 'msh', 'cdoc'])('%s asks separately for an image and PDF while retaining existing attachments', (k) => {
  expect(C[k].f.find((f) => f.n === 'docImage')?.fileKind).toBe('image');
  expect(C[k].f.find((f) => f.n === 'docPdf')?.fileKind).toBe('pdf');
  expect(ASK_FIRST[k]).toEqual(expect.arrayContaining(['docImage', 'docPdf']));
  expect(C[k].f.find((f) => f.n === 'att')?.t).toBe('file');
});

it('rejects a PDF in the photo slot and a photo in the PDF slot', async () => {
  const photo = C.pan.f.find((f) => f.n === 'docImage')!;
  const pdf = C.pan.f.find((f) => f.n === 'docPdf')!;
  const fd = new FormData();
  fd.set('docImage', new File(['pdf'], 'pan.pdf', { type: 'application/pdf' }));
  fd.set('docPdf', new File(['image'], 'pan.jpg', { type: 'image/jpeg' }));
  expect(await readFileField(photo, fd, null, 'pan-1-docImage')).toHaveProperty('err');
  expect(await readFileField(pdf, fd, null, 'pan-1-docPdf')).toHaveProperty('err');
});

it('saves the PDF separately and preserves the existing attachment when unchanged', async () => {
  const put = vi.spyOn(attDB, 'put').mockResolvedValue(undefined);
  const pdf = C.pan.f.find((f) => f.n === 'docPdf')!;
  const fd = new FormData();
  fd.set('docPdf', new File(['%PDF-test'], 'pan.pdf', { type: 'application/pdf' }));
  expect(await readFileField(pdf, fd, null, 'pan-1-docPdf')).toEqual({ v: { id: 'pan-1-docPdf', name: 'pan.pdf', type: 'application/pdf' } });
  expect(put).toHaveBeenCalledWith(expect.objectContaining({ id: 'pan-1-docPdf', data: expect.stringContaining('data:application/pdf') }));
  const old = { id: 'pan-1-att', name: 'old.jpg', type: 'image/jpeg' };
  expect(await readFileField(C.pan.f.find((f) => f.n === 'att')!, new FormData(), old, old.id)).toEqual({ v: old });
  put.mockRestore();
});

it('previews a selected PDF before saving and provides a download link', async () => {
  URL.createObjectURL = vi.fn(() => 'blob:pan-pdf');
  URL.revokeObjectURL = vi.fn();
  const el = document.createElement('div');
  const root = createRoot(el);
  await act(async () => root.render(h(FilePick, { f: C.pan.f.find((f) => f.n === 'docPdf')! })));
  const input = el.querySelector('input[type=file]') as HTMLInputElement;
  expect(input.accept).toBe('application/pdf');
  Object.defineProperty(input, 'files', { value: [new File(['%PDF'], 'pan.pdf', { type: 'application/pdf' })] });
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
  expect(el.querySelector('iframe')?.getAttribute('src')).toBe('blob:pan-pdf');
  expect(el.querySelector('a[download]')?.getAttribute('download')).toBe('pan.pdf');
  await act(async () => root.unmount());
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:pan-pdf');
});

it('copies a document photo into its own budget cover attachment', async () => {
  const { docBudgetCover } = await import('@/components/pages/docs');
  const image = { id: 'cdoc-3-docImage', name: 'policy.jpg', type: 'image/jpeg' };
  const data = 'data:image/jpeg;base64,AA==';
  using get = vi.spyOn(attDB, 'get').mockResolvedValue({ ...image, data });
  using put = vi.spyOn(attDB, 'put').mockResolvedValue(undefined);
  const cover = await docBudgetCover({ docImage: image, docPdf: { id: 'pdf' } }, 'budget-cover');
  expect(cover).toEqual({ ...image, id: 'budget-cover' });
  expect(get).toHaveBeenCalledExactlyOnceWith(image.id);
  expect(put).toHaveBeenCalledExactlyOnceWith({ ...cover, data });
});

it('uses the first PDF page as an image when the document has no photo', async () => {
  const docscan = await import('@/lib/docscan');
  const { docBudgetCover } = await import('@/components/pages/docs');
  const pdf = { id: 'cdoc-3-docPdf', name: 'policy.pdf', type: 'application/pdf' };
  using get = vi.spyOn(attDB, 'get').mockResolvedValue({ ...pdf, data: 'data:application/pdf;base64,AA==' });
  using put = vi.spyOn(attDB, 'put').mockResolvedValue(undefined);
  const render = vi.fn(() => ({ promise: Promise.resolve() }));
  const getPage = vi.fn(async () => ({ getViewport: () => ({ width: 1200, height: 1600 }), render }));
  const destroy = vi.fn(async () => {});
  const getDocument = vi.fn(() => ({ promise: Promise.resolve({ getPage }), destroy }));
  using pdfjs = vi.spyOn(docscan, 'pdfjs').mockResolvedValue({ getDocument } as unknown as Awaited<ReturnType<typeof docscan.pdfjs>>);
  using context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as CanvasRenderingContext2D);
  using dataUrl = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,AA==');
  const cover = await docBudgetCover({ docPdf: pdf }, 'budget-cover');
  expect(cover).toEqual({ id: 'budget-cover', name: 'policy preview.jpg', type: 'image/jpeg' });
  expect(getPage).toHaveBeenCalledExactlyOnceWith(1);
  expect(render).toHaveBeenCalledTimes(1);
  expect(put).toHaveBeenCalledExactlyOnceWith({ ...cover, data: 'data:image/jpeg;base64,AA==' });
  expect(destroy).toHaveBeenCalledTimes(1);
});
