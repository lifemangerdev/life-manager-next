// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { video: [
  { id: 1, title: 'Long talk', url: 'https://youtu.be/a', dur: 45, status: 'To watch', creator: 'TED', plat: 'YouTube' },
  { id: 2, title: 'Quick tip', url: 'https://www.youtube.com/shorts/b', dur: 1, status: 'To watch', creator: 'TED', plat: 'YouTube' },
] };
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Videos has All, Videos, Shorts (Reels) and Analytics, each showing the right ones', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Videos } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Videos)); });
  const tab = async (re: RegExp) => { await act(async () => { ([...el.querySelectorAll('.sub button')].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  const names = [...el.querySelectorAll('.sub')][0].textContent || '';
  expect(names).toMatch(/All.*Videos.*Shorts \(Reels\).*Analytics/);
  expect(el.textContent).toContain('Long talk'); expect(el.textContent).toContain('Quick tip');
  // one 📊 Analytics tab, at the top: none again on the second level
  expect([...el.querySelectorAll('.sub button')].filter((b) => /Analytics/.test(b.textContent || '')).length).toBe(1);
  await tab(/^▶️ Videos$/);
  expect(el.textContent).toContain('Long talk'); expect(el.textContent).not.toContain('Quick tip');
  await tab(/Shorts \(Reels\)/);
  expect(el.textContent).toContain('Quick tip'); expect(el.textContent).not.toContain('Long talk');
  await tab(/Analytics/);
  expect(el.textContent).toContain('Top creators');
});
