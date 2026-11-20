import { expect, it } from 'vitest';
import { C } from '@/lib/config';
import { idsIn, syncIdLinks } from '@/lib/idLinks';

it('🧱 a habit asks which problem it tackles, and the problem lists the habit back', () => {
  const f = C.hab.f.find((x) => x.n === 'prob')!;
  expect(f).toMatchObject({ t: 'ref', ref: 'prob', many: true, opt: true });
  expect(C.hab.sections![0][1]).toContain('prob');
  const db: Record<string, any[]> = { prob: [{ id: 7, title: 'Late-night scrolling' }, { id: 8, title: 'Porn', hab: ['3'] }], hab: [] };
  const list = (k: string) => db[k];
  const patch = (k: string, id: any, ch: any) => { db[k] = db[k].map((r) => (r.id === id ? { ...r, ...ch } : r)); };
  syncIdLinks(list, patch, 'hab', 'prob', 'prob', 'hab', null, { id: 3, prob: ['7', '8'] });
  expect(idsIn(db.prob[0].hab)).toEqual(['3']);
  expect(idsIn(db.prob[1].hab)).toEqual(['3']);
  syncIdLinks(list, patch, 'hab', 'prob', 'prob', 'hab', { id: 3, prob: ['7', '8'] }, { id: 3, prob: '8' });
  expect(idsIn(db.prob[0].hab)).toEqual([]);
  syncIdLinks(list, patch, 'hab', 'prob', 'prob', 'hab', { id: 3, prob: ['8'] }, null);
  expect(idsIn(db.prob[1].hab)).toEqual([]);
});
