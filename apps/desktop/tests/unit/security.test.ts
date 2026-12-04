import { describe, expect, it } from 'vitest';
import { isSafeExternalUrl } from '../../src/main/security';

describe('isSafeExternalUrl', () => {
  it('allows https', () =>
    expect(isSafeExternalUrl('https://github.com/omerturantr/markly')).toBe(true));
  it('rejects other schemes and junk', () => {
    for (const u of [
      'http://x.com',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'not a url',
      'https://a:b@x.com',
    ])
      expect(isSafeExternalUrl(u)).toBe(false);
  });
});
