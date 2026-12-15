// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const w = { id: 3, word: 'Serendipity', meaning: '', pos: 'Noun', subj: ['English'], status: 'Learning' };
const rows: Record<string, any[]> = { word: [w] };
const patch = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

const type = async (el: HTMLInputElement | HTMLTextAreaElement, v: string) => {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => { Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); });
};

it('✏️ a word’s meaning and other details are changed right in its details page', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  document.execCommand = () => false;
  const { WordSheet } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(WordSheet, { w, onClose() {}, onOpen() {} })); });
  const btn = (label: string) => document.querySelector(`button.wprop[aria-label^="${label}:"]`) as HTMLElement;
  // an empty meaning can be added
  expect(btn('Meaning').textContent).toContain('Add');
  await act(async () => { btn('Meaning').click(); });
  const ta = document.querySelector('textarea[aria-label="Meaning"]') as HTMLTextAreaElement;
  await type(ta, 'A happy accident');
  await act(async () => { ta.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); ta.blur(); });
  expect(patch.mock.calls.at(-1)!.slice(0, 2)).toEqual(['word', 3]);
  expect(patch.mock.calls.at(-1)![2]).toMatchObject({ meaning: 'A happy accident' });
  // a list (subjects) is comma separated; Enter saves
  await act(async () => { btn('Subjects').click(); });
  const inp = document.querySelector('input[aria-label="Subjects"]') as HTMLInputElement;
  await type(inp, 'English, Vocabulary');
  await act(async () => { inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  expect(patch.mock.calls.at(-1)![2]).toMatchObject({ subj: ['English', 'Vocabulary'] });
  // a choice saves as it's picked
  await act(async () => { btn('Part of speech').click(); });
  const sel = document.querySelector('select[aria-label="Part of speech"]') as HTMLSelectElement;
  await act(async () => { sel.value = 'Verb'; sel.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(patch.mock.calls.at(-1)![2]).toMatchObject({ pos: 'Verb' });
  // Esc leaves it as it was
  const n = patch.mock.calls.length;
  await act(async () => { btn('Example').click(); });
  const ex = document.querySelector('input[aria-label="Example"]') as HTMLInputElement;
  await type(ex, 'nope');
  await act(async () => { ex.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  expect(patch.mock.calls.length).toBe(n);
  // a tick box changes at once, however often
  const ck = document.querySelector('input[type=checkbox][aria-label="Is it a weakness of mine?"]') as HTMLInputElement;
  await act(async () => { ck.click(); });
  await act(async () => { ck.click(); });
  expect(patch.mock.calls.length).toBe(n + 2);
});

it('🖼️ a word’s cover photo can be set from a link, or removed, in its details page', async () => {
  const { WordSheet } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(WordSheet, { w: { ...w, photo: null }, onClose() {}, onOpen() {} })); });
  patch.mockClear();
  await act(async () => { ([...document.querySelectorAll('button')].find((b) => /Use a link/.test(b.textContent || '')) as HTMLElement).click(); });
  const inp = document.querySelector('input[aria-label="Cover photo link"]') as HTMLInputElement;
  await type(inp, 'https://example.com/cat.jpg');
  await act(async () => { inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  expect(patch.mock.calls.at(-1)![2].photo).toMatchObject({ type: 'link', url: 'https://example.com/cat.jpg' });
  await act(async () => { root.render(h(WordSheet, { w: { ...w, photo: { id: 'x', type: 'link', url: 'https://example.com/cat.jpg' } }, onClose() {}, onOpen() {} })); });
  await act(async () => { ([...document.querySelectorAll('button')].find((b) => /✕ Remove/.test(b.textContent || '')) as HTMLElement).click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  expect(patch.mock.calls.at(-1)![2]).toMatchObject({ photo: null, picTried: true });
  await act(async () => { root.unmount(); });
});

it('suggests saved subjects for the active comma-separated entry in Word notes', async () => {
  const { WordSheet } = await import('@/components/pages/lists');
  rows.wsub = [{ id: 1, name: 'Psychology' }, { id: 2, name: 'Physics' }, { id: 3, name: 'English' }];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(WordSheet, { w, onClose() {}, onOpen() {} })));
    const panel = host.querySelector('[role="dialog"]')!;
    const subjects = panel.querySelector<HTMLButtonElement>('button[aria-label^="Subjects:"]')!;
    await act(async () => subjects.click());
    const input = panel.querySelector<HTMLInputElement>('input[aria-label="Subjects"]')!;
    await type(input, 'psy');
    const options = [...panel.querySelectorAll('[role="option"]')];
    expect(options.map(option => option.textContent)).toEqual(['Psychology']);
    await act(async () => options[0].dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    const second = panel.querySelector('[role="option"]')!;
    expect(second.textContent).toBe('Physics');
    await act(async () => second.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    await act(async () => input.blur());
    expect(patch).toHaveBeenLastCalledWith('word', 3, expect.objectContaining({ subj: ['English', 'Psychology', 'Physics'] }));
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete rows.wsub;
  }
});
