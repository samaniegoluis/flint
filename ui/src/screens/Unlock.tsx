import { pairs } from '../files/pair';
import { useEffect, useRef, useState } from 'react';
import { api, toFlintError } from '../api/backend';
import { shortPath, useApp } from '../state/app';
import { CallerLabel } from '../access/ApprovalDialog';
import { CommandModal, MoreRow, moreText } from '../access/CommandModal';
import { Icon, Logo } from '../ui/Icon';
import { Kbd } from '../ui/Kbd';
import { actionFor } from '../lib/keymap';
import { VaultMenu } from '../shell/VaultSwitcher';
import { RememberOption, useTouchIdOn } from '../ui/RememberOption';
import { isLive, sessions, useSessions } from '../sessions/store';
import type { LockReason, RemoteStatus } from '../api/types';
import { plainText } from '../ui/plainText';
import { offersTouchIdUnlock } from '../lib/unlockTouchId';
import { t } from '../i18n';
import { tr } from '../i18n/react';
import { coreText } from '../i18n/core';

const LOCK_REASONS: Record<LockReason, string> = {
  manual: 'unlock.reason.manual',
  idle: 'unlock.reason.idle',
  screen: 'unlock.reason.screen',
  sleep: 'unlock.reason.sleep',
  cli: 'unlock.reason.cli',
};

