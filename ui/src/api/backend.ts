// The bridge to the GUI driver. `window.backend.<name>(params)` is webui's RPC proxy;
// a rejected call carries the core's "code: message" text, split here into a
// FlintError so the UI can branch on stable codes (D-018, D-019).

import type {
  AccessAnswer, AccessState, ActivityEntry, AppInfo, CliLinkStatus, RdpSaveStarted, RdpStats, RdpTypeInfo, RetentionDays, Catalog, CredPatch, CredView, GroupView, HostPatch, HostView, KeyView, KeyPatch, EditedKey,
  CopyResult, DesktopSpan, OpenTabsView, RecentHostsView, RemoteLinkView, RemoteProbe, RemoteStatus, SyncOutcome, FileEntry, MonitorPick, MonitorsView, PasswordStrength, RdpPointer, TunnelSave, TunnelView, WorkspaceSave, WorkspaceView, KnownHostView, RecentView, Settings, AlertStatus, UiStateView, TokensState, TouchIdState, UnlockRequest, VaultInfo, VaultStatus, WindowState, WhatsNew, PhoneStatus, PhonePairView,
} from './types';
import { coreText } from '../i18n/core';

type Rpc = (params?: unknown) => Promise<unknown>;

declare global {
  interface Window {
    backend: Record<string, Rpc>;
    runtime: {
      EventsOn(event: string, cb: (data: never) => void): () => void;
      Quit(): void;
    };
  }
}

const CODES = [
  'internal', 'usage', 'not_found', 'conflict', 'locked', 'wrong_password', 'invalid',
  'unsupported', 'keychain', 'io', 'host_key', 'auth', 'network', 'timeout',
  'denied', 'approval_timeout', 'not_sudoer', 'sudo_password', 'permission_denied', 'exists', 'not_a_directory',
  'port_in_use', 'refused',
];

export class FlintError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

export function toFlintError(err: unknown): FlintError {
  if (err instanceof FlintError) return err;
  const text = err instanceof Error ? err.message : String(err);
  for (const code of CODES) {
    if (text.startsWith(code + ': ')) return new FlintError(code, text.slice(code.length + 2));
  }
  return new FlintError('internal', text);
}

/** A failed call's message in the page's language: a core message by its id
 * (Principle 21), else the core's English. Forms show their errors with it (milestone 95). */
export function errorText(err: unknown): string {
  return coreText(toFlintError(err));
}

export async function call<T>(method: string, params: unknown = {}): Promise<T> {
  // gui-e2e counts the calls of one method by setting __flintE2E.rpcLog (milestone 72: an
  // empty pane makes no session_open); window.backend is a proxy it cannot wrap.
  const log = (window as unknown as { __flintE2E?: { rpcLog?: string[] } }).__flintE2E?.rpcLog;
  if (log) log.push(method);
  try {
    return (await window.backend[method](params)) as T;
  } catch (err) {
    throw toFlintError(err);
  }
}

export function on<T>(event: string, cb: (data: T) => void): () => void {
  return window.runtime.EventsOn(event, cb as (data: never) => void);
}

