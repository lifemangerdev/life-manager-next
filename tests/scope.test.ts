import { describe, expect, it } from 'vitest';
import { ASK_FIRST, bizIds, C, inBiz, inScope, rowScope } from '@/lib/config';
import { renameCat } from '@/lib/categories';
import { syncBackLinks } from '@/lib/backlinks';

describe('which business', () => {
  it('reads old single values and new lists alike', () => {
    expect(bizIds({ biz: 12 })).toEqual(['12']);
    expect(bizIds({ biz: ['1', 'wk:2'] })).toEqual(['1', 'wk:2']);
    expect(bizIds({ biz: '' })).toEqual([]);
    expect(bizIds({ biz: [] })).toEqual([]);
    expect(inBiz({ biz: ['1', 'wk:2'] }, 'wk:2')).toBe(true);
    expect(inBiz({ biz: '1' }, 1)).toBe(true);
    expect(inBiz({}, 1)).toBe(false);
  });
});

describe('the Personal / Work switch', () => {
  it('asks habits whether they are Personal, Work or Both, like budgets and expenses', () => {
    expect(ASK_FIRST.hab).toContain('share');
    expect(C.hab.f.find((field) => field.n === 'share')?.o).toEqual(['Personal', 'Work', 'Both']);
  });
  it('an empty business list is not work', () => expect(rowScope(C.ven, { share: 'Personal', biz: [] })).toBe('life'));
  it('Both shows on both sides', () => {
    expect(inScope(C.ven, { share: 'Both', biz: ['1'] }, 'life')).toBe(true);
    expect(inScope(C.ven, { share: 'Both', biz: ['1'] }, 'work')).toBe(true);
  });
  it('Work hides from Personal', () => expect(inScope(C.pw, { share: 'Work' }, 'life')).toBe(false));
  it('a professional contact is work', () => expect(rowScope(C.con, { side: 'Professional' })).toBe('work'));
});

describe('bank purpose filter', () => {
  it('offers configured purposes even before they are used by accounts', () => {
    const purpose = C.bank.f.find((field) => field.n === 'purpose');
    expect(purpose?.filter).toBe(true);
    expect(purpose?.t).toBe('combo');
    expect(purpose?.o).toContain('Savings');
  });
});

describe('renaming a category', () => {
  it('moves the category and its sub-categories, nothing else', () => {
    expect(renameCat('Logistics', 'Logistics', 'Delivery')).toBe('Delivery');
    expect(renameCat('Logistics › Repair', 'Logistics', 'Delivery')).toBe('Delivery › Repair');
    expect(renameCat('Logistics2', 'Logistics', 'Delivery')).toBe('Logistics2');
  });
});

describe('two-way links', () => {
  const setup = () => {
    const data: Record<string, any[]> = { adh: [{ id: 1, buds: [] }], bud: [{ id: 2 }] };
    return { data, list: (k: string) => data[k] || [], patch: (k: string, id: any, ch: any) => { data[k] = data[k].map((r) => (r.id === id ? { ...r, ...ch } : r)); } };
  };
  it('adds the link back, and removes it when unlinked or deleted', () => {
    const { data, list, patch } = setup();
    const bud = { id: 2, docs: ['adh:1'] };
    syncBackLinks(list, patch, 'bud', 'docs', 'buds', null, bud);
    expect(data.adh[0].buds).toEqual(['bud:2']);
    syncBackLinks(list, patch, 'bud', 'docs', 'buds', bud, { id: 2, docs: [] });
    expect(data.adh[0].buds).toEqual([]);
    syncBackLinks(list, patch, 'bud', 'docs', 'buds', null, bud);
    syncBackLinks(list, patch, 'bud', 'docs', 'buds', bud, null);
    expect(data.adh[0].buds).toEqual([]);
  });
});

describe('the ideal schedule form', () => {
  it('asks Related to (Personal / Work / Both) first, then which business for Work or Both', () => {
    const names = C.schi.f.map((x) => x.n);
    expect(names.slice(0, 2)).toEqual(['share', 'biz']);
    expect(C.schi.f[0].o).toEqual(['Personal', 'Work', 'Both']);
    expect(C.schi.f.find((x) => x.n === 'biz')!.showWhen).toEqual(['share', ['Work', 'Both']]);
    expect(C.schi.f.find((x) => x.n === 'cat')!.hideWhen).toBeUndefined();
  });
});

describe('the ideal schedule form asks', () => {
  it('whether to track it as a habit', () => expect(C.schi.f.find((x) => x.n === 'isHab')?.l).toBe('Track it as a habit also?'));
});

describe('table column order', () => {
  const F = (n: string) => ({ n }), X = (l: string) => ({ l });
  it('follows the list, puts others at *, and attaches extras after the column before them', async () => {
    const { orderColumns } = await import('@/components/Crud');
    const { cols, after } = orderColumns([F('name'), F('rec'), F('notes'), F('share')], [X('Range'), X('When')], ['name', 'Range', 'rec', '*', 'notes']);
    expect(cols.map((c) => c.n)).toEqual(['name', 'rec', 'share', 'notes']);
    expect(after.get('name')!.map((x) => x.l)).toEqual(['Range']);
    expect(after.get('share')!.map((x) => x.l)).toEqual(['When']);
  });
  it('drops a listed column this view hides, and adds unlisted ones last without a *', async () => {
    const { orderColumns } = await import('@/components/Crud');
    expect(orderColumns([F('a'), F('b')], [], ['b', 'gone']).cols.map((c) => c.n)).toEqual(['b', 'a']);
  });
});

