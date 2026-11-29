// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { directSettingCommand } from '@/lib/askSettings';

const store = vi.hoisted(() => ({
  S: { prof: { wakeWord: 'off', cur: 'INR' } },
  list: () => [],
  patchProfile: vi.fn(),
}));
vi.mock('@/lib/store', async (original) => ({ ...(await original<object>()), useStore: () => store }));
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'token' } } }) } } }));
vi.mock('@/lib/speak', () => ({ speak: vi.fn(), stopSpeaking: vi.fn() }));

it('recognizes direct DND commands without treating questions or timed requests as changes', () => {
  expect(directSettingCommand('Please turn on Do Not Disturb mode.')).toMatchObject({ key: 'dnd', value: 'on' });
  expect(directSettingCommand("Switch don't disturb off")).toMatchObject({ key: 'dnd', value: 'off' });
  expect(directSettingCommand('Turn on Do Not Disturb for the mobile app')).toMatchObject({ key: 'dndMobile', value: 'on' });
  expect(directSettingCommand('Turn off Do Not Disturb on the web app')).toMatchObject({ key: 'dndWeb', value: 'off' });
  expect(directSettingCommand('How do I turn on DND?')).toBeNull();
  expect(directSettingCommand('Turn on DND for 15 minutes')).toBeNull();
  expect(directSettingCommand('Do not turn on DND')).toBeNull();
});

it('changes DND from typed and spoken commands and applies proposed settings only on Apply', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  Element.prototype.scrollIntoView = () => {};
  let recognition: any;
  vi.stubGlobal('SpeechRecognition', function(this: any) {
    recognition = this;
    this.start = () => {};
    this.stop = () => {};
  });
  const fetchMock = vi.fn(async () => new Response(JSON.stringify({
    answer: 'Tap Apply to turn off habit reminders.',
    actions: [{ op: 'setting', key: 'remHab', value: 'off', label: 'Habit reminders: Off' }],
  })));
  vi.stubGlobal('fetch', fetchMock);
  const { AskClaude } = await import('@/components/AskClaude');
  const { speak } = await import('@/lib/speak');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const click = async (selector: string) => act(async () => el.querySelector<HTMLButtonElement>(selector)!.click());
  const ask = async (command: string) => {
    const input = el.querySelector('textarea')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(input, command);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => input.form!.requestSubmit());
  };
  try {
    await act(async () => root.render(h(AskClaude)));
    await click('.ask-fab');
    await ask('Turn on Do Not Disturb');
    expect(store.patchProfile).toHaveBeenLastCalledWith({ dnd: 'on', dndMobile: 'on', dndWeb: 'on' });
    expect(el.textContent).toContain('Do Not Disturb is now on.');
    expect(fetchMock).not.toHaveBeenCalled();

    await click('.ask-mic');
    await act(async () => {
      recognition.onresult({ results: [[{ transcript: 'Turn DND off' }]] });
      recognition.onend();
    });
    expect(store.patchProfile).toHaveBeenLastCalledWith({ dnd: 'off', dndMobile: 'off', dndWeb: 'off' });
    expect(speak).toHaveBeenCalledWith('Do Not Disturb is now off.');

    await ask('Please pause reminders for my habits');
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(store.patchProfile).toHaveBeenCalledTimes(2);
    await click('.ask-act-b .btn');
    expect(store.patchProfile).toHaveBeenLastCalledWith({ remHab: 'off' });
  } finally {
    await act(async () => root.unmount());
    el.remove();
    vi.unstubAllGlobals();
  }
});
