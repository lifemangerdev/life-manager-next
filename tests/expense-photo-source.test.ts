import { expect, it } from 'vitest';
import { expensePhoto } from '@/lib/expensePhoto';
const cover = { id: 'supabase-cover', url: 'https://example.com/supabase.png' };
const random = { id: 'random-budget', url: 'https://example.com/random.png', auto: true };
it('uses the linked Supabase software cover instead of the auto-selected budget image', () => {
  const list = (k: string) => k === 'sw' ? [{ id: 5, name: 'Supabase', photo: cover }] : [];
  expect(expensePhoto({ desc: 'Database subscription' }, { sw: '5', photo: random }, list)).toBe(cover);
});
it('finds vendor and software covers by the selected name without a budget link', () => {
  const list = (k: string) => k === 'ven' ? [{ name: 'Supabase', logo: cover }] : [];
  expect(expensePhoto({ merch: ' SUPABASE ' }, null, list)).toBe(cover);
  expect(expensePhoto({ desc: 'Supabase' }, null, (k) => k === 'sw' ? [{ name: 'Supabase', photo: cover }] : [])).toBe(cover);
});
it('keeps a chosen budget cover and uses auto images only when no chosen linked cover exists', () => {
  expect(expensePhoto({}, { photo: cover }, () => [])).toBe(cover);
  expect(expensePhoto({}, { photo: random }, () => [])).toBe(random);
  expect(expensePhoto({ desc: 'Unrelated' }, null, () => [])).toBeNull();
});
