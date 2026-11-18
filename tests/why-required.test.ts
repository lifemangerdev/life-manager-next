// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const added: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: () => [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('💭 a goal can’t be saved without its Vision / purpose', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'goal', empty: '', editable: true })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /＋/.test(b.textContent || '')) as HTMLElement).click(); });
  const form = [...document.querySelectorAll('form')].pop() as HTMLFormElement;
  const set = (n: string, v: string) => { const x = form.querySelector(`[name="${n}"]`) as HTMLInputElement; if (x) { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(x), 'value')!.set!.call(x, v); x.dispatchEvent(new Event('input', { bubbles: true })); } };
  set('title', 'Run a marathon'); set('by', '2026-12-31'); set('share', 'Personal');
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  expect(document.body.textContent).toContain('Vision / purpose — why it matters is needed.');
  expect(added).toHaveLength(0);
  set('why', 'stay fit');
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 20)); });
  expect(document.body.textContent).not.toContain('Vision / purpose — why it matters is needed.');
});
