// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { word: [{ id: 1, word: 'I put things off', weak: true, status: 'Learning', date: '2026-11-01', pos: 'Phrase / Idiom', meaning: 'Procrastination' }] };
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Weaknesses views leave out status, date learned, “is it a weakness of mine?” and part of speech', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Weaknesses } = await import('@/components/pages/lists');
  for (const view of ['table', 'gallery', 'list']) {
    localStorage.setItem('lifemgr-view-word', view);
    const el = document.createElement('div'); document.body.append(el);
    const root = createRoot(el);
    await act(async () => { root.render(h(Weaknesses)); });
    // the page's own help text (above the list) names the field; only the list itself counts
    const copy = el.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('.hint').forEach((x) => x.remove());
    const txt = copy.textContent || '';
    expect(txt, view).toContain('I put things off');
    for (const gone of ['Phrase / Idiom', 'Learning', 'Is it a weakness of mine', 'Date learned']) expect(txt, `${view}: ${gone}`).not.toContain(gone);
    await act(async () => { root.unmount(); });
  }
});
