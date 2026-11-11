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
