/** Validate untrusted chat history before passing it to the paid API. */
export function parseAskRequest(body: unknown) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const { messages, today, provider } = body as Record<string, unknown>;
  if (!Array.isArray(messages)) return null;
  if (!messages.every((m) => m && typeof m === 'object' &&
    (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())) return null;
  return {
    messages: messages as { role: 'user' | 'assistant'; content: string }[],
    today: typeof today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : '',
    // ✨ Claude (default) or 🔷 Gemini
    provider: provider === 'gemini' ? 'gemini' as const : 'claude' as const,
  };
}
