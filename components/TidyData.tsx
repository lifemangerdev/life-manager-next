'use client';
import { useEffect } from 'react';
import { useStore } from '@/lib/store';
import { tidyData } from '@/lib/tidy';

/** 🧹 Takes old leftovers out of the data (lib/tidy): only lists that still have some are saved again. */
export function TidyData() {
  const { list, setKey } = useStore();
  const sch = list('sch'), schi = list('schi'), ven = list('ven');
  useEffect(() => {
    Object.entries(tidyData({ sch, schi, ven })).forEach(([k, rows]) => setKey(k, rows));
  }, [sch, schi, ven]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
