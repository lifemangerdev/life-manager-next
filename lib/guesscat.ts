/**
 * A category ("Main" or "Main › Sub") for an expense from its name: the last expense with the same name, else a category
 * or sub-category named in it ("Grocery shopping" → Diet › Grocery), else common words ("petrol" → Fuel, "Swiggy" →
 * Food delivery). `cats` is the category list in use (personal or business). '' when nothing fits.
 */
type Cat = { name: string; subs?: string[] };

// common words → the category / sub-category name they belong to (matched against the user's own list)
const WORDS: [RegExp, string][] = [
  [/\b(petrol|diesel|cng|fuel)\b/i, 'Fuel'],
  [/\b(uber|ola|rapido|auto|cab|taxi)\b/i, 'Cab/Auto'],
  [/\b(metro)\b/i, 'Metro'],
  [/\b(swiggy|zomato|food delivery|blinkit|zepto|instamart)\b/i, 'Food delivery'],
  [/\b(restaurant|cafe|café|dine|dinner|lunch|breakfast|pizza|burger|coffee)\b/i, 'Dine out'],
  [/\b(grocer|grocery|vegetable|veggies|fruit|milk|atta|rice|dal|kirana|bigbasket|dmart)\w*/i, 'Grocery'],
  [/\b(electricity|power bill|bijli)\b/i, 'Electricity'],
  [/\b(water bill)\b/i, 'Water'],
  [/\b(gas cylinder|lpg|png gas)\b/i, 'Gas'],
  [/\b(recharge|jio|airtel|vodafone|vi prepaid|bsnl)\b/i, 'Mobile recharge'],
  [/\b(wifi|wi-fi|broadband|internet)\b/i, 'Wifi'],
  [/\b(medicine|pharmacy|chemist|tablet|syrup)\b/i, 'Medicine'],
  [/\b(doctor|checkup|check-up|clinic|hospital|lab test|blood test)\b/i, 'Health checkup'],
  [/\b(gym|membership fee)\b/i, 'Gym'],
  [/\b(dumbbell|yoga mat|treadmill)\b/i, 'Fitness Equipment'],
  [/\b(haircut|salon|barber|trim|shave|spa)\b/i, 'Grooming'],
  [/\b(movie|netflix|prime video|hotstar|spotify|concert)\b/i, 'Entertainment'],
  [/\b(flight|train|bus ticket|hotel|trip)\b/i, 'Travelling'],
  [/\b(rent)\b/i, 'Housing'],
  [/\b(insurance|premium)\b/i, 'Insurance'],
  [/\b(shirt|jeans|shoes|t-shirt|kurta|dress|clothes)\b/i, 'Clothing & Accessories'],
  [/\b(book|course|fees|tuition)\b/i, 'Education'],
  [/\b(gift|donation|charity)\b/i, 'Gifts & Donations'],
];

const norm = (s: string) => String(s || '').trim().toLowerCase();

/** "Main" or "Main › Sub" for a category / sub-category name found in the user's list. */
const findNamed = (cats: Cat[], name: string) => {
  const n = norm(name);
  for (const c of cats) {
    const sub = (c.subs || []).find((x) => norm(x) === n || norm(x).split('/').includes(n));
    if (sub) return `${c.name} › ${sub}`;
  }
  const main = cats.find((c) => norm(c.name) === n);
  return main ? main.name : '';
};

export function guessCategory(name: string, cats: Cat[], past: { desc?: string; cat?: string }[]): string {
  const n = norm(name);
  if (n.length < 2) return '';
  // the same name before
  const before = past.find((e) => norm(e.desc || '') === n && e.cat);
  if (before) return String(before.cat);
  // a sub-category / category named in it (longest names first, so "Food delivery" beats "Food")
  const named = cats.flatMap((c) => [...(c.subs || []).map((s) => ({ label: s, v: `${c.name} › ${s}` })), { label: c.name, v: c.name }])
    .sort((a, b) => b.label.length - a.label.length)
    .find((x) => norm(x.label).split('/').some((part) => part.length > 2 && n.includes(part)));
  if (named) return named.v;
  // common words
  for (const [re, target] of WORDS) if (re.test(name)) { const v = findNamed(cats, target); if (v) return v; }
  return '';
}
