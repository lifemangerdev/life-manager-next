/**
 * A life area for a word from its name: an area named in it ("Sleep debt" → Sleep), else the area of your words sharing a
 * word with it, else common words ("Protein" → Diet). Only areas in your own list are suggested; '' when nothing fits.
 */
const WORDS: [RegExp, string][] = [
  [/\b(sanatan|santan|hinduism|hindu|buddhism|buddhist|jainism|sikhism|islam|christianity|judaism|yoga|meditation|mantra|spiritual\w*|god|goddess|temple|mudra|chakra|upanishad|vedanta|karma|moksha|dharma)\b/i, 'Spirituality'],
  [/\b(sleep\w*|insomnia|nap|napping|dream\w*|melatonin|circadian|mattress)\b/i, 'Sleep'],
  [/\b(food|diet\w*|nutrition\w*|nutrient\w*|protein|vitamin\w*|calorie\w*|carb\w*|recipe|cuisine|dish|meal|fruit|vegetable|cooking|fermented|snack)\b/i, 'Diet'],
  [/\b(exercise\w*|workout\w*|gym|muscle\w*|squat\w*|lunge\w*|deadlift\w*|cardio|fitness|running|marathon|stretch\w*|boxing|dumbbell\w*|kettlebell\w*)\b/i, 'Physical Fitness'],
  [/\b(company|companies|business\w*|startup\w*|marketing|sales|sell\w*|customer\w*|revenue|profit\w*|finance\w*|fintech|invest\w*|stock\w*|tax|taxes|accounting|procurement|supply chain|logistics|management|manager\w*|employee\w*|salary|payroll|brand\w*|entrepreneur\w*|ecommerce|e-commerce|software|saas|recruit\w*|hiring)\b/i, 'Work'],
  [/\b(marriage|wedding|parent\w*|child|children|family|sibling\w*|mother\w*|father\w*|spouse|divorce)\b/i, 'Family'],
  [/\b(laundry|cleaning|ironing|dishwasher|vacuum|detergent|sweep\w*|mopping)\b/i, 'Chores'],
  [/\b(guitar|music\w*|painting|photography|film|movie|novel|game|gaming|chess|drawing|gardening|poem|poetry|dance|singer|actor|actress)\b/i, 'Hobby'],
  [/\b(theory|theorem|philosoph\w*|psycholog\w*|economics?|economist|histor\w*|mathematic\w*|physics|chemistry|biology|sociology|geometry|algebra|grammar|linguistic\w*|university|college|academic\w*|education\w*)\b/i, 'Study'],
];
const SKIP = new Set(['company', 'word', 'american', 'indian', 'with', 'from', 'that', 'this', 'theory', 'over', 'under', 'into']);
const tokens = (s: string) => String(s || '').toLowerCase().match(/\p{L}[\p{L}\p{N}]{3,}/gu)?.filter((t) => !SKIP.has(t)) || [];

