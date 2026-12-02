// "Remember on this computer" (D-048), on the unlock and create screens: off by
// default, with what it costs said in place (docs/vault-access-model.md). On a Mac where
// Touch ID to open a vault is on (milestone 81, D-171, the default where it can be),
// it says the key goes behind Touch ID, and how to open with no prompt instead. Ticked,
// it says the master password cannot be recovered (milestone 82): with the key
// remembered a person may not type it for months.

import { useEffect, useState } from 'react';
import { api } from '../api/backend';
import type { Os } from '../lib/keymap';
import { t } from '../i18n';
import { tr } from '../i18n/react';

export function RememberOption({ checked, onChange, os, disabled = false }: {
  checked: boolean;
  onChange: (on: boolean) => void;
  os: Os;
  disabled?: boolean;
}) {
  const touchId = useTouchIdOn(os);
  const keychain = os === 'mac' ? t('remember_option.macos_keychain') : t('remember_option.the_keyring');
  return (
    <label className={'opt' + (disabled ? ' is-disabled' : '')} data-remember>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="opt-t">
        <span className="opt-l" style={{ maxWidth: 'none' }}>{touchId ? t('remember_option.remember_with_touch_id') : t('remember_option.remember_on_this_computer')}</span>
        <span className="hint" style={{ lineHeight: 1.5 }} data-remember-touch-id={touchId ? '' : undefined}>{touchId
          ? tr('remember_option.behind_touch_id', { span: <span className="mono">flint</span> })
          : tr('remember_option.the_vault_key_goes_into', { keychain, span: <span className="mono">flint</span> })}</span>
        {checked && <span className="hint" style={{ lineHeight: 1.5 }} data-remember-keep-password>{t('remember_option.keep_your_master_password')}</span>}
      </span>
    </label>
  );
}

/** Whether this Mac keeps a remembered key behind Touch ID (milestone 81). */
export function useTouchIdOn(os: Os): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (os !== 'mac') return;
    api.touchIdState().then((s) => setOn(s.available && s.on)).catch(() => {});
  }, [os]);
  return on;
}
