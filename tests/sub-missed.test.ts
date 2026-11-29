import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { untick } from '@/components/Crud';
import { ticksToClear } from '@/components/pages/planner';
import { C } from '@/lib/config';

describe('a schedule sub-activity can be marked missed', () => {
  it('the ideal and current schedule sub-activities offer ✕', () => {
    expect(C.sch.f.find((f) => f.n === 'sub')?.miss).toBe(true);
    expect(C.schi.f.find((f) => f.n === 'sub')?.miss).toBe(true);
  });
  it('a new day clears a missed mark', () => {
    const r = { id: 1, rec: 'Daily', sub: [{ t: 'Stretch', x: 1 }] };
    expect(ticksToClear([r])).toHaveLength(1);
    expect(untick(r.sub)).toEqual([{ t: 'Stretch' }]);
  });
  it('the box cycles like a habit’s, with no separate ✕ button', () => {
    const src = readFileSync('components/Crud.tsx', 'utf8');
    expect(src).toMatch(/'chk-cyc'/);
    expect(src).not.toMatch(/'chk-miss'/);
  });
});

describe('software', () => {
  it('a website asks its access link apart from the website link', () => {
    const fs = C.sw.f.map((f) => f.n);
    expect(fs.indexOf('acurl')).toBe(fs.indexOf('wurl') + 1);
    expect(C.sw.f.find((f) => f.n === 'acurl')?.showWhen).toEqual(['plat', ['Web application']]);
  });
});

describe('expenses', () => {
  it('Towards debt can create a debt you owe', () => {
    const d = C.exp.f.find((f) => f.n === 'debt')!;
    expect(d.addNew).toBe('debt');
    expect(d.addNewWith).toEqual({ direction: 'Owed' });
  });
});

describe('expense name', () => {
  it('suggests budgets, then dishes, then courses and documents, then past expenses, and keeps their links', () => {
    const d = C.exp.f.find((f) => f.n === 'desc')!;
    expect(d.from!.map((x) => x[0])).toEqual(['bud', 'dish', 'crs', 'cdoc', 'exp']);
    expect(d.sl!({ title: 'React course', plat: 'Udemy' }, 'crs')).toBe('🎓 Course · Udemy');
    expect(C.exp.f.some((f) => f.n === 'crs' && f.ref === 'crs')).toBe(true);
    expect(d.sl!({ desc: 'Chai', cat: 'Food' }, 'exp')).toBe('🧾 Past expense · Food');
    expect(d.sl!({ name: 'Milk', cat: 'Groceries' })).toBe('Groceries');
    expect(C.exp.f.some((f) => f.n === 'dish' && f.ref === 'dish')).toBe(true);
    expect(C.exp.f.some((f) => f.n === 'doc' && f.ref === 'cdoc')).toBe(true);
  });
});
