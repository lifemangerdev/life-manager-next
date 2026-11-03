'use client';
import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import { vendorSync } from '@/lib/vendorsides';

/** Keeps Vendors (Brands) in step with the brands and middlemen on your expenses and budgets (see lib/vendorsides). */
export function VendorSidesSync() {
  const { list, add, patch } = useStore();
  const exp = list('exp'), bud = list('bud'), ven = list('ven'), con = list('con');
  useEffect(() => {
    const people = new Set(con.map((c: any) => String(c.name || '').trim().toLowerCase()));
    const { adds, patches } = vendorSync(ven, [...exp, ...bud], (n) => people.has(n.toLowerCase()));
    const now = new Date().toISOString();
    adds.forEach((v, i) => add('ven', { id: Date.now() + 10 + i, logo: null, web: '', phone: '', addr: '', notes: '', created: now, ...v }));
    patches.forEach(([v, ch]) => patch('ven', v.id, { ...ch, edited: now }));
  }, [exp, bud, ven, con]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
