// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  crs: [{ id: 1, title: 'React basics', status: 'In progress', plat: 'Udemy', notes: '' }],
  video: [{ id: 10, title: '1. Intro', crs: '1', status: 'Watched', dur: 10 }, { id: 11, title: '2. JSX', crs: '1', status: 'To watch', dur: 20 }],
};
const added: any[] = [], patches: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch: (k: string, id: any, ch: any) => patches.push([k, id, ch]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🎓 a course opens as a page: progress, its videos (modules) with notes, ＋ add a video', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-crs', 'table');
  const { Courses } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Courses)); });
  const row = [...el.querySelectorAll('tbody tr')].find((tr) => /React basics/.test(tr.textContent || '')) as HTMLElement;
  // open it (its page)
  await act(async () => { (row.querySelector('button.name-open') as HTMLButtonElement).click(); });
  const page = document.querySelector('.crs-page') as HTMLElement;
  expect(page).toBeTruthy();
  expect(document.body.textContent).toContain('1 of 2 videos watched');
  const notes = page.querySelector('textarea[aria-label="Notes for 2. JSX"]') as HTMLTextAreaElement;
  notes.value = 'props are read-only';
  await act(async () => { notes.dispatchEvent(new FocusEvent('blur')); notes.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
  expect(patches.find(([k, id]) => k === 'video' && id === 11)?.[2].notes).toBe('props are read-only');
  const t = page.querySelector('input[aria-label="Video title"]') as HTMLInputElement;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(t, '3. Hooks');
  await act(async () => { t.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { ([...page.querySelectorAll('button')].find((b) => b.textContent === 'Add') as HTMLButtonElement).click(); });
  expect(added.find(([k]) => k === 'video')?.[1]).toEqual(expect.objectContaining({ title: '3. Hooks', crs: '1', status: 'To watch' }));
});

it('adds and opens course-linked notes using the full-page Notes editor', async () => {
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as any;
  localStorage.setItem('lifemgr-view-crs', 'table');
  localStorage.setItem('lifemgr-editor-full', '0');
  data.note = [
    { id: 21, courseId: '1', title: 'Course checklist', html: '<p>Read the chapter</p>' },
    { id: 22, courseId: '2', title: 'Another course note' },
  ];
  const { Courses } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Courses)));
    await act(async () => host.querySelector<HTMLButtonElement>('.name-open')!.click());
    const notes = host.querySelector('[aria-label="Full-page course notes"]')!;
    expect(notes.textContent).toContain('Course checklist');
    expect(notes.textContent).not.toContain('Another course note');
    await act(async () => notes.querySelector<HTMLButtonElement>('.addbtn')!.click());
    const form = notes.querySelector<HTMLFormElement>('.modal-bg.full .note-form')!;
    const title = form.querySelector<HTMLInputElement>('[name="title"]')!;
    title.value = 'My React notes';
    const editor = form.querySelector('[contenteditable]')!;
    editor.innerHTML = '<h2>Hooks</h2>';
    expect(form.textContent).toContain('Save & exit');
    await act(async () => form.requestSubmit(form.querySelector<HTMLButtonElement>('[value="exit"]')!));
    expect(added.slice().reverse().find(([key]) => key === 'note')?.[1]).toMatchObject({
      title: 'My React notes', courseId: '1', html: '<h2>Hooks</h2>',
    });
    const savedNote = notes.querySelector<HTMLElement>('.ccard.note')!;
    await act(async () => savedNote.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    const full = notes.querySelector('.fullv')!;
    expect(full.querySelector('h1')?.textContent).toContain('Course checklist');
    expect(full.textContent).toContain('Read the chapter');
    await act(async () => [...full.querySelectorAll('button')].find(button => button.textContent?.includes('Edit'))!.click());
    expect(notes.querySelector('.modal-bg.full .note-form')).toBeTruthy();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete data.note;
    localStorage.removeItem('lifemgr-editor-full');
  }
});
