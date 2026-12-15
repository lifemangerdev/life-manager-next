/*
 * ⚡ Quick capture: one line of plain text worked out into an expense, money in, task, note, idea, contact, time tracked, or something to read, watch or listen to.
 * Simple rules, on this device: "paid airtel 499", "got salary 50000", "call Rahul tomorrow at 5pm", "idea: …", "Asha 9876543210", "gym 45 min", "coding 9am to 11am", "track: reading" (starts the timer), "word: frugal", "vendor: Amul", "book: …", "movie: …", "web series: …", "music: …", "documentary: …", "course: …", "video: …".
 * It's only a suggestion: the box shows what it understood, and the type can be changed before saving.
 */
export type CaptureKind = 'exp' | 'inc' | 'todo' | 'note' | 'idea' | 'con' | 'tt' | 'bk' | 'mv' | 'mus' | 'dcm' | 'crs' | 'video' | 'word' | 'ven' | 'water' | 'pod' | 'blog' | 'wser';
export type Capture = { kind: CaptureKind; text: string; date: string; dated: boolean; time: string; amt: number; merch: string; pay: string; phone: string; mins: number; from: string; to: string; raw: string; ml: number };

/** 💧 How much water a line says: "500 ml", "1.5 l", "2 litres", "2 glasses" (250 ml each), "a bottle" (1 L); 0 when none. */
export function waterMl(s: string): number {
  const n = (x: string) => (/^(a|an|one)$/i.test(x) ? 1 : parseFloat(x));
  const m = s.match(/(\d+(?:\.\d+)?)\s*(ml|millilit(?:re|er)s?)\b/i);
  if (m) return Math.round(+m[1]);
  const l = s.match(/(\d+(?:\.\d+)?)\s*(l|ltrs?|lit(?:re|er)s?)\b/i);
  if (l) return Math.round(+l[1] * 1000);
  const g = s.match(/\b(\d+(?:\.\d+)?|a|an|one)\s*(glass(?:es)?|cups?)\b/i);
  if (g) return Math.round(n(g[1]) * 250);
  const b = s.match(/\b(\d+(?:\.\d+)?|a|an|one)\s*(bottles?)\b/i);
  if (b) return Math.round(n(b[1]) * 1000);
  return 0;
}

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const tidy = (s: string) => s.replace(/\s+/g, ' ').replace(/^[\s,:;.\-–]+|[\s,:;\-–]+$/g, '').trim();
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

const PREFIX: [RegExp, CaptureKind][] = [[/^water\s*[:\-]\s*/i, 'water'], [/^(vendor|brand)\s*[:\-]\s*/i, 'ven'], [/^word\s*[:\-]\s*/i, 'word'], [/^(note|notes)\s*[:\-]\s*/i, 'note'], [/^idea\s*[:\-]\s*/i, 'idea'], [/^(todo|task)\s*[:\-]\s*/i, 'todo'], [/^(contact)\s*[:\-]\s*/i, 'con'], [/^(expense)\s*[:\-]\s*/i, 'exp'], [/^(income)\s*[:\-]\s*/i, 'inc'], [/^(time|track|timer)\s*[:\-]\s*/i, 'tt'], [/^books?\s*[:\-]\s*/i, 'bk'], [/^movies?\s*[:\-]\s*/i, 'mv'], [/^(music|songs?)\s*[:\-]\s*/i, 'mus'], [/^(documentar(y|ies)|docu)\s*[:\-]\s*/i, 'dcm'], [/^courses?\s*[:\-]\s*/i, 'crs'], [/^videos?\s*[:\-]\s*/i, 'video'], [/^podcasts?\s*[:\-]\s*/i, 'pod'], [/^(blogs?|articles?)\s*[:\-]\s*/i, 'blog'], [/^(web[\s-]+series|series)\s*[:\-]\s*/i, 'wser']];
const PAY: [RegExp, string][] = [[/\b(?:by|in|via|with|through)?\s*cash\b/i, 'Cash'], [/\b(?:by|in|via|with|through)?\s*(?:upi|gpay|phonepe|paytm)\b/i, 'UPI'], [/\b(?:by|in|via|with|through)?\s*credit card\b/i, 'Credit card'], [/\b(?:by|in|via|with|through)?\s*(?:debit )?card\b/i, 'Debit card']];

