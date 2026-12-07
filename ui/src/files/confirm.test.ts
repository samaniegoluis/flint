import { describe, expect, it } from 'vitest';
import { CONFIRM_BYTES, CONFIRM_FILES, uploadNeedsConfirm, uploadTotals } from './confirm';

describe('the upload confirmation', () => {
  it('asks above 50 files, not at 50', () => {
    expect(uploadNeedsConfirm(CONFIRM_FILES, 10)).toBe(false);
    expect(uploadNeedsConfirm(CONFIRM_FILES + 1, 10)).toBe(true);
  });
  it('asks above 1 GB in all, not at 1 GB, whatever the count', () => {
    expect(uploadNeedsConfirm(1, CONFIRM_BYTES)).toBe(false);
    expect(uploadNeedsConfirm(1, CONFIRM_BYTES + 1)).toBe(true);
    expect(uploadNeedsConfirm(3, 5 * CONFIRM_BYTES)).toBe(true);
  });
  it('never asks for a small upload, or none', () => {
    expect(uploadNeedsConfirm(0, 0)).toBe(false);
    expect(uploadNeedsConfirm(3, 2048)).toBe(false);
  });
  it('totals what the dialog picked or a drop holds', () => {
    expect(uploadTotals([])).toEqual({ count: 0, bytes: 0 });
    expect(uploadTotals([{ size: 10 }, { size: 0 }, { size: 32 }])).toEqual({ count: 3, bytes: 42 });
    const drop = Array.from({ length: 51 }, () => ({ size: 1 }));
    const tot = uploadTotals(drop);
    expect(uploadNeedsConfirm(tot.count, tot.bytes)).toBe(true);
  });
});
