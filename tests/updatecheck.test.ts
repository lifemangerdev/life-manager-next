import { describe, expect, it } from 'vitest';
import { buildIdOf } from '@/components/UpdateCheck';

describe('spotting a new version', () => {
  it('reads the build from a page, as the page script or the fetched text has it', () => {
    expect(buildIdOf('self.__next_f.push([1,"0:{\\"P\\":null,\\"b\\":\\"hw1oousoJHjmFeDKrKMdw\\",\\"p\\":\\"\\"}"])')).toBe('hw1oousoJHjmFeDKrKMdw');
    expect(buildIdOf('{"b":"abc-DEF_123456"}')).toBe('abc-DEF_123456');
    expect(buildIdOf('<html></html>')).toBe('');
  });
});
