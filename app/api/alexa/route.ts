import Anthropic from '@anthropic-ai/sdk';
import { createClient } from '@supabase/supabase-js';
import { aggregate, overview, searchRows, sectionsFrom } from '@/lib/askdata';
import { alexaReply, applyAction, checkAction, linkCode, verifyAlexa, voiceSchema, type VoiceAction } from '@/lib/alexa';

/**
 * 🗣️ Alexa's endpoint (the "Life Manager" custom skill sends every request here). It checks the request is really from
 * Amazon, finds the account the Echo is linked to (Settings › Alexa, with the code Alexa reads out), and lets Claude
 * answer from that account's data or propose a change, which Alexa reads back and saves only after "yes".
 *
 * Needs, in the deployment's environment: ANTHROPIC_API_KEY, SUPABASE_SERVICE_ROLE_KEY (to read and write the linked
 * account's data without its login), and optionally ALEXA_SKILL_ID (only that skill is answered) and ALEXA_MODEL.
 */
export const maxDuration = 30;

// Alexa waits about 8 seconds for an answer
const BUDGET_MS = 7000, MAX_STEPS = 6;
const MODEL = process.env.ALEXA_MODEL || 'claude-opus-5-5';

const SYSTEM = `You are Life Manager's voice assistant, speaking through Alexa. The user keeps their tasks, habits, schedules, goals, budgets and expenses, contacts, journal, notes and more in Life Manager.

Answer from their own data, looked up with the tools (search_rows, aggregate). Your reply is spoken aloud: one to three short sentences, plain words, no lists, tables, markdown or emoji. Say amounts like "2,450 rupees" (currency: profile setting "cur", default Indian rupees). Dates are YYYY-MM-DD in the data; say them naturally ("tomorrow", "on 14 November").

To add or change something, call propose_change once per change with the complete row (only fields from <writable_fields>; for an update, find the row's id with search_rows first). Don't claim it's saved: it is saved only after the user says yes. Your reply then reads the change back as a question, e.g. "Add a task, call the plumber, due tomorrow?". If something isn't in their data, say so; don't invent anything.`;

