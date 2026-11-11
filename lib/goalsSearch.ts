export function overviewMatches(query: string, ...values: any[]): boolean {
  const text = values.flat().filter(Boolean).map(String).join(' ').toLocaleLowerCase();
  return query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean).every((word) => text.includes(word));
}

/** Keep the parents of matching sub-tasks so search preserves their context. */
export function searchOverviewTasks(rows: any[], query: string, matches: (row: any) => boolean) {
  if (!query.trim()) return rows;
  const byId = new Map(rows.map((r) => [String(r.id), r]));
  const keep = new Set<string>();
  rows.filter(matches).forEach((r) => {
    let current = r;
    while (current && !keep.has(String(current.id))) {
      keep.add(String(current.id));
      current = current.parent ? byId.get(String(current.parent)) : undefined;
    }
  });
  return rows.filter((r) => keep.has(String(r.id)));
}
