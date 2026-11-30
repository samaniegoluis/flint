// When the unlock screen offers *Unlock with Touch ID* (milestones 81 and 82).
//
// Before a lock in this run: where Touch ID to open a vault is on and the vault is
// remembered (after a cancelled prompt at start). After a lock in this run (D-042,
// refined by D-172): only when the vault's remembered key is behind Touch ID, so the
// read asks for it; the core refuses a keychain open otherwise. Never a prompt on its
// own: the person picks the button or the master password field.
export function offersTouchIdUnlock(s: { locked: boolean; touchIdOn: boolean; behindTouchId: boolean; remember: boolean }): boolean {
  if (!s.remember) return false;
  return s.locked ? s.behindTouchId : s.touchIdOn;
}
