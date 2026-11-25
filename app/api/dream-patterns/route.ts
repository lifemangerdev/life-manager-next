import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import { DREAM_PATTERNS_SCHEMA, DREAM_SYSTEM, dreamLines, type DreamPatterns } from '@/lib/dreamPatterns';

/**
 * 🧠 Dream log › Analytics › AI patterns: Claude reads the signed-in user's dream log and returns its patterns as JSON
 * (lib/dreamPatterns). Only their dreams are read, here, with their own login (row-level security); nothing else of
 * theirs is sent. Needs ANTHROPIC_API_KEY, like Ask Claude.
 */
export const maxDuration = 120;

const CORS = {
  // the Android app (capacitor) calls this from its own origin
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function POST(req: Request) {
  // only signed-in users
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '', anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  if (!token || !url || !anon) return json({ error: 'Please log in again.' }, 401);
  const { data: who, error: authErr } = await createClient(url, anon).auth.getUser(token);
  if (authErr || !who?.user) return json({ error: 'Please log in again.' }, 401);
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'AI patterns aren’t set up yet: add ANTHROPIC_API_KEY to the site’s environment variables.' }, 503);

  const db = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: row, error: dbErr } = await db.from('user_data').select('value').eq('key', 'dream').maybeSingle();
  if (dbErr) return json({ error: 'Couldn’t read your dream log. Try again.' }, 502);
  const { text, analysed, total } = dreamLines(Array.isArray(row?.value) ? row.value : []);
  if (analysed < 2) return json({ error: 'Log at least 2 dreams, then patterns can be found.' }, 400);

  try {
    const response = await new Anthropic().beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: DREAM_PATTERNS_SCHEMA } },
      // a declined request is re-run on another model automatically
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: DREAM_SYSTEM,
      messages: [{ role: 'user', content: `My dream log (${analysed} dream${analysed === 1 ? '' : 's'}, newest first):\n\n<dreams>\n${text}\n</dreams>` }],
    });
    if (response.stop_reason === 'refusal') return json({ error: 'Sorry, these dreams couldn’t be analysed.' }, 422);
    if (response.stop_reason === 'max_tokens') return json({ error: 'The analysis came out too long. Try again.' }, 502);
    const out = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text').map((b) => b.text).join('');
    let result: DreamPatterns;
    try { result = JSON.parse(out); } catch { return json({ error: 'Couldn’t read the analysis. Try again.' }, 502); }
    return json({ result, analysed, total });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json({ error: 'Too many requests just now. Try again in a minute.' }, 429);
    if (err instanceof Anthropic.AuthenticationError) return json({ error: 'The site’s ANTHROPIC_API_KEY isn’t working.' }, 503);
    if (err instanceof Anthropic.APIError) return json({ error: 'Claude couldn’t answer just now. Try again.' }, 502);
    return json({ error: 'Something went wrong. Try again.' }, 500);
  }
}
