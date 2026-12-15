// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let words: any[] = [{ id: 1, word: 'Bias', subj: ['Psychology'], status: 'Not started', pos: 'Noun' }, { id: 2, word: 'GDP', subj: ['Economics', 'Astronomy'], status: 'Not started', pos: 'Noun' }, { id: 3, word: 'Old', subj: ['Psychology'], arch: true, pos: 'Noun' }];
let subs: any[] = [{ id: 1, name: 'Psychology' }, { id: 2, name: 'Economics' }];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'word' ? words : k === 'wsub' ? subs : []), add() {}, del: (k: string, id: any) => { subs = subs.filter((s) => s.id !== id); }, patch: (k: string, id: any, c: any) => { subs = subs.map((s) => (s.id === id ? { ...s, ...c } : s)); }, setKey: (k: string, v: any) => { if (k === 'word') words = v; if (k === 'wsub') subs = v; }, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('lists subjects with their word counts, picks up typed ones, and opens a subject’s words', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-wsub', 'table');
  localStorage.setItem('lifemgr-view-word', 'table');
  const { Subjects } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => { root.render(h(Subjects)); });
    expect(subs.map((s) => s.name)).toContain('Astronomy');
    await act(async () => { root.render(h(Subjects)); });
    expect(el.textContent).toContain('Psychology');
    const row = [...el.querySelectorAll('tbody tr')].find((item) => item.textContent?.includes('Psychology'))!;
    const btn = [...row.querySelectorAll('button')].find((b) => b.textContent === '🔤 1') as HTMLElement;
    await act(async () => { btn.click(); });
    const page = document.querySelector('.fullv');
    expect(page?.textContent).toContain('Bias');
    expect(page?.textContent).not.toContain('GDP');
    const view = page?.querySelector('[aria-label="View"]');
    for (const label of ['Table', 'Gallery', 'List']) {
      const option = [...(view?.querySelectorAll('button') || [])].find((button) => button.textContent?.includes(label)) as HTMLButtonElement;
      expect(option).toBeTruthy();
      await act(async () => { option.click(); });
      expect(option.getAttribute('aria-pressed')).toBe('true');
    }
  } finally {
    await act(async () => root.unmount());
    el.remove();
    localStorage.removeItem('lifemgr-view-wsub');
    localStorage.removeItem('lifemgr-view-word');
  }
});

it('starts with the usual subjects, and keeps yours afterwards', async () => {
  const { upgrade } = await import('@/lib/upgrade');
  expect(upgrade({}).wsub.map((s: any) => s.name)).toContain('Marketing');
  expect(upgrade({ wsub: [] }).wsub).toEqual([]);
});

it('shows only favourite subjects in the Favourites tab', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Subjects } = await import('@/components/pages/lists');
  const previous = subs;
  subs = [{ id: 21, name: 'Psychology', fav: true }, { id: 22, name: 'Economics', fav: false }];
  localStorage.setItem('lifemgr-view-wsub', 'table');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Subjects)));
    const favTab = [...host.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find((tab) => tab.textContent?.includes('Favourites'))!;
    await act(async () => favTab.click());
    const rows = [...host.querySelectorAll('tbody tr')].map((row) => row.textContent || '');
    expect(rows.some((text) => text.includes('Psychology'))).toBe(true);
    expect(rows.some((text) => text.includes('Economics'))).toBe(false);
    expect(favTab.getAttribute('aria-selected')).toBe('true');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    subs = previous;
    localStorage.removeItem('lifemgr-view-wsub');
  }
});

it('a subject put on a word joins the Subjects list at once, without repeats', async () => {
  const { withSubjects } = await import('@/lib/wordsubjects');
  const prev = { word: [], wsub: [{ id: 1, name: 'Psychology' }] };
  const next = withSubjects(prev, { ...prev, word: [{ id: 1, word: 'x', subj: ['psychology', 'Astronomy', 'astronomy'] }] });
  expect(next.wsub.map((s: any) => s.name)).toEqual(['Psychology', 'Astronomy']);
  // nothing happens unless words changed: deleting a subject doesn't bring it back before its words are updated
  const same = { word: [{ id: 1, subj: ['Gone'] }], wsub: [] };
  expect(withSubjects(same, { ...same, wsub: [] }).wsub).toEqual([]);
});

it('assigns a parent to an existing subject and nests it under that parent', async () => {
  const { Subjects } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const previous = subs;
  subs = [...subs, { id: 101, name: 'Macroeconomics' }];
  localStorage.setItem('lifemgr-view-wsub', 'table');
  const render = () => act(async () => root.render(h(Subjects)));
  const row = (name: string) => [...host.querySelectorAll('tbody tr')].find((node) => node.textContent?.includes(name))!;
  try {
    await render();
    await act(async () => row('Macroeconomics').querySelector<HTMLButtonElement>('button[title="Edit"]')!.click());
    const form = host.querySelector<HTMLFormElement>('[role="dialog"] form')!;
    await act(async () => form.querySelector<HTMLInputElement>('[aria-label="Parent subject"]')!.focus());
    const option = [...form.querySelectorAll('li')].find((node) => node.textContent?.trim() === 'Economics')!;
    await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })));
    await act(async () => form.requestSubmit());
    expect(subs.find((subject) => subject.id === 101)?.parent).toBe('2');
    await render();
    expect(row('Macroeconomics').querySelector('.subarrow')).toBeTruthy();
    expect(row('Macroeconomics').previousElementSibling).toBe(row('Economics'));
  } finally {
    await act(async () => root.unmount());
    host.remove();
    subs = previous;
    localStorage.removeItem('lifemgr-view-wsub');
  }
});
