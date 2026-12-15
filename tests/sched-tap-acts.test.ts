// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { readFileSync } from 'fs';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { schi: [{ id: 1, title: 'Wake up', from: '05:00', to: '05:30' }, { id: 2, title: 'Read', from: '06:00', to: '06:30' }], sch: [], hab: [], tt: [] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('📱 schedule list view: a row’s ✏️ ⧉ ✕ show only once it’s tapped (on a phone)', async () => {
  localStorage.clear();
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud, { k: 'schi', editable: true, duplicable: true, tapActs: true })); });
  expect(el.querySelector('.lines.tapacts')).toBeTruthy();
  const line = () => [...el.querySelectorAll('.line')].find((l) => /Wake up/.test(l.textContent || '')) as HTMLElement;
  expect(line().classList.contains('acts-on')).toBe(false);
  await act(async () => { (line().querySelector('.line-body') as HTMLElement).click(); });
  expect(line().classList.contains('acts-on')).toBe(true);
  expect(el.querySelectorAll('.line.acts-on').length).toBe(1);
  await act(async () => { (line().querySelector('.line-body') as HTMLElement).click(); });
  expect(line().classList.contains('acts-on')).toBe(false);
  const css = readFileSync('app/globals.css', 'utf8');
  expect(css).toContain('.lines.tapacts .line:not(.acts-on) .ract{display:none}');
  expect(css).toMatch(/@media\s*\(max-width:\s*700px\)\s*\{\s*:is\(\.chk-schedule-list,\.dayv-subs\) \.schedule-sub-edit\{display:none\}\s*\}/);
  const src = readFileSync('components/pages/planner.tsx', 'utf8');
  expect(src.match(/\n\s+tapActs\n/g)?.length).toBe(3);
});
