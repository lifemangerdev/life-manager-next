// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {} }, list: (k: string) => (k === 'biz' ? [{ id: 7, name: 'Tiffin service' }] : k === 'wk' ? [{ id: 9, org: 'Acme', role: 'Designer' }] : []), add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🏢 Which job or business is a dropdown to search and pick, not a list of checkboxes', async () => {
  for (const k of ['goal', 'idea']) {
    const f = C[k].f.find((x) => x.l === 'Which job or business')!;
    expect(f.search, k).toBe(true);
  }
  const { RefMany } = await import('@/components/Crud');
  const f = C.goal.f.find((x) => x.l === 'Which job or business')!;
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h('form', null, h(RefMany, { f, initial: ['7'] }))); });
  expect(el.querySelector('input[type=checkbox]')).toBeNull();
  expect(el.querySelector('.refms')).toBeTruthy();
  expect((el.querySelector('input[type=hidden][name=biz]') as HTMLInputElement).value).toBe('7');
  expect(el.textContent).toContain('Tiffin service');
});
