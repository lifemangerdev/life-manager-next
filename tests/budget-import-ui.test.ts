// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';

const { add, read, sheetToJson } = vi.hoisted(() => ({
  add: vi.fn(),
  read: vi.fn(() => ({ SheetNames: ['Budget'], Sheets: { Budget: {} } })),
  sheetToJson: vi.fn(() => [['Name', 'Quantity', 'Unit Price'], ['Printer paper', 2, 15]]),
}));
vi.mock('@/lib/store', async (original) => ({
  ...await original<object>(),
  useStore: () => ({ list: (key: string) => key === 'bud' ? [{ name: 'Printer paper', share: 'Personal' }] : [], add }),
}));
vi.mock('@/lib/export', async (original) => ({
  ...await original<object>(),
  loadXlsx: async () => ({ read, utils: { sheet_to_json: sheetToJson } }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function withImporter(run: (host: HTMLElement, click: (label: string) => Promise<void>) => Promise<void>) {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { BudgetImport } = await import('@/components/BudgetImport');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const click = async (label: string) => {
    const button = [...host.querySelectorAll('button')].find((item) => item.textContent?.includes(label))!;
    await act(async () => button.click());
  };
  try {
    await act(async () => root.render(h(BudgetImport, {
      destinations: [{ biz: '', name: 'Personal', share: 'Personal' }, { biz: '7', name: 'Studio', share: 'Work' }],
      onDone: vi.fn(),
    })));
    await click('Import budget');
    await run(host, click);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
}

it('previews an Excel workbook and imports it into the selected budget only after confirmation', async () => {
  await withImporter(async (host, click) => {
    const target = host.querySelector('select')!;
    await act(async () => { target.value = '1'; target.dispatchEvent(new Event('change', { bubbles: true })); });
    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    const bytes = new ArrayBuffer(24);
    const file = new File([], 'budget.xlsx');
    Object.defineProperty(file, 'arrayBuffer', { value: async () => bytes });
    Object.defineProperty(input, 'files', { value: [file] });
    await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
    expect(read).toHaveBeenCalledWith(bytes);
    expect(host.querySelector('h3')?.textContent).toContain('Studio');
    expect(host.querySelector('tbody')?.textContent).toContain('Printer paper');
    expect(add).not.toHaveBeenCalled();
    await click('Add 1 item');
    expect(add).toHaveBeenCalledWith('bud', expect.objectContaining({ biz: ['7'], share: 'Work', name: 'Printer paper', qty: '2', lim: 30 }));
  });
});

it('previews a Google Sheets tab and skips existing items before adding the rest', async () => {
  const fetchSheet = vi.fn(async () => ({
    ok: true, headers: new Headers({ 'content-type': 'text/csv' }),
    text: async () => 'Name,Category,Total\nPrinter paper,Office,50\nDesk lamp,Office,25',
  }));
  vi.stubGlobal('fetch', fetchSheet);
  await withImporter(async (host, click) => {
    const link = host.querySelector<HTMLInputElement>('input[placeholder^="https://docs.google.com"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(link, 'https://docs.google.com/spreadsheets/d/example/edit#gid=42');
      link.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await click('Open');
    expect(fetchSheet).toHaveBeenCalledWith('https://docs.google.com/spreadsheets/d/example/export?format=csv&gid=42', expect.anything());
    expect(host.querySelector('tbody')?.textContent).toContain('Desk lamp');
    expect(host.querySelector('tbody')?.textContent).not.toContain('Printer paper');
    expect(add).not.toHaveBeenCalled();
    await click('Add 1 item');
    expect(add).toHaveBeenCalledWith('bud', expect.objectContaining({ share: 'Personal', name: 'Desk lamp', lim: 25 }));
  });
});
