// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const add = vi.fn();
const skills = [{ id: 1, title: 'Typography', status: 'Learning', respect: 'high' }];
vi.mock('@/lib/store', async (o) => ({
  ...(await o<any>()),
  useStore: () => ({
    S: { prof: {} },
    list: (key: string) => (key === 'sk' ? skills : []),
    add, patch() {}, del() {}, setKey() {}, vault: 'off', readOnly: false,
  }),
}));

it('skills have a Respect field (low / high) in the form and filter', async () => {
  const { C } = await import('@/lib/config');
  const rf = C.sk.f.find((f) => f.n === 'respect')!;
  expect(rf).toMatchObject({ l: 'Respect', t: 'select', o: ['low', 'high'], filter: true });
  expect(C.sk.sections![0][1]).toContain('respect');

  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const { Skills } = await import('@/components/pages/lists');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(Skills)));
    const addBtn = [...host.querySelectorAll<HTMLButtonElement>('button.addbtn')].find((b) => !b.closest('[hidden]'))!;
    expect(addBtn).toBeTruthy();
    await act(async () => addBtn.click());
    const form = [...document.querySelectorAll('form')].pop()!;
    const sel = form.querySelector('select[name="respect"]') as HTMLSelectElement | null;
    expect(sel).toBeTruthy();
    expect(sel!.getAttribute('data-respect')).toBe('');
    expect([...sel!.querySelectorAll('option')].map((o) => o.value)).toEqual(['', 'low', 'high']);
    const css = (await import('node:fs')).readFileSync('app/globals.css', 'utf8');
    expect(css).toMatch(/select\[data-respect\] option\[value="low"\][^{]*\{[^}]*#d63830/);
    expect(css).toMatch(/select\[data-respect\] option\[value="high"\][^{]*\{[^}]*#249654/);

    const setInput = (el: HTMLInputElement | HTMLSelectElement, value: string) => {
      const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
      el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    };
    const titleInput = form.querySelector('input[name="title"]') as HTMLInputElement;
    setInput(titleInput, 'Public speaking');
    setInput(sel!, 'high');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(add.mock.calls.some((c) => c[0] === 'sk' && c[1]?.title === 'Public speaking' && c[1]?.respect === 'high')).toBe(true);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
