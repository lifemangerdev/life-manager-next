'use client';

import { useEffect, useState } from 'react';

export function useLocalPreference<T>(key: string | undefined, initial: T) {
  const [stored, setStored] = useState({ key, value: initial });

  useEffect(() => {
    if (!key) return;
    let value = initial;
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (parsed !== null && !Array.isArray(parsed) && typeof parsed === typeof initial) value = parsed;
      }
    } catch {}
    setStored({ key, value });
  }, [key, initial]);

  const setValue = (value: T) => {
    setStored({ key, value });
    if (key) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    }
  };

  return [stored.key === key ? stored.value : initial, setValue] as const;
}