const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: 'search_rows',
    description: 'Read rows of one section of the user\'s data. Every word in `query` must appear in a row (case-insensitive). `from`/`to` (YYYY-MM-DD) keep rows whose `date_field` (default "date") is in range. `fields` returns only those fields. Paged with `offset`/`limit` (max 500).',
    input_schema: { type: 'object', properties: { section: { type: 'string' }, query: { type: 'string' }, fields: { type: 'array', items: { type: 'string' } }, from: { type: 'string' }, to: { type: 'string' }, date_field: { type: 'string' }, offset: { type: 'integer' }, limit: { type: 'integer' } }, required: ['section'] },
  },
  {
    name: 'aggregate',
    description: 'Count rows of a list, optionally summing a number field and grouping by a field (e.g. section "exp", sum_field "amt", group_by "cat", from/to for a month).',
    input_schema: { type: 'object', properties: { section: { type: 'string' }, query: { type: 'string' }, group_by: { type: 'string' }, sum_field: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' }, date_field: { type: 'string' } }, required: ['section'] },
  },
  {
    name: 'propose_change',
    description: 'Propose adding a row to a list, or changing fields of an existing row. Nothing is saved until the user confirms. `say` is a short spoken description of the change.',
    input_schema: { type: 'object', properties: { op: { type: 'string', enum: ['add', 'update'] }, section: { type: 'string' }, id: { type: 'integer', description: 'For update: the row id' }, fields: { type: 'object', description: 'Field name to value' }, say: { type: 'string' } }, required: ['op', 'section', 'fields', 'say'] },
  },
];

const HELP = 'Ask me about your data, like "how much did I spend on food this week", or tell me what to add, like "add a task to call the plumber tomorrow".';

export async function POST(req: Request) {
  const raw = await req.text();
  if (!(await verifyAlexa(req.headers, raw))) return new Response('Bad signature', { status: 400 });
  let body: any;
  try { body = JSON.parse(raw); } catch { return new Response('Bad request', { status: 400 }); }
  const appId = body?.session?.application?.applicationId || body?.context?.System?.application?.applicationId;
  if (process.env.ALEXA_SKILL_ID && appId !== process.env.ALEXA_SKILL_ID) return new Response('Wrong skill', { status: 400 });

  const say = (text: string, end = false, session: Record<string, any> = {}, reprompt?: string) => Response.json(alexaReply(text, end, session, reprompt));
  const reqType = body?.request?.type;
  if (reqType === 'SessionEndedRequest') return Response.json({ version: '1.0', response: {} });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '', service = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !service) return say('Life Manager isn’t set up for Alexa yet. The site needs its Supabase service key.', true);
  const admin = createClient(url, service, { auth: { persistSession: false } });

  // 🔗 which account this Echo is linked to: the one that saved this Echo's code in Settings › Alexa
  const alexaUser = String(body?.session?.user?.userId || body?.context?.System?.user?.userId || '');
  const code = linkCode(alexaUser, service);
  const { data: linked } = await admin.from('user_data').select('user_id').eq('key', 'alexa').filter('value->>code', 'eq', code).limit(1);
  const uid = linked?.[0]?.user_id;
  if (!uid) return say(`To link Alexa, open Life Manager, go to Settings, Alexa, and enter this code: ${code.split('').join(' ')}. Again: ${code.split('').join(' ')}.`, true);

  const intent = body?.request?.intent?.name || '';
  const attrs = body?.session?.attributes || {};
  if (reqType === 'LaunchRequest') return say(`Hi! ${HELP}`, false, {}, 'What would you like to know?');
  if (intent === 'AMAZON.HelpIntent') return say(HELP, false, {}, 'What would you like?');
  if (intent === 'AMAZON.StopIntent' || intent === 'AMAZON.CancelIntent') return say('Okay.', true);
  if (intent === 'AMAZON.NoIntent') return say(attrs.pending?.length ? 'Okay, I didn’t save it.' : 'Okay.', true);

  // ✅ "yes": the change read back is saved now (each list written only if no one changed it meanwhile; tried again if so)
  if (intent === 'AMAZON.YesIntent') {
    const pending: VoiceAction[] = Array.isArray(attrs.pending) ? attrs.pending : [];
    if (!pending.length) return say('There’s nothing waiting to be saved. ' + HELP, false, {});
    for (const a of pending) {
      let saved = false;
      for (let tries = 0; tries < 3 && !saved; tries++) {
        const { data: row } = await admin.from('user_data').select('value, updated_at').eq('user_id', uid).eq('key', a.section).maybeSingle();
        const next = applyAction(row?.value, a), now = new Date().toISOString();
        const write = row
          ? admin.from('user_data').update({ value: next, updated_at: now }).eq('user_id', uid).eq('key', a.section).eq('updated_at', row.updated_at).select('updated_at')
          : admin.from('user_data').insert({ user_id: uid, key: a.section, value: next, updated_at: now }).select('updated_at');
        const { data: done, error } = await write;
        saved = !error && !!done?.length;
      }
      if (!saved) return say('Sorry, I couldn’t save that. Please try again in the app.', true);
    }
    return say(pending.length === 1 ? 'Saved.' : `Saved all ${pending.length}.`, true);
  }

  // the skill has one intent per first word ("Say_how", "Say_add"…), as Alexa drops the words before its catch-all slot: put it back
  if (intent !== 'AskIntent' && !intent.startsWith('Say_')) return say(HELP, false, {});
  const lead = intent.startsWith('Say_') ? intent.slice(4).replace(/_/g, ' ') + ' ' : '';
  const heard = String(body?.request?.intent?.slots?.query?.value || '').trim();
  const question = heard ? lead + heard : '';
  if (!question) return say('Sorry, I didn’t catch that. ' + HELP, false, {}, 'What would you like?');
  if (!process.env.ANTHROPIC_API_KEY) return say('Life Manager needs its Claude API key before I can answer.', true);

  const { data: rows, error: dbErr } = await admin.from('user_data').select('key, value').eq('user_id', uid);
  if (dbErr) return say('Sorry, I couldn’t read your data. Try again.', true);
  const S = sectionsFrom(rows || []);
  const pending: VoiceAction[] = [];
  const run = (name: string, input: any) => {
    if (name === 'search_rows') return searchRows(S, input);
    if (name === 'aggregate') return aggregate(S, input);
    if (name === 'propose_change') { const a = checkAction(input, S as any); if ('error' in a) return a; pending.push(a); return { ok: true, note: 'Waiting for the user to say yes.' }; }
    return { error: `Unknown tool ${name}` };
  };

  const client = new Anthropic({ maxRetries: 0 });
  const started = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const convo: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: question }];
  // a request Opus declines is re-run on another model automatically (not offered for Haiku)
  const fallback = /^claude-(opus|fable)/.test(MODEL) ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {};
  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      const left = BUDGET_MS - (Date.now() - started);
      if (left < 800) break;
      const response = await client.beta.messages.create({
        model: MODEL,
        max_tokens: 2048,
        output_config: { effort: 'low' },
        ...fallback,
        tools: TOOLS,
        system: [
          { type: 'text', text: SYSTEM },
          { type: 'text', text: `<writable_fields>\n${voiceSchema()}\n</writable_fields>\n<data_overview today="${today}">\n${overview(S)}\n</data_overview>`, cache_control: { type: 'ephemeral' } },
        ],
        messages: convo,
      } as any, { timeout: left });
      if (response.stop_reason === 'refusal') return say('Sorry, I can’t help with that one.', true);
      const text = response.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text').map((b) => b.text).join(' ').trim();
      const calls = response.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
      if (response.stop_reason !== 'tool_use' || !calls.length) {
        if (pending.length) return say(text || `${pending.map((p) => p.say).join('. ')}. Shall I save it?`, false, { pending }, 'Shall I save it? Say yes or no.');
        return say(text || 'I couldn’t find an answer to that.', false, {}, 'Anything else?');
      }
      convo.push({ role: 'assistant', content: response.content });
      convo.push({ role: 'user', content: calls.map((c) => {
        let out: any;
        try { out = run(c.name, c.input); } catch (err) { out = { error: String(err) }; }
        return { type: 'tool_result' as const, tool_use_id: c.id, content: JSON.stringify(out).slice(0, 60000), ...(out?.error ? { is_error: true } : {}) };
      }) });
    }
    if (pending.length) return say(`${pending.map((p) => p.say).join('. ')}. Shall I save it?`, false, { pending }, 'Shall I save it? Say yes or no.');
    return say('That needs more looking up than I can do quickly. Try asking about something smaller, or ask in the app.', true);
  } catch (e) {
    if (e instanceof Anthropic.APIConnectionTimeoutError) return say('That took too long. Try a simpler question.', true);
    if (e instanceof Anthropic.RateLimitError) return say('I’m busy right now. Try again in a minute.', true);
    if (e instanceof Anthropic.AuthenticationError) return say('Life Manager’s Claude API key isn’t valid.', true);
    if (e instanceof Anthropic.APIError) return say('Sorry, something went wrong. Try again.', true);
    return say('Sorry, I couldn’t reach Claude. Try again.', true);
  }
}
