export const DATABASE_PLACE_KINDS: [string, string, string][] = [
  ['plc', '📍', 'Place'],
  ['bldg', '🏢', 'Office building'],
  ['soc', '🏡', 'Residential'],
  ['hotel', '🏨', 'Hotel'],
  ['banq', '🎉', 'Banquet hall / resort'],
  ['pg', '🛏️', 'Co-living / PG'],
  ['school', '🏫', 'School'],
  ['mall', '🛍️', 'Mall'],
  ['metro', '🚇', 'Metro station'],
  ['chowk', '🚦', 'Chowk'],
  ['cowork', '💻', 'Co-working space'],
];

export const DATABASE_SOURCES = [
  { k: 'word', type: 'Words', icon: '🔤', field: 'word' },
  { k: 'bk', type: 'Books', icon: '📖', field: 'title' },
  { k: 'video', type: 'Videos', icon: '▶️', field: 'title' },
  { k: 'mv', type: 'Movies', icon: '🎬', field: 'title' },
  { k: 'wser', type: 'Web series', icon: '📺', field: 'title' },
  { k: 'dcm', type: 'Documentaries', icon: '📽️', field: 'title' },
  { k: 'bud', type: 'Budget items', icon: '💸', field: 'name' },
  { k: 'con', type: 'Contacts', icon: '👥', field: 'name' },
  { k: 'crs', type: 'Courses', icon: '🎓', field: 'title' },
  { k: 'sw', type: 'Software', icon: '💻', field: 'name' },
  { k: 'role', type: 'Roles (designations)', icon: '🧑‍💼', field: 'name' },
  { k: 'pod', type: 'Podcasts', icon: '🎙️', field: 'title' },
  { k: 'blog', type: 'Blogs', icon: '📰', field: 'title' },
] as const;

export type DatabaseRow = {
  k: string;
  type: string;
  icon: string;
  id?: any;
  title: string;
  photo?: any;
  record: any;
  searchText: string;
};

const keyOf = (value: unknown) => String(value ?? '').trim().toLowerCase();

const searchableValues = (record: any) => Object.entries(record || {}).flatMap(([key, value]) => {
  if (/photo|pics|html|attachment/i.test(key)) return [];
  if (typeof value === 'string' || typeof value === 'number') return [String(value)];
  if (Array.isArray(value)) return value.filter((item) => typeof item === 'string' || typeof item === 'number').map(String);
  return [];
});

export function buildDatabaseRows(
  list: (k: string) => any[],
  activityRows: any[],
  removedActivityKeys: string[] = [],
  allPlaces: (k: string) => any[] = list,
  linkedRecords: (k: string) => any[] = list,
): DatabaseRow[] {
  const rows: DatabaseRow[] = [];
  const addRows = (k: string, type: string, icon: string, records: any[], field: string) => {
    records.filter((record) => record && !record.arch).forEach((record) => {
      const title = String(record[field] || record.name || record.title || '').trim() || 'Untitled';
      rows.push({
        k, type, icon, id: record.id, title, photo: record.photo, record,
        searchText: [type, title, ...searchableValues(record)].join(' ').toLowerCase(),
      });
    });
  };

  DATABASE_SOURCES.forEach(({ k, type, icon, field }) => addRows(k, type, icon, list(k), field));

  const linkedActivityKeys = new Set(
    ['word', 'bud'].flatMap((k) => linkedRecords(k).map((record) => keyOf(record?.activityKey))).filter(Boolean),
  );
  const removed = new Set(removedActivityKeys.map(keyOf));
  activityRows.filter((activity) => activity && !removed.has(keyOf(activity.key))
    && !linkedActivityKeys.has(keyOf(activity.key))).forEach((activity) => {
    const title = String(activity.name || '').trim() || 'Untitled';
    rows.push({
      k: 'act', type: 'Activities', icon: '⚡', title, photo: activity.photo, record: activity,
      searchText: ['Activities', title, ...searchableValues(activity)].join(' ').toLowerCase(),
    });
  });

  DATABASE_PLACE_KINDS.forEach(([k, icon, type]) =>
    addRows(k, 'Places', icon, allPlaces(k), 'title'));

  return rows;
}

export function filterDatabaseRows(rows: DatabaseRow[], query: string, type = '') {
  const q = query.trim().toLowerCase();
  return rows.filter((row) => (!type || row.type === type) && (!q || row.searchText.includes(q)));
}

export function databaseRoute(k: string): [string, string] | null {
  if (k === 'act') return ['lists', 'act'];
  if (DATABASE_PLACE_KINDS.some(([placeKind]) => placeKind === k)) return ['places', 'x'];
  const routes: Record<string, [string, string]> = {
    word: ['study', 'word'],
    bk: ['study', 'bk'],
    video: ['study', 'video'],
    mv: ['study', 'mv'],
    wser: ['study', 'wser'],
    dcm: ['study', 'dcm'],
    bud: ['fin', 'budget'],
    con: ['rel', 'contacts'],
    crs: ['study', 'crs'],
    sw: ['lists', 'sw'],
    role: ['lists', 'role'],
    pod: ['study', 'pod'],
    blog: ['study', 'blog'],
  };
  return routes[k] || null;
}
