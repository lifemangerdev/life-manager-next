import { describe, expect, it, vi } from 'vitest';
import { autoSaver } from '@/lib/autosave';

describe('auto save', () => {
  it('waits for typing to pause, and saves the latest once', () => {
    vi.useFakeTimers();
    const save = vi.fn(), s = autoSaver<string>(save, 800);
    s.change('a'); vi.advanceTimersByTime(500); s.change('ab');
    vi.advanceTimersByTime(500);
    expect(save).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(save.mock.calls).toEqual([['ab']]);
    vi.useRealTimers();
  });
  it('saves straight away on closing, and not at all with no change', () => {
    const save = vi.fn(), s = autoSaver<string>(save, 800);
    s.flush();
    expect(save).not.toHaveBeenCalled();
    s.change('x'); s.flush(); s.flush();
    expect(save.mock.calls).toEqual([['x']]);
  });
});
