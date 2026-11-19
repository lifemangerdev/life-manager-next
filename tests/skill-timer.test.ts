// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const S: any = { prof: {} };
const data: Record<string, any[]> = { sk: [{ id: 4, title: 'Guitar', status: 'Learning' }], tt: [{ id: 1, todoId: 'sk:4', mins: 45, date: '2026-11-18' }] };
const store: any = { S, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey: (k: string, v: any) => { S[k] = v; }, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🛠️ a skill has ▶ to start the timer, and its time invested', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-sk', 'table');
  const { Skills } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Skills)); });
  const play = el.querySelector('button[aria-label="Start timer for Guitar"]') as HTMLButtonElement;
  expect(play).toBeTruthy();
  expect(el.textContent).toMatch(/45\s*m/);
  await act(async () => { play.click(); });
  expect(S.ttRun).toMatchObject({ task: 'Guitar', todoId: 'sk:4', cat: 'Study' });
});

it('✋ Skills can be arranged by dragging (each row has a handle)', async () => {
  data.sk.push({ id: 5, title: 'Piano', status: 'Learning' });
  const { Skills } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Skills)); });
  expect(el.querySelectorAll('.draghd').length).toBeGreaterThanOrEqual(2);
});

it('🔖 a skill card shows its status as a chip (gallery)', async () => {
  localStorage.setItem('lifemgr-view-sk', 'gallery');
  const { Skills } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Skills)); });
  const chip = el.querySelector('.sk-chip.sk-learning');
  expect(chip?.textContent).toBe('📖 Learning');
  expect([...el.querySelectorAll('.cgrid dt')].some((d) => /Status/.test(d.textContent || ''))).toBe(false);
});
