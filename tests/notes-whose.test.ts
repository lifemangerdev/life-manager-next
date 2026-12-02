// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala’s Kitchen' }], wk: [{ id: 8, company: 'Wayvane' }],
  note: [{ id: 1, title: 'A', share: 'Personal', html: '' }, { id: 2, title: 'B', share: 'Work', biz: ['7'], html: '' }, { id: 3, title: 'C', share: 'Work', biz: ['wk:8'], html: '' }, { id: 4, title: 'D', html: '' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('each note shows whether it is personal or work, and which work', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Notes)); });
  const card = (t: string) => [...el.querySelectorAll('.note')].find((c) => c.querySelector('h4')!.textContent!.includes(t))!.textContent!;
  expect(card('A')).toContain('👤 Personal');
  expect(card('D')).toContain('👤 Personal');
  expect(card('B')).toContain('💼 Work');
  expect(card('B')).toContain('Owala’s Kitchen');
  expect(card('C')).toContain('Wayvane');
  await act(async () => { root.unmount(); });
});

it('copies a note as plain text, lines and all', async () => {
  const { noteText } = await import('@/components/pages/notes');
  expect(noteText({ title: 'Trip', html: '<p>Pack <b>bags</b></p><ul><li>Tent</li><li>Stove</li></ul><div>Line one<br>Line two</div>' })).toBe('Trip\n\nPack bags\n• Tent\n• Stove\nLine one\nLine two');
  expect(noteText({ title: '', html: '<p>Just this</p>' })).toBe('Just this');
  expect(noteText({ title: 'Only a title', html: '' })).toBe('Only a title');
  const copied: string[] = [];
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (x: string) => { copied.push(x); } } });
  rows.note = [{ id: 1, title: 'Trip', share: 'Personal', html: '<p>Pack</p>' }];
  const { Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Notes)); });
  await act(async () => { (el.querySelector('.note [aria-label="Copy note"]') as HTMLElement).click(); await new Promise((r) => setTimeout(r, 20)); });
  expect(copied).toEqual(['Trip\n\nPack']);
  expect(el.querySelector('.note [aria-label="Copy note"]')!.className).toContain('ok');
  await act(async () => { root.unmount(); });
});

it('a card leaves off the side of the tab it’s in', async () => {
  rows.note = [{ id: 1, title: 'Plan', share: 'Work', biz: ['7'], html: '' }, { id: 2, title: 'Both ways', share: 'Both', html: '' }, { id: 3, title: 'Home', share: 'Personal', html: '' }];
  const { Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Notes)); });
  const card = (t: string) => [...el.querySelectorAll('.note')].find((c) => c.querySelector('h4')!.textContent!.includes(t))?.textContent || '';
  const tab = async (re: RegExp) => { await act(async () => { ([...el.querySelectorAll('button')].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  await tab(/💼 Work/);
  expect(card('Plan')).not.toContain('💼 Work');
  expect(card('Plan')).toContain('Owala’s Kitchen');
  expect(card('Both ways')).toContain('👥 Both');
  await tab(/👤 Personal/);
  expect(card('Home')).not.toContain('👤 Personal');
  await tab(/🗂️ All/);
  expect(card('Plan')).toContain('💼 Work');
  expect(card('Home')).toContain('👤 Personal');
  await act(async () => { root.unmount(); });
});

it('editing from a note open full page stays full page, and comes back to the note', async () => {
  localStorage.clear();
  rows.note = [{ id: 1, title: 'Trip', share: 'Personal', html: '<p>Pack</p>' }];
  const { Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Notes)); });
  // one click opens it to read, a moment later (a double-click would edit instead)
  await act(async () => { (el.querySelector('.note') as HTMLElement).click(); await new Promise((r) => setTimeout(r, 300)); });
  await act(async () => { ([...document.querySelectorAll('button')].find((b) => /✏️ Edit/.test(b.textContent || '')) as HTMLElement).click(); });
  expect(document.querySelector('.modal-bg')!.className).toContain('full');
  expect(document.getElementById('note-edit-title')!.textContent).toContain('Edit note');
  const actions = el.querySelector('.note-form')!.firstElementChild!;
  expect(actions.classList.contains('note-edit-actions')).toBe(true);
  await act(async () => actions.querySelector<HTMLButtonElement>('button[value="stay"]')!.click());
  expect(actions.querySelector('[role="status"]')?.textContent).toContain('Saved');
  expect(document.getElementById('note-edit-title')).toBeTruthy();
  await act(async () => actions.querySelector<HTMLButtonElement>('button[value="exit"]')!.click());
  expect(document.getElementById('note-edit-title')).toBeNull();
  expect(document.body.textContent).toContain('Pack');
  await act(async () => { root.unmount(); });
});

it('saves the note layout and font and uses both when printing', async () => {
  const { Notes } = await import('@/components/pages/notes');
  const previous = rows.note;
  rows.note = [{ id: 1, title: 'Trip', share: 'Personal', html: '<p>Pack</p>' }];
  const patch = vi.spyOn(store, 'patch').mockImplementation((_key, id, changes) => {
    rows.note = rows.note.map((note) => note.id === id ? { ...note, ...(changes as object) } : note);
  });
  const open = vi.spyOn(window, 'open');
  const write = vi.fn();
  open.mockReturnValue({ document: { write, close() {} }, focus() {}, print() {} } as unknown as Window);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Notes)));
    await act(async () => { host.querySelector<HTMLElement>('.note')!.click(); await new Promise((resolve) => setTimeout(resolve, 300)); });
    expect(host.querySelector('.fullv-page')?.classList.contains('note-layout-free')).toBe(true);
    const layout = host.querySelector<HTMLSelectElement>('select[name="pageLayout"]')!;
    await act(async () => { layout.value = 'a4'; layout.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(patch).toHaveBeenCalledWith('note', 1, expect.objectContaining({ pageLayout: 'a4' }));
    const font = host.querySelector<HTMLSelectElement>('select[name="font"]')!;
    await act(async () => { font.value = 'georgia'; font.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(patch).toHaveBeenCalledWith('note', 1, expect.objectContaining({ font: 'georgia' }));
    await act(async () => root.render(h(Notes)));
    expect(host.querySelector('.fullv-page')?.classList.contains('note-layout-a4')).toBe(true);
    expect(host.querySelector<HTMLElement>('.fullv-page .rt')?.style.fontFamily).toBe('Georgia, serif');
    await act(async () => [...host.querySelectorAll<HTMLButtonElement>('.fullv-bar button')].find((button) => button.textContent?.includes('Print'))!.click());
    expect(write).toHaveBeenCalledWith(expect.stringContaining('@page{size:A4 portrait'));
    expect(write).toHaveBeenCalledWith(expect.stringContaining('h1,.rt{font-family:Georgia, serif}'));
  } finally {
    await act(async () => root.unmount());
    host.remove();
    rows.note = previous;
    patch.mockRestore();
    open.mockRestore();
  }
});
