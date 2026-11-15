'use client';
import { useStore } from '@/lib/store';
import { today } from '@/lib/util';
import { openJournalEntry } from '@/lib/journalLink';

/** 📓 Bottom right, on every page: today's journal entry in one tap (the Journal page when today's isn't made yet). */
export function JournalFab({ go, here }: { go: (tab: string, sub?: string) => void; here?: boolean }) {
  const { list } = useStore();
  if (here) return null;
  const t = today(), entry = list('jr').find((e: any) => e.date === t);
  return (
    <button type="button" className="jr-fab" title={entry ? 'Open today’s journal' : 'Open the journal'} aria-label="Today’s journal"
      onClick={() => { if (entry) openJournalEntry(entry.id); go('jr', 'x'); }}>📓 Today</button>
  );
}
