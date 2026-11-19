import { expect, it } from 'vitest';
import { speakableAnswer } from '@/lib/askSpeak';

it('🔊 an Ask answer is read out without its markdown', () => {
  const md = '## 👔 Planned outfits\n- **Top:** Denim Jacket\n- *Bottom:* [Jeans](https://x.test/j)\n\n| a | b |\n|---|---|\n| 1 | 2 |';
  const s = speakableAnswer(md);
  expect(s).not.toMatch(/[*#|`]|https?:/);
  expect(s).toContain('Top: Denim Jacket');
  expect(s).toContain('Bottom: Jeans');
  expect(speakableAnswer('A. '.repeat(500)).length).toBeLessThan(905);
});
