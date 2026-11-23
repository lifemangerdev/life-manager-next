// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: { dob: '1995-05-05' } }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🏠 Overview: ⊟ Collapse all folds every panel to its title; ⊞ Expand all opens them; one panel folds on its own', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Home } = await import('@/components/pages/home');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Home)); });
  const btn = (re: RegExp) => [...el.querySelectorAll('button')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement | undefined;
  expect(el.querySelectorAll('.ov-grid .ov-min').length).toBe(0);
  await act(async () => { btn(/Collapse all/)!.click(); });
  expect(el.querySelectorAll('.ov-grid .ov-min').length).toBe(8);
  expect(el.querySelector('.ov-grid')!.textContent).toContain('📅 Today’s schedule');
  expect(el.querySelectorAll('.life:not(.life-min)').length).toBe(0);
  expect(btn(/Collapse all/)).toBeUndefined();
  expect(JSON.parse(localStorage.getItem('lifemgr-ov-fold') || '{}').weather).toBe(true);
  await act(async () => { btn(/Expand all/)!.click(); });
  expect(el.querySelectorAll('.ov-grid .ov-min').length).toBe(0);
  await act(async () => { ([...el.querySelectorAll('.ov-x')].find((b) => /Weather/.test(b.getAttribute('aria-label') || '')) as HTMLButtonElement).click(); });
  expect(el.querySelectorAll('.ov-grid .ov-min').length).toBe(1);
});
