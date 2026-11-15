// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';
import { takeJournalEntry } from '@/lib/journalLink';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { jr: [{ id: 77, date: today() }], video: [{ id: 5, title: 'React in 100 seconds', status: 'To watch' }] };
const keys: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey: (k: string, v: any) => keys.push([k, v]), replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📓 Today (bottom right) opens today’s journal entry; not shown on the Journal page', async () => {
  const { JournalFab } = await import('@/components/JournalFab');
  const go = vi.fn();
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(JournalFab, { go })); });
  await act(async () => { (el.querySelector('.jr-fab') as HTMLButtonElement).click(); });
  expect(go).toHaveBeenCalledWith('jr', 'x');
  expect(takeJournalEntry()).toBe(77);
  const el2 = document.createElement('div'); document.body.append(el2);
  await act(async () => { createRoot(el2).render(h(JournalFab, { go, here: true })); });
  expect(el2.querySelector('.jr-fab')).toBeNull();
});

it('▶ videos have a timer button and their time invested', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-video', 'table');
  const { Videos } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Videos)); });
  const b = el.querySelector('button[aria-label="Start timer for React in 100 seconds"]') as HTMLButtonElement;
  expect(b).toBeTruthy();
  await act(async () => { b.click(); });
  expect(keys.find(([, v]) => v?.todoId === 'video:5')?.[1]).toMatchObject({ task: 'React in 100 seconds', cat: 'Study' });
});
