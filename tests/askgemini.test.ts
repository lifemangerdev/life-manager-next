import { afterEach, expect, it } from 'vitest';
import { askGemini } from '@/lib/askgemini';

const tools = [{ name: 'aggregate', description: 'sum', input_schema: { type: 'object', properties: { section: { type: 'string' } }, required: ['section'] } }];
afterEach(() => { delete process.env.GEMINI_API_KEY; });

it('🔷 Gemini looks up the data with the same tools, then answers', async () => {
  process.env.GEMINI_API_KEY = 'k';
  const sent: any[] = [];
  const replies = [
    { candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'aggregate', args: { section: 'exp' } }, thoughtSignature: 'sig' }] } }] },
    { candidates: [{ content: { role: 'model', parts: [{ text: 'You spent ₹500.' }] }, finishReason: 'STOP' }] },
  ];
  const fetcher: any = async (url: string, init: any) => { sent.push({ url, headers: init.headers, body: JSON.parse(init.body) }); return new Response(JSON.stringify(replies.shift()), { status: 200 }); };
  const ran: any[] = [];
  const r = await askGemini({ system: 'sys', messages: [{ role: 'user', content: 'How much?' }], tools, run: (n, i) => { ran.push([n, i]); return { total: 500 }; }, maxSteps: 5, fetcher });
  expect(r).toEqual({ answer: 'You spent ₹500.' });
  expect(ran).toEqual([['aggregate', { section: 'exp' }]]);
  expect(sent[0].headers['x-goog-api-key']).toBe('k');
  expect(sent[0].body.tools[0].functionDeclarations[0].name).toBe('aggregate');
  // the model's turn goes back with its thought signature, then the result
  expect(sent[1].body.contents[1].parts[0].thoughtSignature).toBe('sig');
  expect(sent[1].body.contents[2].parts[0].functionResponse).toEqual({ name: 'aggregate', response: { result: { total: 500 } } });
});

it('🔷 without a key it says how to set it up', async () => {
  const r: any = await askGemini({ system: '', messages: [], tools, run: () => null, maxSteps: 1 });
  expect(r.status).toBe(503); expect(r.error).toContain('Settings › 🔷 Gemini');
});

it('🔑 your own key from Settings is used first, and never reaches the model', async () => {
  process.env.GEMINI_API_KEY = 'site';
  let used = '';
  const fetcher: any = async (_: string, init: any) => { used = init.headers['x-goog-api-key']; return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'hi' }] } }] }), { status: 200 }); };
  await askGemini({ key: ' mine ', system: '', messages: [{ role: 'user', content: 'x' }], tools, run: () => null, maxSteps: 1, fetcher });
  expect(used).toBe('mine');
  const { sectionsFrom } = await import('@/lib/askdata');
  expect(sectionsFrom([{ key: 'prof', value: { name: 'Dev', geminiKey: 'mine' } }]).prof).toEqual({ name: 'Dev' });
});
