// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const S: any = { prof: { wakeWord: 'on' } };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S, list: () => [], add() {}, patch() {}, setKey() {} }) }));
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } } }));

it('🎙️ "Hey Lofi" and its near-misses wake it; other talk doesn’t', async () => {
  const { isWakePhrase } = await import('@/components/AskClaude');
  for (const t of ['hey lofi', 'Hey, Lo-Fi', 'hey low fi what did I spend', 'hi lofi', 'Hi Lofi', 'high lofi', 'hey love fi', 'hey lo phi']) expect(isWakePhrase(t), t).toBe(true);
  for (const t of ['lofi music', 'hey there', 'hello']) expect(isWakePhrase(t), t).toBe(false);
});

it('🎙️ saying "Hey Lofi" opens Ask with 🔷 Gemini, listening; the question is sent when you stop', async () => {
  (Element.prototype as any).scrollIntoView = () => {};
  const made: any[] = [];
  (window as any).SpeechRecognition = function (this: any) { made.push(this); this.start = () => {}; this.stop = () => { this.onend?.(); }; this.abort = () => {}; };
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({ answer: 'Lunch: Palak Paneer' }), { status: 200 }));
  (globalThis as any).fetch = fetchMock;
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const { AskClaude } = await import('@/components/AskClaude');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(AskClaude)); });
  expect(el.querySelector('.ask-wake')).toBeTruthy(); // 🎙️ listening for the wake word
  const wake = made[0];
  expect(wake.continuous).toBe(true);
  await act(async () => { const res: any = [{ transcript: 'okay hey lofi' }]; res.isFinal = true; wake.onresult({ resultIndex: 0, results: [res] }); });
  await act(async () => { vi.advanceTimersByTime(400); });
  expect(el.querySelector('.ask-panel')).toBeTruthy();
  expect(el.querySelector('[role="radio"][aria-checked="true"]')?.textContent).toContain('Gemini');
  const ask = made.at(-1);
  expect(ask).not.toBe(wake);
  await act(async () => { ask.onresult({ results: [[{ transcript: 'what is for lunch' }]] }); ask.onend(); await vi.advanceTimersByTimeAsync(50); });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(JSON.parse((fetchMock.mock.calls[0] as any)[1].body)).toMatchObject({ provider: 'gemini', messages: [{ role: 'user', content: 'what is for lunch' }] });
  vi.useRealTimers();
});

it('🎙️ on by default; off only when turned off in Settings', async () => {
  (window as any).SpeechRecognition = function (this: any) { this.start = () => {}; this.stop = () => {}; this.abort = () => {}; };
  S.prof = {};
  const { AskClaude } = await import('@/components/AskClaude');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(AskClaude)); });
  expect(el.querySelector('.ask-wake')).toBeTruthy();
  S.prof = { wakeWord: 'off' };
  await act(async () => { root.render(h(AskClaude, { key: 'off' } as any)); });
  expect(el.querySelector('.ask-wake')).toBeNull();
});

it('🗣️ the calling name can be changed; "hey" / "hi" stay', async () => {
  const { isWakePhrase, wakeRest, wakeRegex } = await import('@/components/AskClaude');
  // the default, Lofi, with how it's often heard
  for (const t of ['hey lofi', 'hi lo-fi', 'hey love fi']) expect(isWakePhrase(t), t).toBe(true);
  // your own name, said plainly or heard split up
  for (const t of ['hey jarvis', 'Hi, Jarvis', 'high jar vis open notes']) expect(isWakePhrase(t, 'Jarvis'), t).toBe(true);
  for (const t of ['hey lofi', 'jarvis', 'hey there']) expect(isWakePhrase(t, 'Jarvis'), t).toBe(false);
  expect(wakeRest('hey jarvis, open expenses', 'Jarvis')).toBe('open expenses');
  expect(String(wakeRegex('J.a(r)'))).not.toContain('(r)'); // odd characters are left out safely
});
