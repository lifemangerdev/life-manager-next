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
const SKIP = new Set(['company', 'american', 'indian', 'with', 'from', 'that', 'this', 'theory', 'over', 'under', 'into']);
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
