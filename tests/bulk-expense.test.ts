import { describe, expect, it } from 'vitest';
import { CLEAR, expenseBulkChanges } from '@/components/BulkExpense';

describe('✏️ editing several expenses at once', () => {
  it('leaves alone what is on Don’t change', () => expect(expenseBulkChanges({})).toEqual({}));
  it('changes business, date, category, product category, paid to, place and bank account', () => {
    expect(expenseBulkChanges({ biz: '7', date: '2026-11-01', cat: 'Diet', sub: 'Grocery', pcatg: 'Stationery, gifts,stationery', merch: ' Amazon ', plc: '3', bank: '9' })).toEqual({
      share: 'Work', biz: '7', date: '2026-11-01', cat: 'Diet › Grocery', pcatg: ['Stationery', 'gifts'], merch: 'Amazon', plc: '3', bank: '9',
    });
  });
  it('Clear empties them; no business makes them personal', () => {
    expect(expenseBulkChanges({ biz: CLEAR, cat: CLEAR, pcatg: CLEAR, merch: CLEAR, plc: CLEAR, bank: CLEAR })).toEqual({ share: 'Personal', biz: '', cat: '', pcatg: [], merch: '', plc: '', bank: '' });
  });
});
