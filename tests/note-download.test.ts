// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const mocks = vi.hoisted(() => {
  const toCanvas = vi.fn(async (_el: HTMLElement) => ({ toDataURL: () => 'data:image/jpeg;base64,', width: 1588, height: 3000 }));
  const addImage = vi.fn(), addPage = vi.fn(), pdfSave = vi.fn();
  return { toCanvas, addImage, addPage, pdfSave };
});
vi.mock('html-to-image', () => ({ toCanvas: mocks.toCanvas }));
vi.mock('jspdf', () => ({
  jsPDF: class {
    internal = { pageSize: { getWidth: () => 595.28, getHeight: () => 841.89 } };
    addImage = mocks.addImage;
    addPage = mocks.addPage;
    save = mocks.pdfSave;
  },
}));

const rows: Record<string, any[]> = {
  note: [{ id: 1, title: 'Trip', share: 'Personal', html: '<p>Pack <b>bags</b></p><ul data-chk="1"><li>Tent</li><li data-done="1">Stove</li></ul>', folder: 'Goa', tags: ['travel'] }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const downloads: { name: string; blob: Blob }[] = [];
let lastBlob: Blob | null = null;
Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: (b: Blob) => { lastBlob = b; return 'blob:download'; } });
Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => {} });
HTMLAnchorElement.prototype.click = function () { if (lastBlob) downloads.push({ name: this.download, blob: lastBlob }); };
HTMLCanvasElement.prototype.getContext = (() => ({ fillStyle: '', fillRect() {}, drawImage() {} })) as any;

const note = () => ({
  title: 'Trip to Goa',
  subtitle: '📁 Goa · #travel',
  html: '<h3>Packing</h3><p>Pack <b>bags</b> and <mark>passport</mark></p><ul data-chk="1"><li>Tent</li><li data-done="1">Stove</li></ul><ul><li>Map</li></ul><blockquote>Bring water</blockquote>',
  font: 'georgia' as const,
  a4: true,
});

it('📕 downloads a portrait PDF of the note with its title, subtitle, font and checklists', async () => {
  const { downloadNotePdf } = await import('@/lib/noteExport');
  await downloadNotePdf(note());
  const stage = mocks.toCanvas.mock.calls.at(-1)![0] as HTMLElement;
  expect(stage.innerHTML).toContain('Trip to Goa');
  expect(stage.innerHTML).toContain('📁 Goa · #travel');
  expect(stage.innerHTML).toContain('font-family:Georgia, serif');
  expect(stage.innerHTML).toContain('data-chk="1"');
  expect(stage.innerHTML).toContain('Pack <b>bags</b>');
  expect(mocks.pdfSave.mock.calls.at(-1)![0]).toMatch(/^Trip-to-Goa-\d{4}-\d{2}-\d{2}\.pdf$/);
  expect(mocks.addImage.mock.calls.length).toBeGreaterThan(0);
});

