import { beforeEach, describe, expect, it, vi } from 'vitest';

// a tiny stand-in for the database: one stored photo, with its full image
let stored: any, written: any;
vi.mock('@/lib/supabase', () => {
  const q: any = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: stored ? { value: stored } : null, error: null }), upsert: async (row: any) => { written = row.value; return { error: null }; } };
  return { supabase: { from: () => q }, supabaseConfigured: true, emailPhone: () => '', phoneEmail: () => '' };
});

describe('saving a thumbnail-only photo', () => {
  beforeEach(() => { stored = { id: 1, album: 'Old', data: 'data:full', th: 'data:th' }; written = null; });

  it('keeps the full image and applies the change', async () => {
    const { photoDB } = await import('@/lib/store');
    await photoDB.put({ id: 1, album: 'New', th: 'data:th', _lite: true });
    expect(written).toEqual({ id: 1, album: 'New', data: 'data:full', th: 'data:th' });
  });
  it('refuses to save when the full image can\'t be found, so nothing is overwritten', async () => {
    const { photoDB } = await import('@/lib/store');
    stored = null;
    await expect(photoDB.put({ id: 1, album: 'New', _lite: true })).rejects.toThrow();
    expect(written).toBeNull();
  });
  it('a copy carrying its own new image (a cut-out) saves that image', async () => {
    const { photoDB } = await import('@/lib/store');
    await photoDB.put({ id: 2, data: 'data:cutout', th: 'x', _lite: true });
    expect(written).toEqual({ id: 2, data: 'data:cutout', th: 'x' });
  });
});
