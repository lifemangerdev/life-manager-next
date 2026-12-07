// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala Kitchen', status: 'Active' }],
  ven: [],
  con: [{ id: 12, name: 'Ms Customer', side: 'Professional', biz: ['7'], bizRel: ['Customer'], phone: '9876543210', desig: 'Owner', notes: 'Orders every Friday' }],
};
const patches: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch: (k: string, id: any, ch: any) => { patches.push([k, id, ch]); Object.assign(data[k].find((x) => x.id === id), ch); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('copies only the selected My Contacts as numbered text', async () => {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  const { Contacts } = await import('@/components/pages/people');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const original = data.con;
  const writeText = vi.fn(async (_text: string) => {});
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  data.con = [
    { id: 1, name: 'Asha & Co', phone: '9876543210', cc: '+91', side: 'Personal', desig: ['Owner', 'Manager'] },
    { id: 2, name: 'Beni', phone: '9876543211', side: 'Personal' },
    { id: 3, name: 'Chetan', phone: '9876543212', side: 'Personal' },
  ];
  try {
    await act(async () => root.render(h(Contacts)));
    const boxes = host.querySelectorAll<HTMLInputElement>('input[aria-label="Select"]');
    expect(boxes).toHaveLength(3);
    await act(async () => { boxes[0].click(); boxes[1].click(); });
    await act(async () => host.querySelector<HTMLButtonElement>('.selbar [aria-label="Copy 2 contacts"]')!.click());
    expect(writeText).toHaveBeenCalledWith(
      '#1 Name :- Asha & Co\nContact number :- +91 9876543210\nDesignation : Owner, Manager\n\n#2 Name :- Beni\nContact number :- 9876543211\nDesignation : ',
    );
  } finally {
    Reflect.deleteProperty(navigator, 'clipboard');
    data.con = original;
    await act(async () => root.unmount());
    host.remove();
  }
});

it('👤 clicking a contact opens its page: details, notes, and 💬 comments you can add', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { CustomersView } = await import('@/components/WorkPage');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(CustomersView, { bizKey: '7' })); });
  await act(async () => { ([...el.querySelectorAll('[aria-label="Customer kind"] [role=tab]')][1] as HTMLButtonElement).click(); });
  // gallery card, or the table's 📄 name button
  const card = el.querySelector('.ccard.open, .line.open') as HTMLElement | null;
  await act(async () => { (card || (el.querySelector('.name-open') as HTMLElement)).click(); });
  const page = document.querySelector('.con-page') as HTMLElement;
  expect(page).toBeTruthy();
  expect(page.textContent).toContain('9876543210');
  expect(page.textContent).toContain('Orders every Friday');
  const sec = page.querySelector('.con-comments')!;
  expect(sec.textContent).toContain('Comments (0)');
  const box = sec.querySelector('textarea[aria-label="New comment"]') as HTMLTextAreaElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, 'Wants a bulk discount'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { (sec.querySelector('form') as HTMLFormElement).requestSubmit(); });
  expect(patches.at(-1)[2].comments.map((c: any) => c.text)).toEqual(['Wants a bulk discount']);
});

it('writes a contact notes sheet from a named template while keeping existing notes', async () => {
  const { ContactPage } = await import('@/components/pages/people');
  data.contactNoteTemplates = [{ id: 51, name: 'Meeting notes', def: true, html: '<h3>Name</h3><p><br></p><h3>Next steps</h3><p><br></p>' }];
  const person = data.con[0];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(ContactPage, { contact: person, onClose: () => {} })));
    const sheet = host.querySelector('.person-notes')!;
    const click = async (text: string) => act(async () => [...sheet.querySelectorAll('button')].find((button) => button.textContent?.includes(text))!.click());
    await click('Add notes sheet');
    const editor = sheet.querySelector<HTMLElement>('[aria-label="Notes sheet"]')!;
    expect(editor.querySelector('p')?.textContent).toBe('Ms Customer');
    expect(editor.textContent).toContain('Next steps');
    editor.insertAdjacentHTML('beforeend', '<p>Send the proposal</p>');
    await click('Save notes');
    expect(patches.at(-1)).toEqual(['con', person.id, expect.objectContaining({
      notesTemplate: '51', notesHtml: expect.stringContaining('<p>Send the proposal</p>'),
    })]);
    expect(sheet.textContent).toContain('Send the proposal');
    expect(host.textContent).toContain('Orders every Friday');
  } finally {
    delete data.contactNoteTemplates;
    delete person.notesTemplate;
    delete person.notesHtml;
    delete person.edited;
    await act(async () => root.unmount());
    host.remove();
  }
});

it('opens notes from a Figure and uses the separate Figure templates', async () => {
  const { NotMet } = await import('@/components/pages/people');
  data.nm = [{ id: 61, name: 'Asha Rao' }];
  data.figureNoteTemplates = [{ id: 62, name: 'Biography', def: true, html: '<h3>Name</h3><p></p><h3>What I learned</h3><p></p>' }];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(NotMet)));
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Notes for Asha Rao"]')!.click());
    const editor = host.querySelector<HTMLElement>('[aria-label="Notes sheet"]')!;
    expect(editor.textContent).toContain('Asha Rao');
    expect(editor.textContent).toContain('What I learned');
    editor.insertAdjacentHTML('beforeend', '<p>Read her first book</p>');
    await act(async () => [...host.querySelectorAll('button')].find((button) => button.textContent === 'Save notes')!.click());
    expect(patches.at(-1)).toEqual(['nm', 61, expect.objectContaining({ notesTemplate: '62', notesHtml: expect.stringContaining('Read her first book') })]);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete data.nm;
    delete data.figureNoteTemplates;
  }
});
