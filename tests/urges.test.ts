// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const added: any[] = [];
const data: Record<string, any[]> = { urge: [{ id: 1, date: '2026-11-01', what: '📺 Watch TV', outcome: '🫠 Gave in' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🌊 Feelings, mood & urges has an Urges tab: pick an urge, tap what you did, it’s logged', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Moods } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Moods)); });
  const tab = [...el.querySelectorAll('[role=tab], .sub button')].find((b) => b.textContent?.includes('Urges')) as HTMLButtonElement;
  await act(async () => { tab.click(); });
  const chip = [...el.querySelectorAll('.urge-chip')] as HTMLButtonElement[];
  expect(chip[0].textContent).toBe('📺 Watch TV'); // yours first
  await act(async () => { chip.find((c) => c.textContent === '🍺 Alcohol')!.click(); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '💪 Resisted') as HTMLButtonElement).click(); });
  expect(added[0][0]).toBe('urge');
  expect(added[0][1]).toMatchObject({ what: '🍺 Alcohol', outcome: '💪 Resisted' });
});
