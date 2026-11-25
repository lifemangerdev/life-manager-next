// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';
import { DREAM_PATTERNS_SCHEMA, dreamLines, MAX_DREAMS } from '@/lib/dreamPatterns';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const RESULT = { summary: 'Water comes back often.', themes: [{ name: 'Water', count: 2, dates: ['2026-11-20', '2026-11-10'], note: 'Seas and rivers.' }], symbols: [{ symbol: 'Flying', count: 1, meaning: 'often freedom' }],
  feelings: [{ feeling: 'Calm', count: 2 }], people: ['Mom'], places: ['School'], timing: 'Mostly weekends.', links: ['Flying follows exam days.'], reflect: ['What feels calm lately?'] };



it('🧠 the dreams Claude reads: one line each, newest first, with weekday, tags and waking feeling; empty ones left out', () => {
  const { text, analysed, total } = dreamLines([
    { date: '2026-11-10', title: 'Swimming in a river', tags: ['water'] },
    { date: '2026-11-20', title: 'Flying over the <b>sea</b>', desc: 'Very high', wake: 'Calm' },
    { date: '2026-11-21', title: '' },
  ]);
  expect([analysed, total]).toEqual([2, 2]);
  expect(text.split('\n')).toEqual(['2026-11-20 (Fri) | Flying over the sea | Very high | woke up: Calm', '2026-11-10 (Tue) | Swimming in a river | tags: water']);
  const many = Array.from({ length: MAX_DREAMS + 5 }, (_, i) => ({ date: '2026-01-01', title: `Dream ${i}` }));
  expect(dreamLines(many)).toMatchObject({ analysed: MAX_DREAMS, total: MAX_DREAMS + 5 });
  // every object in the schema lists all its fields and nothing else (structured outputs)
  const walk = (s: any): void => { if (s.type === 'object') { expect(s.additionalProperties).toBe(false); expect(s.required).toEqual(Object.keys(s.properties)); Object.values(s.properties).forEach(walk); } if (s.items) walk(s.items); };
  walk(DREAM_PATTERNS_SCHEMA);
});

it('🧠 the card: Find patterns with AI, then the patterns (kept for next time)', async () => {
  const setKey = vi.fn();
  vi.doMock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: {}, list: () => [], setKey }) }));
  vi.doMock('@/lib/supabase', async (o) => ({ ...(await o<any>()), supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) } } }));
  const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ result: RESULT, analysed: 2, total: 2 }) }));
  vi.stubGlobal('fetch', fetchMock);
  const { DreamPatterns } = await import('@/components/DreamPatterns');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(DreamPatterns, { count: 2 })); });
  const btn = [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Find patterns with AI')) as HTMLButtonElement;
  await act(async () => { btn.click(); await new Promise((r) => setTimeout(r, 10)); });
  expect((fetchMock.mock.calls[0] as any)[1].headers.Authorization).toBe('Bearer tok');
  expect(setKey).toHaveBeenCalledWith('dreamAI', expect.objectContaining({ analysed: 2, total: 2, result: RESULT }));
});
