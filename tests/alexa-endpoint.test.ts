import { beforeEach, describe, expect, it, vi } from 'vitest';
import { linkCode } from '@/lib/alexa';

// the endpoint, with Amazon's signature check, the database and Claude stood in for
const db: any = { links: [] as any[], data: {} as Record<string, any>, writes: [] as any[] };
vi.mock('@/lib/alexa', async (o) => ({ ...(await o<any>()), verifyAlexa: vi.fn(async (h: Headers) => h.get('x-test-ok') === '1') }));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: () => {
      const q: any = { f: {} as any };
      q.select = () => q; q.limit = () => Promise.resolve({ data: db.links });
      q.eq = (k: string, v: any) => { q.f[k] = v; return q; };
      q.filter = () => q;
      q.maybeSingle = () => Promise.resolve({ data: q.f.key in db.data ? { value: db.data[q.f.key], updated_at: 't0' } : null });
      q.update = (row: any) => { db.writes.push(['update', row]); return { eq: () => ({ eq: () => ({ eq: () => ({ select: () => Promise.resolve({ data: [{}], error: null }) }) }) }) }; };
      q.insert = (row: any) => { db.writes.push(['insert', row]); return { select: () => Promise.resolve({ data: [{}], error: null }) }; };
      return q;
    },
  }),
}));

const call = async (body: any, ok = true) => {
  const { POST } = await import('@/app/api/alexa/route');
  const res = await POST(new Request('https://x/api/alexa', { method: 'POST', body: JSON.stringify(body), headers: ok ? { 'x-test-ok': '1' } : {} }));
  return { status: res.status, json: res.status === 200 ? await res.json() : null };
};
const base = (request: any, attributes: any = {}) => ({ session: { user: { userId: 'amzn1.ask.account.ME' }, attributes }, request });

describe('Alexa endpoint', () => {
  beforeEach(() => { process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://db'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'svc'; delete process.env.ALEXA_SKILL_ID; db.links = []; db.writes = []; db.data = {}; });
  it('refuses a request that isn’t signed by Amazon', async () => {
    expect((await call(base({ type: 'LaunchRequest' }), false)).status).toBe(400);
  });
  it('an Echo not linked yet hears its code, digit by digit', async () => {
    const r = await call(base({ type: 'LaunchRequest' }));
    const code = linkCode('amzn1.ask.account.ME', 'svc');
    expect(r.json.response.outputSpeech.text).toContain(code.split('').join(' '));
    expect(r.json.response.shouldEndSession).toBe(true);
  });
  it('once linked, “yes” saves the change that was read back, and “no” saves nothing', async () => {
    db.links = [{ user_id: 'u1' }];
    db.data.todo = [{ id: 1, text: 'Old' }];
    const pending = [{ op: 'add', section: 'todo', fields: { text: 'Call the plumber', due: '2026-11-08' }, say: 'Add task' }];
    const no = await call(base({ type: 'IntentRequest', intent: { name: 'AMAZON.NoIntent' } }, { pending }));
    expect(no.json.response.outputSpeech.text).toMatch(/didn’t save/);
    expect(db.writes).toHaveLength(0);
    const yes = await call(base({ type: 'IntentRequest', intent: { name: 'AMAZON.YesIntent' } }, { pending }));
    expect(yes.json.response.outputSpeech.text).toBe('Saved.');
    const [kind, row] = db.writes[0];
    expect(kind).toBe('update');
    expect(row.value).toHaveLength(2);
    expect(row.value[1]).toMatchObject({ text: 'Call the plumber', due: '2026-11-08', via: 'alexa' });
  });
});

// Claude stood in for: it proposes the task it's asked for, then reads it back
const asked: any[] = [];
vi.mock('@anthropic-ai/sdk', () => {
  class APIError extends Error {}
  class Anthropic {
    static APIError = APIError; static APIConnectionTimeoutError = class extends APIError {}; static RateLimitError = class extends APIError {}; static AuthenticationError = class extends APIError {};
    beta = { messages: { create: async (p: any) => {
      asked.push(p);
      if (p.messages.length === 1) return { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'propose_change', input: { op: 'add', section: 'todo', fields: { text: 'Call the plumber', due: '2026-11-08' }, say: 'Add a task, call the plumber, due tomorrow' } }] };
      return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Add a task, call the plumber, due tomorrow?' }] };
    } } };
  }
  return { default: Anthropic };
});

describe('Alexa endpoint, asking', () => {
  it('“add a task…” reaches Claude whole, and the change waits for yes', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://db'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'svc'; process.env.ANTHROPIC_API_KEY = 'k';
    db.links = [{ user_id: 'u1' }]; db.writes = [];
    const r = await call(base({ type: 'IntentRequest', intent: { name: 'Say_add', slots: { query: { value: 'a task to call the plumber tomorrow' } } } }));
    expect(asked[0].messages[0].content).toBe('add a task to call the plumber tomorrow');
    expect(r.json.response.outputSpeech.text).toBe('Add a task, call the plumber, due tomorrow?');
    expect(r.json.response.shouldEndSession).toBe(false);
    expect(r.json.sessionAttributes.pending[0]).toMatchObject({ op: 'add', section: 'todo', fields: { text: 'Call the plumber' } });
    expect(db.writes).toHaveLength(0);
  });
});
