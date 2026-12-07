import { describe, expect, it } from 'vitest';
import type { KeyView } from '../api/types';
import { FlintError } from '../api/backend';
import { setCoreMessages } from '../i18n/core';
import { isPassphraseError, keyEditPatch, passActions } from './keyEdit';

const key: KeyView = { name: 'deploy', type: 'ssh-ed25519', public_key: 'ssh-ed25519 AAAA', fingerprint: 'SHA256:x', has_passphrase: false };

describe("the Keys page's Edit drawer", () => {
  it('offers Remove only when a passphrase is stored', () => {
    expect(passActions(key)).toEqual(['keep', 'set']);
    expect(passActions({ ...key, has_passphrase: true })).toEqual(['keep', 'set', 'remove']);
  });

  it('sends only what changed, and nothing for an untouched form', () => {
    expect(keyEditPatch(key, 'deploy', 'keep', '')).toBeNull();
    expect(keyEditPatch(key, ' deploy-2 ', 'keep', '')).toEqual({ name: 'deploy-2', set_name: true, passphrase: '', set_passphrase: false });
    expect(keyEditPatch(key, 'deploy', 'set', '')).toBeNull();
    expect(keyEditPatch(key, 'deploy', 'set', 'pp')).toEqual({ name: '', set_name: false, passphrase: 'pp', set_passphrase: true });
    expect(keyEditPatch({ ...key, has_passphrase: true }, 'deploy', 'remove', 'ignored')).toEqual({ name: '', set_name: false, passphrase: '', set_passphrase: true });
    expect(keyEditPatch(key, 'deploy', 'remove', '')).toBeNull();
  });

  it("puts the core's passphrase refusals under the passphrase field", () => {
    setCoreMessages([
      { id: 'key.wrong_passphrase', code: 'invalid', text: "that passphrase does not open key '{name}'" },
      { id: 'key.not_encrypted', code: 'invalid', text: "key '{name}' is not encrypted, so it takes no passphrase" },
      { id: 'key.exists', code: 'conflict', text: "a key named '{name}' already exists" },
    ]);
    expect(isPassphraseError(new FlintError('invalid', "that passphrase does not open key 'deploy'"))).toBe(true);
    expect(isPassphraseError(new FlintError('invalid', "key 'deploy' is not encrypted, so it takes no passphrase"))).toBe(true);
    expect(isPassphraseError(new FlintError('conflict', "a key named 'x' already exists"))).toBe(false);
    setCoreMessages(undefined);
  });
});