// `locked`: the vault was locked in this window. The screen covers the main window,
// whose sessions keep running, and only the master password opens it again (D-042),
// or Touch ID when its remembered key is behind it, on the person's click (D-172).
export function Unlock({ locked = false }: { locked?: boolean }) {
  const { target, unlock, openVaultFile, os, info, fail, go, lockReason, unlockRequest, dismissUnlockRequest, closeVault } = useApp();
  const { panes: tabs } = useSessions();
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [caps, setCaps] = useState(false);
  const [switcher, setSwitcher] = useState(false);
  const [allowCaller, setAllowCaller] = useState(true);
  const [remember, setRemember] = useState(false);
  // Its remembered key is behind Touch ID (milestone 82).
  const [behindTouchId, setBehindTouchId] = useState(false);
  const touchId = useTouchIdOn(os);
  const [showCommand, setShowCommand] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      const a = actionFor(e, os);
      if (a === 'switchVault') { e.preventDefault(); setSwitcher(true); }
      if (a === 'openVault') { e.preventDefault(); openVaultFile().catch(fail); }
      if (a === 'createVault') { e.preventDefault(); go('create'); }
      if (a === 'connectRemote') { e.preventDefault(); go('connect'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [locked, os, openVaultFile, fail, go]);

  // The field takes the focus here, not through autoFocus: autoFocus lands at commit,
  // before this effect empties the field, so a focused field would not mean the clear
  // is done. serve-e2e waits for this focus before it types (ROADMAP §5).
  useEffect(() => { setPw(''); setError(''); input.current?.focus(); }, [target?.path]);
  // Off by default (D-048); ticked for a vault this run knows is remembered, so
  // unlocking it after a lock keeps it remembered unless the box is unticked.
  useEffect(() => {
    setRemember(false);
    setBehindTouchId(false);
    if (!target) return;
    api.vaultRemembered(target.path).then((r) => { setRemember(r.remembered); setBehindTouchId(!!r.touch_id); }).catch(() => {});
  }, [target?.path]);
  // A connected vault (milestone 44, design 23g): its server, and whether changes
  // made here wait for the next unlock. No key needed: a hash of the file says so.
  const [remote, setRemote] = useState<RemoteStatus | null>(null);
  useEffect(() => {
    setRemote(null);
    if (!target) return;
    api.remoteStatus(target.path).then((r) => setRemote(r.connected ? r : null)).catch(() => {});
  }, [target?.path]);

  if (!target) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pw || busy) return;
    setBusy(true);
    setError('');
    // Argon2id holds the app's UI thread for about a second (CF-046); the page keeps
    // painting "Unlocking…" because WebKit renders it in another process.
    try {
      await unlock(target.path, pw, !!request?.label && request.path === target.path && allowCaller, remember);
    } catch (err) {
      const fe = toFlintError(err);
      setError(fe.code === 'wrong_password'
        ? (caps ? t('unlock.wrong_password_caps') : t('unlock.wrong_password'))
        : coreText(fe));
      setBusy(false);
      // The field keeps the attempt, selected, so retyping replaces it (design 03b).
      // A timeout, not requestAnimationFrame: the field is enabled again only after
      // this render, and a hidden headless page never runs animation frames (CF-050).
      setTimeout(() => { input.current?.focus(); input.current?.select(); }, 0);
    }
  };

  // Milestone 81: a remembered vault behind Touch ID opens again with Touch ID after a
  // cancelled prompt, without the master password. Milestone 82 (D-172): also a vault
  // this run locked, when its key is behind Touch ID; never a prompt on its own, the
  // person picks the button or the field.
  const touchUnlock = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await unlock(target.path, '');
    } catch (err) {
      setError(coreText(toFlintError(err)));
      setBusy(false);
    }
  };

  const live = tabs.filter(isLive).length;
  const request = unlockRequest && unlockRequest.path ? unlockRequest : null;
  const more = request?.command ? moreText(request.caller, request.command.text) : '';
  // Leaves the locked vault for another one: its sessions end.
  const closeLocked = async () => {
    sessions.closeAll();
    pairs.closeAll();
    await closeVault();
  };
  const switchToRequested = async () => {
    if (!request) return;
    sessions.closeAll();
    pairs.closeAll();
    await closeVault();
    try {
      await unlock(request.path, '');
    } catch {
      // closeVault picked the current vault; the request names another one.
    }
  };
  const body = (
    <>
      <header className="titlebar" style={{ background: 'transparent', borderBottomColor: 'transparent' }}>
        <div className="tb-brand"><Logo />Flint</div>
      </header>
      <main style={{ position: 'absolute', inset: '38px 0 0 0', display: 'flex', alignItems: 'center', justifyContent: 'center', paddingBottom: 'var(--sp-16)', background: 'var(--surface-sunken)' }}>
        <form aria-label={locked ? t('unlock.vault_locked') : t('unlock.unlock_vault')} className="col" style={{ width: request ? 500 : 460, gap: request ? 'var(--sp-5)' : 'var(--sp-6)' }} onSubmit={submit}>
          {request && (
            <section className="panel col" role="status" aria-label={t('unlock.a_command_is_waiting')} data-unlock-request style={{ padding: 'var(--sp-4)', gap: 'var(--sp-3)', borderColor: 'var(--info-border)' }}>
              <div className="row" style={{ gap: 'var(--sp-3)', alignItems: 'flex-start' }}>
                <span className="prompt-ic info" style={{ width: 28, height: 28 }}><Icon name="agent" /></span>
                <p className="grow" style={{ fontSize: 'var(--fs-md)', margin: 0, minWidth: 0, wordBreak: 'break-word' }}>
                  <span className={more ? 'mono strong req-summary' : 'mono strong'} style={more ? { display: 'block' } : undefined}
                    title={more ? t('unlock.summary_open_the_full_command') : undefined}>{request.caller}</span>{more ? '' : ' '}{request.path === target.path ? t('unlock.wants_this_vault') : tr('unlock.wants_vault', { name: <span className="strong">{request.name}</span> })}
                </p>
                <button type="button" className="btn btn-ghost btn-sm" onClick={dismissUnlockRequest}>{t('unlock.dismiss')}</button>
              </div>
              {more && (
                <div style={{ marginLeft: 40, marginTop: 'calc(var(--sp-2) * -1)' }}>
                  <MoreRow more={more} data="unlock" onShow={() => setShowCommand(true)} />
                </div>
              )}
              {request.label && request.path === target.path ? (
                <>
                  <label className="opt" data-unlock-allow style={{ marginLeft: 40 }}>
                    <input type="checkbox" checked={allowCaller} onChange={(e) => setAllowCaller(e.target.checked)} />
                    <span className="opt-t"><span className="opt-l" style={{ maxWidth: 'none', display: 'inline' }}>{tr('unlock.allow_callerlabel_for_1_hour', { callerlabel: <CallerLabel label={request.label} /> })}</span></span>
                  </label>
                  <p className="hint" style={{ marginLeft: 64, lineHeight: 1.5 }}>
                    {request.caller.startsWith('flint exec') || request.caller.startsWith('flint connect') || request.caller.startsWith('flint host test') ? t('unlock.needs_on_host') : t('unlock.needs_on_vault')}
                  </p>
                </>
              ) : (
                <p className="hint" style={{ marginLeft: 40, lineHeight: 1.5 }}>{request.path === target.path
                  ? t('unlock.unlock_it_to_let_the')
                  : t('unlock.close_this_vault_to_unlock')}</p>
              )}
              {request.path !== target.path && (
                <div className="row" style={{ marginLeft: 40 }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => switchToRequested().catch(fail)}>{tr('unlock.unlock_name_instead', { name: request.name })}</button>
                </div>
              )}
            </section>
          )}
          <div className="col" style={{ alignItems: 'center', gap: 'var(--sp-3)', textAlign: 'center' }}>
            {locked ? <Icon name="lock" size="lg" className="accent-t" /> : <Logo size={40} label="Flint" />}
            <h1 style={{ fontSize: 'var(--fs-2xl)', fontWeight: 'var(--fw-semibold)', letterSpacing: '-0.01em' }}>{target.name}</h1>
            <span className="mono muted" style={{ fontSize: 'var(--fs-sm)' }}>{shortPath(target.path)}</span>
            {remote && <span className="faint row" style={{ fontSize: 'var(--fs-xs)', gap: 6 }} data-unlock-remote>{tr('unlock.iconkept_in_step_with_span', { icon: <Icon name="cloud" size="xs" />, span: <span className="mono">{remote.url}</span> })}</span>}
            {locked && <span className="muted" data-lock-reason={lockReason ?? 'manual'} style={{ fontSize: 'var(--fs-sm)' }}>{t(LOCK_REASONS[lockReason ?? 'manual'])}{live > 0 ? ' ' + t('unlock.sessions_keep_running', { count: live }) : ''}</span>}
          </div>
          <div className="field">
            <label className="flabel" htmlFor="pw">{t('unlock.master_password')}</label>
            <div className={'input lg mono' + (error ? ' err' : '')} style={{ paddingLeft: 'var(--sp-4)', gap: 'var(--sp-3)' }}>
              <span className="accent-t" aria-hidden="true">❯</span>
              <input {...plainText} id="pw" ref={input} type={show ? 'text' : 'password'} className={show ? '' : 'pw'} value={pw}
                onChange={(e) => setPw(e.target.value)}
                onKeyDown={(e) => setCaps(e.getModifierState?.('CapsLock') ?? false)}
                onKeyUp={(e) => setCaps(e.getModifierState?.('CapsLock') ?? false)}
                aria-describedby={error ? 'pwe' : undefined} aria-invalid={!!error} style={{ fontSize: 'var(--fs-lg)' }} disabled={busy} />
              {caps && <span className="badge warn" style={{ fontFamily: 'var(--font-ui)' }}>{t('unlock.caps_lock')}</span>}
              <button type="button" className="icon-btn" aria-label={show ? t('unlock.hide_password') : t('unlock.show_password')} onClick={() => setShow(!show)}><Icon name="eye" size="sm" /></button>
              <button type="submit" className="btn btn-primary btn-sm" style={{ fontFamily: 'var(--font-ui)' }} disabled={!pw || busy}>{busy ? t('unlock.unlocking') : t('common.unlock')}<span className="kbd-in">↵</span></button>
            </div>
            {error && <span id="pwe" className="hint err row" role="alert" style={{ gap: 6 }}><Icon name="alert" size="xs" />{error}</span>}
            {remote?.pending && <span className="hint row" style={{ gap: 6 }} data-unlock-waiting><Icon name="cloud" size="xs" />{t('unlock.changes_from_this_machine_will')}</span>}
          </div>
          {offersTouchIdUnlock({ locked, touchIdOn: touchId, behindTouchId, remember }) && (
            <button type="button" className="btn btn-secondary" data-unlock-touch-id onClick={() => { void touchUnlock(); }} disabled={busy}>
              <Icon name="lock" size="sm" />{t('unlock.unlock_with_touch_id')}
            </button>
          )}
          <RememberOption checked={remember} onChange={setRemember} os={os} disabled={busy} />
          {locked && <span className="hint row" style={{ gap: 6 }}><Icon name="info" size="xs" />{t('unlock.the_vault_key_left_memory')}</span>}
          <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap', gap: 'var(--sp-2) var(--sp-4)', paddingTop: 'var(--sp-5)', borderTop: '1px solid var(--border-subtle)', position: 'relative' }}>
            {locked
              ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => closeLocked().catch(fail)}>{live > 0 ? t('unlock.close_vault_end_sessions') : t('unlock.close_vault')}</button>
              : <>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSwitcher(true)}>{t('unlock.switch_vault')}<Kbd action="switchVault" /></button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => openVaultFile().catch(fail)}>{t('unlock.open_file')}<Kbd action="openVault" /></button>
                <button type="button" className="btn btn-ghost btn-sm" data-unlock-connect title={t('unlock.remote_vault_title')} onClick={() => go('connect')}>{t('unlock.remote_vault')}<Kbd action="connectRemote" /></button>
              </>}
            {switcher && <VaultMenu onClose={() => setSwitcher(false)} style={{ top: 48, left: '50%', marginLeft: -170 }} />}
          </div>
        </form>
        {showCommand && request && <CommandModal title={t('unlock.full_command')} command={request.command.text} cut={request.command.cut} onClose={() => setShowCommand(false)}
          footer={<span className="hint">{t('unlock.esc_returns_to_the_unlock')}</span>} />}
      </main>
      <footer className="mono faint" style={{ position: 'absolute', left: 0, right: 0, bottom: 'var(--sp-4)', textAlign: 'center', fontSize: 'var(--fs-xs)' }}>{tr('unlock.flint_version_vault_format_v1', { version: info?.version })}</footer>
    </>
  );
  if (!locked) return body;
  // Over the main window, which stays mounted underneath.
  return <div className="lock-screen" role="dialog" aria-modal="true" aria-label={t('unlock.vault_locked')} style={{ position: 'absolute', inset: 0, zIndex: 1000, background: 'var(--surface-sunken)' }}>{body}</div>;
}
