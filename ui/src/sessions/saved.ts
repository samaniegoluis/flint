// Save to vault (milestone 94, designs 10a and 10b): the line a password prompt
// shows under its checkbox, and the toast that says what a save wrote.

import type { SaveTo, SessionSavedEvent } from '../api/types';
import { t } from '../i18n';
import { coreText } from '../i18n/core';

/** What ticking Save to vault on the password prompt will do. */
export function saveHint(saveTo: SaveTo | '' | undefined, name: string): string {
  if (saveTo === 'host') return t('session_cards.save_replaces_host_password');
  if (saveTo === 'credential') return t('session_cards.save_updates_credential', { name });
  if (saveTo === 'new_credential') return t('session_cards.save_creates_credential', { name });
  return '';
}

/** The toast after a save: what went where, or why it did not. */
export function savedNotice(ev: SessionSavedEvent): { text: string; kind: 'ok' | 'error' } {
  if (ev.code) {
    const why = coreText({ code: ev.code, message: ev.message, id: ev.id, params: ev.params });
    return { text: t('session_cards.save_failed', { alias: ev.alias, message: why }), kind: 'error' };
  }
  if (ev.what === 'passphrase') return { text: t('session_cards.saved_passphrase', { name: ev.name }), kind: 'ok' };
  if (ev.what === 'host') return { text: t('session_cards.saved_host_password', { alias: ev.alias }), kind: 'ok' };
  if (ev.what === 'credential') return { text: t('session_cards.saved_credential_password', { name: ev.name }), kind: 'ok' };
  return { text: t('session_cards.saved_new_credential', { name: ev.name, alias: ev.alias }), kind: 'ok' };
}
