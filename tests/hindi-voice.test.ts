// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { findPage, navTarget } from '@/lib/voiceNav';

it('🇮🇳 calling in Hindi: "हे लोफी", "हाय लोफी"; and a name with Hindi spelling', async () => {
  const { isWakePhrase, wakeRest } = await import('@/components/AskClaude');
  for (const t of ['हे लोफी', 'हाय लो फाई', 'हेलो लोफ़ी खर्चे खोलो', 'hey lofi']) expect(isWakePhrase(t), t).toBe(true);
  expect(isWakePhrase('लोफी गाने')).toBe(false);
  expect(wakeRest('हे लोफी खर्चे खोलो')).toBe('खर्चे खोलो');
  expect(isWakePhrase('हे जार्विस', 'Jarvis, जार्विस')).toBe(true);
  expect(isWakePhrase('hey jarvis', 'Jarvis, जार्विस')).toBe(true);
});

it('🇮🇳 page commands in Hindi: "खर्चे खोलो", "नोट्स दिखाओ", "आदतें पर जाओ"', () => {
  expect(navTarget('खर्चे खोलो')).toBe('खर्चे');
  expect(findPage(navTarget('खर्चे खोलो')!)).toMatchObject({ tab: 'fin', sub: 'exp' });
  expect(findPage(navTarget('नोट्स दिखाओ')!)).toMatchObject({ tab: 'notes' });
  expect(findPage(navTarget('आदतें पर जाओ')!)).toMatchObject({ tab: 'habits' });
  expect(findPage(navTarget('बजट खोलिए')!)).toMatchObject({ tab: 'fin', sub: 'budget' });
  expect(navTarget('आज मैंने कितना खर्च किया')).toBeNull(); // a question, not a command
});

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const S: any = { prof: { voiceLang: 'hi-IN' } };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S, list: () => [], add() {}, patch() {}, setKey() {} }) }));
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 't' } } }) } } }));

it('🗣️ with Hindi picked, listening is in Hindi (hi-IN)', async () => {
  (Element.prototype as any).scrollIntoView = () => {};
  const made: any[] = [];
  (window as any).SpeechRecognition = function (this: any) { made.push(this); this.start = () => {}; this.stop = () => {}; this.abort = () => {}; };
  const { AskClaude } = await import('@/components/AskClaude');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(AskClaude)); });
  expect(made[0].lang).toBe('hi-IN');
  await act(async () => { (el.querySelector('.ask-fab') as HTMLButtonElement).click(); });
  expect(el.querySelector('.ask-lang')?.textContent).toBe('हि');
});
