// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const put = vi.fn(async () => {}), remove = vi.fn(async () => {});
const added: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: () => [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store, attDB: { put, remove, get: async () => null, all: async () => [] }, shrinkImage: async () => ({ data: 'data:x' }) }));

it('keeps the chosen, stores new uploads, and removes what was taken away', async () => {
  const { readMorePics } = await import('@/components/Crud');
  const a = { id: 'a', name: 'a', type: 'image/jpeg' }, b = { id: 'b', name: 'b', type: 'image/jpeg' };
  const fd = new FormData();
  fd.append('__pics_keep', JSON.stringify(a));
  fd.append('__pics', new File(['x'], 'one.png', { type: 'image/png' }));
  fd.append('__pics', new File(['y'], 'two.jpg', { type: 'image/jpeg' }));
  const r: any = await readMorePics(fd, [a, b], 'todo-1');
  expect(r.v).toHaveLength(3);
  expect(new Set(r.v.map((x: any) => x.id)).size).toBe(3);
  expect(put).toHaveBeenCalledTimes(2);
  expect(remove).toHaveBeenCalledTimes(1);
  expect(remove).toHaveBeenCalledWith('b');
  const bad = new FormData();
  bad.append('__pics', new File(['x'], 'a.pdf', { type: 'application/pdf' }));
  expect(await readMorePics(bad, [], 'todo-1')).toHaveProperty('err');
});

it('the todo, habit, schedule, budget and word forms offer it, and links save with the row', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  for (const k of ['todo', 'hab', 'sch', 'bud', 'word']) {
    const el = document.createElement('div'); document.body.append(el);
    const root = createRoot(el);
    await act(async () => { root.render(h(Crud as any, { k, empty: '', editable: true })); });
    await act(async () => { ([...el.querySelectorAll('button')].find((b) => /^＋/.test(b.textContent || '')) as HTMLElement).click(); });
    expect(el.querySelector('.morepics'), k).toBeTruthy();
    await act(async () => { root.unmount(); });
  }
  const el = document.createElement('div'); document.body.append(el);
  store.list = (k: string) => (k === 'word' ? [{ id: 1e12, word: 'w', pos: 'Noun', status: 'Learning', pics: [{ id: 'l', url: 'https://x.test/a.jpg', type: 'link', name: 'a' }, { id: 'm', url: 'https://x.test/b.jpg', type: 'link', name: 'b' }] }] : []);
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'word', empty: '', editable: true })); });
  expect(el.querySelectorAll('.picstrip img').length).toBe(2);
});
