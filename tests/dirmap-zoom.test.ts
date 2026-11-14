// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const vi_ = vi;
const link = (lat: number, lon: number) => `https://www.google.com/maps/@${lat},${lon},17z/data=!3d${lat}!4d${lon}`;
// three places 1–4 km north of you (together when the compass fits a far place), one 50 km east
const data: Record<string, any[]> = {
  hotel: [
    { id: 1, name: 'A Hotel', addr: link(28.469, 77.0300) }, { id: 2, name: 'B Hotel', addr: link(28.4745, 77.0303) }, { id: 3, name: 'C Hotel', addr: link(28.4785, 77.0297) },
    { id: 4, name: 'Far Hotel', addr: link(28.46, 77.50) },
  ],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi_.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('crowded places become a numbered bubble; a smaller reach (5 km … 30 km+) spreads them out; the list by direction has them all', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (ok: any) => ok({ coords: { latitude: 28.46, longitude: 77.03 } }) } });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403, json: async () => ({}) })));
  localStorage.setItem('lifemgr-dist-on', '1'); localStorage.removeItem('lifemgr-dist'); localStorage.removeItem('lifemgr-places-view');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); await new Promise((r) => setTimeout(r, 30)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '🧭 By direction') as HTMLButtonElement).click(); await new Promise((r) => setTimeout(r, 30)); });
  const bubble = () => el.querySelector('.dm-cl');
  expect(+bubble()!.querySelector('.dm-cn')!.textContent!).toBeGreaterThanOrEqual(2);
  expect([...el.querySelectorAll('.dm-tools button')].map((b) => b.textContent)).toEqual(['5 km', '10 km', '15 km', '20 km', '25 km', '30 km+']);
  // a click lists them to pick from
  await act(async () => { bubble()!.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  expect(el.querySelector('.dm-group')!.textContent).toMatch(/\d places here/);
  expect(el.querySelector('.dm-group')!.textContent).toContain('B Hotel');
  // zoom in until they separate
  const reach = (t: string) => act(async () => { ([...el.querySelectorAll('.dm-tools button')].find((b) => b.textContent === t) as HTMLButtonElement).click(); });
  await reach('5 km');
  expect(bubble()).toBeNull();
  const names = [...el.querySelectorAll('.dm-pt title')].map((t) => t.textContent || '');
  expect(names.filter((n) => /A Hotel|B Hotel|C Hotel/.test(n))).toHaveLength(3);
  // the far one is still there, faded on the edge
  expect(el.querySelector('.dm-out title')!.textContent).toContain('Far Hotel');
  expect(el.textContent).toMatch(/1 farther \(faded on the edge\)/);
  // 30 km+: everything again
  await reach('30 km+');
  expect(bubble()).not.toBeNull();
  // the list by direction
  const list = el.querySelector('.dm-list')!.textContent || '';
  expect(list).toContain('North');
  expect(list).toContain('East');
  expect(list).toContain('Far Hotel');
  vi.unstubAllGlobals();
});