export function guessArea(word: string, areas: string[], past: { word?: string; area?: string }[] = []): string {
  const w = String(word || '').trim();
  if (w.length < 2) return '';
  const usable = areas.filter((a) => a && a !== 'Other');
  const has = (a: string) => usable.find((x) => x.toLowerCase() === a.toLowerCase());
  const named = usable.slice().sort((a, b) => b.length - a.length).find((a) => new RegExp(`\\b${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(w));
  if (named) return named;
  // your own words: the area most of those sharing a word with this one are in
  const mine = new Set(tokens(w)), votes = new Map<string, number>();
  if (mine.size) past.forEach((p) => { if (p.area && has(p.area) && tokens(p.word || '').some((t) => mine.has(t))) votes.set(p.area, (votes.get(p.area) || 0) + 1); });
  const top = [...votes].sort((a, b) => b[1] - a[1])[0];
  if (top) return top[0];
  for (const [re, area] of WORDS) if (re.test(w) && has(area)) return has(area)!;
  return '';
}

const SUBJECT_WORDS: [RegExp, string][] = [
  [/\b(psycholog\w*|psychiatr\w*|cognitive|therapy|therapist|bias|heuristic|emotion\w*|freud\w*|jung\w*|personality|neuroticism)\b/i, 'Psychology'],
  [/\b(marketing|advertis\w*|branding|brand|seo|funnel|campaign|remarketing|copywriting)\b/i, 'Marketing'],
  [/\b(econom\w*|inflation|gdp|recession|monetary|fiscal|elasticity|keynes\w*|tariff\w*)\b/i, 'Economics'],
  [/\b(company|companies|business\w*|startup\w*|entrepreneur\w*|sales|procurement|management|manager\w*|supply chain|logistics|franchis\w*)\b/i, 'Business'],
  [/\b(financ\w*|fintech|invest\w*|stock\w*|bond|bonds|dividend\w*|equity|hedge|mortgage|loan\w*|bank\w*|tax|taxes|accounting)\b/i, 'Finance'],
  [/\b(philosoph\w*|ethics|metaphysic\w*|epistemolog\w*|ontolog\w*|stoic\w*|existential\w*)\b/i, 'Philosophy'],
  [/\b(histor\w*|empire|dynasty|revolution|medieval|ancient|war|battle)\b/i, 'History'],
  [/\b(mathematic\w*|math|algebra|geometry|theorem|calculus|statistic\w*)\b/i, 'Mathematics'],
  [/\b(physics|physicist|quantum|thermodynamic\w*|relativity)\b/i, 'Physics'],
  [/\b(chemistry|chemist|chemical|compound|acid|molecule\w*)\b/i, 'Chemistry'],
  [/\b(biolog\w*|gene|genes|genetic\w*|cell|cells|protein|species|evolution\w*|enzyme\w*|hormone\w*)\b/i, 'Biology'],
  [/\b(medic\w*|disease|syndrome|disorder|physician|surgeon|surgery|clinical|cancer|infection)\b/i, 'Medicine'],
  [/\b(software|programming|computer\w*|comput\w*|algorithm\w*|internet|\w*ai|machine learning|cyber\w*|saas|tech)\b/i, 'Technology'],
  [/\b(law|legal|lawyer|court|act|constitution\w*|jurisprudence|statute)\b/i, 'Law'],
  [/\b(politic\w*|parliament|election\w*|democra\w*|government|socialis\w*|communis\w*|diplomat\w*)\b/i, 'Politics'],
  [/\b(sociolog\w*|social|society|culture)\b/i, 'Sociology'],
  [/\b(sanatan|santan|hinduism|buddhism|jainism|sikhism|islam|christianity|judaism|yoga|meditation|mantra|spiritual\w*)\b/i, 'Spirituality'],
  [/\b(geograph\w*|river|mountain|lake|city|island)\b/i, 'Geography'],
  [/\b(painter|painting|sculpt\w*|artist|design\w*|architect\w*)\b/i, 'Art'],
  [/\b(music\w*|singer|guitar|composer|song)\b/i, 'Music'],
  [/\b(linguist\w*|grammar|language|idiom)\b/i, 'Language'],
  [/\b(nutrition\w*|diet\w*|vitamin\w*|calorie\w*|food)\b/i, 'Nutrition'],
  [/\b(exercise\w*|workout\w*|fitness|gym|muscle\w*|squat\w*|deadlift\w*)\b/i, 'Fitness'],
  [/\b(scien\w*|scientist|laborator\w*)\b/i, 'Science'],
];

/**
 * Up to 3 of your subjects (`known`) for a word from its name: subjects named in it, then those of your words sharing a word with it, then
 * common words ("Cognitive bias" → Psychology). Empty when nothing fits.
 */
export function guessSubjects(word: string, known: string[], past: { word?: string; subj?: string[] | string }[] = []): string[] {
  const w = String(word || '').trim();
  if (w.length < 2) return [];
  const out = new Map<string, string>();
  const yours = new Map(known.map((s) => [s.trim().toLowerCase(), s.trim()]));
  const put = (s: string) => { const k = s.trim().toLowerCase(), v = yours.get(k); if (v && !out.has(k)) out.set(k, v); };
  known.filter((s) => s.length > 2 && new RegExp(`\\b${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(w)).forEach(put);
  const mine = new Set(tokens(w)), votes = new Map<string, number>();
  if (mine.size) past.forEach((p) => { const subj = ([] as string[]).concat(p.subj || []); if (subj.length && tokens(p.word || '').some((t) => mine.has(t))) subj.forEach((s) => votes.set(s, (votes.get(s) || 0) + 1)); });
  [...votes].sort((a, b) => b[1] - a[1]).forEach(([s]) => put(s));
  SUBJECT_WORDS.forEach(([re, s]) => { if (re.test(w)) put(s); });
  return [...out.values()].slice(0, 3);
}
