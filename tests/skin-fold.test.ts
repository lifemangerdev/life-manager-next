// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const S: any = { prof: {}, skinCarePacks: { face: [{ id: 'p1', name: 'Morning glow', items: ['1'] }] } };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S, list: (k: string) => (k === 'bud' ? [{ id: 1, name: 'Aloe gel', cat: 'Hygiene & Grooming' }] : []), add() {}, del() {}, patch() {}, setKey: (k: string, v: any) => { S[k] = v; }, replaceAll() {}, vault: 'off' }) }));

it('🧴 a skin care pack card folds and unfolds on its name', async () => {
  const { Clothing } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Clothing)); });
  await act(async () => { ([...el.querySelectorAll('[role=tab], .sub button')].find((b) => /Skin care/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const pack = () => [...el.querySelectorAll('.skin-pack')].pop() as HTMLElement;
  expect(pack().textContent).toContain('Aloe gel');
  await act(async () => { (pack().querySelector('.skin-fold') as HTMLButtonElement).click(); });
  expect(pack().textContent).not.toContain('Aloe gel');
  expect(pack().textContent).toContain('1 item');
  await act(async () => { (pack().querySelector('.skin-fold') as HTMLButtonElement).click(); });
  expect(pack().textContent).toContain('Aloe gel');
});
