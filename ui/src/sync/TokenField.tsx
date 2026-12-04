// The server's token (designs 23a1, 23b2, 23b4): a password field with Show and
// Paste. The value lives only in the form; once sent it goes to the keychain.

import { useRef, useState } from 'react';
import { useApp } from '../state/app';
import { Icon } from '../ui/Icon';
import { plainText } from '../ui/plainText';
import { t } from '../i18n';
import { api, errorText } from '../api/backend';

export function TokenField({ id, value, onChange, error, disabled, autoFocus }: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const { os, notify } = useApp();
  const [show, setShow] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  // Through the core, as the field menu reads (milestone 95): WebKit refuses the
  // webview's clipboard API without a permission, so Paste did nothing on macOS.
  const paste = async () => {
    try {
      const r = await api.fieldClipboardRead();
      if (r.secret) {
        notify({ text: t('field_menu.press_p_to_paste_the', { p: os === 'mac' ? '⌘V' : 'Ctrl+V' }), kind: 'info', key: 'field-paste' });
      } else if (r.text.trim()) {
        onChange(r.text.trim());
        return;
      } else {
        notify({ text: t('token_field.clipboard_holds_no_text'), kind: 'info', key: 'field-paste' });
      }
    } catch (err) {
      notify({ text: errorText(err), kind: 'error', key: 'field-paste' });
    }
    ref.current?.focus();
  };
  const keychain = os === 'mac' ? t('token_field.macos_keychain') : t('token_field.system_keyring');
  return (
    <div className="field">
      <label className="flabel" htmlFor={id}>{t('token_field.token')}</label>
      <div className="row" style={{ gap: 'var(--sp-2)' }}>
        <div className={'input grow' + (error ? ' err' : '')}>
          <input {...plainText} ref={ref} id={id} type={show ? 'text' : 'password'} className={'mono' + (show ? '' : ' pw')} value={value}
            onChange={(e) => onChange(e.target.value)} autoComplete="off" disabled={disabled} autoFocus={autoFocus}
            aria-describedby={error ? id + '-e' : undefined} />
          <button type="button" className="icon-btn" aria-label={show ? t('token_field.hide_token') : t('token_field.show_token')} onClick={() => setShow(!show)}><Icon name="eye" size="sm" /></button>
        </div>
        <button type="button" className="btn btn-secondary" style={{ height: 'var(--control-h)' }} onClick={() => paste().catch(() => {})} disabled={disabled}><Icon name="paste" size="sm" />{t('common.paste')}</button>
      </div>
      {error
        ? <span id={id + '-e'} className="hint err row" role="alert" style={{ gap: 6 }}><Icon name="alert" size="xs" />{error}</span>
        : <span className="hint">{t('token_field.the_long_random_string_the', { keychain })}</span>}
    </div>
  );
}

/** Which field a failed server check belongs under (design 23a2). */
export function serverErrorField(code: string): 'url' | 'token' | 'form' {
  if (code === 'auth' || code === 'usage') return 'token';
  if (code === 'invalid' || code === 'not_found' || code === 'network' || code === 'timeout' || code === 'refused') return 'url';
  return 'form';
}
