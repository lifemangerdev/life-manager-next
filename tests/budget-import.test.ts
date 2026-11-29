import { readFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { mapColumns, planImport, similarName, tableFromCells, tableFromCSV, tableFromPages } from '@/lib/budget-import';

const I = (str: string, x: number, y: number) => ({ str, x, y });
const HEAD = [I('Name', 45, 456), I('Category', 257, 456), I('Stock', 605, 456), I('Qty', 655, 456), I('needed', 655, 446), I('Total', 760, 456), I('cost', 760, 446)];

describe('reading a PDF table', () => {
  it('joins wrapped cells, rejoins rows across pages, drops repeated headings and totals', () => {
    const t = tableFromPages([
      [I('Report', 40, 563), ...HEAD, I('Audit (FSSAI', 45, 427), I('Safety', 257, 427), I('Out of', 605, 427), I('1 pcs', 676, 427), I('Rs. 0', 770, 427), I('agency', 45, 417), I('stock', 605, 417),
        I('Canva', 45, 400), I('Online', 257, 400), I('Out of', 605, 400), I('1 pcs', 676, 400), I('Rs.', 770, 400), I('Page 1', 700, 20)],
      [...HEAD, I('stock', 605, 427), I('1,590', 770, 427), I('Total', 45, 400), I('Rs. 9', 770, 400)],
    ]);
    expect(t.head).toEqual(['Name', 'Category', 'Stock', 'Qty needed', 'Total cost']);
    expect(t.rows).toEqual([['Audit (FSSAI agency', 'Safety', 'Out of stock', '1 pcs', 'Rs. 0'], ['Canva', 'Online', 'Out of stock', '1 pcs', 'Rs. 1,590']]);
  });
  it('reads typed workbook cells and quoted cells pasted from a spreadsheet', () => {
    expect(tableFromCells([[], ['Name', 'Quantity'], ['Pens', 2]])).toEqual({ head: ['Name', 'Quantity'], rows: [['Pens', '2']] });
    expect(tableFromCSV('Name\tNotes\r\nPens\t"For\nthe office"', '\t')).toEqual({ head: ['Name', 'Notes'], rows: [['Pens', 'For the office']] });
  });
  it('reads CSV, with quotes', () => {
    expect(tableFromCSV('Item,"Unit, price"\n"A, b",5\n')).toEqual({ head: ['Item', 'Unit, price'], rows: [['A, b', '5']] });
  });
});

describe('matching columns whatever they are called', () => {
  it('maps different headings', () => {
    expect(mapColumns(['Name', 'Category', 'Vendor', 'Goods / Service', 'Buying type', 'Priority', 'Stock', 'Qty needed', 'Cost per qty', 'Total cost'])).toEqual({ name: 0, cat: 1, merch: 2, kind: 3, rec: 4, nw: 5, stock: 6, qty: 7, ideal: 8, lim: 9 });
    expect(mapColumns(['Item', 'Supplier', 'Quantity', 'Rate', 'Amount', 'Frequency'])).toEqual({ name: 0, merch: 1, qty: 2, ideal: 3, lim: 4, rec: 5 });
    expect(mapColumns(['Name', 'Product Category', 'Category', 'Amount per qty', 'Total'])).toEqual({ name: 0, pcatg: 1, cat: 2, ideal: 3, lim: 4 });
  });
});

describe('similar names', () => {
  it('treats spelling, spacing and case as the same, but not longer names', () => {
    expect(similarName('Hand wash soap', 'handwash SOAP')).toBe(true);
    expect(similarName('Electric kadhai', 'Electric kadhai')).toBe(true);
    expect(similarName('Dishwashing liquid', 'Dishwashng liquid')).toBe(true);
    expect(similarName('Tiffin', 'Tiffin Top Logo Sticker')).toBe(false);
    expect(similarName('Office Chair', 'Office Table')).toBe(false);
    expect(similarName('Light', 'Night')).toBe(false);
  });
});

describe('planning an import', () => {
  const t = { head: ['Name', 'Category', 'Vendor', 'Goods / Service', 'Buying type', 'Priority', 'Stock', 'Qty needed', 'Cost per qty', 'Total cost'], rows: [
    ['Apron', 'Safety & hygiene', 'Local Shop', 'Goods', 'One-time', 'Must have', 'Out of stock', '2 pcs', 'Rs. 350', 'Rs. 700'],
    ['Wet floor sign', 'Logistics', '-', 'Service', 'Monthly', 'Good to have', 'In stock', '1 pcs', 'Rs. 15,000', 'Rs. 15,000'],
    ['Electric kadhai', 'Equipment', '-', 'Goods', 'One-time', 'Must have', 'Out of stock', '1 pcs', 'Rs. 0', 'Rs. 0'],
    ['Electric kadhai', 'Equipment', '-', 'Goods', 'One-time', 'Must have', 'Out of stock', '1 pcs', 'Rs. 0', 'Rs. 0'],
    ['Petrol', 'Logistics', '-', 'Goods', 'Daily', 'Must have', 'Out of stock', '1 pcs', 'Rs. 0', 'Rs. 0'],
  ] };
  it('fills the right fields, skips existing and repeated names, and lists new categories', () => {
    const p = planImport(t, [{ name: 'PETROL' }], [{ name: 'Logistics', subs: ['Fuel'] }], { share: 'Work', biz: ['7'] }, 100);
    expect(p.rows.map((r) => r.name)).toEqual(['Apron', 'Wet floor sign', 'Electric kadhai']);
    expect(p.skipped.map((s) => s.name)).toEqual(['Electric kadhai', 'Petrol']);
    expect(p.newCats).toEqual(['Safety & hygiene', 'Equipment']);
    expect(p.rows[0]).toMatchObject({ id: 100, share: 'Work', biz: ['7'], cat: 'Safety & hygiene', rec: 'One-time', kind: 'Goods', nw: 'Need', stock: false, qty: '2', ideal: 350, lim: 700, merch: ['Local Shop'] });
    expect(p.rows[1]).toMatchObject({ id: 101, cat: 'Logistics', rec: 'Monthly', kind: 'Service', nw: 'Want', stock: true, ideal: 15000, merch: [] });
    expect(p.rows[2]).not.toHaveProperty('ideal');
  });
});

// your real report, when it's on this computer
const REAL = `${homedir()}/Downloads/resources-2026-10-30.pdf`;
describe.runIf(existsSync(REAL))('the Owala\'s Kitchen report', () => {
  it('reads all 115 items and adds up to its printed total', async () => {
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const doc = await getDocument({ data: new Uint8Array(readFileSync(REAL)) }).promise;
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) pages.push((await (await doc.getPage(i)).getTextContent()).items.map((t: any) => ({ str: t.str, x: t.transform[4], y: t.transform[5] })));
    const t = tableFromPages(pages);
    expect(t.rows).toHaveLength(115);
    const p = planImport(t, [], [], { share: 'Work', biz: ['1'] }, 1);
    expect(p.rows).toHaveLength(114); // Electric kadhai is listed twice
    expect(p.skipped.map((s) => s.name)).toEqual(['Electric kadhai']);
    expect(p.rows.reduce((n, r) => n + (r.lim || 0), 0)).toBe(48567);
    const by = (n: string) => p.rows.find((r) => r.name.startsWith(n));
    expect(by('Annual third-party').name).toBe('Annual third-party hygiene audit (FSSAI-recognized agency');
    expect(by('Canva')).toMatchObject({ cat: 'Online', kind: 'Service', rec: 'Monthly', ideal: 1590, stock: false });
    expect(by('Kraft tape').cat).toBe('Storage and Packaging');
    expect(by('Weighing scale').cat).toBe('Weighing and measuring');
    expect(by('Dashcam')).toMatchObject({ qty: '2', ideal: 5800, lim: 11600 });
    expect(by('Whatsapp business')).toMatchObject({ merch: ['Whatsapp business'], ideal: 639 });
  }, 30000);
});
