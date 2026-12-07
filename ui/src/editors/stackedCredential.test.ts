import { describe, expect, it } from 'vitest';
import type { CredView } from '../api/types';
import { canSaveCredential, chosenAfterSave, credentialModes } from './stackedCredential';

const saved: CredView = { name: 'ops', user: 'ops', key: '', has_password: true };

describe('a new credential from the host editor', () => {
  it('offers every way in from the SSH editor, a password alone from the RDP one', () => {
    expect(credentialModes(false)).toEqual(['password', 'key', 'agent']);
    expect(credentialModes(true)).toEqual(['password']);
  });

  it('saves from the RDP editor only with a password', () => {
    expect(canSaveCredential(true, 'password', '', false)).toBe(false);
    expect(canSaveCredential(true, 'password', 'pw', false)).toBe(true);
    expect(canSaveCredential(false, 'agent', '', false)).toBe(true);
  });

  it('Save chooses the new credential in the picker', () => {
    expect(chosenAfterSave(false, saved)).toBe('ops');
    expect(chosenAfterSave(false, { ...saved, has_password: false })).toBe('ops');
    expect(chosenAfterSave(true, saved)).toBe('ops');
    expect(chosenAfterSave(true, { ...saved, has_password: false })).toBeNull();
  });
});
