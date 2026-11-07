import { describe, expect, it } from 'vitest';
import { isShort } from '@/components/pages/lists';

describe('📱 shorts / reels', () => {
  it('are Shorts, Reels and TikTok links, or a minute or less', () => {
    expect(isShort({ url: 'https://www.youtube.com/shorts/abc123' })).toBe(true);
    expect(isShort({ url: 'https://www.instagram.com/reel/xyz/' })).toBe(true);
    expect(isShort({ url: 'https://www.tiktok.com/@a/video/1' })).toBe(true);
    expect(isShort({ url: 'https://youtu.be/abc', dur: 1 })).toBe(true);
    expect(isShort({ url: 'https://youtu.be/abc', dur: 2 })).toBe(false);
    expect(isShort({ url: 'https://youtu.be/abc' })).toBe(false);
  });
});
