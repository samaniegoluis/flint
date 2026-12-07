// SSH keys (design screen 07): the vault's keys, stored by content, with the hosts
// and credentials that use them. A key is added by pasting it or picking a file;
// the private half never comes back to the page.

import { useMemo, useState } from 'react';
import { api, emptyKeyPatch, errorText, toFlintError } from '../api/backend';
import type { KeyView } from '../api/types';
import { isPassphraseError, keyEditPatch, passActions, type PassAction } from './keyEdit';
import { useApp } from '../state/app';
import { Icon, type IconName } from '../ui/Icon';
import { Kbd, Key } from '../ui/Kbd';
import { useTrapFocus } from '../ui/Modal';
import { ContextMenu, type MenuItem } from '../ui/ContextMenu';
import { useRef } from 'react';
import { plainText } from '../ui/plainText';
import { t } from '../i18n';
import { tr } from '../i18n/react';
import { typedName } from '../lib/names';

export function KeysPage({ adding, setAdding, onConfirm }: { adding: boolean; setAdding: (v: boolean) => void; onConfirm: (c: Confirm) => void }) {
  const { catalog, notify, refreshCatalog } = useApp();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  const usedBy = useMemo(() => {
    const m = new Map<string, number>();
    for (const h of catalog.hosts) if (h.key) m.set(h.key, (m.get(h.key) ?? 0) + 1);
    for (const c of catalog.credentials) if (c.key) m.set(c.key, (m.get(c.key) ?? 0) + 1);
    return m;
  }, [catalog]);

  const keys = catalog.keys.filter((k) => !q || (k.name + ' ' + k.fingerprint).toLowerCase().includes(q.toLowerCase()));

  const copy = (name: string, pub: string) => {
    navigator.clipboard?.writeText(pub).then(() => notify({ text: t('keys_page.public_key_of_name_copied', { name }), key: 'copied:pubkey' })).catch(() => notify(t('keys_page.copy_failed'), 'error'));
  };

  const remove = (name: string) => onConfirm({
    title: t('keys_page.delete_key_name', { name }),
    body: usedBy.get(name) ? t('keys_page.delete_in_use', { count: usedBy.get(name) }) : t('keys_page.delete_body'),
    action: t('keys_page.delete_key'),
    run: async () => { await api.keyRm(name); await refreshCatalog(); notify(t('keys_page.deleted_name', { name })); },
  });

  return (
    <section className="main page" aria-label={t('keys_page.ssh_keys')}>
      <div className="page-h">
        <h1>{t('keys_page.ssh_keys')}</h1><span className="badge">{catalog.keys.length}</span>
        <span className="grow" />
        <label className="search" style={{ width: 240 }}><Icon name="search" size="sm" /><input {...plainText} aria-label={t('keys_page.filter_keys')} placeholder={t('keys_page.filter_by_name_or_fingerprint')} value={q} onChange={(e) => setQ(e.target.value)} /></label>
        <button className="btn btn-primary" onClick={() => setAdding(true)}>{tr('keys_page.iconadd_keykbd', { icon: <Icon name="plus" size="sm" />, kbd: <Kbd action="newHost" inline /> })}</button>
      </div>
      <div className="scroll" style={{ padding: '0 var(--sp-6) var(--sp-6)' }}>
        {catalog.keys.length === 0 ? (
          <div className="empty" style={{ paddingTop: 'var(--sp-12)' }}>
            <span className="empty-ic"><Icon name="key" size="lg" /></span>
            <h2>{t('keys_page.no_ssh_keys_yet')}</h2>
            <p style={{ maxWidth: 420 }}>{t('keys_page.paste_a_private_key_or')}</p>
            <button className="btn btn-primary" onClick={() => setAdding(true)}><Icon name="plus" size="sm" />{t('keys_page.add_key')}</button>
          </div>
        ) : (
          <table className="table">
            <thead><tr><th>{t('keys_page.name')}</th><th>{t('keys_page.type')}</th><th>{t('keys_page.fingerprint')}</th><th>{t('keys_page.used_by_header')}</th><th style={{ textAlign: 'right' }}>{t('keys_page.public_key')}</th></tr></thead>
            <tbody>
              {keys.map((k) => (
                <tr key={k.name} className={sel === k.name ? 'sel' : ''} onClick={() => setSel(k.name)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setSel(k.name);
                    setMenu({ x: e.clientX, y: e.clientY, items: [
                      { label: t('keys_page.copy_public_key'), icon: 'clip', run: () => copy(k.name, k.public_key) },
                      { label: t('common.edit'), icon: 'edit', run: () => setEditing(k.name) },
                      { label: t('keys_page.delete_key'), icon: 'trash', danger: true, run: () => remove(k.name) },
                    ] });
                  }}>
                  <td className="primary"><div className="row">
                    <Icon name="key" size="sm" className={sel === k.name ? 'info-t' : 'faint'} />
                    <span className="mono">{k.name}</span>
                    {k.has_passphrase && <Icon name="lock" size="xs" className="faint" label={t('keys_page.has_passphrase')} />}
                  </div></td>
                  <td><span className="chip">{k.type.toUpperCase().replace('SSH-', '')}</span></td>
                  <td className="mono" style={{ fontSize: 'var(--fs-xs)' }} title={k.fingerprint}>{k.fingerprint}</td>
                  <td className={usedBy.get(k.name) ? '' : 'faint'}>{usedBy.get(k.name) ? t('keys_page.used_by', { count: usedBy.get(k.name), n: usedBy.get(k.name) }) : t('keys_page.unused')}</td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <button className="btn btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); copy(k.name, k.public_key); }}><Icon name="clip" size="sm" />{t('common.copy')}</button>
                    <button className="btn btn-ghost btn-sm btn-icon" aria-label={t('keys_page.more_actions_for_name', { name: k.name })} onClick={(e) => {
                      e.stopPropagation();
                      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                      setMenu({ x: r.left - 180, y: r.bottom + 4, items: [
                        { label: t('common.edit'), icon: 'edit', run: () => setEditing(k.name) },
                        { label: t('keys_page.delete_key'), icon: 'trash', danger: true, run: () => remove(k.name) },
                      ] });
                    }}><Icon name="more" size="sm" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {adding && <AddKeyDrawer onClose={() => setAdding(false)} />}
      {editing && catalog.keys.some((k) => k.name === editing) && <EditKeyDrawer k={catalog.keys.find((k) => k.name === editing)!} onClose={() => setEditing(null)} />}
      {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} />}
    </section>
  );
}

export interface Confirm {
  title: string;
  body: string;
  action: string;
  run: () => Promise<void>;
  /** A question that is not a deletion (an upload's, milestone 96): its icon and an accent button. */
  tone?: 'danger' | 'accent';
  icon?: IconName;
}

function AddKeyDrawer({ onClose }: { onClose: () => void }) {
  const { refreshCatalog, notify, os } = useApp();
  const [source, setSource] = useState<'paste' | 'file'>('paste');
  const [text, setText] = useState('');
  const [file, setFile] = useState('');
  const [name, setName] = useState('');
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useTrapFocus(ref, onClose);

  const encrypted = /ENCRYPTED|aes\d+-ctr|bcrypt/.test(text) || (text.includes('OPENSSH PRIVATE KEY') && /YmNyeXB0/.test(text));

  const pick = async () => {
    const { path } = await api.dialogOpen(t('keys_page.choose_a_private_key'));
    if (!path) return;
    setFile(path);
    if (!name) setName(path.split('/').pop()!.replace(/\.(pem|key)$/, ''));
  };

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setError('');
    try {
      const k = await api.keyAdd(name.trim(), source === 'paste' ? text : '', source === 'file' ? file : '', pass);
      await refreshCatalog();
      notify(t('keys_page.added_key_name', { name: k.name }));
      onClose();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  const ready = name.trim() && (source === 'paste' ? text.trim() : file) && !busy;
  return (
    <aside ref={ref} className="drawer" role="dialog" aria-label={t('keys_page.add_ssh_key')}>
      <form style={{ display: 'flex', flexDirection: 'column', height: '100%' }} onSubmit={submit}
        onKeyDown={(e) => { if (e.key === 'Enter' && (os === 'mac' ? e.metaKey : e.ctrlKey) && ready) submit(); }}>
        <div className="modal-h"><h2 className="grow">{t('keys_page.add_ssh_key')}</h2><button type="button" className="icon-btn" aria-label={t('keys_page.close_esc')} onClick={onClose}><Icon name="x" size="sm" /></button></div>
        <div className="modal-b scroll" style={{ flex: 1 }}>
          <div className="seg full" role="group" aria-label={t('keys_page.source')}>
            <button type="button" aria-pressed={source === 'paste'} onClick={() => setSource('paste')}><Icon name="clip" size="sm" />{t('common.paste')}</button>
            <button type="button" aria-pressed={source === 'file'} onClick={() => { setSource('file'); if (!file) pick().catch(() => {}); }}><Icon name="file" size="sm" />{t('keys_page.from_file')}</button>
          </div>
          {source === 'paste' ? (
            <div className="field"><label className="flabel" htmlFor="pk">{t('keys_page.private_key')}</label>
              <div className="input area"><textarea {...plainText} id="pk" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('keys_page.begin_openssh_private_key')} data-autofocus /></div></div>
          ) : (
            <div className="field"><span className="flabel">{t('keys_page.key_file')}</span>
              <div className="row" style={{ gap: 'var(--sp-2)' }}>
                <div className="input grow"><Icon name="file" size="sm" className="faint" /><input {...plainText} className="mono" aria-label={t('keys_page.key_file')} value={file} onChange={(e) => setFile(e.target.value)} style={{ fontSize: 'var(--fs-sm)' }} /></div>
                <button type="button" className="btn btn-secondary" style={{ height: 'var(--control-h)' }} onClick={() => pick().catch(() => {})}>{t('keys_page.choose')}</button>
              </div>
              <span className="hint">{t('keys_page.the_file_s_content_is')}</span></div>
          )}
          <div className="field"><label className="flabel" htmlFor="kn">{t('keys_page.name')}</label>
            <div className="input"><input {...plainText} id="kn" className="mono" value={name} onChange={(e) => setName(typedName(e.target.value))} placeholder="deploy-2026" /></div></div>
          <div className="field"><label className="flabel" htmlFor="kp">{t('keys_page.passphrase')}{' '}<span className="faint" style={{ fontWeight: 'var(--fw-regular)' }}>· {encrypted ? t('keys_page.this_key_is_encrypted') : t('keys_page.only_if_the_key_is')}</span></label>
            <div className="input"><input {...plainText} id="kp" type={show ? 'text' : 'password'} className={show ? '' : 'pw'} value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="off" />
              <button type="button" className="icon-btn" aria-label={show ? t('keys_page.hide_passphrase') : t('keys_page.show_passphrase')} onClick={() => setShow(!show)}><Icon name="eye" size="sm" /></button></div>
            <span className="hint">{encrypted && !pass ? t('keys_page.leave_empty_asked_at_connect') : t('keys_page.stored_in_the_vault_sealed')}</span></div>
          {error && <span className="hint err row" role="alert" style={{ gap: 6 }}><Icon name="alert" size="xs" />{error}</span>}
        </div>
        <div className="modal-f"><span className="grow" />
          <button type="button" className="btn btn-ghost" onClick={onClose}>{t('common.cancel')}<Key>esc</Key></button>
          <button type="submit" className="btn btn-primary" disabled={!ready}>{busy ? t('keys_page.adding') : t('keys_page.add_key')}<span className="kbd-in">{os === 'mac' ? '⌘↵' : t('keys_page.ctrl')}</span></button>
        </div>
      </form>
    </aside>
  );
}

// Edit (milestone 99, D-194): the key's name and the passphrase Flint keeps for it.
// A passphrase is typed and sent, never shown back; the core keeps it only if it
// opens the key.
function EditKeyDrawer({ k, onClose }: { k: KeyView; onClose: () => void }) {
  const { refreshCatalog, notify, os } = useApp();
  const [name, setName] = useState(k.name);
  const [action, setAction] = useState<PassAction>('keep');
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<{ text: string; passphrase: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useTrapFocus(ref, onClose);

  const patch = keyEditPatch(k, name, action, pass);
  const ready = patch !== null && !busy;

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!patch || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.keyEdit(k.name, { ...emptyKeyPatch(), ...patch });
      setPass('');
      await refreshCatalog();
      notify(r.asks_passphrase ? t('keys_page.saved_asks_at_connect', { name: r.key.name }) : t('keys_page.saved_name', { name: r.key.name }));
      onClose();
    } catch (err) {
      setError({ text: errorText(err), passphrase: isPassphraseError(toFlintError(err)) });
      setBusy(false);
    }
  };

  const actionLabel = (a: PassAction) => a === 'keep' ? t('keys_page.passphrase_keep') : a === 'remove' ? t('keys_page.passphrase_remove')
    : k.has_passphrase ? t('keys_page.passphrase_change') : t('keys_page.passphrase_set');
  const errLine = (text: string) => <span className="hint err row" role="alert" style={{ gap: 6 }}><Icon name="alert" size="xs" />{text}</span>;
  return (
    <aside ref={ref} className="drawer" role="dialog" aria-label={t('keys_page.edit_key_name', { name: k.name })}>
      <form style={{ display: 'flex', flexDirection: 'column', height: '100%' }} onSubmit={submit}
        onKeyDown={(e) => { if (e.key === 'Enter' && (os === 'mac' ? e.metaKey : e.ctrlKey) && ready) submit(); }}>
        <div className="modal-h"><h2 className="grow">{t('keys_page.edit_key')}</h2><button type="button" className="icon-btn" aria-label={t('keys_page.close_esc')} onClick={onClose}><Icon name="x" size="sm" /></button></div>
        <div className="modal-b scroll" style={{ flex: 1 }}>
          <div className="row" style={{ gap: 'var(--sp-2)', alignItems: 'flex-start', minWidth: 0 }}>
            <span className="chip" style={{ flexShrink: 0 }}>{k.type.toUpperCase().replace('SSH-', '')}</span>
            <span className="mono faint" style={{ fontSize: 'var(--fs-xs)', minWidth: 0, overflowWrap: 'anywhere' }} title={k.fingerprint} data-key-fingerprint>{k.fingerprint}</span>
          </div>
          <div className="field"><label className="flabel" htmlFor="ekn">{t('keys_page.name')}</label>
            <div className="input"><input {...plainText} id="ekn" className="mono" value={name} onChange={(e) => setName(typedName(e.target.value))} data-autofocus /></div></div>
          <div className="field"><span className="flabel">{t('keys_page.passphrase')}{' '}<span className="faint" style={{ fontWeight: 'var(--fw-regular)' }}>· {k.has_passphrase ? t('keys_page.passphrase_stored') : t('keys_page.no_passphrase_stored')}</span></span>
            <div className="seg full" role="group" aria-label={t('keys_page.passphrase')}>
              {passActions(k).map((a) => (
                <button key={a} type="button" aria-pressed={action === a} onClick={() => { setAction(a); setError(null); if (a !== 'set') setPass(''); }}>{actionLabel(a)}</button>
              ))}
            </div>
            {action === 'set' && (
              <div className="input"><input {...plainText} id="ekp" type={show ? 'text' : 'password'} className={show ? '' : 'pw'} value={pass} onChange={(e) => { setPass(e.target.value); setError(null); }}
                autoComplete="off" aria-label={t('keys_page.passphrase')} aria-describedby="ekp-hint" autoFocus />
                <button type="button" className="icon-btn" aria-label={show ? t('keys_page.hide_passphrase') : t('keys_page.show_passphrase')} onClick={() => setShow(!show)}><Icon name="eye" size="sm" /></button></div>
            )}
            {action === 'set' && <span className="hint" id="ekp-hint">{t('keys_page.kept_only_if_it_opens')}</span>}
            {action === 'remove' && <span className="hint">{t('keys_page.removed_asked_at_connect')}</span>}
            {error?.passphrase && errLine(error.text)}
          </div>
          {error && !error.passphrase && errLine(error.text)}
        </div>
        <div className="modal-f"><span className="grow" />
          <button type="button" className="btn btn-ghost" onClick={onClose}>{t('common.cancel')}<Key>esc</Key></button>
          <button type="submit" className="btn btn-primary" disabled={!ready}>{t('common.save')}<span className="kbd-in">{os === 'mac' ? '⌘↵' : t('keys_page.ctrl')}</span></button>
        </div>
      </form>
    </aside>
  );
}
