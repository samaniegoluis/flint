import { describe, expect, it } from 'vitest';
import { offersTouchIdUnlock } from './unlockTouchId';

describe('offersTouchIdUnlock', () => {
  it('after a lock, only when the key is behind Touch ID (D-172)', () => {
    expect(offersTouchIdUnlock({ locked: true, touchIdOn: true, behindTouchId: true, remember: true })).toBe(true);
    // Touch ID on, but this key has no presence check: D-042, the master password only.
    expect(offersTouchIdUnlock({ locked: true, touchIdOn: true, behindTouchId: false, remember: true })).toBe(false);
    expect(offersTouchIdUnlock({ locked: true, touchIdOn: false, behindTouchId: false, remember: true })).toBe(false);
  });
  it('before a lock, where Touch ID to open a vault is on (milestone 81)', () => {
    expect(offersTouchIdUnlock({ locked: false, touchIdOn: true, behindTouchId: true, remember: true })).toBe(true);
    expect(offersTouchIdUnlock({ locked: false, touchIdOn: false, behindTouchId: false, remember: true })).toBe(false);
  });
  it('never when Remember is unticked', () => {
    expect(offersTouchIdUnlock({ locked: true, touchIdOn: true, behindTouchId: true, remember: false })).toBe(false);
    expect(offersTouchIdUnlock({ locked: false, touchIdOn: true, behindTouchId: true, remember: false })).toBe(false);
  });
});
