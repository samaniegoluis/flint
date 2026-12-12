// The main window once a vault is unlocked (design screen 04): title bar, activity
// bar, the Hosts sidebar, the main area (sessions, or a full-page view) and the
// status bar, plus every overlay. App shortcuts are handled here.

import { GrantNoticesHost } from '../access/GrantNoticesHost';
import { keyTab, pairs } from '../files/pair';
import { useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { api, on } from '../api/backend';
import { toasts, useApp } from '../state/app';
import { actionFor, chordLabel, type Action } from '../lib/keymap';
import { cancelledByGuard } from '../lib/browserKeys';
import { chordTakes, currentLayer } from '../ui/layers';
import { RowTipHost } from '../ui/RowTipHost';
import { ACTION_DURATION_MS } from '../lib/toasts';
import { tunnelsLeftText } from '../lib/toastText';
import { Icon, Logo } from '../ui/Icon';
import { Kbd } from '../ui/Kbd';
import { ConfirmDialog, TextDialog, type TextAsk } from '../ui/Dialogs';
import { HostTree } from './HostTree';
import { ManageVaults, VaultMenu } from './VaultSwitcher';
import { setActionHandler } from './actions';
import { SessionArea } from '../sessions/SessionArea';
import { clampFiles, clampSidebar, FILES_DEFAULT, FILES_MAX, FILES_MIN, SIDEBAR_DEFAULT, SIDEBAR_MAX, SIDEBAR_MIN, useUiState } from '../state/uiState';
import { FilesView } from '../files/FilesView';
import { files as filesStore } from '../files/store';
import { isLive, sessions, useSessions } from '../sessions/store';
import { fullScreen, useFullScreen } from '../sessions/fullscreen';
import { monitors } from '../sessions/monitors';
import { LAYOUTS, MAX_PANES, type SplitDir } from '../lib/layout';
import { focusTerminal } from '../sessions/TerminalView';
import { HostEditor } from '../editors/HostEditor';
import { HostTypeStep } from '../editors/HostTypeStep';
import type { HostType } from '../api/types';
import { KeysPage, type Confirm } from '../pages/KeysPage';
import { CredentialsPage } from '../pages/CredentialsPage';
import { SettingsPage, type KnownHostsJump, type SettingsSection } from '../pages/SettingsPage';
import { CommandPalette } from '../palette/CommandPalette';
import { SyncProvider, useSyncMaybe } from '../sync/SyncProvider';
import { SyncStatusItem } from '../sync/SyncStatusItem';
import { ApprovalDialog, useAccessState } from '../access/ApprovalDialog';
import { TunnelsView } from '../tunnels/TunnelsView';
import { tunnels, upOn, useTunnels } from '../tunnels/store';
import { workspaces } from '../workspaces/store';
import { recentHosts } from '../sessions/recent';
import { followSelection } from '../lib/selection';
import { restorer } from '../sessions/restore';
import { WorkspaceRail } from '../workspaces/WorkspaceRail';
import { NewWorkspaceDialog, SaveWorkspaceDialog } from '../workspaces/WorkspaceDialogs';
import { UpdateStatusItem } from '../update/UpdateStatusItem';
import { serverStats } from '../sessions/serverStats';
import { ServerStatsItem } from './ServerStatsItem';
import { useUpdate } from '../update/UpdateProvider';
import { catalogsForE2E, t } from '../i18n';
import { LanguageContext, tr } from '../i18n/react';

type View = 'hosts' | 'files' | 'tunnels' | 'keys' | 'credentials' | 'settings';
// The views that keep the sessions on screen beside a sidebar.
const SIDE_VIEWS: View[] = ['hosts', 'files', 'tunnels'];
const NARROW = 1040;

export function Shell() {
  const app = useApp();
  const { os, vault, catalog, settings, notify, fail, refreshCatalog, openVaultFile, go, phase, windowLock } = app;
  const { tabs, panes, active } = useSessions();
  const [view, setView] = useState<View>('hosts');
  const [narrow, setNarrow] = useState(window.innerWidth < NARROW);
  const [collapsed, setCollapsed] = useState(window.innerWidth < NARROW);
  const [selected, setSelected] = useState<string | null>(null);
  // Milestone 93: the selection follows the catalog (a rename, a delete), falling back
  // to the active tab's host.
  const hostsBefore = useRef<string[]>([]);
  useEffect(() => {
    const after = catalog.hosts.map((h) => h.alias);
    const focus = sessions.focused();
    const activeAlias = focus && focus.status !== 'empty' ? focus.alias : '';
    setSelected((sel) => followSelection(sel, hostsBefore.current, after, activeAlias));
    hostsBefore.current = after;
  }, [catalog.hosts]);
  const [palette, setPalette] = useState<{ hostsOnly: boolean; newSession?: boolean; editHost?: boolean } | null>(null);
  const [switcher, setSwitcher] = useState(false);
  const [manage, setManage] = useState(false);
  // A new host without a type opens the type step first (design 21a).
  const [editor, setEditor] = useState<{ alias: string | null; group: string; tunnels?: boolean; type?: HostType } | null>(null);
  const [addingKey, setAddingKey] = useState(false);
  const [credEditing, setCredEditing] = useState<string | null | undefined>(undefined);
  const [section, setSection] = useState<SettingsSection>('appearance');
  const [knownHostsJump, setKnownHostsJump] = useState<KnownHostsJump | null>(null);
  // Milestone 44: Server settings… from the status bar's popover or the palette.
  const openServerSettings = useCallback(() => { setSection('vault'); setView('settings'); }, []);
  // How to update and About Flint (milestone 52) open Settings → About while the shell is up.
  const update = useUpdate();
  const { setAboutOpener } = update;
  useEffect(() => {
    setAboutOpener(() => { setSection('about'); setView('settings'); });
    return () => setAboutOpener(null);
  }, [setAboutOpener]);
  const syncActions = useRef<SyncHandle | null>(null);
  const registerSync = useCallback((h: SyncHandle | null) => { syncActions.current = h; }, []);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [ask, setAsk] = useState<TextAsk | null>(null);
  // Milestone 74: Save as workspace (for a tab) or New workspace.
  const [wsDialog, setWsDialog] = useState<{ kind: 'save'; tab: string } | { kind: 'new' } | null>(null);
  const [zoom, setZoom] = useState(0);
  const filterRef = useRef<HTMLInputElement>(null);
  // Panes whose host's tunnels start once the pane is connected; `all`: every one.
  const startOnConnect = useRef(new Map<string, { alias: string; all: boolean }>());
  const withTunnels = useRef(false);
  // The hosts with an open pane, to tell when a host's last tab closed (design 20d2).
  const openHosts = useRef(new Set<string>());
  const prevStatus = useRef(new Map<string, string>());
  const { ui, update: updateUi } = useUiState(vault?.path ?? '');
  const access = useAccessState(phase === 'main');
  const tun = useTunnels();
  const tunnelsUp = tun.list.filter((v) => v.state === 'listening').length;
  // Tunnels follow the open vault: listed once it opens, forgotten when another opens.
  useEffect(() => {
    tunnels.start();
    tunnels.reset();
    if (vault?.path) void tunnels.refresh();
  }, [vault?.path]);
  useEffect(() => { if (phase === 'main') void tunnels.refresh(); }, [phase, catalog]);
  // Workspaces follow the open vault, read again with the catalog: a host renamed or
  // removed changes what a place opens (milestone 74).
  // Cleared at a lock and an unlock too, so the rail never offers the list from before
  // the lock while the new one loads (milestone 90: a click on Zorin opened a removed
  // host's place from it).
  useEffect(() => { workspaces.clear(); }, [vault?.path, phase]);
  useEffect(() => { if (phase === 'main') workspaces.refresh().catch(() => {}); }, [phase, catalog]);
  // Milestone 93: the open vault's recent hosts, read again with the catalog (a rename).
  useEffect(() => { recentHosts.clear(); }, [vault?.path]);
  useEffect(() => { if (phase === 'main' && vault?.path) void recentHosts.enter(vault.path); }, [phase, catalog, vault?.path]);
  // Milestone 75 (D-178): the open vault's tabs come back at its first unlock in this run
  // and are kept from then on, while it is open and unlocked.
  const reopenTabs = useRef(settings.reopen_tabs);
  reopenTabs.current = settings.reopen_tabs;
  useEffect(() => {
    if (phase !== 'main' || !vault?.path) return;
    return restorer.enter(vault.path, () => reopenTabs.current);
  }, [phase, vault?.path]);
  const approval = access.state?.pending[0] ?? null;
  const grantCount = access.state?.grants.length ?? 0;
  const waiting = access.state?.pending.length ?? 0;
  // A request waits behind another app: the status bar says so until Flint is in front.
  const [focused, setFocused] = useState(() => document.hasFocus());
  useEffect(() => {
    const on = () => setFocused(true);
    const off = () => setFocused(false);
    window.addEventListener('focus', on);
    window.addEventListener('blur', off);
    return () => { window.removeEventListener('focus', on); window.removeEventListener('blur', off); };
  }, []);
  const narrowRef = useRef(narrow);
  narrowRef.current = narrow;

  // The remembered sidebar state applies once loaded, unless the window is too narrow
  // to dock it. Only what the person chooses in a wide window is remembered.
  const uiLoaded = ui !== null;
  useEffect(() => {
    if (ui && !narrowRef.current) setCollapsed(!ui.sidebar_open);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uiLoaded, vault?.path]);
  const setSidebarCollapsed = useCallback((c: boolean | ((was: boolean) => boolean)) => {
    setCollapsed((was) => {
      const next = typeof c === 'function' ? c(was) : c;
      if (!narrowRef.current && next !== was) updateUi({ sidebar_open: !next });
      return next;
    });
  }, [updateUi]);

  const sidebarWidth = ui?.sidebar_width ?? SIDEBAR_DEFAULT;
  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-w', sidebarWidth + 'px');
    return () => { document.documentElement.style.removeProperty('--sidebar-w'); };
  }, [sidebarWidth]);
  const filesWidth = ui?.files_width || FILES_DEFAULT;
  useEffect(() => {
    document.documentElement.style.setProperty('--sidebar-files-w', filesWidth + 'px');
    return () => { document.documentElement.style.removeProperty('--sidebar-files-w'); };
  }, [filesWidth]);
  // Transfers queued while the window was locked start once it opens again.
  useEffect(() => { if (phase === 'main') filesStore.resume(); }, [phase]);
  // A closed pane's folder and finished transfers go with it.
  useEffect(() => {
    const open = new Set(panes.map((t) => t.id));
    for (const id of Object.keys(filesStore.get().folders)) if (!open.has(keyTab(id))) filesStore.forget(id);
    pairs.keepOnly(open);
  }, [panes]);
  const collapsedGroups = new Set(ui?.collapsed ?? []);
  const setCollapsedGroups = useCallback((next: Set<string>) => updateUi({ collapsed: [...next] }), [updateUi]);

  const fontSize = Math.max(8, Math.min(32, settings.term_font_size + zoom));
  // The active tab's focused pane: the Files view, the title and the status bar follow it.
  const tab = panes.find((p) => p.id === tabs.find((t) => t.id === active)?.focus);
  // A split's pane number, for an empty pane's status bar item ("Pane 2 · empty", 28a1).
  const paneNo = (tabs.find((t) => t.id === active)?.panes.indexOf(tab?.id ?? '') ?? -1) + 1;
  // Live server resources (milestone 55): a watch per open terminal shell while the
  // setting is on; the status bar shows the focused pane's (split panes follow it, 25a8a).
  const statsStore = serverStats();
  const stats = useSyncExternalStore(statsStore.subscribe, statsStore.get);
  useEffect(() => {
    statsStore.sync(panes.filter((p) => p.kind === 'ssh' && p.status === 'ready').map((p) => p.session), settings.server_stats);
  }, [panes, settings.server_stats, statsStore]);
  const sideView = SIDE_VIEWS.includes(view);
  // Full screen (milestone 37) belongs to the RDP tab shown in the sessions area.
  const rdpTab = sideView && tab?.kind === 'rdp' ? active : null;
  const fs = useFullScreen();
  const immersive = !!fs.tab;
  const showSidebar = sideView && !collapsed && !immersive;

  // The design's layout rules key off the root's data-view and data-collapsed: the
  // main area starts after the rail, plus the sidebar when it is docked.
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.app');
    if (!root) return;
    root.dataset.view = view;
    root.dataset.collapsed = String(SIDE_VIEWS.includes(view) && (collapsed || narrow));
    // A narrow window lays the sidebar over the terminal instead of beside it.
    root.dataset.narrow = String(narrow);
    return () => { delete root.dataset.view; delete root.dataset.collapsed; delete root.dataset.narrow; };
  }, [view, collapsed, narrow]);

  // What does not take the keys is dimmed (milestone 72, D-150): every pane while the
  // window has no focus (.app[data-inactive]), unless Settings turns it off.
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.app');
    if (!root) return;
    root.dataset.inactive = String(!focused);
    root.dataset.dim = settings.dim_unfocused ? 'on' : 'off';
    return () => { delete root.dataset.inactive; delete root.dataset.dim; };
  }, [focused, settings.dim_unfocused]);

  // Milestone 92: Settings → Terminal → Reconnect on its own; off stops every pending try.
  useEffect(() => sessions.setAutoReconnect(settings.auto_reconnect !== false), [settings.auto_reconnect]);

  // Immersive: the design's .app[data-fullscreen] hides every piece of Flint's chrome.
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('.app');
    if (!root) return;
    if (immersive) root.dataset.fullscreen = 'true';
    else delete root.dataset.fullscreen;
    return () => { delete root.dataset.fullscreen; };
  }, [immersive]);
  // The window's state, from the OS: the green button or the system's own keys too.
  const rdpTabRef = useRef(rdpTab);
  rdpTabRef.current = rdpTab;
  useEffect(() => on<{ on: boolean; top?: number }>('window:fullscreen', (e) => fullScreen.heard(!!e.on, rdpTabRef.current, e.top ?? 0)), []);
  // Another tab, a closed tab or another view leaves full screen; so does the lock.
  useEffect(() => { fullScreen.shown(rdpTab); }, [rdpTab]);
  useEffect(() => () => { if (fullScreen.get().tab) fullScreen.leave(); }, []);
  // Milestone 38: a desktop across monitors ends with full screen; the extra windows'
  // pages and the monitors' changes reach its store.
  useEffect(() => { const off = fullScreen.subscribe(() => { if (!fullScreen.get().tab) monitors.leave(); }); return () => { off(); }; }, []);
  useEffect(() => on<{ id: string; data: string }>('monitor:message', (e) => monitors.message(e.id, e.data)), []);
  useEffect(() => on<{ id: string }>('monitor:closed', (e) => monitors.windowGone(e.id)), []);
  useEffect(() => on('monitors:changed', () => { void monitors.screensChanged(); }), []);
  // The extra monitors' windows follow a change of language at once (milestone 68).
  const lang = useContext(LanguageContext);
  useEffect(() => monitors.relabel(), [lang]);
  useEffect(() => {
    void monitors.refresh();
    // gui-e2e's multimon run reads the monitors' store; its vault run drives the toasts', its paste run records them.
    const e2e = (window as unknown as { __flintE2E?: Record<string, unknown> }).__flintE2E;
    if (e2e) { e2e.monitors = monitors; e2e.toasts = toasts; e2e.catalogs = catalogsForE2E(); }
  }, []);

  useEffect(() => {
    const onResize = () => {
      const n = window.innerWidth < NARROW;
      setNarrow((was) => {
        if (n && !was) setCollapsed(true);
        return n;
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // A prompt that opens in a background tab gets a toast naming the tab's shortcut;
  // one in another pane of this tab names the pane.
  useEffect(() => {
    for (const p of panes) {
      const before = prevStatus.current.get(p.id);
      prevStatus.current.set(p.id, p.status);
      if (p.status !== 'prompt' || before === 'prompt') continue;
      const i = tabs.findIndex((t) => t.id === p.tab);
      const tab = tabs[i];
      if (!tab || (tab.id === active && tab.focus === p.id)) continue;
      const text = tab.id === active ? t('shell.needs_input_in_pane', { alias: p.alias, pane: tab.panes.indexOf(p.id) + 1 })
        : i < 9 ? t('shell.needs_input_chord', { alias: p.alias, chord: chordLabel(('tab' + (i + 1)) as Action, os) }) : t('shell.needs_input', { alias: p.alias });
      notify({ text, kind: 'info', key: `prompt:${p.id}` });
    }
  }, [panes, tabs, active, os, notify]);

  // A pane that connected starts its host's tunnels; one that ended first starts none.
  useEffect(() => {
    for (const [id, want] of startOnConnect.current) {
      const p = panes.find((x) => x.id === id);
      if (!p || p.status === 'ended') { startOnConnect.current.delete(id); continue; }
      if (p.status !== 'ready') continue;
      startOnConnect.current.delete(id);
      // Only when one of them is down: no login for tunnels that already run.
      const own = tunnels.get().list.filter((v) => v.host === want.alias && v.state !== 'listening' && (want.all || v.open_on_connect));
      if (own.length > 0) tunnels.startTunnels(want.alias, own.map((v) => v.name));
    }
    // The last pane of a host closed while its tunnels run: they stay up (design 20d2).
    const now = new Set(panes.filter(isLive).map((p) => p.alias));
    for (const alias of openHosts.current) {
      if (now.has(alias) || panes.some((p) => p.alias === alias)) continue;
      const up = upOn(tunnels.get().list, alias);
      if (up.length === 0) continue;
      const { text, label } = tunnelsLeftText(alias, up.map((v) => v.name));
      notify({ text, kind: 'info', key: `tunnels-up:${alias}`, duration: ACTION_DURATION_MS, actions: [{ label, run: () => { void tunnels.stopHost(alias); } }] });
    }
    openHosts.current = now;
  }, [panes, notify]);

  const isRdp = useCallback((alias: string) => catalog.hosts.find((h) => h.alias === alias)?.type === 'rdp', [catalog.hosts]);

  // `noCommand` (the palette's "without …" row) always opens its own tab. An RDP
  // host opens a remote desktop tab (milestone 30), one per host unless asked again.
  const connect = useCallback((alias: string, newTab: boolean, noCommand = false) => {
    setView((v) => (SIDE_VIEWS.includes(v) ? v : 'hosts'));
    if (narrow) setCollapsed(true);
    const open = sessions.get().panes.find((t) => t.alias === alias && t.status !== 'ended' && !t.noCommand);
    if (open && !newTab && !noCommand) { sessions.focusPane(open.id); return; }
    if (isRdp(alias)) { sessions.open(alias, false, 'rdp'); return; }
    sessions.open(alias, noCommand);
    // Connecting starts the host's Open when I connect tunnels once its terminal is in
    // (D-064): on their own session, so a reconnect or closing the tab leaves them up.
    const pane = sessions.get().panes.find((p) => p.id === sessions.tab(sessions.get().active)?.focus);
    if (pane && pane.alias === alias) startOnConnect.current.set(pane.id, { alias, all: withTunnels.current });
    withTunnels.current = false;
  }, [narrow, isRdp]);

  // `flint connect <rdp-host>` (milestone 30): the CLI never shows a desktop, so the
  // app opens the host's tab, as a double-click in the tree does.
  useEffect(() => on<{ alias: string }>('rdp:open-request', (e) => connect(e.alias, false)), [connect]);

  // A new pane in the active tab (⌘D, ⇧⌘D, the Split menu, the palette's ⇧⌘↵).
  const split = useCallback((dir: SplitDir, alias?: string, noCommand = false) => {
    // A remote desktop opens in a tab of its own, and its tab takes no other pane.
    if (alias && isRdp(alias)) { connect(alias, true); return; }
    setView((v) => (SIDE_VIEWS.includes(v) ? v : 'hosts'));
    const cur = sessions.tab(sessions.get().active);
    if (!cur) { if (alias) sessions.open(alias, noCommand); return; }
    if (sessions.pane(cur.focus)?.kind === 'rdp') { notify({ text: t('shell.a_remote_desktop_tab_has'), kind: 'info', key: 'split:rdp' }); return; }
    if (cur.panes.length >= MAX_PANES) { notify({ text: t('shell.a_tab_holds_up_to', { MAX_PANES }), kind: 'info', key: 'split:max' }); return; }
    sessions.split(dir, alias, noCommand);
  }, [notify, isRdp, connect]);

  // The key leaves memory; open sessions keep running under the lock screen (D-042).
  const lock = app.lock;

  const deleteHost = useCallback((alias: string) => setConfirm({
    title: t('shell.delete_host_alias', { alias }),
    body: t('shell.delete_host_body'),
    action: t('shell.delete_host_action'),
    run: async () => { await api.hostRm(alias); await refreshCatalog(); setEditor(null); notify(t('shell.deleted_alias', { alias })); },
  }), [refreshCatalog, notify]);

  const newGroup = useCallback((parent: string) => setAsk({
    title: parent ? t('shell.new_group_in_parent', { parent }) : t('shell.new_group'), label: t('shell.name'), value: '', action: t('shell.create_group'),
    hint: t('shell.use_to_nest_e_g'),
    run: async (v) => { await api.groupAdd(parent ? parent + '/' + v : v); await refreshCatalog(); },
  }), [refreshCatalog]);

  const showView = useCallback((v: View) => {
    if (SIDE_VIEWS.includes(v) && view === v) { setSidebarCollapsed((c) => !c); return; }
    // Files is asked for explicitly, and Hosts ↔ Files swaps what the sidebar shows:
    // both open it. Coming back to Hosts from another view keeps it as it was left.
    if (v === 'files' || (SIDE_VIEWS.includes(v) && SIDE_VIEWS.includes(view))) setSidebarCollapsed(false);
    // Coming back to Hosts from another view keeps the sidebar as it was left.
    setView(v);
  }, [view, setSidebarCollapsed]);

  const cycleRegion = (dir: 1 | -1) => {
    const regions = ['.palette-btn', '.rail', '.sidebar', '.tabbar', '.toolbar', '.pane', '.statusbar', '.toasts']
      .map((s) => document.querySelector<HTMLElement>(s)).filter((el): el is HTMLElement => !!el && el.offsetParent !== null);
    const cur = regions.findIndex((r) => r.contains(document.activeElement));
    const next = regions[(cur + dir + regions.length) % regions.length];
    if (!next) return;
    if (next.classList.contains('pane')) { focusTerminal(tab?.id ?? null); return; }
    (next.matches('button') ? next : next.querySelector<HTMLElement>('[tabindex="0"], button:not([disabled]), input'))?.focus();
  };

  const run = useCallback((a: Action) => {
    const tabIdx = a.startsWith('tab') ? Number(a.slice(3)) - 1 : -1;
    if (tabIdx >= 0) {
      const t = sessions.get().tabs[tabIdx];
      if (t) { setView((v) => (SIDE_VIEWS.includes(v) ? v : 'hosts')); sessions.activate(t.id); }
      return;
    }
    switch (a) {
      case 'palette': setPalette({ hostsOnly: false }); break;
      case 'gotoHost': setPalette({ hostsOnly: true }); break;
      case 'newSession': setPalette({ hostsOnly: true, newSession: true }); break;
      case 'switchVault': setView('hosts'); setSidebarCollapsed(false); setSwitcher(true); break;
      case 'openVault': openVaultFile().catch(fail); break;
      case 'createVault': go('create'); break;
      case 'connectRemote': go('connect'); break;
      // ⌘W closes the focused pane; the last one closes its tab.
      case 'closeTab': if (tab) sessions.close(tab.id); break;
      case 'reconnect': if (tab) sessions.reconnect(tab.id); break;
      case 'duplicate': if (tab?.alias) connect(tab.alias, true); break;
      case 'splitRight': split('right'); break;
      case 'splitDown': split('down'); break;
      case 'focusNextPane': sessions.cycleFocus(1); break;
      case 'focusPrevPane': sessions.cycleFocus(-1); break;
      // The keys go back to the focused terminal, from the menu or the palette.
      case 'broadcastAll': sessions.broadcastAll(sessions.get().active); setTimeout(() => focusTerminal(sessions.focused()?.id ?? null), 0); break;
      case 'stopBroadcast': sessions.stopBroadcast(sessions.get().active); setTimeout(() => focusTerminal(sessions.focused()?.id ?? null), 0); break;
      case 'layout1': case 'layout2': case 'layout3': case 'layout4': sessions.setLayout(LAYOUTS[Number(a.slice(6)) - 1]); break;
      case 'saveWorkspace': { const id = sessions.get().active; if (id && sessions.shapeOf(id)) setWsDialog({ kind: 'save', tab: id }); break; }
      case 'updateWorkspace': {
        const id = sessions.get().active;
        const ws = sessions.tab(id)?.workspace;
        if (id && ws) workspaces.updateFromTab(ws, id).then((w) => notify({ kind: 'ok', text: t('workspaces.updated', { name: w.name }) })).catch(fail);
        break;
      }
      case 'newWorkspace': setWsDialog({ kind: 'new' }); break;
      case 'toggleSidebar': if (SIDE_VIEWS.includes(view)) setSidebarCollapsed((c) => !c); else { setView('hosts'); setSidebarCollapsed(false); } break;
      // The Files view follows the active tab (⌘E, the toolbar's Files button).
      case 'viewFiles':
        if (view === 'files' && !collapsed) setSidebarCollapsed(true);
        else { setView('files'); setSidebarCollapsed(false); setTimeout(() => document.querySelector<HTMLElement>('[data-files-list]')?.focus(), 0); }
        break;
      // Like the rail button: the sidebar stays as it was left (⌘B shows or hides it).
      case 'viewHosts': setView('hosts'); if (!collapsed) setTimeout(() => filterRef.current?.focus(), 0); break;
      case 'viewTunnels':
        if (view === 'tunnels' && !collapsed) setSidebarCollapsed(true);
        else { setView('tunnels'); setSidebarCollapsed(false); setTimeout(() => document.querySelector<HTMLElement>('[data-tunnels-filter]')?.focus(), 0); }
        break;
      case 'collapseAll': setView('hosts'); setSidebarCollapsed(false); setCollapsedGroups(new Set(catalog.groups.map((g) => g.path))); break;
      case 'fullscreen': fullScreen.toggle(rdpTab); break;
      case 'fullscreenAll': if (rdpTab) sessions.enterAllMonitors(rdpTab, (t) => fullScreen.enter(t)); break;
      case 'expandAll': setView('hosts'); setSidebarCollapsed(false); setCollapsedGroups(new Set()); break;
      case 'viewKeys': setView('keys'); break;
      case 'viewCredentials': setView('credentials'); break;
      case 'settings': setView('settings'); break;
      case 'syncNow': syncActions.current?.syncNow(); break;
      case 'checkUpdates': update.checkNow(); break;
      case 'whatsNew': update.showWhatsNew(); break;
      case 'aboutFlint': setSection('about'); setView('settings'); break;
      case 'showLastMerge': syncActions.current?.showLastMerge(); break;
      case 'connectServer': openServerSettings(); break;
      case 'disconnectServer': setConfirm({
        title: t('shell.disconnect_this_vault_from_its'),
        body: t('shell.disconnect_body'),
        action: t('common.disconnect'),
        run: async () => { syncActions.current?.disconnect(); },
      }); break;
      case 'newHost':
        if (view === 'keys') setAddingKey(true);
        else if (view === 'credentials') setCredEditing(null);
        else setEditor({ alias: null, group: catalog.hosts.find((h) => h.alias === selected)?.group ?? '' });
        break;
      case 'newSshHost': case 'newRdpHost':
        setView((v) => (SIDE_VIEWS.includes(v) ? v : 'hosts'));
        setEditor({ alias: null, group: catalog.hosts.find((h) => h.alias === selected)?.group ?? '', type: a === 'newRdpHost' ? 'rdp' : 'ssh' });
        break;
      case 'editHost': {
        const alias = view === 'hosts' && tab?.alias && document.activeElement?.closest('.pane') ? tab.alias : selected ?? (tab?.alias || null);
        if (alias) setEditor({ alias, group: '' });
        break;
      }
      case 'lock': lock().catch(fail); break;
      case 'quit': api.quit().catch(fail); break;
      case 'fontBigger': setZoom((z) => z + 1); break;
      case 'fontSmaller': setZoom((z) => z - 1); break;
      case 'fontReset': setZoom(0); break;
      case 'nextRegion': cycleRegion(1); break;
      case 'prevRegion': cycleRegion(-1); break;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, tab, rdpTab, view, collapsed, selected, catalog.hosts, catalog.groups, connect, split, lock, openVaultFile, fail, go, setSidebarCollapsed, setCollapsedGroups, update]);

  useEffect(() => {
    setActionHandler(run);
    const onKey = (e: KeyboardEvent) => {
      // Under either lock screen (the vault's, or the window's own after it was closed
      // to the tray) the window takes no shortcut: the shell behind it is inert.
      if ((e.defaultPrevented && !cancelledByGuard(e)) || phase !== 'main' || windowLock) return;
      const a = actionFor(e, os);
      if (!a) return;
      // While a dialog or drawer is open only its own keys apply; over the palette, its
      // own chord still does (milestone 109: never a palette under a drawer).
      if (!chordTakes(a, currentLayer())) return;
      e.preventDefault();
      run(a);
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); setActionHandler(null); };
  }, [run, os, phase, windowLock]);

  const unlockedLabel = vault?.cached ? (os === 'mac' ? t('shell.unlocked_keychain') : t('shell.unlocked_keyring')) : t('shell.unlocked');
  const anyOverlay = palette || editor || confirm || ask || manage || wsDialog;
  const sessionsOpen = panes.filter(isLive).length;
  // Milestone 92 (11c's status bar): panes counting down to an automatic try.
  const reconnecting = panes.filter((p) => p.retry).length;
  const crumb = tab?.alias ? <><span>{vault?.name}</span><span className="faint">/</span><span className="mono muted">{tab.alias}</span></> : <span>{vault?.name}</span>;
  const railBtn = (v: View, icon: 'hosts' | 'files' | 'tunnel' | 'key' | 'cred' | 'settings', label: string, action: Action, badge?: React.ReactNode) => (
    <button className={'rail-btn' + (view === v ? (SIDE_VIEWS.includes(v) && collapsed ? ' is-collapsed is-on' : ' is-on') : '')} data-item={v}
      aria-pressed={view === v} title={t('shell.rail.title', { label, chord: chordLabel(action, os) })} onClick={() => showView(v)}>
      <Icon name={icon} />{label}{badge}
    </button>
  );

  return (
    <SyncProvider onOpenServerSettings={openServerSettings}>
    <SyncActions register={registerSync} />
    <div className="chrome" style={{ position: 'absolute', inset: 0 }}>
      <header className="titlebar">
        <div className="tb-brand"><Logo />Flint</div>
        <div className="tb-title">{crumb}</div>
        <button className="palette-btn" aria-label={t('shell.command_palette_chordlabel', { chordLabel: chordLabel('palette', os) })} onClick={() => setPalette({ hostsOnly: false })}>
          <Icon name="search" size="sm" /><span className="grow" style={{ textAlign: 'left' }}>{t('shell.search')}</span><Kbd action="palette" />
        </button>
      </header>

      <nav className="rail" aria-label={t('shell.activity_bar')} onKeyDown={(e) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        const btns = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('.rail-btn')];
        const i = btns.indexOf(document.activeElement as HTMLElement);
        btns[(i + (e.key === 'ArrowDown' ? 1 : btns.length - 1)) % btns.length]?.focus();
      }}>
        {railBtn('hosts', 'hosts', t('shell.rail.hosts'), 'viewHosts')}
        {railBtn('files', 'files', t('shell.rail.files'), 'viewFiles')}
        {railBtn('tunnels', 'tunnel', t('shell.rail.tunnels'), 'viewTunnels', tunnelsUp > 0
          ? <span className="rail-badge tun-count" aria-label={t('shell.tunnels_running', { count: tunnelsUp })} data-tunnels-badge>{tunnelsUp}</span> : null)}
        <WorkspaceRail onOpened={() => setView((v) => (SIDE_VIEWS.includes(v) ? v : 'hosts'))} onNew={() => setWsDialog({ kind: 'new' })} onAsk={setAsk} />
        <span className="rail-sep" role="separator" />
        {railBtn('keys', 'key', t('shell.rail.keys'), 'viewKeys')}
        {railBtn('credentials', 'cred', t('shell.rail.credentials'), 'viewCredentials')}
        <span className="rail-spacer" />
        {railBtn('settings', 'settings', t('shell.rail.settings'), 'settings')}
      </nav>

      {showSidebar && narrow && <div style={{ position: 'absolute', inset: 'var(--titlebar-h) 0 var(--statusbar-h) var(--rail-w)', zIndex: 4 }} onMouseDown={() => setCollapsed(true)} />}
      {showSidebar && view === 'files' && (
        <div onKeyDown={(e) => { if (narrow && e.key === 'Escape') setCollapsed(true); }}>
          <FilesView tab={tab} onReconnect={(id) => sessions.reconnect(id)} onGoToHost={() => setPalette({ hostsOnly: true })} onConfirm={setConfirm} onAsk={setAsk}
            onEditHost={(alias) => setEditor({ alias, group: '' })}
            resizer={narrow ? null : <SidebarResizer width={filesWidth} min={FILES_MIN} max={FILES_MAX} reset={FILES_DEFAULT} clamp={clampFiles} label={t('shell.resize_the_files_sidebar')}
              onLive={(w) => document.documentElement.style.setProperty('--sidebar-files-w', w + 'px')} onDone={(w) => updateUi({ files_width: w })} />} />
        </div>
      )}
      {showSidebar && view === 'tunnels' && (
        <div onKeyDown={(e) => { if (narrow && e.key === 'Escape') setCollapsed(true); }}>
          <TunnelsView onEditHost={(alias) => setEditor({ alias, group: '', tunnels: true })} onConnect={(alias) => connect(alias, true)}
            onPickHost={() => setPalette({ hostsOnly: true, editHost: true })}
            resizer={narrow ? null : <SidebarResizer width={sidebarWidth} min={SIDEBAR_MIN} max={SIDEBAR_MAX} reset={SIDEBAR_DEFAULT} clamp={clampSidebar} label={t('shell.resize_the_tunnels_sidebar')} onLive={(w) => document.documentElement.style.setProperty('--sidebar-w', w + 'px')} onDone={(w) => updateUi({ sidebar_width: w })} />} />
        </div>
      )}
      {showSidebar && view === 'hosts' && (
        <div onKeyDown={(e) => { if (narrow && e.key === 'Escape') setCollapsed(true); }}>
          <HostTree selected={selected} filterRef={filterRef} collapsed={collapsedGroups} setCollapsed={setCollapsedGroups}
            resizer={narrow ? null : <SidebarResizer width={sidebarWidth} min={SIDEBAR_MIN} max={SIDEBAR_MAX} reset={SIDEBAR_DEFAULT} clamp={clampSidebar} label={t('shell.resize_the_sidebar')} onLive={(w) => document.documentElement.style.setProperty('--sidebar-w', w + 'px')} onDone={(w) => updateUi({ sidebar_width: w })} />}
            h={{
            connect, select: setSelected,
            editHost: (alias) => setEditor({ alias, group: '' }),
            newHost: (group) => setEditor({ alias: null, group }),
            deleteHost,
            newGroup,
            renameGroup: (path) => setAsk({
              title: t('shell.rename_path', { path }), label: t('shell.new_name'), value: path.split('/').pop() ?? '', action: t('shell.rename'),
              run: async (v) => {
                const g = await api.groupRename(path, v);
                // Keep the renamed group, and the groups under it, collapsed.
                if ([...collapsedGroups].some((c) => c === path || c.startsWith(path + '/'))) {
                  setCollapsedGroups(new Set([...collapsedGroups].map((c) => (c === path ? g.path : c.startsWith(path + '/') ? g.path + c.slice(path.length) : c))));
                }
                await refreshCatalog();
              },
            }),
            deleteGroup: (path) => setConfirm({
              title: t('shell.delete_group_path', { path }), body: t('shell.delete_group_body'), action: t('shell.delete_group_action'),
              run: async () => { await api.groupRm(path); await refreshCatalog(); },
            }),
            openSwitcher: () => setSwitcher(true),
          }} />
          {switcher && <VaultMenu onClose={() => setSwitcher(false)} onManage={() => setManage(true)} style={{ left: 'calc(var(--rail-w) + 8px)', top: 'calc(var(--titlebar-h) + 56px)' }} />}
        </div>
      )}

      <SessionArea shown={sideView} fullScreenNoteSeen={!!ui?.fullscreen_note_seen} onFullScreenNoteSeen={() => updateUi({ fullscreen_note_seen: true })} monitorsNoteSeen={!!ui?.monitors_note_seen} onMonitorsNoteSeen={() => updateUi({ monitors_note_seen: true })} filesOn={view === 'files' && !collapsed} onFiles={() => run('viewFiles')} fontSize={fontSize} onPalette={(h) => setPalette(h ? { hostsOnly: true, newSession: true } : { hostsOnly: false })} onEditHost={(alias) => setEditor({ alias, group: '' })} onManageTunnels={(alias) => setEditor({ alias, group: '', tunnels: true })} onConnect={connect} onKnownHosts={(addr) => { setKnownHostsJump((j) => ({ addr, seq: (j?.seq ?? 0) + 1 })); setSection('vault'); setView('settings'); }} />
      {view === 'keys' && <KeysPage adding={addingKey} setAdding={setAddingKey} onConfirm={setConfirm} />}
      {view === 'credentials' && <CredentialsPage editing={credEditing} setEditing={setCredEditing} onConfirm={setConfirm} />}
      {view === 'settings' && <SettingsPage section={section} setSection={setSection} onLock={() => lock().catch(fail)} onConfirm={setConfirm} knownHostsJump={knownHostsJump} onKnownHostsJumped={() => setKnownHostsJump(null)} />}

      <footer className="statusbar" data-compact={narrow || undefined}>
        <span className="sb-item" title={unlockedLabel}><Icon name="unlock" /><span className="sb-lock-label">{unlockedLabel}</span></span>
        <button className="sb-btn" data-sb-lock onClick={() => lock().catch(fail)}>{t('common.lock')}<Kbd action="lock" /></button>
        <SyncStatusItem />
        <span className="sb-item" data-sb-sessions>{sessionsOpen === 0 ? t('shell.no_sessions') : t('shell.sessions_open', { count: sessionsOpen })}{reconnecting > 0 && <span data-sb-reconnecting>{' · '}{t('shell.reconnecting_count', { count: reconnecting })}</span>}</span>
        {tab && <span className="sb-item mono sb-host">{tab.alias || t('shell.pane_empty', { n: paneNo })}</span>}
        {tab?.kind === 'ssh' && tab.alias && settings.server_stats && (
          <ServerStatsItem alias={tab.alias} view={stats.get(tab.session) ?? null} colour={settings.server_stats_colour} compact={narrow}
            onSettings={() => { setSection('terminal'); setView('settings'); }} />
        )}
        {tunnelsUp > 0 && (
          <button className="sb-btn" data-tunnels-status onClick={() => run('viewTunnels')}>
            <Icon name="tunnel" />{t('shell.tunnels_up', { count: tunnelsUp })}
          </button>
        )}
        {(grantCount > 0 || (waiting > 0 && !focused)) && (
          <button className="sb-btn sb-agents" data-grants onClick={() => { setSection('access'); setView('settings'); }}
            aria-label={waiting > 0 && !focused ? t('shell.agents_aria_waiting', { count: grantCount, waiting }) : t('shell.agents_aria', { count: grantCount })}>
            <Icon name="agent" />{t('shell.agents')}{' '}{grantCount}
            {waiting > 0 && !focused && <span className="sb-pending" data-agents-waiting>{tr('shell.waiting_waiting', { waiting })}</span>}
          </button>
        )}
        <span className="grow" />
        {zoom !== 0 && <button className="sb-btn" data-sb-zoom onClick={() => setZoom(0)} title={t('shell.reset_terminal_font_size')}>{tr('shell.fontsize_px', { fontSize })}</button>}
        <UpdateStatusItem />
        <span className="sb-item"><Kbd action="palette" /><span className="sb-cmd-label">{t('shell.commands')}</span></span>
      </footer>

      {palette && (
        <CommandPalette hostsOnly={palette.hostsOnly} selectedGroup={catalog.hosts.find((h) => h.alias === selected)?.group ?? ''} newSession={!!palette.newSession} pickToEdit={!!palette.editHost} onClose={() => setPalette(null)} onConnect={connect}
          onConnectWithTunnels={(alias) => { withTunnels.current = true; connect(alias, true); }}
          onManageTunnels={(alias) => setEditor({ alias, group: '', tunnels: true })}
          onSplit={(alias, noCommand) => split('right', alias, noCommand)}
          onEdit={(alias) => setEditor({ alias, group: '' })} onAction={(a) => setTimeout(() => run(a), 0)} />
      )}
      {editor && editor.alias === null && !editor.type && (
        <HostTypeStep group={editor.group} onClose={() => setEditor(null)} onPick={(type) => setEditor({ ...editor, type })} />
      )}
      {editor && (editor.alias !== null || editor.type) && (
        <HostEditor alias={editor.alias} group={editor.group} type={editor.type} showTunnels={!!editor.tunnels} onClose={() => setEditor(null)} onDelete={deleteHost}
          onRemoteSettings={() => { setEditor(null); setSection('remote'); setView('settings'); }} />
      )}
      {manage && <ManageVaults onClose={() => setManage(false)} />}
      {approval && access.state && (
        <ApprovalDialog key={approval.id} ap={approval} queue={access.state.pending} presence={access.state.presence} periods={!!access.state.sudo_periods} catalog={catalog} skew={access.skew}
          onDone={(s) => (s ? access.setState(s) : access.refresh())} />
      )}
      <GrantNoticesHost onLog={() => { setSection('access'); setView('settings'); }} />
      {confirm && <ConfirmDialog c={confirm} onClose={() => setConfirm(null)} />}
      {ask && <TextDialog ask={ask} onClose={() => setAsk(null)} />}
      {wsDialog?.kind === 'save' && <SaveWorkspaceDialog tabId={wsDialog.tab} onClose={() => setWsDialog(null)} />}
      {wsDialog?.kind === 'new' && <NewWorkspaceDialog onClose={() => setWsDialog(null)} />}
      <RowTipHost />
      {!anyOverlay && catalog.hosts.length === 0 && view === 'hosts' && tabs.length === 0 && (
        <EmptyVault onNewHost={() => setEditor({ alias: null, group: '' })} onAddKey={() => { setView('keys'); setAddingKey(true); }} onCreds={() => setView('credentials')} />
      )}
    </div>
    </SyncProvider>
  );
}

// The palette's sync commands reach the provider through the shell's `run` (design 23h).
interface SyncHandle { syncNow: () => void; showLastMerge: () => void; disconnect: () => void }

function SyncActions({ register }: { register: (h: SyncHandle | null) => void }) {
  const sync = useSyncMaybe();
  const { notify, fail } = useApp();
  useEffect(() => {
    if (!sync) return;
    register({
      syncNow: () => { sync.syncNow().catch(() => {}); },
      showLastMerge: sync.showDetails,
      disconnect: () => { api.remoteDisconnect().then(() => { notify(t('shell.this_machine_no_longer_syncs')); return sync.refresh(); }).catch(fail); },
    });
    return () => register(null);
  }, [sync, register, notify, fail]);
  return null;
}

// The sidebar's right edge: drag to resize (Hosts 200-400 px, Files 200-480 px),
// double-click for the default width, or focus it and use ← →. The width applies
// live; it is stored when the drag ends.
function SidebarResizer({ width, min, max, reset, clamp, label, onLive, onDone }: {
  width: number; min: number; max: number; reset: number; clamp: (w: number) => number; label: string;
  onLive: (w: number) => void; onDone: (w: number) => void;
}) {
  const [dragging, setDragging] = useState(false);
  return (
    <div className={'sidebar-resize' + (dragging ? ' is-hover' : '')} role="separator" aria-orientation="vertical" aria-label={label}
      aria-valuemin={min} aria-valuemax={max} aria-valuenow={width} tabIndex={0} title={t('shell.drag_to_resize_double_click')}
      onPointerDown={(e) => {
        e.preventDefault();
        const el = e.currentTarget;
        el.setPointerCapture(e.pointerId);
        setDragging(true);
        const left = (el.parentElement?.getBoundingClientRect().left ?? 0);
        let last = width;
        const move = (ev: PointerEvent) => { last = clamp(ev.clientX - left); onLive(last); };
        const up = () => {
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerup', up);
          el.removeEventListener('pointercancel', up);
          setDragging(false);
          if (last !== width) onDone(last);
        };
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
      }}
      onDoubleClick={() => { onLive(reset); onDone(reset); }}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const w = clamp(width + (e.key === 'ArrowRight' ? 16 : -16));
        onLive(w);
        onDone(w);
      }} />
  );
}