const clock = (mins: number) => { const m = ((mins % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const hour24 = (h: number, ap: string) => (ap === 'pm' && h < 12 ? h + 12 : ap === 'am' && h === 12 ? 0 : h);
/** A row for the time tracker from what was understood: a set time runs on from there, otherwise today's ended just now; other days only have a length. */
export function timeEntry(p: Capture, today: string, nowMins: number) {
  const atMin = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3);
  const from = p.from || p.time;
  const times = from ? { start: from, end: p.to || clock(atMin(from) + p.mins) } : p.date === today ? { start: clock(nowMins - p.mins), end: clock(nowMins) } : { start: '', end: '' };
  return { date: p.date, task: p.text, mins: p.mins, ...times };
}

export function parseCapture(raw: string, today: string): Capture {
  let s = raw.trim();
  let forced: CaptureKind | null = null;
  for (const [re, k] of PREFIX) if (re.test(s)) { forced = k; s = s.replace(re, ''); break; }

  // exactly as typed, for a title: a film called Tomorrow keeps its name
  const typed = /^https?:/i.test(s.trim()) ? s.trim() : cap(s.trim());
  // a pasted link says what it is
  const linkKind: CaptureKind | null = /open\.spotify\.com|music\.youtube\.|soundcloud\.com/i.test(s) ? 'mus' : /youtube\.com|youtu\.be|vimeo\.com|instagram\.com\/(reel|p)\//i.test(s) ? 'video' : /udemy\.com|coursera\.org|skillshare\.com/i.test(s) ? 'crs' : /medium\.com|substack\.com|\bdev\.to\/|hashnode\.|blogspot\.|wordpress\.com|\/blog\//i.test(s) ? 'blog' : null;

  // 💧 water: "water 500ml", "drank 2 glasses", "1.5 l water", or "water: 750" (a plain number is ml)
  const mlSaid = waterMl(s);
  if (forced === 'water' || (mlSaid && /\b(water|drank|drink|drunk|hydrat\w*|glass(?:es)?|bottles?)\b/i.test(s))) {
    const ml = mlSaid || Math.round(+(s.match(/(\d+(?:\.\d+)?)/)?.[1] || 0));
    const rel = s.match(/\b(yesterday)\b/i);
    return { kind: 'water', text: 'Water', date: rel ? addDays(today, -1) : today, dated: !!rel, time: '', amt: 0, merch: '', pay: '', phone: '', mins: 0, from: '', to: '', raw: typed, ml };
  }

  // a phone number: a contact (unless it's clearly something else)
  let phone = '';
  const ph = s.match(/(?<!\d)(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5})(?!\d)/);
  if (ph) { phone = ph[1].replace(/\D/g, ''); s = s.replace(ph[0], ' '); }

  // when: today, tomorrow, yesterday, a weekday; and a time
  let date = today, dated = false;
  const rel = s.match(/\b(today|tomorrow|tmrw|yesterday)\b/i);
  if (rel) { const w = rel[1].toLowerCase(); date = addDays(today, w === 'yesterday' ? -1 : w === 'today' ? 0 : 1); dated = true; s = s.replace(rel[0], ' '); }
  else {
    const wd = s.match(/\b(?:on |next )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i);
    if (wd) {
      const now = new Date(`${today}T12:00:00Z`).getUTCDay();
      date = addDays(today, (DAYS.indexOf(wd[1].toLowerCase()) - now + 7) % 7 || 7);
      dated = true; s = s.replace(wd[0], ' ');
    }
  }
  // how long: "9am to 11am", or "45 min", "2h", "1h 30m", "1.5 hours"
  let mins = 0, from = '', to = '';
  const rg = s.match(/\b(?:from\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|-|–)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (rg) {
    const endAp = rg[6].toLowerCase(), a = +rg[1], b = hour24(+rg[4], endAp) * 60 + +(rg[5] || 0);
    let st = hour24(a, (rg[3] || endAp).toLowerCase()) * 60 + +(rg[2] || 0);
    if (!rg[3] && st > b) st = hour24(a, endAp === 'pm' ? 'am' : 'pm') * 60 + +(rg[2] || 0); // "11 to 1pm" began in the morning
    if (a <= 12 && +rg[4] <= 12) { from = clock(st); to = clock(b); mins = ((b - st) % 1440 + 1440) % 1440; s = s.replace(rg[0], ' '); }
  }
  let dur: RegExpMatchArray | null = null;
  if (!mins) {
    dur = s.match(/(?<![\w.])(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)\b(?:\s*(?:and\s+)?(\d+)\s*(?:m|mins?|minutes?)\b)?/i);
    if (dur) mins = Math.round(+dur[1] * 60) + +(dur[2] || 0);
    else { dur = s.match(/(?<![\w.])(\d+)\s*(?:m|mins?|minutes?)\b/i); if (dur) mins = +dur[1]; }
  }
  let time = '';
  const tm = s.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i) || s.match(/\bat\s+(\d{1,2}):(\d{2})\b()/i);
  if (tm) {
    let h = +tm[1];
    const ap = (tm[3] || '').toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    if (h < 24) { time = `${String(h).padStart(2, '0')}:${tm[2] || '00'}`; s = s.replace(tm[0], ' '); }
  }

  // how much: ₹499, rs 499, 2k, or a plain number
  let amt = 0, marked = false;
  const money = s.match(/(?:₹|\brs\.?|\binr)\s*(\d[\d,]*(?:\.\d+)?)\s*(k)?\b/i) || s.match(/\b(\d[\d,]*(?:\.\d+)?)\s*(k)?\s*(?:rs\b\.?|rupees?\b|₹)/i);
  const plain = money || s.match(/(?<![\w.])(\d[\d,]*(?:\.\d+)?)(k)?(?![\w.])/i);
  if (plain) { amt = parseFloat(plain[1].replace(/,/g, '')) * (plain[2] ? 1000 : 1); marked = !!money; }

  const inc = /^\s*(received|got|earned|credited|salary)\b|\b(salary|credited)\b/i.test(s);
  const exp = /^\s*(paid|spent|bought|purchased)\b/i.test(s);
  const moneyish = amt > 0 && (inc || exp || marked);
  // a length of time on a day that's not still to come is time spent; a phone number or money comes first
  const kind: CaptureKind = forced || linkKind || (phone && !exp && !inc ? 'con' : moneyish ? (inc ? 'inc' : 'exp') : mins && date <= today ? 'tt' : 'todo');
  if (kind === 'tt' && dur) s = s.replace(dur[0], ' ');
  if (kind === 'tt') s = s.replace(/^\s*(?:worked on|spent|did)\b/i, ' ').replace(/\s+for\s*$/i, ' ');

  let pay = '', merch = '', text = s;
  if (kind === 'exp' || kind === 'inc') {
    if (plain) text = text.replace(plain[0], ' ');
    for (const [re, m] of PAY) if (re.test(text)) { pay = m; text = text.replace(re, ' '); break; }
    text = text.replace(/^\s*(paid|spent|bought|purchased|received|got|earned)\b/i, ' ');
    // "paid 200 to Rahul for lunch": lunch, to Rahul
    const to = text.match(/\b(?:to|from)\s+(.+?)(?=\s+for\b|$)/i);
    if (to) { merch = tidy(to[1]); text = text.replace(to[0], ' '); }
    text = tidy(text.replace(/^\s*(?:on|for)\b/i, ' '));
    if (!merch && kind === 'exp' && !/\s/.test(text)) merch = text;
    text = cap(text || merch);
    merch = cap(merch);
  } else text = cap(tidy(text));
  return { kind, text, date, dated, time, amt: kind === 'exp' || kind === 'inc' ? amt : 0, merch, pay, phone, mins: kind === 'tt' ? mins : 0, from: kind === 'tt' ? from : '', to: kind === 'tt' ? to : '', raw: typed, ml: 0 };
}
