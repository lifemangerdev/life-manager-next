// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: { dob: '2004-01-01' } }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🏠 Overview: 🌱 Day of your life, ⏳ years left and 📸 On this day sit in one “🌅 The day” toggle', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Home } = await import('@/components/pages/home');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Home)); });
  const day = el.querySelector('section[aria-label="The day"]') as HTMLElement;
  const tog = day.querySelector('.ov-day-h') as HTMLButtonElement;
  expect(tog.textContent).toContain('The day');
  expect(day.textContent).toContain('of your life');
  expect(day.textContent).toMatch(/years left|expected/);
  await act(async () => { tog.click(); });
  expect(tog.getAttribute('aria-expanded')).toBe('false');
  expect(day.querySelectorAll('.life:not(.ov-day-h)').length).toBe(0);
  expect(tog.textContent).toMatch(/Day [\d,]+ of your life/);
  expect(JSON.parse(localStorage.getItem('lifemgr-ov-fold') || '{}').day).toBe(true);
});
