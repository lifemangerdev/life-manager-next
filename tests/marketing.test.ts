// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C, NAV } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const photos = [
  { id: 1, date: '2026-11-01', album: 'Social media', caption: 'Diwali offer', share: 'Work', pstatus: 'Scheduled', th: 'data:,' },
  { id: 2, date: '2026-11-02', album: 'Social media', caption: 'New menu', share: 'Work', th: 'data:,' },
  { id: 3, date: '2026-11-03', album: 'Family', caption: 'Trip', th: 'data:,' },
];
const data: Record<string, any[]> = { camp: [{ id: 1, name: 'Diwali week', cstatus: 'Running', budget: 10000, spent: 4000, leads: 40, sales: 8, side: 'Professional' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store, usePhotos: () => ({ photos, reload: async () => {} }), useFullSrc: () => '', photoDB: { put: async () => {}, remove: async () => {} } }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

it('📣 Marketing is a Work-mode page right after Work', () => {
  const i = NAV.findIndex((n) => n.k === 'work');
  expect(NAV[i + 1]).toMatchObject({ k: 'mkt', t: 'Marketing', scope: 'work' });
  expect(C.camp.f.map((f) => f.n)).toEqual(expect.arrayContaining(['name', 'biz', 'cstatus', 'chan', 'budget', 'spent', 'leads', 'sales']));
});

it('📣 social media content: only that album, by post status; 🎯 campaigns with cost per lead and sale', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Marketing } = await import('@/components/pages/marketing');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Marketing)); });
  const caps = [...el.querySelectorAll('button.th span')].map((x) => x.textContent);
  expect(caps.sort()).toEqual(['Diwali offer', 'New menu']);
  const sts = [...el.querySelectorAll('[aria-label="Post status"] [role="tab"]')].map((t) => t.textContent);
  expect(sts).toEqual(['All (2)', '💡 Idea (1)', '✅ Ready (0)', '📅 Scheduled (1)', '🚀 Posted (0)']);
  const camp = [...el.querySelectorAll('button')].find((b) => /Campaigns/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { camp.click(); });
  expect(el.textContent).toContain('Diwali week');
  expect(el.textContent).toContain('₹100 a lead');
});

it('📡 Channels, 🧭 Touchpoints (by journey stage) and 👥 Customer Persona are Marketing tabs', async () => {
  for (const k of ['mchan', 'touch', 'aud']) expect(C[k].f.find((f) => f.n === 'side'), k).toMatchObject({ hide: true });
  expect(C.touch.f.find((f) => f.n === 'stage')!.o).toEqual(['Awareness', 'Consideration', 'Purchase', 'Experience / delivery', 'Retention', 'Advocacy']);
  data.touch = [{ id: 1, name: 'Shop signboard', stage: 'Awareness', side: 'Professional' }];
  const { Marketing } = await import('@/components/pages/marketing');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Marketing)); });
  const tabs = [...el.querySelectorAll('button')].map((b) => b.textContent);
  for (const t of ['🎯 Campaigns', '📡 Channels', '🧭 Touchpoints', '👥 Customer Persona']) expect(tabs).toContain(t);
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '🧭 Touchpoints') as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Shop signboard');
});

it('📚 Marketing › Words: words about marketing from the word list, whatever their side', async () => {
  data.word = [{ id: 1, word: 'Funnel', subj: ['Marketing'] }, { id: 2, word: 'Brand equity', tags: ['branding'] }, { id: 3, word: 'Photosynthesis', subj: ['Biology'] }, { id: 4, word: 'Content marketing' }];
  const { Marketing } = await import('@/components/pages/marketing');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Marketing)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '📚 Words') as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Funnel');
  expect(el.textContent).toContain('Brand equity');
  expect(el.textContent).toContain('Content marketing');
  expect(el.textContent).not.toContain('Photosynthesis');
});
