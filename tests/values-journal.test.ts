// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('💎 a value’s form: Main (name, photo, whose value, what it means), then Others; every field in one', () => {
  expect(C.val.sections![0]).toEqual(['📝 Main', ['name', 'photo', 'biz', 'meaning']]);
  const listed = C.val.sections!.flatMap(([, ns]) => ns);
  for (const f of C.val.f) expect(listed).toContain(f.n);
});

it('📓 no ＋ Add for the journal: entries are made for you', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Journal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Journal)); });
  expect(el.textContent).not.toContain('Add journal entry');
  expect(el.textContent).toContain('made for you');
});
