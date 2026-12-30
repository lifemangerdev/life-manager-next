// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const ideas = [
  { id: 1, title: 'Smart garden', status: 'New', photo: { id: 'p1', url: 'https://example.com/garden.png', name: 'garden.png' } },
  { id: 2, title: 'Newsletter', status: 'Exploring' },
];
vi.mock('@/lib/store', async (o) => ({
  ...(await o<any>()),
  useStore: () => ({
    S: { prof: {}, me: {} },
    list: (key: string) => (key === 'idea' ? ideas : []),
    add() {}, patch() {}, del() {}, setKey() {}, vault: 'off', readOnly: false,
  }),
}));

it('🖼️ Ideas (Idea list) each have a Cover photo field shown as cover on the idea', async () => {
  const { C } = await import('@/lib/config');
  const pf = C.idea.f.find((f) => f.n === 'photo')!;
  expect(pf).toMatchObject({ l: 'Cover photo', t: 'file', img: true, opt: true });
  expect(C.idea.f.findIndex((f) => f.n === 'photo')).toBe(C.idea.f.findIndex((f) => f.n === 'title') + 1);

  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  localStorage.clear();
  const { Ideas } = await import('@/components/pages/lists');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => { root.render(createElement(Ideas)); });

    // Default list view: cover thumbnail beside the idea's title (no placeholder box for an idea without one)
    const pics = [...host.querySelectorAll('img.line-pic')].map((img) => img.getAttribute('src'));
    expect(pics).toContain('https://example.com/garden.png');

    // Table view: cover sits next to the title, not in its own column
    const tableBtn = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => /Table/.test(b.textContent || '') && !b.closest('[hidden]'));
    if (tableBtn) {
      await act(async () => { tableBtn.click(); });
      const titleImg = host.querySelector('td.tname img.tpic');
      expect(titleImg?.getAttribute('src')).toBe('https://example.com/garden.png');
      expect([...host.querySelectorAll('thead th')].some((th) => th.textContent?.includes('Cover photo'))).toBe(false);
    }

    // Gallery view: full-width cover photo on the card
    const galBtn = [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => /Gallery/.test(b.textContent || '') && !b.closest('[hidden]'));
    expect(galBtn).toBeTruthy();
    await act(async () => { galBtn.click(); });
    const covers = [...host.querySelectorAll('img.cph')].map((img) => img.getAttribute('src'));
    expect(covers).toContain('https://example.com/garden.png');

    // Add Idea form has the Cover photo picker (upload, paste or photo link)
    const addBtn = [...host.querySelectorAll<HTMLButtonElement>('button.addbtn')].find((b) => !b.closest('[hidden]'))!;
    await act(async () => { addBtn.click(); });
    const form = [...document.querySelectorAll('form')].pop()!;
    const wrap = form.querySelector('[data-f="photo"]') as HTMLElement;
    expect(wrap).toBeTruthy();
    expect(wrap.textContent).toContain('Cover photo');
    expect(wrap.textContent).toContain('optional');
    const fileIn = wrap.querySelector('input[type="file"][name="photo"]') as HTMLInputElement;
    expect(fileIn?.getAttribute('accept')).toBe('image/*');
    expect(wrap.querySelector('input[name="photo__url"]')).toBeTruthy();
  } finally {
    await act(async () => { root.unmount(); });
    host.remove();
    vi.unstubAllGlobals();
  }
});