export const api = {
  appInfo: () => call<AppInfo>('app_info'),
  windowTheme: (dark: boolean) => call('window_theme', { dark }),
  dialogOpen: (title: string) => call<{ path: string }>('dialog_open', { title, default_name: '' }),
  /** Milestone 96: the open dialog that selects several files, each with its size; none when cancelled. */
  dialogOpenFiles: (title: string) => call<{ files: FileEntry[] }>('dialog_open_files', { title, default_name: '' }),
  dialogSave: (title: string, defaultName: string) => call<{ path: string }>('dialog_save', { title, default_name: defaultName }),
  settingsGet: () => call<Settings>('settings_get'),
  settingsSet: (s: Settings) => call<Settings>('settings_set', s),
  /** Milestone 48: the `flint` command; `first` records the first launch's offer as shown. */
  cliStatus: (first: boolean) => call<CliLinkStatus>('cli_status', { first }),
  /** Commands the flint CLI is running through this app now (`exec`, `connect`). */
  cliRunning: () => call<{ count: number }>('cli_running'),
  cliInstall: (path: string) => call<CliLinkStatus>('cli_install', { path }),
  cliRemove: (path: string) => call<CliLinkStatus>('cli_remove', { path }),
  /** Milestone 52: `now` checks for a newer Flint; `status` repeats the last outcome as `update:status`; `toast_shown` says the toast it asked for is up. */
  updateHint: (reason: 'now' | 'status' | 'toast_shown' | 'download' | 'relaunch' | 'outcome_shown') => call('update_hint', { reason }),
  /** `launch`: the versions since the last one seen, once; otherwise this version's notes. */
  whatsNew: (launch: boolean) => call<WhatsNew>('whats_new', { launch }),
  /** Opens one of Flint's own pages (its repository, its site) in the browser. */
  openUrl: (url: string) => call('open_url', { url }),
  // A terminal's http(s) link, ⌘/Ctrl-clicked (milestone 104).
  openLink: (url: string) => call('open_link', { url }),
  /** Milestone 43: tells the app's sync loop to look at a connected vault's server. */
  syncHint: (reason: 'focus' | 'now') => call('vault_sync_hint', { reason }),
  /** Milestone 63 (D-136): whether the person is at the window (focus, a key or the mouse). */
  windowAttention: (reason: 'focus' | 'input', focused = false) => call('window_attention', { reason, focused }),
  alertsStatus: () => call<AlertStatus>('alerts_status'),
  /** *Send test*: its outcome comes back as `alerts:status`. */
  alertsTest: () => call('alerts_test'),
  /** *New topic*: the settings with the new topic. */
  alertsNewTopic: () => call<Settings>('alerts_new_topic'),
  /** Mobile milestone 15 (29*): Settings → Phone. */
  phoneStatus: () => call<PhoneStatus>('phone_status'),
  phonePairStart: () => call<PhonePairView>('phone_pair_start'),
  phonePairPoll: () => call<PhonePairView>('phone_pair_poll'),
  phonePairConfirm: () => call<PhonePairView>('phone_pair_confirm'),
  phonePairMismatch: () => call<PhonePairView>('phone_pair_mismatch'),
  phonePairCancel: () => call<PhonePairView>('phone_pair_cancel'),
  phoneUnpair: (device: string) => call('phone_unpair', { device }),
  phoneApprove: (device: string, on: boolean) => call('phone_approve', { device, on }),
  fonts: () => call<{ fonts: string[] }>('fonts_mono'),
  uiStateGet: () => call<UiStateView>('ui_state_get'),
  uiStateSet: (s: UiStateView & { vault: string }) => call<UiStateView>('ui_state_set', s),
  /** Milestone 75: the open vault's tabs kept for this start, and keeping them (for `vault`'s path only). */
  openTabsGet: () => call<OpenTabsView>('open_tabs_get'),
  openTabsSet: (vault: string, v: OpenTabsView) => call<OpenTabsView>('open_tabs_set', { vault, ...v }),
  /** Milestone 93: the open vault's recent hosts, and one connected now (for `vault`'s path only). */
  recentHostsGet: () => call<RecentHostsView>('recent_hosts_get'),
  recentHostsTouch: (vault: string, alias: string) => call<RecentHostsView>('recent_hosts_touch', { vault, alias }),

  recents: () => call<RecentView[]>('vault_recents'),
  /** `allow` also grants the CLI caller that asked for this unlock (milestone 12).
   *  `remember` is Remember on this computer (D-048): unticked on a remembered vault, its key goes. */
  unlock: (path: string, password: string, allow = false, remember = false) => call<VaultInfo>('vault_unlock', { path, password, allow, remember }),
  create: (path: string, name: string, password: string, remember = false) => call<VaultInfo>('vault_create', { path, name, password, remember }),
  /** Whether this run knows the vault's key is remembered: the unlock screen ticks the box. */
  vaultRemembered: (path: string) => call<{ remembered: boolean; touch_id?: boolean }>('vault_remembered', { path }),
  /** The window's lock (milestone 14). */
  windowState: () => call<WindowState>('window_state'),
  /** Opens the locked window: the master password, or '' for Touch ID / polkit. */
  windowUnlock: (password: string) => call<WindowState>('window_unlock', { password }),
  /** Quits Flint: the window and the tray, and the CLI's way into the vault. */
  quit: () => call('app_quit'),
  /** ✕ again once the page saved the answer to *Keep Flint running?* (milestone 65). */
  windowClose: () => call('window_close'),
  /** Full screen (milestone 37): the OS's own; the change arrives as `window:fullscreen`. */
  windowFullscreen: (on: boolean) => call<{ on: boolean }>('window_fullscreen', { on }),
  close: () => call('vault_close'),
  /** Locks the vault: its key leaves memory, open sessions keep running (D-042). */
  lock: () => call('vault_lock'),
  /** Someone is using the window; keeps the vault from locking for idleness. */
  activity: () => call('activity'),
  unlockRequest: () => call<UnlockRequest>('unlock_request'),
  unlockRequestDismiss: () => call('unlock_request_dismiss'),
  /** Waiting approvals and live grants (milestone 12). */
  accessState: () => call<AccessState>('access_state'),
  /** Allow first asks for presence (Touch ID, polkit, or `password`): it may take a while. */
  accessAnswer: (a: AccessAnswer) => call<AccessState>('access_answer', a),
  /** Ends one grant, or every grant with ''. */
  accessRevoke: (id: string) => call<AccessState>('access_revoke', { name: id }),
  /** A grant's bell (milestone 56, 26d1): its notice on or off. */
  accessNotify: (id: string, on: boolean) => call<AccessState>('access_notify', { id, on }),
  /** What a grant ran, newest first (its notice's View, 26b1). */
  grantActivity: (id: string) => call<{ entries: ActivityEntry[] }>('grant_activity', { name: id }),
  /** Tokens of the open vault (milestone 12b). */
  tokensList: () => call<TokensState>('tokens_list'),
  tokenRevoke: (id: string) => call<TokensState>('token_revoke', { name: id }),
  /** The newest activity entries before `before` (0: from the newest). */
  activityLog: (before: number, limit: number) => call<{ entries: ActivityEntry[] }>('activity_log', { before, limit }),
  /** How long the open vault's activity log keeps entries (milestone 15). */
  activityRetention: () => call<{ days: RetentionDays; label: string }>('activity_retention'),
  /** How many entries a retention of `days` would remove now. */
  activityRetentionPreview: (days: RetentionDays) => call<{ days: RetentionDays; remove: number }>('activity_retention_preview', { days }),
  activityRetentionSet: (days: RetentionDays) => call<{ days: RetentionDays; label: string; removed: number }>('activity_retention_set', { days }),
  /** Copies this computer's activity file, still encrypted, to `path` (milestone 39). */
  activityBackup: (path: string) => call('activity_backup', { path }),
  forgetKey: (path: string) => call('vault_forget_key', { path }),
  /** Milestone 81: Touch ID to open a vault on this Mac. Off asks for Touch ID once. */
  touchIdState: () => call<TouchIdState>('touch_id_state'),
  touchIdSet: (on: boolean) => call<TouchIdState>('touch_id_set', { on }),
  forget: (path: string) => call('vault_forget', { path }),
  status: () => call<VaultStatus>('vault_status'),
  rename: (name: string) => call<VaultInfo>('vault_rename', { name }),
  /** Re-keys the open vault (milestone 40): two Argon2id runs, a few seconds. */
  passwd: (current: string, password: string) =>
    call<{ remembered: boolean; strength: PasswordStrength }>('vault_passwd', { current, password }),
  /** Milestone 44: where a vault stands with its server (no key, no network). */
  remoteStatus: (path: string) => call<RemoteStatus>('vault_remote_status', { path }),
  /** The vaults connected on this machine, by path (the cloud mark, design 23d). */
  remotes: () => call<{ links: RemoteLinkView[] }>('vault_remotes'),
  /** The vaults a server keeps, before any master password (design 23a). */
  remoteProbe: (url: string, token: string) => call<RemoteProbe>('vault_remote_probe', { url, token }),
  /** Downloads the server's vault `vaultId` to a new file and opens it in this window. */
  remoteDownload: (url: string, token: string, vaultId: string, password: string, path: string, remember: boolean) =>
    call<VaultInfo>('vault_remote_download', { url, token, vault_id: vaultId, password, path, remember }),
  /** Connects the open vault to a server (design 23b2); `label` is shown in the server's list. */
  remoteConnect: (url: string, token: string, password: string, label = '') => call<SyncOutcome>('vault_remote_connect', { url, token, password, label }),
  /** Syncs the open vault now; `newPassword` is one set on another machine (23f). */
  syncNow: (newPassword = '') => call<SyncOutcome>('vault_sync_now', { new_password: newPassword }),
  /** A new server token for the open vault, tried against the server first (23b4). */
  remoteToken: (token: string) => call<{ path: string; url: string }>('vault_remote_token', { token }),
  remoteDisconnect: () => call<{ path: string; url: string }>('vault_remote_disconnect'),
  /** The core's strength estimate of a password being typed; never stored. */
  passwordStrength: (password: string) => call<PasswordStrength>('password_strength', { password }),

  catalog: () => call<Catalog>('catalog'),
  groupAdd: (path: string) => call<GroupView>('group_add', { path }),
  groupRename: (name: string, newName: string) => call<GroupView>('group_rename', { name, new_name: newName }),
  groupRm: (path: string) => call<GroupView>('group_rm', { path }),
  hostAdd: (p: HostPatch) => call<HostView>('host_add', p),
  hostEdit: (target: string, p: HostPatch) => call<HostView>('host_edit', { ...p, target }),
  hostRm: (name: string) => call<HostView>('host_rm', { name }),
  keyAdd: (name: string, privateKey: string, file: string, passphrase: string) =>
    call<KeyView>('key_add', { name, private_key: privateKey, file, passphrase }),
  keyEdit: (target: string, p: KeyPatch) => call<EditedKey>('key_edit', { ...p, target }),
  keyRm: (name: string) => call<KeyView>('key_rm', { name }),
  credAdd: (p: CredPatch) => call<CredView>('cred_add', p),
  credEdit: (target: string, p: CredPatch) => call<CredView>('cred_edit', { ...p, target }),
  credRm: (name: string) => call<CredView>('cred_rm', { name }),
  knownHostRm: (name: string) => call<KnownHostView>('known_host_rm', { name }),
  /** Tests the editor's unsaved form; the result arrives as a "host:test" event. */
  hostTest: (session: string, target: string, p: HostPatch) =>
    call('host_test', { ...p, session, target, accept_new_host_key: false }),
  /** The one call that returns a secret (D-029). Keep the value out of logs and state that outlives the field. */
  secretReveal: (kind: 'host' | 'credential', name: string) => call<{ value: string }>('secret_reveal', { kind, name }),
  /** The core puts the password on the clipboard and clears it after 30 s. */
  secretCopy: (kind: 'host' | 'credential', name: string) => call('secret_copy', { kind, name }),

  /** `noCommand` skips the host's initial command, like `flint connect --no-command`. */
  sessionOpen: (session: string, alias: string, cols: number, rows: number, noCommand = false, filesOnly = false, unattended = false) =>
    call('session_open', { session, alias, cols, rows, accept_new_host_key: false, no_command: noCommand, files_only: filesOnly, unattended }),
  /** An OSC 52 payload ("c;base64") a remote program wrote; the core copies it. */
  /** The field menu's Paste (milestone 64): the clipboard's text, or `secret` while it holds a password Flint copied. */
  fieldClipboardRead: () => call<{ text: string; secret: boolean }>('field_clipboard_read', {}),
  /** The field menu's Copy and Cut: plain text, not concealed. */
  fieldClipboardCopy: (text: string) => call('field_clipboard_copy', { name: text }),
  terminalClipboard: (payload: string) => call<{ outcome: string; bytes: number }>('terminal_clipboard', { name: payload }),
  sessionInput: (session: string, data: string) => call('session_input', { session, data }),
  sessionResize: (session: string, cols: number, rows: number) => call('session_resize', { session, cols, rows }),
  sessionAnswer: (session: string, prompt: string, ok: boolean, value: string, save = false) =>
    call('session_answer', { session, prompt, ok, value, save }),
  sessionClose: (session: string) => call('session_close', { session }),
  /** Milestone 55: watch a terminal tab's server resources; samples come as `stats:sample`. */
  statsWatch: (session: string, watch: string) => call('stats_watch', { session, watch }),
  statsStop: (session: string, watch: string) => call('stats_stop', { session, watch }),

  /** A remote desktop (milestone 30): connects on a worker; "rdp:ready" and "rdp:state" follow. */
  rdpOpen: (tab: string, alias: string, width: number, height: number, graphics: string) => call('rdp_open', { tab, alias, width, height, graphics }),
  rdpKey: (tab: string, code: string, down: boolean) => call('rdp_key', { tab, code, down }),
  rdpPointer: (tab: string, p: RdpPointer) => call('rdp_pointer', { tab, ...p }),
  rdpResize: (tab: string, width: number, height: number) => call('rdp_resize', { tab, width, height }),
  /** Milestone 38: the desktop across the chosen monitors, each the size its window measured. */
  rdpSpan: (tab: string, picks: MonitorPick[]) => call<DesktopSpan>('rdp_span', { tab, picks }),
  monitorsList: () => call<MonitorsView>('monitors_list'),
  /** A full-screen window on each extra monitor; others close. Their pages answer as `monitor:message`. */
  monitorsOpen: (ids: string[]) => call('monitors_open', { ids }),
  monitorsClose: () => call('monitors_close'),
  monitorsSend: (id: string, data: unknown) => call('monitors_send', { id, data: JSON.stringify(data) }),
  rdpClose: (tab: string) => call('rdp_close', { tab }),
  /** Milestone 34: the desktop's counters, for the statistics overlay. */
  rdpStats: (tab: string) => call<RdpStats>('rdp_stats', { tab }),
  rdpGraphics: (tab: string, graphics: string) => call('rdp_graphics', { tab, graphics }),
  /** Milestone 31: tells the server whether this machine's clipboard holds text (never the text). */
  rdpClipboardAnnounce: (tab: string) => call('rdp_clipboard_announce', { tab }),
  /** Milestone 58: this machine's lock keys for the remote (RDP's synchronize flags). */
  rdpLocks: (tab: string, flags: number) => call('rdp_locks', { tab, flags }),
  /** A character from no key (a Stream Deck's Text action), typed as Unicode. */
  rdpText: (tab: string, text: string) => call('rdp_text', { tab, text }),
  /** The Type menu (design 25c): the clipboard's count and whether a password is saved. */
  rdpTypeInfo: (tab: string, alias: string) => call<RdpTypeInfo>('rdp_type_info', { tab, alias, what: '' }),
  /** Types the clipboard or the host's password; "rdp:typed" says how it went. */
  rdpType: (tab: string, alias: string, what: 'clipboard' | 'password', password = '') => call('rdp_type', { tab, alias, what, password }),
  /** Milestone 102: Save copied files… asks for a folder here, then saves what the remote copied; "rdp:save" follows. */
  rdpSaveFiles: (tab: string, title: string) => call<RdpSaveStarted>('rdp_save_files', { tab, title }),
  rdpSaveCancel: (tab: string) => call('rdp_save_cancel', { tab }),
  /** The shared folder: Choose… (a folder dialog) or Stop sharing (`clear`); the settings as saved. */
  rdpShareFolder: (clear: boolean, title: string) => call<Settings>('rdp_share_folder', { clear, title }),
  /** Whether this machine shares its folder with an RDP host, and turning it on or off. */
  rdpShareHostGet: (alias: string) => call<{ on: boolean }>('rdp_share_host_get', { alias, on: false }),
  rdpShareHostSet: (alias: string, on: boolean) => call<{ on: boolean }>('rdp_share_host_set', { alias, on }),
  /** A save's Show in Finder (Explorer, Files): the folder it saved into. */
  rdpShowFolder: (path: string) => call('rdp_show_folder', { path }),
  /** The RDP hosts that share the folder, on this machine. */
  rdpSharingHosts: () => call<{ aliases: string[] }>('rdp_sharing_hosts', {}),

  /** The Files view (milestone 17): SFTP over a tab's own session (D-053). */
  filesHome: (session: string) => call<{ path: string }>('files_home', { session, path: '' }),
  filesList: (session: string, path: string) => call<{ path: string; entries: FileEntry[] }>('files_list', { session, path }),
  filesRename: (session: string, from: string, to: string) => call<{ path: string }>('files_rename', { session, from, to }),
  /** A file, or a folder with everything in it. */
  filesRemove: (session: string, path: string) => call<{ path: string }>('files_remove', { session, path }),
  filesMkdir: (session: string, path: string) => call<{ path: string }>('files_mkdir', { session, path }),
  /** Resolves when the copy ends; progress arrives as "files:transfer" events with this `id`. */
  filesTransfer: (t: { session: string; id: string; direction: 'upload' | 'download'; local: string; remote: string; recursive: boolean; force: boolean }) =>
    call<CopyResult>('files_transfer', t),
  /** A copy between two sessions (milestone 19): host → Flint → host, not logged (D-055). */
  filesRelay: (t: { session: string; to_session: string; id: string; alias: string; to_alias: string; path: string; to_path: string; recursive: boolean; force: boolean }) =>
    call<CopyResult>('files_relay', t),
  filesCancel: (id: string) => call('files_cancel', { id }),
  /** A chunk (base64) of a file dropped from the OS, staged until it is uploaded (CF-004). */
  filesStage: (drop: string, rel: string, data: string) => call<{ path: string }>('files_stage', { drop, rel, data }),
  filesStageDiscard: (drop: string) => call('files_stage_discard', { id: drop }),
  /** Paste into the terminal (milestone 25): writes a staged file on the pane's host
   *  and returns its path, and the same path escaped for a shell. */
  terminalPaste: (p: { session: string; drop: string; rel: string; name: string; kind: string }) =>
    call<{ path: string; text: string; size: number }>('terminal_paste', p),
  /** The core reads the clipboard when the page's paste event came empty (WebKitGTK):
   *  its text, or an image staged in `drop` as `rel` for `terminalPaste`. */
  terminalClipboardRead: (drop: string, rel: string) =>
    call<{ kind: 'text' | 'image' | 'none'; text: string; mime: string; size: number }>('terminal_clipboard_read', { drop, rel }),

  /** Tunnels (milestone 23): every saved one, with its live state. */
  tunnelsList: () => call<TunnelView[]>('tunnels_list'),
  tunnelSave: (t: TunnelSave) => call<TunnelView>('tunnel_save', t),
  tunnelRm: (host: string, name: string) => call<TunnelView>('tunnel_rm', { host, name }),
  tunnelStop: (host: string, name: string) => call<TunnelView>('tunnel_stop', { host, name }),
  /** Starts on a worker; prompts arrive as "session:prompt" under `session`, the end as "tunnel:started".
   *  No `names`: the host's Open when I connect tunnels, or with `all` every one of them. */
  tunnelStart: (session: string, host: string, names: string[], all = false) =>
    call('tunnel_start', { session, host, names, all }),

  /** Workspaces (milestone 74): saved tabs in the vault, in name order. */
  workspacesList: () => call<WorkspaceView[]>('workspaces_list'),
  /** A new one (`id` '') or *Update workspace*; tracks in thousandths, places by alias ('' empty). */
  workspaceSave: (w: WorkspaceSave) => call<WorkspaceView>('workspace_save', w),
  workspaceRename: (id: string, name: string) => call<WorkspaceView>('workspace_rename', { id, name }),
  workspaceRm: (id: string) => call<WorkspaceView>('workspace_rm', { id }),
};

export function emptyHostPatch(): HostPatch {
  return {
    alias: '', set_alias: false, label: '', set_label: false, hostname: '', set_hostname: false,
    port: 22, set_port: false, user: '', set_user: false, group: '', set_group: false,
    tags: [], set_tags: false, color: '', set_color: false, notes: '', set_notes: false,
    jump: '', set_jump: false, credential: '', set_credential: false, key: '', set_key: false,
    password: '', set_password: false, command: '', set_command: false, keep_shell: true, set_keep_shell: false,
    sudo_password: '', set_sudo_password: false, type: 'ssh', set_type: false, domain: '', set_domain: false,
    audio: '', set_audio: false, microphone: false, set_microphone: false,
  };
}

export function emptyKeyPatch(): KeyPatch {
  return { name: '', set_name: false, passphrase: '', set_passphrase: false };
}

export function emptyCredPatch(): CredPatch {
  return { name: '', set_name: false, user: '', set_user: false, key: '', set_key: false, password: '', set_password: false };
}
