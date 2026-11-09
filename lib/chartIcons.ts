/*
 * An icon for every label in a chart (pie legends and slices, bar rows), so each one reads at a glance:
 *  1. a label that already starts with an icon keeps it (finance / productivity categories carry their own);
 *  2. a country gets its flag, an app section its menu icon;
 *  3. common words get a fitting icon (statuses, priorities, repeats, genders, relationships, payments, meals…);
 *  4. anything else gets the chart's own icon (the one its title starts with), or a neutral dot.
 */
import { COUNTRIES } from './countries';
import { NAV } from './config';

const LEADING_ICON = /^(\p{Extended_Pictographic}|\p{Regional_Indicator})/u;
export const hasIcon = (s: string) => LEADING_ICON.test(s.trim());
/** The icon a chart title starts with ("🏪 Top merchants" → "🏪"), or ''. */
const titleIcon = (title?: string) => {
  const m = String(title || '').trim().match(/^(\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic})*️?)/u);
  return m ? m[1] : '';
};

// exact labels (lower case) first, then words found inside a label
const EXACT: Record<string, string> = {
  // statuses
  'not started': '⏳', 'to do': '📝', todo: '📝', 'in progress': '🔄', 'on hold': '⏸️', paused: '⏸️', completed: '✅', done: '✅',
  finished: '✅', cancelled: '❌', canceled: '❌', idea: '💡', new: '🆕', exploring: '🔍', active: '🟢', closed: '🔒', sold: '🤝',
  'want to visit': '🎯', visited: '✅', 'to read': '📚', reading: '📖', 'to watch': '🍿', watching: '▶️', watched: '✅',
  'want to take': '🎯', learning: '🧠', mastered: '🏆',
  'want to learn': '🎯', 'have it': '✅',
  // seasons
  summer: '☀️', monsoon: '🌧️', autumn: '🍂', winter: '❄️', spring: '🌸', 'all seasons': '🌦️',
  // skills: types and levels
  technical: '💻', 'soft skill': '🤝', language: '🗣️', tool: '🧰', creative: '🎨', sport: '⚽', certification: '📜',
  beginner: '🌱', intermediate: '🌿', advanced: '🌳', expert: '🏆', open: '📂', overdue: '⏰', pending: '⏳', paid: '✅', unpaid: '🧾',
  // priorities
  high: '🔴', urgent: '🚨', medium: '🟠', low: '🟢', 'no priority': '⚪',
  // repeats / periods
  daily: '📅', weekly: '🗓️', monthly: '📆', quarterly: '🗂️', yearly: '🎉', 'every 5 years': '🏛️', once: '1️⃣', 'one-time': '1️⃣',
  // people
  male: '👨', female: '👩', 'non-binary': '🧑', 'prefer not to say': '🤐', living: '🌱', alive: '🌱', 'passed away': '🕊️',
  family: '👨‍👩‍👧', friend: '🤝', friends: '🤝', colleague: '💼', 'co-worker': '💼', partner: '❤️', spouse: '💍', relative: '👪',
  neighbour: '🏘️', neighbor: '🏘️', mentor: '🧭', client: '🤝', acquaintance: '👋', classmate: '🎒',
  // money
  cash: '💵', upi: '📲', card: '💳', 'credit card': '💳', 'debit card': '💳', 'net banking': '🏦', cheque: '🧾', wallet: '👛',
  online: '🌐', offline: '🏬', service: '🛠️', goods: '📦', need: '🧺', want: '🛍️', salary: '💼', business: '🏢', freelance: '🤝',
  interest: '📈', dividend: '📈', rent: '🏠', gift: '🎁', refund: '↩️', parents: '👪', investment: '📈', savings: '🐖',
  // health and food
  breakfast: '🍳', lunch: '🍱', dinner: '🍽️', snack: '🍪', snacks: '🍪',
  // work
  'full-time': '💼', 'part-time': '⏱️', internship: '🎓', contract: '📝', founder: '🚀', 'co-founder': '🚀', owner: '🔑', director: '🎩', investor: '💰',
  // time of day
  morning: '🌅', afternoon: '☀️', evening: '🌇', night: '🌙', 'late night': '🌌', anytime: '🕒',
  // empty / leftovers
  other: '➕', others: '➕', 'not set': '❔', none: '❔', unknown: '❔', '—': '❔', 'no category': '❔', 'no merchant': '❔', 'not linked': '❔',
};
const WORDS: [RegExp, string][] = [
  [/\bwork|office|job\b/, '💼'], [/\bstudy|learn|course|class|exam/, '📚'], [/\bsleep|nap|rest\b/, '😴'], [/\bgym|workout|exercise|fitness|run|walk|yoga|sport/, '🏋️'],
  [/\bmeditat|pray|spiritual|puja/, '🧘'], [/\bread|book/, '📖'], [/\bcook|meal|food|eat|grocer/, '🍳'], [/\bclean|chore|house|home\b/, '🏠'],
  [/\bfamily|kids|child/, '👨‍👩‍👧'], [/\bfriend|social|party/, '🎉'], [/\btravel|trip|commute|drive|flight/, '✈️'], [/\bshop/, '🛍️'],
  [/\bphone|social media|scroll|youtube|netflix|tv|movie|watch/, '📺'], [/\bmusic|song/, '🎵'], [/\bgame|gaming/, '🎮'], [/\bcode|coding|program|develop/, '💻'],
  [/\bwrite|writing|journal|blog/, '✍️'], [/\bmeeting|call\b/, '📞'], [/\bemail|mail/, '📧'], [/\bhealth|doctor|medic|hospital/, '🩺'],
  [/\bbank/, '🏦'], [/\bfuel|petrol|diesel/, '⛽'], [/\belectric|power bill/, '💡'], [/\binternet|wifi|broadband|mobile recharge/, '📶'],
  [/\binsurance/, '🛡️'], [/\btax/, '🧾'], [/\bloan|emi|debt/, '💸'], [/\bsubscription/, '🔁'], [/\bcar|bike|vehicle/, '🚗'],
  [/\bplanned/, '🎯'], [/\bunplanned/, '⚠️'], [/\bbudgeted/, '🎯'], [/\bunbudgeted/, '⚠️'], [/\bcity|town/, '🏙️'], [/\bstate|province/, '🗺️'],
];

