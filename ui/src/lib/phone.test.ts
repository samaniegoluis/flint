import { describe, expect, it } from 'vitest';
import { codeGroups, expiresIn, linkShort, pairFailed, pairedPhone } from './phone';

describe('phone pairing helpers', () => {
  it('counts down in m:ss and stops at 0:00', () => {
    expect(expiresIn(600000, 0)).toBe('10:00');
    expect(expiresIn(582000, 0)).toBe('9:42');
    expect(expiresIn(1000, 1500)).toBe('0:00');
    expect(expiresIn(1001, 0)).toBe('0:02');
  });
  it('shortens the link, keeping its scheme', () => {
    const link = 'flint-pair:1:' + 'e'.repeat(200);
    expect(linkShort(link)).toBe(link.slice(0, 34) + '…');
    expect(linkShort('flint-pair:1:x')).toBe('flint-pair:1:x');
  });
  it('splits the code into its groups', () => {
    expect(codeGroups('4821 7730 9152')).toEqual(['4821', '7730', '9152']);
    expect(codeGroups('')).toEqual([]);
  });
  it('names the failures of 29b4', () => {
    for (const s of ['expired', 'refused', 'mismatch', 'unreachable'] as const) expect(pairFailed(s)).toBe(true);
    for (const s of ['waiting', 'answered', 'paired', 'cancelled', ''] as const) expect(pairFailed(s)).toBe(false);
  });
  it('finds the phone just paired by its device id, not its name', () => {
    const phones = [
      { device: 'a1a1', name: 'iPhone', approve: true },
      { device: 'b2b2', name: 'iPhone', approve: false },
    ];
    expect(pairedPhone(phones, 'b2b2')).toBe(phones[1]);
    expect(pairedPhone(phones, 'a1a1')).toBe(phones[0]);
    // Not in the list yet (or no id): no row, so the switch toggles no other phone.
    expect(pairedPhone(phones, 'c3c3')).toBeUndefined();
    expect(pairedPhone(phones, '')).toBeUndefined();
  });
});
