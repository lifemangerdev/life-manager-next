import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';

/**
 * ✨ Ask Claude: answers a question about the signed-in user's own Life Manager data (sent by the app with the question,
 * passwords and card / ID numbers already removed). Only signed-in users can call it (their Supabase session is checked).
 * Needs ANTHROPIC_API_KEY in the deployment's environment.
 */
export const maxDuration = 120;

const CORS = {
  // the Android app (capacitor) calls this from its own origin
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};
const MAX_TURNS = 60, MAX_TURN_CHARS = 20000, MAX_DATA_CHARS = 4_000_000;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

const SYSTEM = `You are the assistant inside Life Manager, a personal app where the user keeps their tasks, habits, schedules, goals, budgets and expenses, contacts, journal, notes, words, lists and more.

Answer the user's questions using only the data in <user_data> below — it is everything they have added or edited in the app, as JSON grouped by list. If the answer isn't in their data, say so plainly and, if useful, say which part of the app they could fill in; don't invent records, numbers or dates. You may calculate, compare, summarise and point out patterns from the data. Money amounts are in the user's currency (see the profile settings, "currency"; default Indian rupees). Dates are YYYY-MM-DD. Keep answers short and practical, in plain language, with short lists or small tables when they help.`;

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'Ask Claude isn’t set up yet: add ANTHROPIC_API_KEY to the site’s environment variables.' }, 503);

  // only signed-in users
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '', anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  if (!token || !url || !anon) return json({ error: 'Please log in again.' }, 401);
  const { data: who, error: authErr } = await createClient(url, anon).auth.getUser(token);
  if (authErr || !who?.user) return json({ error: 'Please log in again.' }, 401);

  let body: { messages?: Anthropic.Beta.BetaMessageParam[]; data?: string; today?: string };
  try { body = await req.json(); } catch { return json({ error: 'Bad request.' }, 400); }
  const messages = (body.messages || []).filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim());
  // every call is paid for: nobody signed in can send an endless chat or an oversized question
  if (messages.length > MAX_TURNS || messages.some((m) => String(m.content).length > MAX_TURN_CHARS) || String(body.data || '').length > MAX_DATA_CHARS) return json({ error: 'That’s too long. Start a new chat, or ask something shorter.' }, 413);
  if (!messages.length || messages[messages.length - 1].role !== 'user') return json({ error: 'Ask a question.' }, 400);

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      output_config: { effort: 'low' },
      // a declined request is re-run on another model automatically
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [
        { type: 'text', text: SYSTEM },
        // the user's data, cached so follow-up questions in the same chat cost less
        { type: 'text', text: `<user_data today="${String(body.today || '').slice(0, 10)}">\n${String(body.data || '{}')}\n</user_data>`, cache_control: { type: 'ephemeral' } },
      ],
      messages,
    });
    if (response.stop_reason === 'refusal') return json({ answer: 'Sorry — I can’t help with that one.' });
    const answer = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text').map((b) => b.text).join('\n').trim();
    return json({ answer: answer || 'I couldn’t come up with an answer — try asking another way.' });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'Claude is busy right now — try again in a minute.' }, 429);
    if (e instanceof Anthropic.AuthenticationError) return json({ error: 'Ask Claude’s API key isn’t valid — check ANTHROPIC_API_KEY.' }, 500);
    if (e instanceof Anthropic.BadRequestError) return json({ error: `Claude couldn’t take that request: ${e.message}` }, 400);
    if (e instanceof Anthropic.APIError) return json({ error: `Claude had a problem (${e.status}). Try again.` }, 502);
    return json({ error: 'Couldn’t reach Claude. Try again.' }, 502);
  }
}
