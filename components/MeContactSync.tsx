'use client';
import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import { meContact } from '@/lib/mecontact';

/** Keeps the 👤 Me contact in step with your Profile (lib/mecontact). */
export function MeContactSync() {
  const { S, list, add, patch } = useStore();
  const cons = list('con');
  useEffect(() => {
    const todo = meContact(S.me || {}, cons);
    if (!todo) return;
    const now = new Date().toISOString();
    if (todo.add) add('con', { id: Date.now() + 3, created: now, langs: [], close: 'Very close', ...todo.add });
    else if (todo.patch) patch('con', todo.patch[0].id, { ...todo.patch[1], edited: now });
  }, [S.me, cons]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
