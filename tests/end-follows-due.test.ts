// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const change = (form: HTMLFormElement, name: string, v: string) => {
  const i = form.elements.namedItem(name) as HTMLInputElement;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v);
  i.dispatchEvent(new Event('input', { bubbles: true }));
  i.dispatchEvent(new Event('change', { bubbles: true }));
};

it('⏰ End time follows the Due / Deadline time until it’s changed by hand (to-dos and goals)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  for (const [k, due] of [['todo', 'dueT'], ['goal', 'byT']] as const) {
    const el = document.createElement('div'); document.body.append(el);
    let api: any;
    await act(async () => { createRoot(el).render(h(Crud as any, { k, empty: '', editable: true, controller: (a: any) => (api = a) })); });
    await act(async () => { api.add(); });
    const form = el.querySelector('form') as HTMLFormElement;
    const to = () => (form.elements.namedItem('to') as HTMLInputElement).value;
    expect(form.elements.namedItem('from'), k).toBeTruthy();
    await act(async () => { change(form, due, '17:00'); });
    expect(to(), k).toBe('17:00');
    await act(async () => { change(form, due, '18:00'); });
    expect(to(), k).toBe('18:00');
    // changed by hand: it stays
    await act(async () => { change(form, 'to', '16:30'); change(form, due, '19:00'); });
    expect(to(), k).toBe('16:30');
  }
});
