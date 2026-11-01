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
  const { Subjects } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Subjects)); });
  expect(subs.map((s) => s.name)).toContain('Astronomy');
  await act(async () => { root.render(h(Subjects)); });
  expect(el.textContent).toContain('Psychology');
  expect(el.textContent).toContain('🔤 1');
  const btn = [...el.querySelectorAll('button')].find((b) => b.textContent === '🔤 1') as HTMLElement;
  await act(async () => { btn.click(); });
  expect(document.querySelector('.modal')?.textContent).toMatch(/Bias|GDP/);
});

it('starts with the usual subjects, and keeps yours afterwards', async () => {
  const { upgrade } = await import('@/lib/upgrade');
  expect(upgrade({}).wsub.map((s: any) => s.name)).toContain('Marketing');
  expect(upgrade({ wsub: [] }).wsub).toEqual([]);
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
