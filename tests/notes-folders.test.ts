// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  note: [
    { id: 1, title: 'Groceries', html: '<p>milk</p>', share: 'Personal', folder: 'Home', tags: [] },
    { id: 2, title: 'Trip ideas', html: '<p>Goa</p>', share: 'Personal', tags: [] },
    { id: 3, title: 'Blank folder', html: '<p>Draft</p>', share: 'Personal', folder: '  ', tags: [] },
  ],
};
const S: any = { prof: {}, me: {} };
const store: any = { S, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey: (k: string, v: any) => { S[k] = v; }, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('📁 Notes: a folder bar (All, each folder with its count), open one to see its notes, ＋ New folder makes an empty one', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Notes)); });
  const bar = () => el.querySelector('[aria-label="Folders"]')!;
  const tabs = () => [...bar().querySelectorAll('[role=tab]')].map((b) => b.textContent);
  expect(tabs()).toEqual(['🗂️ All (3)', '📂 Unassigned (2)', '📁 Home (1)']);
  await act(async () => { bar().querySelectorAll<HTMLButtonElement>('[role=tab]')[1].click(); });
  expect(el.textContent).toContain('Trip ideas');
  expect(el.textContent).toContain('Blank folder');
  expect(el.textContent).not.toContain('Groceries');
  await act(async () => { bar().querySelectorAll<HTMLButtonElement>('[role=tab]')[2].click(); });
  expect(el.textContent).toContain('Groceries'); expect(el.textContent).not.toContain('Trip ideas');
  await act(async () => { ([...bar().querySelectorAll('button')].find((b) => b.textContent === '＋ New folder') as HTMLButtonElement).click(); });
  const box = bar().querySelector('input[aria-label="New folder name"]') as HTMLInputElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'Ideas'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { (bar().querySelector('form') as HTMLFormElement).requestSubmit(); });
  expect(S.prof.noteFolders).toEqual(['Ideas']);
  await act(async () => { root.render(h(Notes)); });
  expect(tabs()).toEqual(['🗂️ All (3)', '📂 Unassigned (2)', '📁 Home (1)', '📁 Ideas (0)']);
  // the new folder is open, and empty: it can be deleted
  await act(async () => { ([...bar().querySelectorAll('[role=tab]')][3] as HTMLButtonElement).click(); });
  await act(async () => { ([...bar().querySelectorAll('button')].find((b) => /Delete empty folder/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(S.prof.noteFolders).toEqual([]);
});

it.each(['gallery', 'table'])('moves notes between folders by drag and drop in %s view', async (mode) => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-notes-view', mode);
  const { Notes } = await import('@/components/pages/notes');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const patch = vi.spyOn(store, 'patch');
  const transfer = { setData: vi.fn(), effectAllowed: '', dropEffect: '' };
  const drag = (element: Element, type: string) => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: transfer });
    element.dispatchEvent(event);
    return event;
  };
  try {
    await act(async () => root.render(h(Notes)));
    const tabs = host.querySelectorAll('[aria-label="Folders"] [role="tab"]');
    const [, unassigned, home] = tabs;
    const notes = [...host.querySelectorAll('[draggable="true"]')];
    const trip = notes.find((note) => note.textContent?.includes('Trip ideas'))!;
    const groceries = notes.find((note) => note.textContent?.includes('Groceries'))!;
    await act(async () => drag(home, 'drop'));
    expect(patch).not.toHaveBeenCalled();
    await act(async () => drag(trip, 'dragstart'));
    await act(async () => { expect(drag(home, 'dragover').defaultPrevented).toBe(true); });
    expect(home.getAttribute('data-drop-target')).toBe('true');
    await act(async () => drag(home, 'drop'));
    expect(home.hasAttribute('data-drop-target')).toBe(false);
    expect(patch).toHaveBeenCalledWith('note', 2, expect.objectContaining({ folder: 'Home' }));
    await act(async () => drag(groceries, 'dragstart'));
    await act(async () => drag(unassigned, 'drop'));
    expect(patch).toHaveBeenCalledWith('note', 1, expect.objectContaining({ folder: '' }));
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.removeItem('lifemgr-notes-view');
    patch.mockRestore();
  }
});

