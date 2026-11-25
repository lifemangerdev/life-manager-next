'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { fmtDate } from '@/lib/util';
import { DREAM_AI_KEY, type DreamPatternsSaved } from '@/lib/dreamPatterns';
import { Card } from './ui';

// the Android app calls the live site
const ENDPOINT = () => ((window as any).Capacitor?.isNativePlatform?.() ? 'https://life-manager-next.vercel.app/api/dream-patterns' : '/api/dream-patterns');

/**
 * 🧠 Dream log › Analytics: Claude reads your dreams and finds their patterns (themes, symbols, feelings, people and
 * places, timing, links, questions to reflect on). The last analysis is kept, so it shows again without asking.
 */
export function DreamPatterns({ count }: { count: number }) {
  const { S, setKey } = useStore();
  const saved: DreamPatternsSaved | undefined = S[DREAM_AI_KEY]?.result ? S[DREAM_AI_KEY] : undefined;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async () => {
    setBusy(true); setErr('');
    try {
      const { data } = await supabase.auth.getSession();
      const r = await fetch(ENDPOINT(), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token || ''}` }, body: '{}' });
      const out = await r.json().catch(() => ({}));
      if (!r.ok || !out.result) setErr(out.error || 'Couldn’t analyse your dreams. Try again.');
      else setKey(DREAM_AI_KEY, { at: new Date().toISOString(), analysed: out.analysed, total: out.total, result: out.result });
    } catch { setErr('Couldn’t reach the server. Check your internet connection.'); }
    setBusy(false);
  };
  const p = saved?.result;
  const newer = saved ? count - saved.total : 0;
  return (
    <Card title="🧠 AI patterns">
      <div className="lbar" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap', margin: '0 0 8px' }}>
        <button type="button" className="btn" disabled={busy || count < 2} onClick={run}>{busy ? '🧠 Reading your dreams…' : saved ? '🔄 Analyse again' : '🧠 Find patterns with AI'}</button>
        <small className="mu">
          {count < 2 ? 'Log at least 2 dreams first.'
            : saved ? `Read ${saved.analysed === saved.total ? `all ${saved.total}` : `your latest ${saved.analysed} of ${saved.total}`} dreams on ${fmtDate(saved.at.slice(0, 10))}${newer > 0 ? ` · ${newer} new since` : ''}.`
            : 'Claude reads your dream log (only your dreams) and finds what recurs.'}
        </small>
      </div>
      {err ? <p className="bad" role="alert" style={{ margin: '0 0 8px' }}>{err}</p> : null}
      {p ? (
        <div className="dream-ai">
          {p.summary ? <p style={{ margin: '0 0 10px' }}>{p.summary}</p> : null}
          {p.themes.length ? <><h4>🔁 Recurring themes</h4><ul>{p.themes.map((t) => <li key={t.name}><b>{t.name}</b> <span className="mu">· {t.count} dream{t.count === 1 ? '' : 's'}{t.dates.length ? ` (${t.dates.slice(0, 4).map((d) => fmtDate(d)).join(', ')}${t.dates.length > 4 ? '…' : ''})` : ''}</span>{t.note ? <><br />{t.note}</> : null}</li>)}</ul></> : null}
          {p.symbols.length ? <><h4>🔮 Symbols</h4><ul>{p.symbols.map((s) => <li key={s.symbol}><b>{s.symbol}</b> <span className="mu">· {s.count}×</span>{s.meaning ? ` — ${s.meaning}` : ''}</li>)}</ul></> : null}
          {p.feelings.length ? <><h4>💗 Feelings</h4><p className="dream-ai-tags">{p.feelings.map((f) => <span key={f.feeling} className="tag">{f.feeling} <b>{f.count}</b></span>)}</p></> : null}
          {p.people.length ? <><h4>👥 People</h4><p className="dream-ai-tags">{p.people.map((x) => <span key={x} className="tag">{x}</span>)}</p></> : null}
          {p.places.length ? <><h4>📍 Places</h4><p className="dream-ai-tags">{p.places.map((x) => <span key={x} className="tag">{x}</span>)}</p></> : null}
          {p.timing ? <><h4>🗓️ Timing</h4><p>{p.timing}</p></> : null}
          {p.links.length ? <><h4>🧵 Links between dreams</h4><ul>{p.links.map((x) => <li key={x}>{x}</li>)}</ul></> : null}
          {p.reflect.length ? <><h4>💭 To reflect on</h4><ul>{p.reflect.map((x) => <li key={x}>{x}</li>)}</ul></> : null}
          <p className="mu" style={{ fontSize: 12, margin: '10px 0 0' }}>Patterns are suggestions from AI, not facts or a diagnosis.</p>
        </div>
      ) : null}
    </Card>
  );
}
