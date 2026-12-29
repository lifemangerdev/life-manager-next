// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const S: any = {
  prof: {},
  skinCarePacks: {
    face: [{ id: 'f1', name: 'Morning glow', items: ['1'] }],
    hair: [{ id: 'h1', name: 'Hair oiling', items: ['1'] }],
  },
};
const bud = [
  { id: 1, name: 'Aloe gel', cat: 'Hygiene & Grooming' },
  { id: 2, name: 'Coconut oil', cat: 'Hygiene & Grooming' },
];
vi.mock('@/lib/store', async (o) => ({
  ...(await o<any>()),
  useStore: () => ({
    S, list: (k: string) => (k === 'bud' ? bud : []), add() {}, del() {}, patch() {},
    setKey: (k: string, v: any) => { S[k] = v; }, replaceAll() {}, vault: 'off',
  }),
}));

it('🔗 Link budget items popup has a working search bar in both Skin care and Hair pack tabs', async () => {
  const { SkinCare } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(SkinCare)); });

  const openPicker = async (packName: string) => {
    const btn = [...el.querySelectorAll<HTMLButtonElement>('.skin-pack-action')]
      .find((b) => b.textContent?.includes('Link budget items') && b.closest('.skin-pack')?.textContent?.includes(packName))!;
    await act(async () => { btn.click(); });
    const pop = [...document.querySelectorAll<HTMLElement>('.modal, [role="dialog"], body > div')]
      .find((d) => d.querySelector('input[aria-label="Search budget items"]')) || document.body;
    return pop;
  };

  // Skin care (face) tab
  const facePop = await openPicker('Morning glow');
  expect(facePop.querySelector('input[aria-label="Search budget items"]')).not.toBeNull();
  const close = async () => {
    const done = [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'Done')!;
    await act(async () => { done.click(); });
  };
  await close();

  // Hair pack tab
  await act(async () => {
    ([...el.querySelectorAll<HTMLButtonElement>('[role=tab], .sub button')].find((b) => /Hair pack/.test(b.textContent || ''))!).click();
  });
  const hairPop = await openPicker('Hair oiling');
  const search = hairPop.querySelector<HTMLInputElement>('input[aria-label="Search budget items"]');
  expect(search).not.toBeNull();
  expect(document.body.textContent).toContain('Aloe gel');
  expect(document.body.textContent).toContain('Coconut oil');

  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setter.call(search!, 'Coconut');
    search!.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const popText = document.querySelector('.modal-bg')?.textContent || document.body.textContent || '';
  expect(popText).toContain('Coconut oil');
  expect(popText).not.toContain('Aloe gel');

  await close();
  await act(async () => { root.unmount(); });
  el.remove();
});
