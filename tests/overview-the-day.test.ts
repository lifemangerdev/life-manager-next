// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { NAV } from '@/lib/config';
import { routePath } from '@/lib/slug';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: { dob: '2004-01-01' } }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📋 Lists › Life left & coming contains the life countdown moved off Overview', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Home, LifeLeftComing } = await import('@/components/pages/home');
  expect(NAV.find((item) => item.k === 'lists')?.subs.some((item) => item.k === 'lifeLeft' && item.t === 'Life left & coming')).toBe(true);
  expect(routePath('lists', 'lifeLeft')).toBe('/lists/life-left-coming');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => { root.render(h(Home)); });
    expect(el.textContent).not.toContain('Today is day');
    expect(el.textContent).not.toContain('Based on a life expectancy');
    await act(async () => { root.render(h(LifeLeftComing)); });
    const page = el.querySelector('section[aria-label="Life left and coming"]') as HTMLElement;
    expect(page.textContent).toContain('Life left & coming');
    expect(page.textContent).toContain('Today is day');
    expect(page.textContent).toContain('of your life');
    expect(page.textContent).toContain('Based on a life expectancy');
    const weeks = [...page.querySelectorAll('button')].find((button) => button.textContent?.includes('Life in weeks'))!;
    await act(async () => { weeks.click(); });
    const grid = page.querySelector<HTMLElement>('[aria-label^="Life in weeks:"]')!;
    expect(grid.querySelector('.life-weeks-grid .lived')).not.toBeNull();
    expect(JSON.parse(localStorage.getItem('lifemgr-life-view') || '{}').passed).toBe('weeks');
  } finally {
    await act(async () => root.unmount());
    el.remove();
  }
});
