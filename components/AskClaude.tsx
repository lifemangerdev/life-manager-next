'use client';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { today } from '@/lib/util';
import { useStore } from '@/lib/store';
import { useScope } from '@/lib/scope';
import { C } from '@/lib/config';
import { sectionLabel } from '@/lib/askdata';
import type { AskAction } from '@/lib/askwrite';
import { ASK_SETTINGS, directSettingCommand, settingAction, type SettingAction } from '@/lib/askSettings';
import { dndPatch } from '@/lib/dnd';
import { MiniMarkdown } from './MiniMarkdown';
import { AttImg } from './Crud';
import { askPhotos } from '@/lib/askPhotos';
import { micHeld, speechRecognizer } from '@/lib/speech';
import { speak, stopSpeaking } from '@/lib/speak';
import { speakableAnswer } from '@/lib/askSpeak';
import { findPage, navTarget } from '@/lib/voiceNav';
import { RUN_KEY, startTimerFor, stopTimer } from '@/lib/timerCore';
import { startCountdown, stopCountdown } from '@/lib/countdown';

/* ---------- ✨ Ask Claude: questions answered from your own Life Manager data ---------- */

// your data isn't uploaded with the question: the website reads it with your login and Claude looks up what it needs
// (passwords, card / ID numbers and photos are never shown to it — see lib/askdata)

// the website answers; the Android app (its own static copy) asks the website
const ENDPOINT = () => ((window as any).Capacitor?.isNativePlatform?.() ? 'https://life-manager-next.vercel.app/api/ask' : '/api/ask');
const profileSettingPatch = (setting: SettingAction) =>
  setting.key === 'dnd' ? dndPatch('all', setting.value === 'on') : { [setting.key]: setting.value };

// ✍️ an answer can carry proposed adds / changes, each saved only when you tap Apply
type Act = AskAction & { state?: 'done' | 'skip' };
type Msg = { role: 'user' | 'assistant'; content: string; actions?: Act[] };
// ✨ Claude or 🔷 Gemini (Google) answers, remembered in this browser
type AI = 'claude' | 'gemini';
const AI_KEY = 'lifemgr-ask-ai';
const AI_NAME: Record<AI, string> = { claude: '✨ Claude', gemini: '🔷 Gemini' };