it.each(['gallery', 'table'])('suggests existing folders and saves a selection when editing in %s view', async (mode) => {
  localStorage.setItem('lifemgr-notes-view', mode);
  const { Notes } = await import('@/components/pages/notes');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const patch = vi.spyOn(store, 'patch');
  S.prof.noteFolders = ['Ideas'];
  try {
    await act(async () => root.render(h(Notes)));
    const note = [...host.querySelectorAll('[draggable="true"]')].find((el) => el.textContent?.includes('Groceries'))!;
    if (mode === 'table') {
      await act(async () => note.querySelector('[title="Double-click to edit Folder"]')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })));
    } else {
      await act(async () => note.querySelector<HTMLButtonElement>('[title="Edit"]')!.click());
    }
    const field = host.querySelector<HTMLInputElement>('input[role="combobox"][aria-label="Folder"]')!;
    expect(field.value).toBe('Home');
    await act(async () => field.click());
    const options = [...field.parentElement!.querySelectorAll('[role="option"]')];
    expect(options.map((option) => option.textContent)).toEqual(['Home', 'Ideas']);
    await act(async () => options[1].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })));
    expect(field.value).toBe('Ideas');
    await act(async () => field.form!.requestSubmit());
    expect(patch).toHaveBeenCalledWith('note', 1, expect.objectContaining({ folder: 'Ideas' }));
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete S.prof.noteFolders;
    localStorage.removeItem('lifemgr-notes-view');
    patch.mockRestore();
  }
});

it('previews, saves, and cancels a note background colour in the editor', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-notes-view', 'gallery');
  const { Notes } = await import('@/components/pages/notes');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const patch = vi.spyOn(store, 'patch');
  const dialog = () => host.querySelector<HTMLElement>('[aria-labelledby="note-edit-title"]')!;
  const choose = async (color: string) => {
    await act(async () => dialog().querySelector<HTMLButtonElement>('[aria-label="Background colour"]')!.click());
    await act(async () => dialog().querySelector<HTMLButtonElement>(`[aria-label="${color}"]`)!.click());
  };
  try {
    await act(async () => root.render(h(Notes)));
    const card = [...host.querySelectorAll('.ccard.note')].find((n) => n.textContent?.includes('Groceries'))!;
    await act(async () => card.querySelector<HTMLButtonElement>('[title="Edit"]')!.click());
    await choose('Teal');
    expect(dialog().querySelector<HTMLElement>('.ed')?.style.backgroundColor).toBe('var(--nc-teal)');
    expect(patch).not.toHaveBeenCalled();
    await act(async () => dialog().querySelector<HTMLButtonElement>('button[value="stay"]')!.click());
    expect(patch).toHaveBeenLastCalledWith('note', 1, expect.objectContaining({ color: 'teal' }));
    await choose('Default');
    await act(async () => dialog().querySelector<HTMLButtonElement>('button[value="stay"]')!.click());
    expect(patch).toHaveBeenLastCalledWith('note', 1, expect.objectContaining({ color: '' }));
    await choose('Pink');
    await act(async () => dialog().querySelector<HTMLButtonElement>('button[aria-label="Close"]')!.click());
    expect(patch).toHaveBeenCalledTimes(2);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.removeItem('lifemgr-notes-view');
    patch.mockRestore();
  }
});

it('shows the created and last updated timestamps in Edit note and refreshes the updated timestamp on Save', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-notes-view', 'gallery');
  const { Notes } = await import('@/components/pages/notes');
  const { fmtStamp } = await import('@/components/Crud');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const patch = vi.spyOn(store, 'patch');
  const [original] = rows.note;
  const created = '2026-12-04T08:15:00.000Z';
  const edited = '2026-12-05T09:30:00.000Z';
  rows.note[0] = { ...original, created, edited };
  try {
    await act(async () => root.render(h(Notes)));
    const card = [...host.querySelectorAll('.ccard.note')].find((note) => note.textContent?.includes('Groceries'))!;
    await act(async () => card.querySelector<HTMLButtonElement>('[title="Edit"]')!.click());
    const editor = host.querySelector('[aria-labelledby="note-edit-title"]')!;
    const timestamps = editor.querySelector('[aria-label="Note timestamps"]')!;
    const times = () => [...timestamps.querySelectorAll('time')];
    expect(timestamps.textContent).toContain(`Created ${fmtStamp(created)}`);
    expect(timestamps.textContent).toContain(`Last updated ${fmtStamp(edited)}`);
    await act(async () => editor.querySelector<HTMLButtonElement>('button[value="stay"]')!.click());
    expect(patch).toHaveBeenLastCalledWith('note', 1, expect.objectContaining({ edited: times()[1].dateTime }));
    expect(times()[0].dateTime).toBe(created);
    expect(times()[1].dateTime).not.toBe(edited);
  } finally {
    rows.note[0] = original;
    await act(async () => root.unmount());
    host.remove();
    localStorage.removeItem('lifemgr-notes-view');
    patch.mockRestore();
  }
});
