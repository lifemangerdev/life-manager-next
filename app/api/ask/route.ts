import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import { aggregate, overview, searchRows, sectionsFrom } from '@/lib/askdata';
import { askGemini } from '@/lib/askgemini';
import { type AskAction, isWriteTool, propose, TIMER_TOOLS, WRITE_TOOLS } from '@/lib/askwrite';
import { parseAskRequest } from '@/lib/askrequest';

/**
 * ✨ Ask Claude: answers a question about the signed-in user's own Life Manager data. The data is read here with their
 * login (not uploaded: it can be far bigger than a request), and Claude looks up what it needs (lib/askdata) — passwords,
 * card / ID numbers and photos are never shown to it. Only signed-in users can call it (their Supabase session is checked).
 * Needs ANTHROPIC_API_KEY in the deployment's environment; 🔷 with `provider: "gemini"` it asks Google's Gemini instead
 * (GEMINI_API_KEY, see lib/askgemini).
 */
export const maxDuration = 120;

const CORS = {
  // the Android app (capacitor) calls this from its own origin
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};
const MAX_TURNS = 60, MAX_TURN_CHARS = 20000, MAX_STEPS = 12;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });

const SYSTEM = `You are the assistant inside Life Manager, a personal app where the user keeps their tasks, habits, schedules, goals, budgets and expenses, contacts, journal, notes, words, lists and more.

Answer the user's questions from their own data. <data_overview> lists every section of it: what it is, how many rows, its fields and one example row. The data itself is too big to show at once, so look up what a question needs with the tools: search_rows to read matching rows (filter by words and by date), aggregate to count or total a list (e.g. expenses by category for a month), and search_rows on a settings section to read it. Use as few lookups as you need; ask for only the fields you need when a list is long.

If the answer isn't in their data, say so plainly and, if useful, say which part of the app they could fill in; don't invent records, numbers or dates. Money amounts are in the user's currency (profile setting "cur"; default Indian rupees). Dates are YYYY-MM-DD. Answer in the language the user writes in: Hindi in Devanagari if they write Hindi, Hinglish if they mix, else English. Keep answers short and practical, in plain language, with short lists or small tables when they help. When you mention one of their saved things (a clothing or Budget item, book, person, place…), write its name exactly as saved (and, for one of an item's variations, its colour after the name, e.g. "Denim Jacket (Teal)"), so the app can show its photo next to your answer.

When the user asks to change a supported Life Manager setting, use set_app_setting and tell them to tap Apply. Only propose setting changes the user explicitly requests. If they ask for a timed change or a device setting, explain that it is unavailable. When the user asks you to add, log, create, change or mark a list entry, use add_row or update_row (search_rows first to find an entry's id, and to see the fields a list uses). These only propose the change: the user taps Apply in the app to save it, so say what you proposed and ask them to tap Apply; never claim it is already saved. You cannot delete anything; if asked to, say they can delete it in the app. The Time Tracker (start_time_tracker / stop_time_tracker) and a countdown timer (start_countdown / stop_countdown) are different: they happen straight away, so just confirm them. Fill the fields the list's other rows use (e.g. an expense: amt, date, cat, desc), with today's date when none is given.`;

const READ_TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: 'search_rows',
    description: 'Read rows of one section of the user\'s data. Every word in `query` must appear somewhere in a row (case-insensitive); leave it out to read rows in order. `from`/`to` (YYYY-MM-DD) keep rows whose `date_field` (default "date") is in range. `fields` returns only those fields. Results are paged with `offset`/`limit` (max 500). On a settings section (not a list) it returns the settings.',
    input_schema: {
      type: 'object',
      properties: {
        section: { type: 'string', description: 'Section key from the overview, e.g. "exp", "word", "todo"' },
        query: { type: 'string' }, fields: { type: 'array', items: { type: 'string' } },
        from: { type: 'string' }, to: { type: 'string' }, date_field: { type: 'string' },
        offset: { type: 'integer' }, limit: { type: 'integer' },
      },
      required: ['section'],
    },
  },
  {
    name: 'aggregate',
    description: 'Count rows of a list, and optionally sum a number field, optionally grouped by a field (e.g. section "exp", sum_field "amt", group_by "cat", from/to for a month). Same `query` and date filters as search_rows.',
    input_schema: {
      type: 'object',
      properties: {
        section: { type: 'string' }, query: { type: 'string' }, group_by: { type: 'string' }, sum_field: { type: 'string' },
        from: { type: 'string' }, to: { type: 'string' }, date_field: { type: 'string' },
      },
      required: ['section'],
    },
  },
];

