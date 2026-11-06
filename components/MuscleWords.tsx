'use client';
import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import { muscleWordChanges } from '@/lib/musclewords';

/** Keeps every workout muscle in Words, whichever page it was added from (see lib/musclewords). */
export function MuscleWords() {
  const { S, add, patch } = useStore();
  const muscles = S.muscle, plan = S.wp, days = S.wpDays, words = S.word;
  useEffect(() => {
    const t = setTimeout(() => {
      const { adds, renames } = muscleWordChanges(S);
      renames.forEach(([id, word]) => patch('word', id, { word, edited: new Date().toISOString() }));
      adds.forEach((w) => add('word', w));
    }, 1500);
    return () => clearTimeout(t);
  }, [muscles, plan, days, words]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
