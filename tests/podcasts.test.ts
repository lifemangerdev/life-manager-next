import { describe, expect, it } from 'vitest';
import { C, LEARNING_RESOURCES, NAV } from '@/lib/config';
import { parseCapture } from '@/lib/capture';

describe('🎙️ Podcasts', () => {
  it('are a learning resource with their own page', () => {
    expect(LEARNING_RESOURCES.map(([k]) => k)).toContain('pod');
    expect(NAV.flatMap((n: any) => n.subs).some((s: any) => s.k === 'pod' && s.g === 'Learning resources')).toBe(true);
    expect(C.pod.f.find((x) => x.n === 'status')!.o).toEqual(['To listen', 'Listening', 'Listened']);
  });
  it('can be captured', () => expect(parseCapture('podcast: The Diary of a CEO', '2026-11-06').kind).toBe('pod'));
});
