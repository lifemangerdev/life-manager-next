'use client';
import { useEffect, useRef } from 'react';
import { useStore } from '@/lib/store';
import { linkSteps } from '@/lib/stepLinks';

/** 🔗 Keeps a sub-activity that's in several schedule activities the same everywhere: name, photo and duration (lib/stepLinks). */
export function StepLinksSync() {
  const { list, setKey } = useStore();
  const sch = list('sch'), schi = list('schi');
  const prev = useRef<Record<string, any[]> | null>(null);
  useEffect(() => {
    const now = { sch, schi };
    let n = 0;
    const next = linkSteps(now, prev.current, () => `ln${Date.now().toString(36)}${(n++).toString(36)}`);
    prev.current = next ? { ...now, ...next } : now;
    if (next) Object.entries(next).forEach(([k, rows]) => setKey(k, rows));
  }, [sch, schi]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
