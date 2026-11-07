'use client';
import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import { PRODCAT_KEY } from '@/lib/config';

/** 🛍️ A product category typed on a budget item, expense or vendor that isn't in Finance › Categories › Product categories yet joins it. */
export const newProdCats = (S: any): string[] => {
  const have = new Set([].concat(S[PRODCAT_KEY] || []).map((c: any) => String(c?.name || '').trim().toLowerCase()));
  const out = new Map<string, string>();
  // an item can be in several (e.g. Stationery and Gifts); older ones hold one
  ['bud', 'exp', 'ven'].forEach((k) => [].concat(S[k] || []).forEach((r: any) => ([] as any[]).concat(r?.pcatg ?? []).forEach((x) => { const n = String(x || '').trim(); if (n && !have.has(n.toLowerCase()) && !out.has(n.toLowerCase())) out.set(n.toLowerCase(), n); })));
  return [...out.values()];
};

export function ProdCatSync() {
  const { S, add } = useStore();
  const bud = S.bud, exp = S.exp, ven = S.ven, cats = S[PRODCAT_KEY];
  useEffect(() => {
    const t = setTimeout(() => { let id = Date.now(); newProdCats(S).forEach((name) => add(PRODCAT_KEY, { id: id++, name, created: new Date().toISOString() })); }, 1500);
    return () => clearTimeout(t);
  }, [bud, exp, ven, cats]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