// country name → flag (e.g. "India" → 🇮🇳), built once from the browser's own region names
let flags: Map<string, string> | null = null;
const flagOf = (name: string) => {
  if (!flags) {
    flags = new Map();
    try {
      const dn = new Intl.DisplayNames(['en'], { type: 'region' });
      const want = new Set(COUNTRIES.map((c) => c.toLowerCase()));
      for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b), n = dn.of(code);
        if (n && n !== code) {
          const flag = String.fromCodePoint(0x1f1e6 + a - 65, 0x1f1e6 + b - 65);
          flags.set(n.toLowerCase(), flag);
          want.delete(n.toLowerCase());
        }
      }
      // a few names the browser spells differently
      ([['united states', 'US'], ['usa', 'US'], ['uk', 'GB'], ['united kingdom', 'GB'], ['czechia', 'CZ'], ['türkiye', 'TR'], ['turkey', 'TR'],
        ['ivory coast', 'CI'], ["côte d'ivoire", 'CI'], ['south korea', 'KR'], ['north korea', 'KP'], ['russia', 'RU'], ['uae', 'AE'],
        ['democratic republic of the congo', 'CD'], ['congo', 'CG'], ['myanmar', 'MM'], ['eswatini', 'SZ'], ['macao', 'MO'], ['hong kong', 'HK'],
        ['palestine', 'PS'], ['vatican city', 'VA'], ['cabo verde', 'CV'], ['micronesia', 'FM'], ['timor-leste', 'TL']] as const)
        .forEach(([n, c]) => flags!.set(n, String.fromCodePoint(...[...c].map((x) => 0x1f1e6 + x.charCodeAt(0) - 65))));
    } catch {}
  }
  return flags.get(name.toLowerCase()) || '';
};

const sectionIcon = (name: string) => {
  const n = name.toLowerCase();
  for (const s of NAV) {
    if (s.t.toLowerCase() === n) return s.i;
    const sub = s.subs.find((x) => x.t.toLowerCase() === n || `${s.t} › ${x.t}`.toLowerCase() === n);
    if (sub) return s.i;
  }
  return '';
};

/** The icon for a chart label (see the top of this file). */
export function chartIcon(label: string, chartTitle?: string): string {
  const l = String(label || '').trim(), low = l.toLowerCase();
  if (!l) return '❔';
  if (EXACT[low]) return EXACT[low];
  const f = flagOf(l); if (f) return f;
  const s = sectionIcon(l); if (s) return s;
  for (const [re, ic] of WORDS) if (re.test(low)) return ic;
  return titleIcon(chartTitle) || '•';
}

/** The label with an icon in front, unless it already has one. */
export const withIcon = (label: string, chartTitle?: string) => (hasIcon(label) ? label : `${chartIcon(label, chartTitle)} ${label}`);
/** Just the label's icon: its own leading one, or the one chartIcon picks. */
export const iconOnly = (label: string, chartTitle?: string) => {
  const m = String(label).trim().match(/^((\p{Extended_Pictographic}|\p{Regional_Indicator}{2})(️|‍\p{Extended_Pictographic})*️?)/u);
  return m ? m[1] : chartIcon(label, chartTitle);
};
