// The Keys page's Edit drawer (milestone 99, D-194): what it sends, from the key as
// it is and the form. A passphrase only goes in; the page never sees a stored one.

import type { FlintError } from '../api/backend';
import type { KeyPatch, KeyView } from '../api/types';
import { matchCoreMessage } from '../i18n/core';

/** What the drawer does with the passphrase: leave it, set or change it, remove it. */
export type PassAction = 'keep' | 'set' | 'remove';

/** The choices the drawer offers: Remove only when one is stored. */
export function passActions(key: KeyView): PassAction[] {
  return key.has_passphrase ? ['keep', 'set', 'remove'] : ['keep', 'set'];
}

/** The patch for `key_edit`, or null when nothing would change (Save stays off). */
export function keyEditPatch(key: KeyView, name: string, action: PassAction, passphrase: string): KeyPatch | null {
  const p: KeyPatch = { name: '', set_name: false, passphrase: '', set_passphrase: false };
  const n = name.trim();
  if (n && n !== key.name) { p.name = n; p.set_name = true; }
  if (action === 'set') {
    if (!passphrase) return null;
    p.passphrase = passphrase;
    p.set_passphrase = true;
  } else if (action === 'remove' && key.has_passphrase) {
    p.set_passphrase = true;
  }
  return p.set_name || p.set_passphrase ? p : null;
}

/** Whether a refusal belongs under the passphrase field rather than the name's. */
export function isPassphraseError(err: FlintError): boolean {
  const id = matchCoreMessage(err.code, err.message)?.id;
  return id === 'key.wrong_passphrase' || id === 'key.not_encrypted';
}
