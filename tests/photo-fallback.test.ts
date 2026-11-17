// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { DEFAULT_PHOTO, watchBrokenPhotos } from '@/lib/photoFallback';

it('🖼️ a photo that fails to load shows the standard default picture, once', () => {
  const stop = watchBrokenPhotos();
  const img = document.createElement('img'); img.src = 'https://example.com/gone.jpg'; img.srcset = 'a.jpg 2x';
  document.body.append(img);
  img.dispatchEvent(new Event('error'));
  expect(img.getAttribute('src')).toBe(DEFAULT_PHOTO);
  expect(img.hasAttribute('srcset')).toBe(false);
  expect(img.classList.contains('photo-default')).toBe(true);
  img.dispatchEvent(new Event('error')); // the default failing too: left alone, no loop
  expect(img.getAttribute('src')).toBe(DEFAULT_PHOTO);
  stop();
});
