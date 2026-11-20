/** the ids a 'ref' many field holds (an array, one id, or "1,2") as strings */
export const idsIn = (v: any): string[] => ([] as any[]).concat(v ?? []).flatMap((x) => String(x).split(',')).map((x) => x.trim()).filter(Boolean);