it('📄 downloads a .doc that Word opens, with checklists and the note font', async () => {
  const { downloadNoteDoc } = await import('@/lib/noteExport');
  downloads.length = 0;
  downloadNoteDoc(note());
  expect(downloads).toHaveLength(1);
  expect(downloads[0].name).toMatch(/^Trip-to-Goa-\d{4}-\d{2}-\d{2}\.doc$/);
  const text = await downloads[0].blob.text();
  expect(text).toContain('urn:schemas-microsoft-com:office:word');
  expect(text).toContain('Trip to Goa');
  expect(text).toContain('☐ Tent');
  expect(text).toContain('☑ Stove');
  expect(text).toMatch(/background-color:\s*(rgb\(227, 241, 234\)|#e3f1ea)/);
  expect(text).toContain('font-family:Georgia, serif');
});

it('📘 downloads a real .docx zip with valid OOXML parts, formatting and lists', async () => {
  const { downloadNoteDocx } = await import('@/lib/noteExport');
  downloads.length = 0;
  await downloadNoteDocx(note());
  expect(downloads).toHaveLength(1);
  expect(downloads[0].name).toMatch(/^Trip-to-Goa-\d{4}-\d{2}-\d{2}\.docx$/);
  const zip = await import('@zip.js/zip.js');
  zip.configure({ useWebWorkers: false });
  const reader = new zip.ZipReader(new zip.BlobReader(downloads[0].blob));
  const parts = new Map<string, string>();
  for (const entry of await reader.getEntries()) {
    if (entry.directory) continue;
    parts.set(entry.filename, (await (entry as import('@zip.js/zip.js').FileEntry).getData(new zip.TextWriter())) as string);
  }
  await reader.close();
  for (const name of ['[Content_Types].xml', '_rels/.rels', 'word/document.xml', 'word/_rels/document.xml.rels', 'word/styles.xml', 'word/numbering.xml', 'docProps/core.xml']) {
    expect(parts.has(name)).toBe(true);
    const doc = new DOMParser().parseFromString(parts.get(name)!, 'application/xml');
    expect(doc.querySelector('parsererror')).toBeNull();
  }
  const body = parts.get('word/document.xml')!;
  expect(body).toContain('Trip to Goa');
  expect(body).toContain('📁 Goa · #travel');
  expect(body).toContain('<w:b/>');
  expect(body).toContain('<w:numPr>');
  expect(body).toContain('☐ Tent');
  expect(body).toContain('☑ Stove');
  expect(body).toContain('Bring water');
  expect(body).toContain('<w:rFonts w:ascii="Georgia"');
});

it('📊 exports a sheet note’s table and cell formatting to .doc and .docx', async () => {
  const { downloadNoteDoc, downloadNoteDocx } = await import('@/lib/noteExport');
  const sheet = {
    title: 'Budget',
    subtitle: '📁 Finance',
    html: '<table><tr><td style="background:#e3f1ea;font-weight:700;">Item</td><td style="text-align:right;">₹ 500</td></tr></table>',
  };
  downloads.length = 0;
  downloadNoteDoc(sheet);
  expect(await downloads[0].blob.text()).toContain('<table>');
  await downloadNoteDocx(sheet);
  const zip = await import('@zip.js/zip.js');
  zip.configure({ useWebWorkers: false });
  const reader = new zip.ZipReader(new zip.BlobReader(downloads[1].blob));
  const entry = (await reader.getEntries()).find((e) => e.filename === 'word/document.xml' && !e.directory) as import('@zip.js/zip.js').FileEntry;
  const body = await entry.getData(new zip.TextWriter()) as string;
  await reader.close();
  expect(body).toContain('<w:tbl>');
  expect(body).toContain('₹ 500');
  expect(body).toMatch(/<w:shd[^>]*w:fill="E3F1EA"/);
});

it('the note full-page view offers PDF, .doc and .docx downloads for the note being read', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Notes } = await import('@/components/pages/notes');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Notes)));
    await act(async () => { host.querySelector<HTMLElement>('.note')!.click(); await new Promise((r) => setTimeout(r, 300)); });
    const menu = host.querySelector<HTMLDetailsElement>('.fullv-bar .xport')!;
    expect(menu).toBeTruthy();
    expect(menu.querySelector('summary')!.textContent).toContain('Download');
    const labels = [...menu.querySelectorAll<HTMLButtonElement>('.xport-m button')].map((b) => b.textContent);
    expect(labels).toEqual(['📕 PDF (.pdf)', '📄 Word (.doc)', '📘 Word (.docx)']);
    downloads.length = 0;
    await act(async () => { menu.querySelector<HTMLButtonElement>('.xport-m button:nth-of-type(2)')!.click(); await new Promise((r) => setTimeout(r, 50)); });
    expect(downloads).toHaveLength(1);
    expect(await downloads[0].blob.text()).toContain('urn:schemas-microsoft-com:office:word');
    expect(await downloads[0].blob.text()).toContain('Pack <b>bags</b>');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
