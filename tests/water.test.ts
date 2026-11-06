import { describe, expect, it } from 'vitest';
import { parseCapture, waterMl } from '@/lib/capture';
import { fmtWater } from '@/lib/config';

const T = '2026-11-06';
describe('💧 water in quick capture', () => {
  it('reads ml, litres, glasses and bottles', () => {
    expect(waterMl('500ml')).toBe(500);
    expect(waterMl('1.5 l')).toBe(1500);
    expect(waterMl('2 litres')).toBe(2000);
    expect(waterMl('2 glasses')).toBe(500);
    expect(waterMl('a bottle')).toBe(1000);
    expect(waterMl('paid 500')).toBe(0);
  });
  it('knows a line is water, and leaves money and tasks alone', () => {
    expect(parseCapture('water 500ml', T)).toMatchObject({ kind: 'water', ml: 500, date: T });
    expect(parseCapture('drank 2 glasses', T)).toMatchObject({ kind: 'water', ml: 500 });
    expect(parseCapture('1.5 l water yesterday', T)).toMatchObject({ kind: 'water', ml: 1500, date: '2026-11-05' });
    expect(parseCapture('water: 750', T)).toMatchObject({ kind: 'water', ml: 750 });
    expect(parseCapture('paid airtel 499', T).kind).toBe('exp');
    expect(parseCapture('buy water bottle tomorrow', T).kind).toBe('todo');
  });
  it('shows ml or litres', () => {
    expect(fmtWater(250)).toBe('250 ml');
    expect(fmtWater(1500)).toBe('1.5 L');
  });
});
