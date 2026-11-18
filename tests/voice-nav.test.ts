// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { findPage, navTarget } from '@/lib/voiceNav';

it('🧭 "open X" / "go to X" / "show me X": which page', () => {
  expect(navTarget('open expenses')).toBe('expenses');
  expect(navTarget('Go to the habit tracker page.')).toBe('habit tracker');
  expect(navTarget('what did I spend today?')).toBeNull();
  expect(findPage('expenses')).toMatchObject({ tab: 'fin', sub: 'exp' });
  expect(findPage('habit tracker')).toMatchObject({ tab: 'habits' });
  expect(findPage('vision and goals')).toMatchObject({ tab: 'goals' });
  expect(findPage('notes')).toMatchObject({ tab: 'notes' });
  expect(findPage('zzzz nothing')).toBeNull();
});

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {} }, list: () => [], add() {}, patch() {}, setKey() {} }) }));
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } } }));

it('🎙️ "Hey Lofi, open expenses" opens Expenses (nothing is asked)', async () => {
  (Element.prototype as any).scrollIntoView = () => {};
  const made: any[] = [];
  (window as any).SpeechRecognition = function (this: any) { made.push(this); this.start = () => {}; this.stop = () => {}; this.abort = () => {}; };
  const fetchMock = vi.fn(); (globalThis as any).fetch = fetchMock;
  const go = vi.fn();
  const { AskClaude } = await import('@/components/AskClaude');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(AskClaude, { go })); });
  const res: any = [{ transcript: 'hey lofi open expenses' }]; res.isFinal = true;
  await act(async () => { made[0].onresult({ resultIndex: 0, results: [res] }); });
  expect(go).toHaveBeenCalledWith('fin', 'exp');
  expect(fetchMock).not.toHaveBeenCalled();
  expect(el.querySelector('.ask-panel')).toBeNull();
});
