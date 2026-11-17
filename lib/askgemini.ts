/**
 * 🔷 Ask with Gemini (Google): the same question-answering as Ask Claude, through Google's Gemini API, with the same
 * two read-only lookups of the user's data (lib/askdata). Needs GEMINI_API_KEY (from Google AI Studio) in the
 * deployment's environment; GEMINI_MODEL picks another model.
 */
type Tool = { name: string; description: string; input_schema: Record<string, any> };
type Msg = { role: 'user' | 'assistant'; content: string };
export type GeminiResult = { answer: string } | { error: string; status: number };

const API = 'https://generativelanguage.googleapis.com/v1beta/models';
export const GEMINI_MODEL = () => process.env.GEMINI_MODEL || 'gemini-flash-latest';
export const geminiKey = () => process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '';

/** Our tool definitions, as Gemini function declarations. */
export const geminiTools = (tools: Tool[]) => [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parameters: t.input_schema })) }];
/** The chat so far, in Gemini's shape (Claude's "assistant" is Gemini's "model"). */
export const geminiContents = (messages: Msg[]) => messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));

export async function askGemini(opts: { key?: string; system: string; messages: Msg[]; tools: Tool[]; run: (name: string, input: any) => any; maxSteps: number; fetcher?: typeof fetch }): Promise<GeminiResult> {
  // your own key (Settings › 🔷 Gemini) first, else the site's
  const key = String(opts.key || '').trim() || geminiKey();
  if (!key) return { error: 'Ask with Gemini isn’t set up yet: add your Gemini API key in Settings › 🔷 Gemini.', status: 503 };
  const go = opts.fetcher || fetch;
  const contents: any[] = geminiContents(opts.messages);
  for (let step = 0; step < opts.maxSteps; step++) {
    let r: Response;
    try {
      r = await go(`${API}/${GEMINI_MODEL()}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: opts.system }] }, contents, tools: geminiTools(opts.tools) }),
      });
    } catch { return { error: 'Couldn’t reach Gemini. Try again.', status: 502 }; }
    const d: any = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (r.status === 429) return { error: 'Gemini is busy (or the free limit is used up) — try again in a minute.', status: 429 };
      if ((r.status === 400 && /API key/i.test(d?.error?.message || '')) || r.status === 401) return { error: 'The Gemini API key isn’t valid — check it in Settings › 🔷 Gemini.', status: 500 };
      if (r.status === 403) return { error: /billing|free tier/i.test(d?.error?.message || '') ? 'Google needs billing turned on for this Gemini key’s project (aistudio.google.com/billing), or use another key.' : 'The Gemini API key isn’t allowed to do this — check it in Settings › 🔷 Gemini.', status: 500 };
      return { error: `Gemini had a problem (${r.status}). Try again.`, status: 502 };
    }
    const cand = d?.candidates?.[0];
    const parts: any[] = cand?.content?.parts || [];
    const calls = parts.filter((p) => p.functionCall);
    if (!calls.length) {
      const text = parts.filter((p) => typeof p.text === 'string' && !p.thought).map((p) => p.text).join('\n').trim();
      if (!text && cand?.finishReason === 'SAFETY') return { answer: 'Sorry — I can’t help with that one.' };
      return { answer: text || 'I couldn’t come up with an answer — try asking another way.' };
    }
    // the model's turn goes back as it came (with its thought signatures), then every lookup's result
    contents.push(cand.content);
    contents.push({ role: 'user', parts: calls.map((p) => {
      let out: any;
      try { out = opts.run(p.functionCall.name, p.functionCall.args || {}); } catch (err) { out = { error: String(err) }; }
      return { functionResponse: { name: p.functionCall.name, response: { result: out } } };
    }) });
  }
  return { answer: 'That needed more looking up than I can do in one go — try asking about a smaller part.' };
}
