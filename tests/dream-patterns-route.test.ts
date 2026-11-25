// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest';
import { DREAM_PATTERNS_SCHEMA } from '@/lib/dreamPatterns';

const RESULT = { summary: 'Water comes back often.', themes: [{ name: 'Water', count: 2, dates: ['2026-11-20', '2026-11-10'], note: 'Seas and rivers.' }], symbols: [{ symbol: 'Flying', count: 1, meaning: 'often freedom' }],
  feelings: [{ feeling: 'Calm', count: 2 }], people: ['Mom'], places: ['School'], timing: 'Mostly weekends.', links: ['Flying follows exam days.'], reflect: ['What feels calm lately?'] };

// 🧠 Claude and Supabase, mocked
const sent: any[] = [];
let stop = 'end_turn';
vi.mock('@anthropic-ai/sdk', async (o) => {
  const real: any = await o();
  class Anthropic extends real.default { beta: any = { messages: { create: async (p: any) => { sent.push(p); return { stop_reason: stop, content: [{ type: 'text', text: JSON.stringify(RESULT) }] }; } } }; }
  return { ...real, default: Anthropic };
});
let dreamRows: any[] = [];
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({
  auth: { getUser: async (t: string) => (t === 'good' ? { data: { user: { id: 'u1' } }, error: null } : { data: {}, error: { message: 'bad' } }) },
  from: () => ({ select: () => ({ eq: (_k: string, key: string) => ({ maybeSingle: async () => ({ data: key === 'dream' ? { value: dreamRows } : null, error: null }) }) }) }),
}) }));

beforeEach(() => { sent.length = 0; stop = 'end_turn'; process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://x'; process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'k'; process.env.ANTHROPIC_API_KEY = 'sk'; });

it('🧠 the route: signed-in only; reads just the dream log; Claude answers in the schema', async () => {
  const { POST } = await import('@/app/api/dream-patterns/route');
  const call = (token: string) => POST(new Request('http://x/api/dream-patterns', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: '{}' }));
  expect((await call('nope')).status).toBe(401);
  dreamRows = [{ date: '2026-11-20', title: 'Flying' }];
  expect((await call('good')).status).toBe(400); // fewer than 2
  dreamRows = [{ date: '2026-11-20', title: 'Flying over the sea' }, { date: '2026-11-10', title: 'Swimming in a river' }];
  const r = await call('good');
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ result: RESULT, analysed: 2, total: 2 });
  expect(sent[0]).toMatchObject({ model: 'claude-opus-5-5', output_config: { format: { type: 'json_schema', schema: DREAM_PATTERNS_SCHEMA } }, fallbacks: 'default' });
  expect(sent[0].messages[0].content).toContain('Swimming in a river');
  stop = 'refusal';
  expect((await call('good')).status).toBe(422);
});

