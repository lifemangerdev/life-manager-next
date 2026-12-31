import { inertBox } from './links';

const SECTIONS = ['EXAMPLES', 'ORIGIN/CAUSES', 'SYMPTOMS', 'WHY TO', 'WHY NOT', 'HOW TO', 'HOW NOT', 'FACTS'];
const THREE = '<ol><li><br></li><li><br></li><li><br></li></ol>';
export const DEFAULT_WORD_TEMPLATE = '<h3>Name</h3><p><br></p><h3>Meaning</h3><p><br></p>' + SECTIONS.map((s) => `<h3>${s}</h3>${THREE}`).join('');
export const DEFAULT_SKILL_TEMPLATE = '<h3>Name</h3><p><br></p><h3>Notes</h3><p><br></p><h3>Plan</h3><p><br></p>';
export const DEFAULT_YEAR_TEMPLATE = '<h3>✨ Highlights</h3><ul><li><br></li></ul><h3>🎯 Goals</h3><ul><li><br></li></ul><h3>📅 Events & memories</h3><ul><li><br></li></ul><h3>💭 Lessons</h3><p><br></p>';
export const DEFAULT_MONTH_TEMPLATE = '<h3>✨ Highlights</h3><ul><li><br></li></ul><h3>🎯 Goals</h3><ul><li><br></li></ul><h3>📅 Events & memories</h3><ul><li><br></li></ul><h3>💭 Lessons</h3><p><br></p>'

export function notesFromTemplate({ name, meaning, example }: { name: string; meaning?: string; example?: string }, html = DEFAULT_WORD_TEMPLATE) {
  const box = inertBox();
  box.innerHTML = html || DEFAULT_WORD_TEMPLATE;
  const after = (heading: RegExp) => [...box.querySelectorAll('h1, h2, h3, h4')].find((h) => heading.test(h.textContent?.trim() || ''))?.nextElementSibling;
  const fill = (el: Element | null | undefined, text?: string) => { if (el && text) el.textContent = text; };
  fill(after(/^name$/i), name);
  fill(after(/^meaning$/i), meaning);
  const examples = after(/^examples?$/i);
  fill(examples?.matches('ol, ul') ? examples.querySelector('li') : examples, example);
  return box.innerHTML;
}