const TOOLS: Anthropic.Beta.BetaTool[] = [...READ_TOOLS, ...(WRITE_TOOLS as Anthropic.Beta.BetaTool[]), ...(TIMER_TOOLS as Anthropic.Beta.BetaTool[])];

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

  let body;
  try { body = parseAskRequest(await req.json()); } catch { return json({ error: 'Bad request.' }, 400); }
  if (!body) return json({ error: 'Bad request.' }, 400);
  const messages = body.messages;
  // every call is paid for: nobody signed in can send an endless chat or an oversized question
  if (messages.length > MAX_TURNS || messages.some((m) => String(m.content).length > MAX_TURN_CHARS)) return json({ error: 'That’s too long. Start a new chat, or ask something shorter.' }, 413);
  if (!messages.length || messages[messages.length - 1].role !== 'user') return json({ error: 'Ask a question.' }, 400);
  const gemini = body.provider === 'gemini';
  if (!gemini && !process.env.ANTHROPIC_API_KEY) return json({ error: 'Ask Claude isn’t set up yet: add ANTHROPIC_API_KEY to the site’s environment variables.' }, 503);

  // the user's data, read here with their own login (row-level security: only their rows), not uploaded with the question
  const db = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: rows, error: dbErr } = await db.from('user_data').select('key, value');
  if (dbErr) return json({ error: 'Couldn’t read your data. Try again.' }, 502);
  const S = sectionsFrom(rows || []);
  // ✍️ proposed adds / changes, sent back for the user to Apply (lib/askwrite)
  const actions: AskAction[] = [];
  const run = (name: string, input: any) => (isWriteTool(name) ? propose(S, name, input, actions) : name === 'search_rows' ? searchRows(S, input) : name === 'aggregate' ? aggregate(S, input) : { error: `Unknown tool ${name}` });
  const done = (answer: string) => json({ answer, ...(actions.length ? { actions } : {}) });

  const overviewText = `<data_overview today="${String(body.today || '').slice(0, 10)}">\n${overview(S)}\n</data_overview>`;
  if (gemini) {
    // your own key, from Settings (read with your data, never shown to the model: askdata leaves it out)
    const ownKey = (rows || []).find((r: any) => r.key === 'prof')?.value?.geminiKey;
    const g = await askGemini({ key: typeof ownKey === 'string' ? ownKey : '', system: `${SYSTEM}\n\n${overviewText}`, messages: messages as { role: 'user' | 'assistant'; content: string }[], tools: TOOLS as any, run, maxSteps: MAX_STEPS });
    return 'answer' in g ? done(g.answer) : json({ error: g.error }, g.status);
  }

  const client = new Anthropic();
  const convo: Anthropic.Beta.BetaMessageParam[] = [...messages];
  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      const response = await client.beta.messages.create({
        model: 'claude-opus-5-5',
        max_tokens: 16000,
        output_config: { effort: 'low' },
        // a declined request is re-run on another model automatically
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        tools: TOOLS,
        system: [
          { type: 'text', text: SYSTEM },
          // the overview, cached so the lookups and follow-up questions cost less
          { type: 'text', text: overviewText, cache_control: { type: 'ephemeral' } },
        ],
        messages: convo,
      });
      if (response.stop_reason === 'refusal') return done('Sorry — I can’t help with that one.');
      const text = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text').map((b) => b.text).join('\n').trim();
      const calls = response.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
      if (response.stop_reason !== 'tool_use' || !calls.length) {
        if (response.stop_reason === 'pause_turn') { convo.push({ role: 'assistant', content: response.content }); continue; }
        return done(text || 'I couldn’t come up with an answer — try asking another way.');
      }
      convo.push({ role: 'assistant', content: response.content });
      // every lookup's result goes back in one message
      convo.push({ role: 'user', content: calls.map((c) => {
        let out: any;
        try { out = run(c.name, c.input); } catch (err) { out = { error: String(err) }; }
        return { type: 'tool_result' as const, tool_use_id: c.id, content: JSON.stringify(out), ...(out?.error ? { is_error: true } : {}) };
      }) });
    }
    return done('That needed more looking up than I can do in one go — try asking about a smaller part.');
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'Claude is busy right now — try again in a minute.' }, 429);
    if (e instanceof Anthropic.AuthenticationError) return json({ error: 'Ask Claude’s API key isn’t valid — check ANTHROPIC_API_KEY.' }, 500);
    if (e instanceof Anthropic.BadRequestError) return json({ error: `Claude couldn’t take that request: ${e.message}` }, 400);
    if (e instanceof Anthropic.APIError) return json({ error: `Claude had a problem (${e.status}). Try again.` }, 502);
    return json({ error: 'Couldn’t reach Claude. Try again.' }, 502);
  }
}
