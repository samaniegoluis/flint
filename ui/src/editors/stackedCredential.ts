// A new credential from the host editor (milestone 99, D-191): the credential drawer
// opens above the editor, which keeps its draft. What the drawer offers, and what
// the editor's picker takes back once it is saved.

import type { CredView } from '../api/types';

export type CredMode = 'password' | 'key' | 'agent';

/** The ways in the drawer offers: an RDP host logs in with a password alone. */
export function credentialModes(passwordOnly: boolean): CredMode[] {
  return passwordOnly ? ['password'] : ['password', 'key', 'agent'];
}

/** Whether the drawer may save: from the RDP editor, only with a password typed. */
export function canSaveCredential(passwordOnly: boolean, mode: CredMode, password: string, hasPassword: boolean): boolean {
  return !passwordOnly || (mode === 'password' && (password.length > 0 || hasPassword));
}

/** The credential the editor's picker chooses once the drawer saved: the new one,
 * unless the RDP editor could not use it. Cancel chooses nothing (the draft stays). */
export function chosenAfterSave(passwordOnly: boolean, saved: CredView): string | null {
  return passwordOnly && !saved.has_password ? null : saved.name;
}
