/**
 * 🧭 Spoken page commands ("open expenses", "go to the habit tracker", "show me my notes page"): which sidebar page
 * they mean, from its name, its tab's name or both ("finance budget"). Anything else is a question for Ask.
 */
import { NAV } from './config';

export type PageHit = { tab: string; sub: string; label: string };

// (Hindi vowel signs are marks, \p{M}: kept)
const norm = (s: string) => String(s || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\b(the|my|page|tab|screen|section|please)\b/g, ' ').replace(/\s+/g, ' ').trim();

/** "open X" / "go to X" / "show (me) X" / "take me to X" / "navigate to X", or in Hindi "X खोलो" / "X दिखाओ" / "X पर जाओ" → X; anything else → null. */
export function navTarget(text: string): string | null {
  const s = String(text || '');
  const m = /^\s*(?:please\s+)?(?:open|go\s+to|goto|show(?:\s+me)?|take\s+me\s+to|navigate\s+to|switch\s+to)\s+(.+?)[\s.!?।]*$/i.exec(s)
    || /^\s*(.+?)\s+(?:खोलो|खोलें|खोलिए|खोल\s+दो|खोल\s+दीजिए|दिखाओ|दिखाइए|दिखा\s+दो|(?:पर|पे|में)\s+(?:जाओ|चलो|ले\s+चलो))[\s.!?।]*$/u.exec(s)
    || /^\s*(?:खोलो|दिखाओ)\s+(.+?)[\s.!?।]*$/u.exec(s);
  const t = m ? norm(m[1]) : '';
  return t || null;
}

/** Hindi (and Hinglish as heard in Devanagari) names for the main pages: [words, tab, sub]. */
const HINDI: [string[], string, string][] = [
  [['खर्चे', 'खर्च', 'खर्चा', 'एक्सपेंस', 'एक्सपेंसेस'], 'fin', 'exp'],
  [['बजट'], 'fin', 'budget'], [['आमदनी', 'कमाई', 'मनी इन'], 'fin', 'inc'], [['बैंक'], 'fin', 'banks'], [['बचत', 'सेविंग'], 'fin', 'sav'], [['कर्ज', 'कर्ज़', 'उधार'], 'fin', 'debt'], [['फाइनेंस', 'पैसे', 'वित्त'], 'fin', 'overview'],
  [['होम', 'ओवरव्यू', 'मुख्य'], 'home', 'x'],
  [['लक्ष्य', 'गोल', 'गोल्स', 'विज़न', 'विजन', 'काम', 'टूडू', 'टू डू'], 'goals', 'x'],
  [['आदतें', 'आदत', 'हैबिट', 'हैबिट्स', 'हैबिट ट्रैकर'], 'habits', 'x'],
  [['डायरी', 'जर्नल'], 'jr', 'x'], [['कैलेंडर'], 'cal', 'x'], [['शेड्यूल', 'दिनचर्या', 'समय सारणी'], 'sched', 'ideal'],
  [['टाइमर', 'टाइम ट्रैकर', 'समय'], 'timer', 'x'], [['नोट्स', 'नोट'], 'notes', 'x'], [['फोटो', 'फ़ोटो', 'तस्वीरें'], 'photos', 'x'],
  [['डॉक्स', 'दस्तावेज़', 'दस्तावेज', 'कागज़'], 'docs', 'x'], [['डाइट', 'खाना', 'भोजन'], 'diet', 'x'], [['व्यायाम', 'कसरत', 'फिजिकल', 'स्वास्थ्य'], 'health', 'x'],
  [['संपर्क', 'कॉन्टैक्ट', 'कॉन्टैक्ट्स', 'लोग'], 'rel', 'contacts'], [['लीड', 'लीड्स'], 'rel', 'leads'], [['ग्राहक', 'कस्टमर'], 'rel', 'customers'],
  [['सूची', 'लिस्ट', 'लिस्ट्स'], 'lists', 'ov'], [['जगहें', 'जगह', 'प्लेसेस'], 'places', 'x'], [['सेटिंग', 'सेटिंग्स'], 'set', 'x'], [['प्रोफाइल', 'प्रोफ़ाइल'], 'profile', 'x'],
];

/** The sidebar page best matching `want` (exact name, then name starting with it, then every word found), or null. */
export function findPage(want: string): PageHit | null {
  const q = norm(want);
  if (!q) return null;
  // 🇮🇳 a Hindi name
  const hi = HINDI.find(([ws]) => ws.map(norm).some((w) => q === w || q.startsWith(w + ' ') || q.endsWith(' ' + w)));
  if (hi) { const n = NAV.find((x) => x.k === hi[1]); const sub = n?.subs.find((x) => x.k === hi[2]) || n?.subs[0]; if (n && sub) return { tab: n.k, sub: sub.k, label: n.subs.length > 1 ? `${n.t} › ${sub.t}` : n.t }; }
  const cands: { tab: string; sub: string; label: string; names: string[] }[] = [];
  NAV.forEach((n) => {
    const first = n.subs[0]?.k || 'x';
    cands.push({ tab: n.k, sub: first, label: n.t, names: [norm(n.t)] });
    if (n.subs.length > 1) n.subs.forEach((s) => cands.push({ tab: n.k, sub: s.k, label: `${n.t} › ${s.t}`, names: [norm(s.t), norm(`${n.t} ${s.t}`)] }));
  });
  const words = q.split(' ');
  const score = (name: string) => (name === q ? 100 : name.startsWith(q) ? 80 : q.startsWith(name) && name.length > 2 ? 60 : words.every((w) => name.includes(w)) ? 40 : name.includes(q) ? 30 : 0);
  let best: (typeof cands)[0] | null = null, top = 0;
  for (const c of cands) {
    const s = Math.max(...c.names.map(score)) - (c.sub === 'overview' || c.sub === 'ov' ? 1 : 0);
    if (s > top) { top = s; best = c; }
  }
  return best && top > 0 ? { tab: best.tab, sub: best.sub, label: best.label } : null;
}
