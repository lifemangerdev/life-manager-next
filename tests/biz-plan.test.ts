// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { biz: [{ id: 5, name: 'Owala’s Kitchen', plan: { summary: 'Home-style meals' } }] };
const patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch: (k: string, id: number, c: any) => patches.push([k, id, c]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📝 a business’s page has its Business plan, saved section by section', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { WorkPage, PLAN_SECTIONS } = await import('@/components/WorkPage');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(WorkPage, { bizKey: '5', title: 'Owala’s Kitchen', onClose: () => {} })); });
  const tab = [...document.querySelectorAll('[role=tab]')].find((b) => /Business plan/.test(b.textContent || '')) as HTMLButtonElement;
  expect(tab.textContent).toContain(`(1/${PLAN_SECTIONS.length})`);
  await act(async () => { tab.click(); });
  const box = document.querySelector('textarea[aria-label="Problem"]') as HTMLTextAreaElement;
  expect(box).toBeTruthy();
  expect((document.querySelector('textarea[aria-label="Executive summary"]') as HTMLTextAreaElement).value).toBe('Home-style meals');
  box.value = 'Office workers want home food';
  await act(async () => { box.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
  expect(patches.at(-1)).toMatchObject(['biz', 5, { plan: { summary: 'Home-style meals', problem: 'Office workers want home food' } }]);
});

it('📝 a job’s page has no business plan', async () => {
  const { WorkPage } = await import('@/components/WorkPage');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(WorkPage, { bizKey: 'wk:3', title: 'Job', onClose: () => {} })); });
  expect([...el.querySelectorAll('[role=tab]')].some((b) => /Business plan/.test(b.textContent || ''))).toBe(false);
});
