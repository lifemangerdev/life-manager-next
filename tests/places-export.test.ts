import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { placesSheet } from '@/components/pages/lists';

describe('Places export', () => {
  it('turns every kind of place into spreadsheet rows', () => {
    const lists: Record<string, any[]> = { sect: [{ id: 1, name: 'Sector 29', city: 'Gurugram' }], road: [{ id: 2, name: 'MG Road' }] };
    const s = placesSheet([{ id: 9, __kind: 'Mall', __name: 'Ambience', sect: 1, road: 2, city: 'Gurugram', notes: '<p>Big</p>' }], (k) => lists[k] || []);
    expect(s.head.slice(0, 5)).toEqual(['Kind', 'Name', 'Sector / locality', 'Road', 'City']);
    expect(s.rows[0][0]).toBe('Mall');
    expect(s.rows[0][1]).toBe('Ambience');
    expect(String(s.rows[0][2])).toContain('Sector 29');
    expect(s.rows[0][3]).toBe('MG Road');
    expect(s.rows[0][11]).toBe('Big');
  });
  it('every Places tab has an Export menu with Excel and PDF', () => {
    const src = readFileSync('components/pages/lists.tsx', 'utf8');
    expect(src).toMatch(/const importBar = <div[^\n]*\{exportBtn\}/);
    const menu = readFileSync('components/ListExport.tsx', 'utf8');
    expect(menu).toContain('📗 Excel (.xlsx)');
    expect(menu).toContain('📕 PDF');
  });
});