describe('All / Personal / Work tabs', () => {
  it('old rows are Personal, Both is on each side, a business row is work', async () => {
    const { onSide } = await import('@/lib/config');
    const t = (r: any) => [onSide(r, '*'), onSide(r, 'life'), onSide(r, 'work')];
    expect(t({})).toEqual([true, true, false]);
    expect(t({ share: 'Personal' })).toEqual([true, true, false]);
    expect(t({ share: 'Work' })).toEqual([true, false, true]);
    expect(t({ share: 'Both', biz: ['1'] })).toEqual([true, true, true]);
    expect(t({ biz: '1' })).toEqual([true, false, true]);
  });
});

describe('sharing a contact', () => {
  it('uses the agreed format', async () => {
    const { contactText } = await import('@/components/pages/people');
    expect(contactText({ name: 'Asha ', cc: '+91', phone: '9876543210' })).toBe('Name :- Asha\nContact number :- +91 9876543210');
    expect(contactText({ name: 'B' })).toBe('Name :- B\nContact number :- —');
  });
});

describe('educational institutes', () => {
  it('link both ways with contacts', async () => {
    const data: Record<string, any[]> = { edu: [{ id: 1, name: 'DPS' }], con: [{ id: 2, name: 'Asha' }] };
    const list = (k: string) => data[k], patch = (k: string, id: any, ch: any) => { data[k] = data[k].map((r) => (r.id === id ? { ...r, ...ch } : r)); };
    syncBackLinks(list, patch, 'con', 'edu', 'people', null, { id: 2, edu: ['edu:1'] });
    expect(data.edu[0].people).toEqual(['con:2']);
    syncBackLinks(list, patch, 'edu', 'people', 'edu', null, { id: 1, people: ['con:2'] });
    expect(data.con[0].edu).toEqual(['edu:1']);
  });
  it('group names in the Lists menu have no emoji', async () => {
    const { NAV } = await import('@/lib/config');
    const subs = NAV.find((n: any) => n.k === 'lists')!.subs as any[];
    expect([...new Set(subs.map((x) => x.g).filter(Boolean))]).toEqual(['Belongings']);
  });
});

describe('Not Met people', () => {
  it('are not asked which school they went to', () => expect(C.nm.f.some((x) => x.n === 'edu')).toBe(false));
});

describe('the Study tab', () => {
  it('has its Overview, then Words, Skills, Institutes and Quotes, moved out of Lists', async () => {
    const { NAV } = await import('@/lib/config');
    const keys = (k: string) => (NAV.find((n: any) => n.k === k)!.subs as any[]).map((x) => x.k);
    expect(keys('study').slice(0, 6)).toEqual(['ov', 'word', 'subj', 'sk', 'edu', 'qt']);
    expect(keys('lists')).not.toContain('qt');
    expect(keys('lists').filter((k) => ['word', 'sk', 'edu'].includes(k))).toEqual([]);
  });
});

describe('an institute is also a place', () => {
  it('takes its name and address, and a place type that exists', async () => {
    const { eduPlace } = await import('@/components/pages/lists');
    const p = eduPlace({ id: 7, name: 'DPS', addr: 'Delhi' });
    expect(p).toEqual({ title: 'DPS', ptype: 'Educational institute', fromEdu: 7, loc: 'Delhi' });
    expect(C.plc.f.find((x) => x.n === 'ptype')!.o).toContain(p.ptype);
    expect(eduPlace({ id: 7, name: 'DPS' })).not.toHaveProperty('loc');
  });
});

describe('Areas', () => {
  it('are named Areas and Business area, on the same stored lists', async () => {
    const { NAV, WORK_CATS_KEY } = await import('@/lib/config');
    expect(WORK_CATS_KEY).toBe('wcat');
    expect(NAV.find((n: any) => n.k === 'fin')!.group).toBe('Areas');
    expect((NAV.find((n: any) => n.k === 'lists')!.subs as any[]).find((x) => x.k === 'area').t).toBe('Areas');
    expect(C.todo.f.find((x) => x.n === 'wcat')?.l).toBe('Business area');
    expect(C.wcat.f[0].l).toBe('Business area');
  });
});

describe('Learning resources', () => {
  it('are pages in Study under a heading, with no tab of their own', async () => {
    const { NAV } = await import('@/lib/config');
    const study = NAV.find((n: any) => n.k === 'study')!.subs as any[];
    expect(study.filter((x) => x.g === 'Learning resources').map((x) => x.k)).toEqual(['bk', 'video', 'crs', 'mus', 'mv', 'wser', 'dcm', 'pod', 'blog']);
    expect(NAV.some((n: any) => n.k === 'learn')).toBe(false);
  });
});

describe('budget cost type', () => {
  it('is asked first, as fixed or variable, and is optional', async () => {
    const { ASK_FIRST } = await import('@/lib/config');
    const x = C.bud.f.find((f) => f.n === 'ctype')!;
    expect(x.o).toEqual(['Fixed cost', 'Variable cost']);
    expect(x.opt).toBe(true);
    expect(ASK_FIRST.bud).toContain('ctype');
  });
});

describe('budget direct or indirect cost', () => {
  it('is asked first, optional, and can be bulk edited', async () => {
    const { ASK_FIRST } = await import('@/lib/config');
    const x = C.bud.f.find((f) => f.n === 'cdir')!;
    expect(x.o).toEqual(['Direct cost', 'Indirect cost']);
    expect(x.opt).toBe(true);
    expect(ASK_FIRST.bud).toContain('cdir');
    const { bulkChanges } = await import('@/components/BulkBudget');
    expect(bulkChanges({ cdir: 'Direct cost' })).toEqual({ cdir: 'Direct cost' });
  });
});
