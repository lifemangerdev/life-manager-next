export const MAC_USAGE_KEY = 'macAppUsage';
export const MAC_USAGE_REFRESH = 'lifemanager:mac-usage-refresh';

export type MacAppTotal = { id: string; name: string; seconds: number };
export type MacUsage = { id: string; days: Record<string, MacAppTotal[]> };

export function readMacUsage(value: unknown): MacUsage | undefined {
  if (!value || typeof value !== 'object') return;
  const { id, days } = value as Partial<MacUsage>;
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id) || !days || typeof days !== 'object') return;
  const entries = Object.entries(days);
  if (entries.length > 2) return;
  for (const [date, apps] of entries) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(apps) || apps.length > 1000) return;
    if (apps.some((app) => !app || typeof app.id !== 'string' || !app.id || typeof app.name !== 'string' ||
      !app.name || !Number.isFinite(app.seconds) || app.seconds < 0)) return;
  }
  return { id, days };
}

export function updateMacUsage(rows: unknown, usage: MacUsage) {
  const current: MacUsage[] = Array.isArray(rows) ? rows : [];
  const prior = readMacUsage(current.find((row) => row?.id === usage.id));
  if (prior && Object.keys(prior.days).length === Object.keys(usage.days).length &&
    Object.entries(usage.days).every(([date, apps]) => {
      const previous = prior.days[date];
      return previous?.length === apps.length && apps.every((app, index) => {
        const old = previous[index];
        return old.id === app.id && old.name === app.name && old.seconds === app.seconds;
      });
    })) return current;
  return [...current.filter((row) => row?.id !== usage.id), usage];
}

export function macUsageForDay(rows: unknown, date: string): MacAppTotal[] {
  const result = new Map<string, MacAppTotal>();
  if (!Array.isArray(rows)) return [];
  for (const row of rows) {
    for (const app of readMacUsage(row)?.days[date] ?? []) {
      result.set(app.id, { ...app, seconds: app.seconds + (result.get(app.id)?.seconds ?? 0) });
    }
  }
  return [...result.values()].sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name));
}