function EmptyVault({ onNewHost, onAddKey, onCreds }: { onNewHost: () => void; onAddKey: () => void; onCreds: () => void }) {
  return (
    <section className="main page" aria-label={t('shell.get_started')} style={{ alignItems: 'center', justifyContent: 'center', zIndex: 1 }}>
      <div className="empty" style={{ width: 480, gap: 'var(--sp-4)' }}>
        <span className="empty-ic"><Icon name="hosts" size="lg" /></span>
        <h2>{t('shell.add_your_first_host')}</h2>
        <p style={{ fontSize: 'var(--fs-md)', lineHeight: 1.6 }}>{t('shell.group_hosts_in_folders_connect')}</p>
        <div className="row" style={{ gap: 'var(--sp-2)', paddingTop: 'var(--sp-2)' }}>
          <button className="btn btn-primary btn-lg" onClick={onNewHost} autoFocus>{tr('shell.iconnew_hostkbd', { icon: <Icon name="plus" size="sm" />, kbd: <Kbd action="newHost" inline /> })}</button>
          <button className="btn btn-secondary btn-lg" onClick={onAddKey}>{tr('shell.iconadd_an_ssh_keykbd', { icon: <Icon name="key" size="sm" />, kbd: <Kbd action="viewKeys" inline /> })}</button>
        </div>
        <div className="panel col" style={{ width: '100%', marginTop: 'var(--sp-6)', padding: 'var(--sp-3) var(--sp-4)', gap: 'var(--sp-2)', textAlign: 'left' }}>
          <span className="label">{t('shell.tips')}</span>
          <button className="row" style={{ fontSize: 'var(--fs-sm)', gap: 'var(--sp-2)' }} onClick={onCreds}><Icon name="cred" size="sm" /><span className="grow">{t('shell.create_a_credential_once_reuse')}</span><Kbd action="viewCredentials" /></button>
          <span className="row" style={{ fontSize: 'var(--fs-sm)', gap: 'var(--sp-2)' }}><Icon name="term" size="sm" /><span className="grow">{t('shell.from_the_cli')}{' '}<span className="mono muted">flint host add web --hostname 10.0.4.21</span></span></span>
        </div>
      </div>
    </section>
  );
}
