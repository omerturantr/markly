import { describe, expect, it } from 'vitest';
import { IpcChannels, isKnownChannel } from './ipc';

describe('ipc channels', () => {
  it('uses domain:action naming', () => {
    for (const ch of Object.values(IpcChannels)) expect(ch).toMatch(/^[a-z]+:[a-z-]+$/);
  });
  it('recognises known channels only', () => {
    expect(isKnownChannel('app:get-info')).toBe(true);
    expect(isKnownChannel('fs:read')).toBe(false);
  });
});
