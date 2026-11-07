// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const sections = async (k: string) => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud as any, { k, empty: '', editable: true })); });
  const add = [...el.querySelectorAll('button')].find((b) => /＋/.test(b.textContent || '')) as HTMLElement;
  await act(async () => { add.click(); });
  const form = [...document.querySelectorAll('form')].pop()!;
  return Object.fromEntries([...form.querySelectorAll('fieldset.fsect')].map((fs) => [fs.querySelector('legend')!.textContent, [...fs.querySelectorAll('[data-f]')].map((x) => (x as HTMLElement).dataset.f)]));
};

it('the add goal form is in three sections: Main, Time & priority, Others', async () => {
  const s = await sections('goal');
  expect(Object.keys(s)).toEqual(['📝 Main', '⏱️ Time & priority', '🗂️ Others']);
  for (const n of ['title', 'kind', 'steps', 'area']) expect(s['📝 Main']).toContain(n);
  for (const n of ['status', 'start', 'by', 'important', 'urgent']) expect(s['⏱️ Time & priority']).toContain(n);
  for (const n of ['notes', 'pics']) expect(s['🗂️ Others']).toContain(n);
});

it('the add task form too, with notes', async () => {
  const s = await sections('todo');
  expect(Object.keys(s)).toEqual(['📝 Main', '⏱️ Time & priority', '🗂️ Others']);
  for (const n of ['text', 'cat']) expect(s['📝 Main']).toContain(n);
  for (const n of ['status', 'due', 'important', 'urgent']) expect(s['⏱️ Time & priority']).toContain(n);
  for (const n of ['notes', 'pics']) expect(s['🗂️ Others']).toContain(n);
});

it('a goal’s cover photo is in Main', async () => {
  const s = await sections('goal');
  expect(s['📝 Main'].slice(0, 2)).toEqual(['title', 'photo']);
  expect(s['🗂️ Others']).not.toContain('photo');
});