/** 🎙️ The calling words: "hey" / "hi" (and how they're heard: "hay", "hai", "high"…), then your calling name. */
const WAKE_HELLO = '(?:hey|hay|hi|hei|high|hai|hii|a|हे|हेय|हाय|है|हेलो|हैलो)';
/** "Lofi" (the default) keeps how it's often heard ("lo-fi", "low fi", "love fi"…); any other name may be heard split up ("Jar vis"). */
const LOFI = '(?:लो[\\s-]?फाई|लोफाई|लो[\\s-]?फ़ाई|लोफ़ी|लोफी|लो[\\s-]?फी|लो[\\s-]?फ़ी|lo[\\s-]?fi|low[\\s-]?fi|lo[\\s-]?phi|low[\\s-]?phi|loafy|lofy|lofie|lowfie|lo[\\s-]?fy|low[\\s-]?fy|love[\\s-]?fi|lofi)';
export const DEFAULT_WAKE_NAME = 'Lofi';
// several spellings, comma-separated ("Jarvis, जार्विस"); Hindi letters count as letters (not \b, which is English-only)
export const wakeRegex = (name = DEFAULT_WAKE_NAME) => {
  const names = String(name || '').split(/[,،]/).map((x) => x.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '')).filter(Boolean);
  const one = (n: string) => (n === 'lofi' ? LOFI : [...n].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s-]?'));
  const body = names.length ? `(?:${[...new Set(names.map(one))].join('|')})` : LOFI;
  return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${WAKE_HELLO}[\\s,.!-]*${body}(?![\\p{L}\\p{M}\\p{N}])`, 'iu');
};
export const isWakePhrase = (t: string, name?: string) => wakeRegex(name).test(t);
/** What was said after "Hey <name>" ("open expenses", a question…), '' if nothing yet, null without the calling words. */
export const wakeRest = (t: string, name?: string): string | null => { const m = wakeRegex(name).exec(t); return m ? t.slice(m.index + m[0].length).replace(/^[\s,.!:-]+/, '').trim() : null; };

export function AskClaude({ go }: { go?: (tab: string, sub: string) => void } = {}) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const { S, add, patch, list, setKey, patchProfile } = useStore();
  const scope = useScope();
  const [ai, setAiState] = useState<AI>('claude');
  useEffect(() => { try { if (localStorage.getItem(AI_KEY) === 'gemini') setAiState('gemini'); } catch {} }, []);
  const setAi = (v: AI) => { setAiState(v); setErr(''); try { localStorage.setItem(AI_KEY, v); } catch {} };
  const who = ai === 'gemini' ? 'Gemini' : 'Claude';
  const end = useRef<HTMLDivElement>(null);
  // 🎤 speak the question (the browser's speech recognition; Chrome / Edge / Safari / Android)
  const [listening, setListening] = useState(false);
  const rec = useRef<any>(null);
  // the browser's speech recognition, or the phone's in the Android app (lib/speech)
  const SR = speechRecognizer();
  // 🗣️ the language you speak in: English (India) or हिन्दी (Settings, or EN / हि in the panel)
  const voiceLang = S.prof?.voiceLang === 'hi-IN' ? 'hi-IN' : 'en-IN';
  const voiceLangRef = useRef(voiceLang);
  voiceLangRef.current = voiceLang;
  const voice = () => {
    if (listening) { rec.current?.stop(); return; }
    void stopSpeaking(); // 🔇 a new question cuts the last answer short
    if (!SR) return;
    const r = new SR();
    r.lang = voiceLangRef.current;
    r.interimResults = true;
    r.continuous = false;
    const before = q.trim();
    // 🎤 what was said fills the box as you speak; when you stop, it's sent (no need to press Enter)
    let heard = '', errored = false;
    r.onresult = (e: any) => {
      const said = Array.from(e.results).map((x: any) => x[0].transcript).join('');
      heard = (before ? before + ' ' : '') + said;
      setQ(heard);
    };
    r.onerror = (e: any) => { errored = true; if (e.error === 'not-allowed') setErr('Allow the microphone for this site to ask by voice.'); };
    r.onend = () => { setListening(false); listeningRef.current = false; if (!errored && heard.trim()) spokenRef.current(heard); setTimeout(() => wakeStart.current?.(), 1200); };
    rec.current = r;
    setErr('');
    setListening(true);
    listeningRef.current = true;
    wakeStop.current?.();
    r.start();
  };
  const listeningRef = useRef(false);
  // 🧭 something said: "open expenses" / "go to habit tracker" opens that page; anything else is asked
  const spoken = (text: string) => {
    const want = navTarget(text), page = want ? findPage(want) : null;
    if (page && go) { setQ(''); setOpen(false); go(page.tab, page.sub); return; }
    setOpen(true);
    askRef.current?.(undefined, text);
  };
  const spokenRef = useRef(spoken);
  spokenRef.current = spoken;
  // 🎙️ "Hey Lofi" (Settings › 🔷 Gemini): while the app is open and on screen, the mic waits for it; saying it opens
  // Ask with 🔷 Gemini, listening for your question (sent when you stop speaking)
  // on unless turned off in Settings › 🔷 Gemini
  const wakeOn = S.prof?.wakeWord !== 'off' && !!SR;
  // your calling name (Settings › 🔷 Gemini): "Hey <name>"
  const wakeName = String(S.prof?.wakeName || '').trim() || DEFAULT_WAKE_NAME;
  const wakeNameRef = useRef(wakeName);
  wakeNameRef.current = wakeName;
  const [waking, setWaking] = useState(false);
  const wakeStart = useRef<(() => void) | null>(null);
  const wakeStop = useRef<(() => void) | null>(null);
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  useEffect(() => {
    if (!wakeOn) { setWaking(false); return; }
    let r: any = null, off = false;
    const stop = () => { try { r?.abort(); } catch {} r = null; setWaking(false); };
    const start = () => {
      if (off || r || document.hidden || listeningRef.current || micHeld()) return;
      r = new SR();
      r.lang = voiceLangRef.current;
      r.continuous = true;
      r.interimResults = true;
      r.onresult = (e: any) => {
        for (let i = e.resultIndex ?? 0; i < e.results.length; i++) {
          const rest = wakeRest(String(e.results[i][0]?.transcript || ''), wakeNameRef.current);
          // wait for the end of the phrase: "Hey Lofi" alone, or "Hey Lofi, open expenses" / a question
          if (rest === null || !e.results[i].isFinal) continue;
          stop();
          setAi('gemini');
          if (rest) { spokenRef.current(rest); return; }
          setOpen(true);
          setTimeout(() => voiceRef.current(), 350);
          return;
        }
      };
      r.onerror = (e: any) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { off = true; setErr(`Allow the microphone for this site to use “Hey ${wakeNameRef.current}”.`); } };
      r.onend = () => { r = null; setWaking(false); if (!off) setTimeout(start, 800); };
      try { r.start(); setWaking(true); } catch { r = null; }
    };
    wakeStart.current = start; wakeStop.current = stop;
    const vis = () => (document.hidden ? stop() : start());
    // 🔔 a reminder ringing holds the mic: stop listening until it's done
    const hold = (e: Event) => ((e as CustomEvent<boolean>).detail ? stop() : setTimeout(start, 600));
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('lifemgr-mic-hold', hold);
    start();
    return () => { off = true; document.removeEventListener('visibilitychange', vis); window.removeEventListener('lifemgr-mic-hold', hold); stop(); wakeStart.current = null; wakeStop.current = null; };
  }, [wakeOn, voiceLang]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, busy]);

  const askRef = useRef<((e?: FormEvent, said?: string) => void) | null>(null);
  const ask = async (e?: FormEvent, said?: string) => {
    e?.preventDefault();
    const text = (said ?? q).trim();
    if (!text || busy) return;
    const next: Msg[] = [...msgs, { role: 'user', content: text }];
    setQ(''); setErr('');
    const setting = directSettingCommand(text);
    if (setting) {
      patchProfile(profileSettingPatch(setting));
      const answer = `${ASK_SETTINGS[setting.key]} is now ${setting.value}.`;
      setMsgs([...next, { role: 'assistant', content: answer }]);
      if (said !== undefined) void speak(answer);
      return;
    }
    setMsgs(next); setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const r = await fetch(ENDPOINT(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` },
        body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })), today: today(), provider: ai }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.answer) throw new Error(d.error || `Something went wrong (${r.status}).`);
      // ⏱️ timer actions happen right away; adds and changes wait for ✅ Apply
      const acts: Act[] = (Array.isArray(d.actions) ? d.actions : []).map((a: Act) => (runNow(a) ? { ...a, state: 'done' as const } : a));
      setMsgs([...next, { role: 'assistant', content: d.answer, ...(acts.length ? { actions: acts } : {}) }]);
      // 🔊 asked by voice: the answer is read out too
      if (said !== undefined) void speak(speakableAnswer(d.answer));
    } catch (x: any) {
      setErr(x?.message || `Couldn’t reach ${who}. Try again.`);
      setMsgs(msgs); setQ(text); // put the question back to retry
    } finally { setBusy(false); }
  };
  askRef.current = ask;

  const runNow = (a: Act) => {
    if (a.op === 'tracker-start') { startTimerFor(a.task, a.cat, '', S[RUN_KEY], add, setKey); return true; }
    if (a.op === 'tracker-stop') { stopTimer(S[RUN_KEY], add, setKey); return true; }
    if (a.op === 'countdown-start') { startCountdown(setKey, a.mins, a.name); return true; }
    if (a.op === 'countdown-stop') { stopCountdown(setKey); return true; }
    return false;
  };
  // ✅ Apply: saved through the app like anything you add (Personal / Work from the switch when the list asks it)
  const apply = (mi: number, ai2: number) => {
    const a = msgs[mi]?.actions?.[ai2];
    if (!a || a.state) return;
    if (runNow(a)) { mark(mi, ai2, 'done'); return; }
    if (a.op === 'setting') {
      const setting = settingAction(a.key, a.value);
      if (!setting) { mark(mi, ai2, 'skip'); return; }
      patchProfile(profileSettingPatch(setting));
      mark(mi, ai2, 'done');
      return;
    }
    if (a.op === 'add') {
      const sided = C[a.section]?.f?.some((f: any) => f.n === 'share');
      add(a.section, { id: Date.now() + ai2, created: new Date().toISOString(), ...(sided && !a.values.share ? { share: scope === 'work' ? 'Work' : 'Personal' } : {}), ...a.values });
    } else if (a.op === 'update' && list(a.section).some((r: any) => String(r.id) === String(a.id))) patch(a.section, a.id as any, a.values);
    mark(mi, ai2, 'done');
  };
  const mark = (mi: number, ai2: number, state: 'done' | 'skip') => setMsgs((ms) => ms.map((m, i) => (i !== mi ? m : { ...m, actions: m.actions?.map((x, j) => (j === ai2 ? { ...x, state } : x)) })));
  const actionCards = (m: Msg, mi: number) => {
    const acts = m.actions || [];
    if (!acts.length) return null;
    const pending = acts.map((a, j) => (a.state ? -1 : j)).filter((j) => j >= 0);
    return (
      <div className="ask-acts">
        {acts.map((a, j) => (
          <div key={j} className={'ask-act' + (a.state ? ' ' + a.state : '')}>
            {a.op === 'add' || a.op === 'update' ? <>
              <div><b>{a.op === 'add' ? '➕ Add to' : '✏️ Change in'} {sectionLabel(a.section)}</b></div>
              <div className="mu">{a.label || Object.entries(a.values).map(([k, v]) => `${k}: ${v}`).join(' · ')}</div>
            </> : <div><b>{a.label}</b></div>}
            {a.state === 'done' ? <span className="tag">{a.op === 'add' || a.op === 'update' || a.op === 'setting' ? '✅ Saved' : '✅ Done'}</span> : a.state === 'skip' ? <span className="mu">Skipped</span> : (
              <span className="ask-act-b"><button type="button" className="btn" onClick={() => apply(mi, j)}>✅ Apply</button><button type="button" className="fclear" onClick={() => mark(mi, j, 'skip')}>Skip</button></span>
            )}
          </div>
        ))}
        {pending.length > 1 ? <button type="button" className="fclear" onClick={() => pending.forEach((j) => apply(mi, j))}>✅ Apply all {pending.length}</button> : null}
      </div>
    );
  };

  return (
    <>
      <button type="button" className="ask-fab" onClick={() => setOpen(!open)} title={`Ask ${who} about your data${waking ? ` · listening for “Hey ${wakeName}”` : ''}`} aria-expanded={open}>{ai === 'gemini' ? '🔷' : '✨'} Ask {who}{waking ? <span className="ask-wake" aria-label={`Listening for Hey ${wakeName}`}> 🎙️</span> : null}</button>
      {open ? (
        <div className="ask-panel" role="dialog" aria-label={`Ask ${who}`}>
          <div className="ask-hd">
            {SR ? <button type="button" className="fclear ask-lang" title={voiceLang === 'hi-IN' ? 'Speaking in हिन्दी: tap for English' : 'Speaking in English: tap for हिन्दी'} aria-label={voiceLang === 'hi-IN' ? 'Voice in Hindi; switch to English' : 'Voice in English; switch to Hindi'} onClick={() => setKey('prof', { ...(S.prof || {}), voiceLang: voiceLang === 'hi-IN' ? 'en-IN' : 'hi-IN' })}>{voiceLang === 'hi-IN' ? 'हि' : 'EN'}</button> : null}
            <span className="ask-ai" role="radiogroup" aria-label="Answered by">
              {(Object.keys(AI_NAME) as AI[]).map((a) => <button key={a} type="button" role="radio" aria-checked={ai === a} className={'fclear' + (ai === a ? ' set' : '')} onClick={() => setAi(a)}>{AI_NAME[a]}</button>)}
            </span>
            <span>
              {msgs.length ? <button type="button" className="fclear" onClick={() => { setMsgs([]); setErr(''); }}>New chat</button> : null}
              <button type="button" className="x" aria-label="Close" onClick={() => setOpen(false)}>✕</button>
            </span>
          </div>
          <div className="ask-body">
            {!msgs.length ? (
              <div className="mu" style={{ fontSize: 13 }}>
                Ask anything about what you’ve added in Life Manager — {who} answers only from your own data.
                <div className="ask-eg">
                  {['How much did I spend on food this month?', 'Which habits did I miss most this week?', 'What tasks are overdue?', 'How am I doing on my goals?'].map((x) => (
                    <button key={x} type="button" className="tag" onClick={() => setQ(x)}>{x}</button>
                  ))}
                </div>
                <small>Passwords, card, bank-account and ID numbers, and photos are never sent.</small>
              </div>
            ) : null}
            {msgs.map((m, i) => <div key={i} className={'ask-msg ' + m.role}>{m.role === 'assistant' ? <><MiniMarkdown text={m.content} /><AskPics text={m.content} list={list} /></> : m.content}{actionCards(m, i)}</div>)}
            {busy ? <div className="ask-msg assistant mu">Thinking…</div> : null}
            {err ? <p role="alert" style={{ color: 'var(--rd)', fontSize: 13, margin: 0 }}>{err}</p> : null}
            <div ref={end} />
          </div>
          <form className="ask-in" onSubmit={ask}>
            <textarea value={q} rows={2} placeholder="Ask about your tasks, money, habits, goals…" onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); } }} />
            {SR ? <button type="button" className={'fclear ask-mic' + (listening ? ' on' : '')} onClick={voice} title={listening ? 'Stop listening' : 'Ask by voice'} aria-label={listening ? 'Stop listening' : 'Ask by voice'} aria-pressed={listening}>{listening ? '⏺' : '🎤'}</button> : null}
            <button className="btn" disabled={busy || !q.trim()}>Ask</button>
          </form>
        </div>
      ) : null}
    </>
  );
}

/** 🖼️ Under an answer: the photos / covers of your saved things it names (clothes, books, people…). */
function AskPics({ text, list }: { text: string; list: (k: string) => any[] }) {
  const pics = askPhotos(text, list);
  return pics.length ? (
    <div className="ask-pics">
      {pics.map((p) => <figure key={p.key + p.id}><AttImg att={p.att} alt={p.name} /><figcaption>{p.name}{p.color ? <small> · {p.color}</small> : null}</figcaption></figure>)}
    </div>
  ) : null;
}
