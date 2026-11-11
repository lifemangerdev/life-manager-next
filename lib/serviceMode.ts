/** Services are classified by the linked budget's tags, never by goods or expense tags. */
export function serviceMode(budget: any): string | null {
  if (String(budget?.kind || '').trim().toLowerCase() !== 'service') return null;
  const tags = [].concat(budget.tags || []).map((tag: any) => String(tag).trim().toLowerCase());
  const online = tags.some((tag) => /\bonline\b/.test(tag));
  const offline = tags.some((tag) => /\boffline\b/.test(tag));
  return online && offline ? 'Online & offline services' : online ? 'Online services' : offline ? 'Offline services' : 'Services without online/offline tags';
}
