import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/youtube', async (orig) => ({ ...(await orig<any>()), ytInfo: async () => ({ title: 'Tum Hi Ho - Arijit Singh', author: 'T-Series' }), ytDuration: async () => 245, linkPreview: async () => ({ title: 'Page', image: 'https://x/i.jpg', site: '', lang: '', hours: 0 }) }));

describe('a pasted link', () => {
  it('gives a song its cover, name and length', async () => {
    const { linkDetails } = await import('@/components/pages/lists');
    const d = await linkDetails('mus', 'https://youtu.be/dQw4w9WgXcQ');
    expect(d.image).toContain('dQw4w9WgXcQ');
    expect(d.title).toBeTruthy();
    expect(d.dur).toBe('4:05');
  });
  it('gives anything else its cover and title', async () => {
    const { linkDetails } = await import('@/components/pages/lists');
    expect(await linkDetails('video', 'https://youtu.be/dQw4w9WgXcQ')).toMatchObject({ title: 'Tum Hi Ho - Arijit Singh', creator: 'T-Series', plat: 'YouTube', dur: '5' }); // lengths round up, so 60 s or less is 1 min (a short)
    expect(await linkDetails('crs', 'https://udemy.com/x')).toMatchObject({ title: 'Page', image: 'https://x/i.jpg' });
  });
});
