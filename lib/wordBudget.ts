import { withInitialBudgetPriceHistory } from './budgetPriceHistory';

const sharedFields = [
  ['word', 'name'], ['area', 'area'], ['notes', 'notes'], ['tags', 'tags'],
  ['photo', 'photo'], ['pics', 'pics'],
] as const;

export const WORD_BUDGET_LABEL = 'Is it a budget item too?';

export function syncWordBudget(state: Record<string, any>, word: any, previous?: any) {
  if (!word.inBudget || !String(word.word ?? '').trim()) return state;
  const starting = !previous?.inBudget;
  const fields = Object.fromEntries(sharedFields
    .filter(([source]) => starting ? word[source] !== undefined : JSON.stringify(word[source]) !== JSON.stringify(previous[source]))
    .map(([source, destination]) => [destination, word[source]]));
  if (!starting && !Object.keys(fields).length) return state;

  const budgets = state.bud || [];
  const linked = budgets.find((item: any) => item.wordId === String(word.id));
  const stamp = word.edited || word.created || new Date().toISOString();
  if (linked) {
    return { ...state, bud: budgets.map((item: any) => item === linked ? { ...item, ...fields, edited: stamp } : item) };
  }
  // A deleted item can still be restored. Editing the word should not recreate it.
  if (!starting || state._trash?.some((entry: any) => entry.section === 'bud' && entry.row.wordId === String(word.id))) return state;

  let id = word.id;
  while (budgets.some((item: any) => String(item.id) === String(id))
    || state._trash?.some((entry: any) => entry.section === 'bud' && String(entry.row.id) === String(id))) id++;
  const item = {
    id, wordId: String(word.id), share: 'Personal', budgetType: 'Expense',
    rec: 'One-time', qty: 1, ...fields, created: stamp,
  };
  return { ...state, bud: [...budgets, withInitialBudgetPriceHistory(item, stamp)] };
}

export function wordBudgetAttachmentIds(list: (key: string) => any[], section: string, row: any): Set<string> {
  const shared = new Set<string>();
  if (!row || (section !== 'word' && section !== 'bud')) return shared;
  const stored = (item: any) => [item.photo, ...(item.pics || [])].filter(att => att && !att.url).map(att => String(att.id));
  const ids = new Set(stored(row));
  ids.add(`${section}-${row.id}-photo`);
  const otherSection = section === 'word' ? 'bud' : 'word';
  const deleted = list('_trash').filter(entry => entry.section === otherSection).map(entry => entry.row);
  for (const item of [...list(otherSection), ...deleted]) {
    for (const id of stored(item)) if (ids.has(id)) shared.add(id);
  }
  return shared;
}
