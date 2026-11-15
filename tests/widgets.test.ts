// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { WIDGETS, widgetBySlug, widgetManifest } from '@/lib/widgets';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('📲 each main page is its own home-screen app, opening on that page', () => {
  const s = widgetBySlug('schedule')!;
  expect(s.path).toBe('/schedule');
  expect(widgetBySlug('diet')!.path).toBe('/diet');
  const m = widgetManifest(s);
  expect(m).toMatchObject({ id: '/w/schedule', start_url: '/w/schedule?open=1', scope: '/', display: 'standalone' });
  expect(new Set(WIDGETS.map((w) => w.slug)).size).toBe(WIDGETS.length);
  expect(WIDGETS.some((w) => w.k === 'feedback')).toBe(false);
});

it('opened from its icon (?open=1) it goes straight to the page; in the browser it shows how to add it', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const replace = vi.fn();
  const { WidgetInstall } = await import('@/components/WidgetInstall');
  const loc = window.location;
  Object.defineProperty(window, 'location', { configurable: true, value: { ...loc, search: '?open=1', replace } });
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(WidgetInstall, { w: widgetBySlug('diet')! })); });
  expect(replace).toHaveBeenCalledWith('/diet');
  Object.defineProperty(window, 'location', { configurable: true, value: { ...loc, search: '', replace } });
  const el2 = document.createElement('div'); document.body.append(el2);
  await act(async () => { createRoot(el2).render(h(WidgetInstall, { w: widgetBySlug('diet')! })); });
  expect(el2.textContent).toContain('Put Diet on your home screen');
  Object.defineProperty(window, 'location', { configurable: true, value: loc });
});
