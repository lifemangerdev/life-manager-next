import { describe, expect, it } from 'vitest';
import { cellName, colName, evaluate, parseRef, pasteInto, toCSV } from '@/lib/sheet';

describe('a sheet note’s formulas', () => {
  it('names cells like a spreadsheet', () => {
    expect([colName(0), colName(25), colName(26), colName(27)]).toEqual(['A', 'Z', 'AA', 'AB']);
    expect(parseRef('B12')).toEqual({ r: 11, c: 1 });
    expect(cellName(0, 27)).toBe('AB1');
  });
  it('works out sums, averages, arithmetic, IF and text, in any order', () => {
    const v = evaluate({ rows: 5, cols: 3, cells: {
      A1: '100', A2: '250', A3: 'rent', A4: '=SUM(A1:A3)', B1: '=A4/2', B2: '=AVERAGE(A1:A2)', B3: '=IF(A4>300,"big","small")', B4: '=ROUND(10/3,2)', C1: '=A1*2+B1', C2: '="₹"&A4', C3: '=MAX(A1:A2)-MIN(A1:A2)', C4: '=COUNT(A1:A3)',
    } });
    expect(v).toMatchObject({ A4: 350, B1: 175, B2: 175, B3: 'big', B4: 3.33, C1: 375, C2: '₹350', C3: 150, C4: 2, A3: 'rent' });
  });
  it('shows errors instead of breaking: bad formula, division by zero, a loop', () => {
    const v = evaluate({ rows: 3, cols: 2, cells: { A1: '=1+', A2: '=5/0', B1: '=B2', B2: '=B1', B3: '=NOPE(1)' } });
    expect(v.A1).toBe('#ERROR!');
    expect(v.A2).toBe('#DIV/0!');
    expect(v.B1).toBe('#CYCLE!');
    expect(v.B3).toBe('#NAME?');
  });
  it('pastes a block from Excel / Google Sheets and saves as CSV (values, not formulas)', () => {
    const s = pasteInto({ rows: 2, cols: 2, cells: {} }, { r: 0, c: 0 }, 'Item\tCost\nMilk\t60\nBread\t40\n');
    expect(s).toMatchObject({ rows: 3, cols: 2, cells: { A1: 'Item', B1: 'Cost', A2: 'Milk', B2: '60', B3: '40' } });
    s.cells.B4 = '=SUM(B2:B3)'; s.rows = 4;
    expect(toCSV(s)).toBe('Item,Cost\r\nMilk,60\r\nBread,40\r\n,100');
  });
});

describe('inserting and deleting rows and columns', () => {
  it('moves cells, looks and sizes, and formulas follow; a reference to a deleted cell becomes #REF!', async () => {
    const { insertRows, deleteRow, insertCols, deleteCol } = await import('@/lib/sheet');
    const s = { rows: 4, cols: 2, cells: { A1: '1', A2: '2', A3: '3', A4: '=SUM(A1:A3)', B1: '="A1 stays"&A1' }, fmt: { A3: { bg: '#ff0' } }, h: { 2: 40 } };
    const ins = insertRows(s, 1);
    expect(ins.cells).toMatchObject({ A1: '1', A3: '2', A4: '3', A5: '=SUM(A1:A4)', B1: '="A1 stays"&A1' });
    expect(ins.fmt).toEqual({ A4: { bg: '#ff0' } });
    expect(ins.h).toEqual({ 3: 40 });
    expect(ins.rows).toBe(5);
    const del = deleteRow(s, 0);
    expect(del.cells).toMatchObject({ A1: '2', A2: '3', A3: '=SUM(#REF!:A2)' });
    expect(insertCols(s, 0).cells).toMatchObject({ B1: '1', B4: '=SUM(B1:B3)' });
    expect(deleteCol({ rows: 1, cols: 3, cells: { A1: '5', C1: '=A1+B1' } }, 1).cells).toEqual({ A1: '5', B1: '=A1+#REF!' });
  });
});
