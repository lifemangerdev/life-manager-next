// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {} }, list: () => [], add() {}, patch() {}, setKey() {} }) }));
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } } }));

it('🎤 Ask: when you stop speaking, the question is sent (no Enter needed)', async () => {
  let rec: any;
  (Element.prototype as any).scrollIntoView = () => {}; // (not in the test browser)
  (window as any).SpeechRecognition = function (this: any) { rec = this; this.start = () => {}; this.stop = () => {}; };
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ answer: 'You spent ₹500.' }), { status: 200 }));
  (globalThis as any).fetch = fetchMock;
  const { AskClaude } = await import('@/components/AskClaude');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(AskClaude)); });
  await act(async () => { (el.querySelector('.ask-fab') as HTMLButtonElement).click(); });
  await act(async () => { (el.querySelector('.ask-mic') as HTMLButtonElement).click(); });
  await act(async () => { rec.onresult({ results: [[{ transcript: 'How much did I spend today' }]] }); });
  expect((el.querySelector('textarea') as HTMLTextAreaElement).value).toBe('How much did I spend today');
  await act(async () => { rec.onend(); await new Promise((r) => setTimeout(r, 20)); });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(JSON.parse((fetchMock.mock.calls[0] as any)[1].body).messages.at(-1)).toEqual({ role: 'user', content: 'How much did I spend today' });
  expect(el.textContent).toContain('You spent ₹500.');
});
