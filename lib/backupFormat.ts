import { C } from './config';
const object = (x: any) => !!x && typeof x === 'object' && !Array.isArray(x);
/** Accept original app exports as well as versioned backups; reject arbitrary JSON. */
export function validateBackup(value: any): asserts value is Record<string, any> {
  if (!object(value)) throw new Error('Not a Life Manager backup.');
  if (value.__format && (value.__format.app !== 'life-manager' || value.__format.version !== 1)) throw new Error('Unsupported backup version.');
  if (!Object.keys(value).some((k) => k in C || ['prof', 'me', 'mealPlan', '_trash'].includes(k))) throw new Error('No Life Manager data found.');
  for (const [key, rows] of Object.entries(value)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') throw new Error('Invalid backup field.');
    if (key in C && (!Array.isArray(rows) || rows.some((r) => !object(r) || r.id == null))) throw new Error(`Invalid records in ${key}.`);
  }
  for (const key of ['prof', 'me', 'mealPlan', '__usage']) if (value[key] !== undefined && !object(value[key])) throw new Error(`Invalid ${key}.`);
  for (const key of ['__photos', '__att']) {
    if (value[key] === undefined) continue;
    if (!Array.isArray(value[key]) || value[key].some((x: any) => !object(x) || x.id == null ||
      !(key === '__photos' ? String(x.data).startsWith('data:image/') || /^https?:\/\//.test(String(x.url)) : /^data:(image\/|application\/pdf|audio\/)/.test(String(x.data))))) throw new Error(`Invalid files in ${key}.`);
  }
}
