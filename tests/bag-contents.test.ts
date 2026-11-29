// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Bags } from '@/components/pages/lists';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { patch } = vi.hoisted(() => ({ patch: vi.fn() }));
vi.mock('@/lib/store', async (original) => ({ ...(await original<any>()), useStore: () => ({ S: { prof: {} }, list: (k: string) => k === 'bag' ? [{ id: 1, name: 'Travel bag', inside: ['bud:1', 'bud:1'] }] : k === 'bud' ? [{ id: 1, name: 'Notebook', qty: 2, stock: true }] : [], patch, add() {}, del() {}, setKey() {}, vault: 'off' }) }));
it('shows one contents section and one stock control, while keeping one editable contents field', async () => {
  localStorage.clear();
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  await act(async () => root.render(h(Bags)));
  const switchView = async (label: string) => act(async () => {
    const button = [...el.querySelectorAll('.vtog button')].find((b) => b.textContent?.includes(label)) as HTMLButtonElement;
    expect(button).toBeTruthy(); button.click();
  });
  await switchView('List');
  const details = el.querySelector<HTMLDetailsElement>('.line details')!;
  expect(details.querySelector('summary')?.textContent).toContain("What's inside");
  expect(details.open).toBe(false);
  await act(async () => details.querySelector('summary')!.click());
  expect(details.open).toBe(true);
  expect(details.querySelectorAll('button[aria-label="Notebook: in stock"]')).toHaveLength(1);
  for (const view of ['Table', 'Gallery']) {
    await switchView(view);
    expect([...el.querySelectorAll('th, dt')].filter((n) => n.textContent?.includes("What's inside"))).toHaveLength(1);
    expect(el.querySelectorAll('button[aria-label="Notebook: in stock"]')).toHaveLength(1);
  }
  await act(async () => (el.querySelector('button[aria-label="Notebook: in stock"]') as HTMLButtonElement).click());
  expect(patch).toHaveBeenCalledWith('bud', 1, expect.objectContaining({ stock: false }));
  await act(async () => (el.querySelector('button[title="Edit"]') as HTMLButtonElement).click());
  expect(el.querySelectorAll('.modal [data-f="inside"]')).toHaveLength(1);
  await act(async () => root.unmount()); el.remove();
});
