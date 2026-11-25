/**
 * 🧠 Dream log › Analytics › AI patterns: what's sent to Claude (your dreams as plain lines, newest first) and the shape
 * of what comes back (recurring themes, symbols, feelings, people and places, timing, links, questions to reflect on).
 * Shared by the route (app/api/dream-patterns) and the card (components/DreamPatterns).
 */

export type DreamPatterns = {
  summary: string;
  themes: { name: string; count: number; dates: string[]; note: string }[];
  symbols: { symbol: string; count: number; meaning: string }[];
  feelings: { feeling: string; count: number }[];
  people: string[];
  places: string[];
  timing: string;
  links: string[];
  reflect: string[];
};

/** Saved under the `dreamAI` key, so the last analysis shows again without asking Claude. */
export type DreamPatternsSaved = { at: string; analysed: number; total: number; result: DreamPatterns };
export const DREAM_AI_KEY = 'dreamAI';

const str = { type: 'string' } as const;
const strs = { type: 'array', items: str } as const;
const obj = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
export const DREAM_PATTERNS_SCHEMA = obj({
  summary: str,
  themes: { type: 'array', items: obj({ name: str, count: { type: 'integer' }, dates: strs, note: str }) },
  symbols: { type: 'array', items: obj({ symbol: str, count: { type: 'integer' }, meaning: str }) },
  feelings: { type: 'array', items: obj({ feeling: str, count: { type: 'integer' } }) },
  people: strs,
  places: strs,
  timing: str,
  links: strs,
  reflect: strs,
});

/** At most this much of the log is read (newest first), so one analysis can't cost too much. */
export const MAX_DREAMS = 400, MAX_CHARS = 120_000;

const clean = (v: unknown) => String(v ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/** Your dreams as lines for Claude, newest first: "2026-11-20 (Thu) | Flying over the sea | what happened… | tags: … | woke up: …". */
export function dreamLines(dreams: any[]): { text: string; analysed: number; total: number } {
  const rows = dreams.filter((d) => clean(d?.title) || clean(d?.desc))
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const out: string[] = [];
  let size = 0;
  for (const d of rows.slice(0, MAX_DREAMS)) {
    const date = String(d.date || '').slice(0, 10);
    const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? ` (${new Date(`${date}T12:00`).toLocaleDateString('en-US', { weekday: 'short' })})` : '';
    const tags = ([] as any[]).concat(d.tags || []).map(clean).filter(Boolean);
    const line = [`${date || 'no date'}${day}`, clean(d.title), clean(d.desc), tags.length ? `tags: ${tags.join(', ')}` : '', clean(d.kind) ? `kind: ${clean(d.kind)}` : '',
      clean(d.wake) ? `woke up: ${clean(d.wake)}` : '', clean(d.notes) ? `notes: ${clean(d.notes)}` : ''].filter(Boolean).join(' | ');
    if (size + line.length > MAX_CHARS) break;
    out.push(line); size += line.length + 1;
  }
  return { text: out.join('\n'), analysed: out.length, total: rows.length };
}

export const DREAM_SYSTEM = `You read a person's own dream journal, from a private app they keep for themselves, and find the patterns in it for them.

Look across all the dreams for: recurring themes (with how many dreams and on which dates), recurring symbols and what they commonly stand for, the feelings in the dreams and on waking, recurring people and places, timing (weekdays, months, how often they remember dreams, streaks or gaps), and links between dreams (a theme that comes back after a gap, dreams that change over time, things that appear together). Then give a few gentle questions they could reflect on.

Base every pattern on what the dreams actually say, and count only what is there; don't invent dreams, dates or details. Say "may", "often" or "some people find" for meanings: dream meanings aren't facts, and this isn't a diagnosis. If something could point to stress, worry or a health concern, say so kindly and plainly, and suggest talking to someone they trust or a professional when it seems serious. Leave a list empty when nothing recurs. Write in the language the dreams are written in (Hindi in Devanagari, Hinglish if they mix, else English), in plain, warm, short sentences. Dates are YYYY-MM-DD.`;
