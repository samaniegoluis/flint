// Open tabs, their panes and each pane's SSH session (milestone 20: "a pane is a
// session, a tab is a layout"). A pane keeps its terminal (and scrollback) across
// reconnects; each connection attempt is a new session id, minted here before
// session_open so the event listeners are already in place (spec: "the caller mints
// the session id and subscribes before starting"). A tab holds one to four panes,
// their layout and which one has the focus; closing it hangs up each of them.
//
// Terminal bytes bypass React: they go straight to the pane's xterm writer, or wait
// in a buffer until the terminal mounts.

import { useSyncExternalStore } from 'react';

import { monitors } from './monitors';
import { recentHosts } from './recent';
import { firstRetry, nextRetry, RETRY_ATTEMPTS, retries, type Retry } from './reconnect';
import { api, on } from '../api/backend';
import { InputQueue } from '../lib/inputQueue';
import { defaultTracks, layoutAfterClose, layoutForSplit, layoutPlaces, MAX_PANES, type Layout, type SplitDir } from '../lib/layout';
import { tracksFit, type TabShape } from '../lib/tabShape';
import type { DesktopReadyEvent, HostKeyPayload, HostType, RdpGraphicsEvent, RdpRemoteFiles, RdpStateEvent, SessionPromptEvent, SessionStateEvent } from '../api/types';
import { fmtDate, t } from '../i18n';

/** The core's RDP_AUTO_LAN_RTT_MS (domain/rdp.cf): a round trip this short is a local network. */
const RDP_AUTO_LAN_RTT_MS = 5;

/**
 * `empty` (milestone 72, D-149 (2)): a place in the tab waiting for a host. It holds no
 * session and no terminal until one is picked (`fill`).
 */
export type PaneStatus = 'empty' | 'connecting' | 'prompt' | 'ready' | 'ended';

export interface SessionEnd {
  code: string;
  message: string;
  exit_code: number;
  /** Milestone 69: the core's message id and params, when the core names it. */
  id?: string;
  params?: string[];
}

/** A remote desktop that is up: its size and where its frames are read (D-071). */
export interface Desktop {
  width: number;
  height: number;
  port: number;
  token: string;
  /** Milestone 35: what the engine runs, 'pipeline' or 'compatible'. */
  engine: string;
  /** The link's round trip Automatic chose by, ms; -1 when not measured. */
  rttMs: number;
  /** Milestone 102: the folder this connection shares as \\tsclient\Flint ('' none). */
  sharedFolder: string;
}

/**
 * One terminal and its SSH session, or (milestone 30) one remote desktop: an RDP
 * pane is alone in its tab, and `session` is the id its connection runs under.
 */
export interface Pane {
  id: string;
  kind: HostType;
  /** An RDP pane's desktop once it is up. */
  desktop: Desktop | null;
  /** The tab it belongs to. */
  tab: string;
  alias: string;
  session: string;
  status: PaneStatus;
  prompt: SessionPromptEvent | null;
  changedKey: HostKeyPayload | null;
  end: SessionEnd | null;
  connectedAt: number;
  /** When the session ended (ms), 0 while it runs: an RDP tab's lost card says when (design 22c7). */
  endedAt: number;
  /** Opened without the host's initial command; a reconnect keeps it that way. */
  noCommand: boolean;
  /** The shell's folder from OSC 7 (milestone 17), "" until it reports one. */
  cwd: string;
  /**
   * An RDP pane's graphics mode (milestone 35): 'auto', 'pipeline' or 'compatible', from Settings
   * when it connects, then the toolbar's switch for this tab only; '' for SSH.
   */
  graphics: string;
  /** A switch is reconnecting the desktop. */
  graphicsSwitching: boolean;
  /**
   * An empty pane's picker offers this host first (milestone 72): the host of the pane it
   * was split from, '' when there was none. `from` is that pane's id.
   */
  suggest: string;
  from: string;
  /** Why the last switch did not happen, '' when it did. */
  graphicsNote: string;
  /**
   * Milestone 73 (28b3): the pane dropped out of its tab's broadcast (lost or
   * reconnected); its header says so until the broadcast stops or it is added again.
   */
  leftBroadcast: boolean;
  /**
   * Milestone 74 (28c5): an empty pane opened from a workspace whose host was removed
   * names that host here; '' otherwise.
   */
  missing: string;
  /**
   * Milestone 92 (design 11c): the automatic reconnect waiting or running for this pane,
   * null when there is none.
   */
  retry: Retry | null;
  /** The pane's current session is an automatic try (part of `retry`). */
  automatic: boolean;
  /** The pane's current session came up: only such a session's loss starts the retries. */
  wasReady: boolean;
  /** The retries ran out (RETRY_ATTEMPTS) without a session: the card says so; 0 otherwise. */
  retriesSpent: number;
  /** Milestone 102: the remote's clipboard holds files (Save copied files… is offered). */
  remoteFiles: boolean;
}

/** A tab: one to four panes in a layout. */
export interface Tab {
  id: string;
  panes: string[];
  layout: Layout;
  /** The focused pane: the toolbar, the Files view and the title follow it. */
  focus: string;
  /** Grid track sizes (lib/layout.ts). */
  cols: number[];
  rows: number[];
  /**
   * Milestone 73 (Principle 22): the panes that receive what is typed into any one of
   * them, in the tab's order; empty is off. Only a person's toggle fills it: every tab
   * starts with it empty, and nothing writes it anywhere.
   */
  broadcast: string[];
  /**
   * Milestone 74: the workspace this tab was opened from or saved as ('' for none).
   * Opening that workspace again switches to this tab. A drag or a split here never
   * writes the workspace; only Update workspace does.
   */
  workspace: string;
}

interface Snapshot {
  tabs: Tab[];
  panes: Pane[];
  active: string | null;
}

type Writer = (bytes: Uint8Array) => void;

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Milestone 92: the dim line a pane's terminal gets when a try brings it back. */
function reconnectedLine(now: number): string {
  const time = fmtDate(now, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return `\r\n\x1b[2m${t('sessions.reconnected_on_its_own', { time })}\x1b[0m\r\n`;
}

/** How long a pane's size must hold before the shell is told (see resize). */
const RESIZE_SETTLE_MS = 120;
/**
 * A remote desktop is resized less eagerly: without Display Control each new size is
 * a reconnect (milestone 30).
 */
const DESKTOP_SETTLE_MS = 500;

let seq = 0;
const mint = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${++seq}`;

class SessionStore {
  private snap: Snapshot = { tabs: [], panes: [], active: null };
  private listeners = new Set<() => void>();
  private writers = new Map<string, Writer>();
  private pending = new Map<string, Uint8Array[]>();
  private sizes = new Map<string, { cols: number; rows: number }>();
  /** An RDP pane's area in CSS pixels, from its view. */
  private areas = new Map<string, { width: number; height: number }>();
  private bySession = new Map<string, string>();
  /** Milestone 92: each pane's pending automatic reconnect. */
  private retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
  /** Settings → Terminal → Reconnect on its own. */
  private autoReconnect = true;
  /** Flint is locked (the vault, or the window): a countdown that ends waits. */
  private held = false;
  private started = false;
  private inputs = new InputQueue((session, data) => api.sessionInput(session, data));

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  get = () => this.snap;

  private set(next: Partial<Snapshot>) {
    this.snap = { ...this.snap, ...next };
    for (const fn of this.listeners) fn();
  }

  private patch(paneId: string, p: Partial<Pane>) {
    this.set({ panes: this.snap.panes.map((t) => (t.id === paneId ? { ...t, ...p } : t)) });
  }

  private patchTab(tabId: string, p: Partial<Tab>) {
    this.set({ tabs: this.snap.tabs.map((t) => (t.id === tabId ? { ...t, ...p } : t)) });
  }

  pane(paneId: string | null): Pane | undefined {
    return this.snap.panes.find((t) => t.id === paneId);
  }

  tab(tabId: string | null): Tab | undefined {
    return this.snap.tabs.find((t) => t.id === tabId);
  }

  /** The active tab's focused pane. */
  focused(): Pane | undefined {
    return this.pane(this.tab(this.snap.active)?.focus ?? null);
  }

  // Installs the event listeners once.
  start() {
    if (this.started) return;
    this.started = true;
    on<{ session: string; data: string }>('terminal:output', (ev) => {
      const paneId = this.bySession.get(ev.session);
      if (!paneId) return;
      const bytes = b64ToBytes(ev.data);
      const w = this.writers.get(paneId);
      if (w) w(bytes);
      else {
        const q = this.pending.get(paneId) ?? [];
        q.push(bytes);
        this.pending.set(paneId, q);
      }
    });
    on<SessionStateEvent>('session:state', (ev) => {
      const paneId = this.bySession.get(ev.session);
      const t = this.pane(paneId ?? null);
      if (!t || t.session !== ev.session) return;
      if (ev.state === 'connecting') this.patch(t.id, { status: 'connecting', end: null, prompt: null });
      else if (ev.state === 'ready') {
        // Milestone 92: a try that came up says so in the terminal.
        if (t.automatic && t.retry) this.writeLocal(t.id, reconnectedLine(Date.now()));
        this.patch(t.id, { status: 'ready', prompt: null, connectedAt: Date.now(), wasReady: true, retry: null, automatic: false, retriesSpent: 0 });
        recentHosts.touch(t.alias);
      } else {
        this.leaveBroadcast(t.id, true);
        this.bySession.delete(ev.session);
        this.inputs.drop(ev.session);
        this.ended(t.id, { code: ev.code, message: ev.message, exit_code: ev.exit_code, id: ev.id, params: ev.params });
      }
      this.resumeHeld();
    });
    on<SessionPromptEvent>('session:prompt', (ev) => {
      const paneId = this.bySession.get(ev.session);
      const t = this.pane(paneId ?? null);
      if (!t || t.session !== ev.session) return;
      if (ev.kind === 'host_key_changed') this.patch(t.id, { changedKey: ev.host_key });
      else this.patch(t.id, { status: 'prompt', prompt: ev });
    });
    on<RdpStateEvent>('rdp:state', (ev) => {
      const paneId = this.bySession.get(ev.tab);
      const t = this.pane(paneId ?? null);
      if (!t || t.session !== ev.tab) return;
      if (ev.state === 'connecting') this.patch(t.id, { status: 'connecting', end: null, prompt: null });
      else {
        this.patch(t.id, { status: 'ended', prompt: null, end: { code: ev.code, message: ev.message, exit_code: 0, id: ev.id, params: ev.params }, endedAt: Date.now(), graphicsSwitching: false });
        // Milestone 38: the extra monitors say the connection was lost (22f3b).
        monitors.lost(t.id);
        this.bySession.delete(ev.tab);
      }
    });
    on<DesktopReadyEvent>('rdp:ready', (ev) => {
      const paneId = this.bySession.get(ev.tab);
      const t = this.pane(paneId ?? null);
      if (!t || t.session !== ev.tab) return;
      this.patch(t.id, { status: 'ready', prompt: null, connectedAt: Date.now(), desktop: { width: ev.width, height: ev.height, port: ev.frame_port, token: ev.frame_token, engine: ev.graphics, rttMs: ev.rtt_ms, sharedFolder: ev.shared_folder ?? '' } });
      // Milestone 38: a reconnect comes back on one monitor; a spanning tab spans again.
      monitors.desktopReady(t.id, { port: ev.frame_port, token: ev.frame_token });
      recentHosts.touch(t.alias);
    });
    on<RdpRemoteFiles>('rdp:remote_files', (ev) => {
      const t = this.pane(this.bySession.get(ev.tab) ?? null);
      if (!t || t.session !== ev.tab) return;
      this.patch(t.id, { remoteFiles: ev.has });
    });
    on<RdpGraphicsEvent>('rdp:graphics', (ev) => {
      const paneId = this.bySession.get(ev.tab);
      const t = this.pane(paneId ?? null);
      if (!t || t.session !== ev.tab) return;
      const desktop = t.desktop && !ev.message ? { ...t.desktop, engine: ev.engine, rttMs: ev.rtt_ms } : t.desktop;
      this.patch(t.id, { graphics: ev.graphics, graphicsSwitching: false, graphicsNote: ev.message, desktop });
    });
  }

  /**
   * Switches an RDP pane's graphics mode while connected (milestone 35): the core
   * reconnects the desktop in that mode, keeping the Windows session; Settings keeps
   * the default for new tabs.
   */
  setGraphics(paneId: string, graphics: string) {
    const t = this.pane(paneId);
    if (!t || t.kind !== 'rdp' || t.status !== 'ready' || t.graphicsSwitching || t.graphics === graphics) return;
    this.patch(paneId, { graphicsSwitching: true, graphicsNote: '' });
    api.rdpGraphics(t.session, graphics).catch((err) => {
      const e = err as { message?: string };
      this.patch(paneId, { graphicsSwitching: false, graphicsNote: e.message ?? String(err) });
    });
  }

  /**
   * Asks Automatic again (milestone 38, D-091): across monitors it takes the graphics
   * pipeline, on one monitor it goes by the round trip, so a tab in Automatic is
   * reconnected when it starts or stops spanning and its engine is not what Automatic
   * would pick now. The Windows session stays, as with any switch.
   */
  autoForMonitors(paneId: string, spanning: boolean) {
    const t = this.pane(paneId);
    if (!t || t.kind !== 'rdp' || t.status !== 'ready' || t.graphicsSwitching || t.graphics !== 'auto' || !t.desktop) return;
    const lan = t.desktop.rttMs >= 0 && t.desktop.rttMs <= RDP_AUTO_LAN_RTT_MS;
    const want = spanning || !lan ? 'pipeline' : 'compatible';
    if (t.desktop.engine === want) return;
    this.patch(paneId, { graphicsSwitching: true, graphicsNote: '' });
    api.rdpGraphics(t.session, 'auto').catch((err) => {
      const e = err as { message?: string };
      this.patch(paneId, { graphicsSwitching: false, graphicsNote: e.message ?? String(err) });
    });
  }

  // Settings → Remote desktop → Graphics (milestone 34), read when a desktop connects.
  private desktopGraphics = 'auto';
  setDesktopGraphics(g: string) { this.desktopGraphics = g; }

  // An RDP pane connects once its view has measured it, so the desktop starts at the
  // tab's size.
  private connectDesktop(paneId: string) {
    const t = this.pane(paneId);
    const area = this.areas.get(paneId);
    if (!t || !area) return;
    const session = mint('r');
    this.bySession.set(session, paneId);
    // A reconnect keeps the tab's own mode; a new tab takes Settings'.
    const graphics = t.graphics || this.desktopGraphics;
    this.patch(paneId, { session, status: 'connecting', prompt: null, changedKey: null, end: null, desktop: null, graphics, graphicsSwitching: false, graphicsNote: '', remoteFiles: false });
    api.rdpOpen(session, t.alias, area.width, area.height, graphics).catch((err) => {
      this.bySession.delete(session);
      const e = err as { code?: string; message?: string };
      this.patch(paneId, { status: 'ended', end: { code: e.code ?? 'internal', message: e.message ?? String(err), exit_code: -1 } });
    });
  }

  private connect(paneId: string, unattended = false) {
    const t = this.pane(paneId);
    // An empty pane opens no session until a host is picked (spec v19's contract).
    if (!t || !t.alias) return;
    if (t.kind === 'rdp') { this.connectDesktop(paneId); return; }
    // A reconnect leaves the broadcast; it is not added back (28b3).
    this.leaveBroadcast(paneId, true);
    const session = mint('s');
    this.bySession.set(session, paneId);
    this.patch(paneId, { session, status: 'connecting', prompt: null, changedKey: null, end: null, cwd: '', wasReady: false });
    const size = this.sizes.get(paneId) ?? { cols: 100, rows: 30 };
    api.sessionOpen(session, t.alias, size.cols, size.rows, t.noCommand, false, unattended).catch((err) => {
      this.bySession.delete(session);
      const e = err as { code?: string; message?: string };
      this.ended(paneId, { code: e.code ?? 'internal', message: e.message ?? String(err), exit_code: -1 });
    });
  }

  // A pane's session ended: a lost one starts (or a try continues) the automatic
  // reconnect (milestone 92); anything else stops it.
  private ended(paneId: string, end: SessionEnd) {
    const t = this.pane(paneId);
    if (!t) return;
    const now = Date.now();
    let retry: Retry | null = null;
    let spent = 0;
    if (retries({ kind: t.kind, enabled: this.autoReconnect, wasReady: t.wasReady, automatic: t.automatic, code: end.code })) {
      retry = t.wasReady || !t.retry ? firstRetry(now, end) : nextRetry(t.retry, now);
      if (!retry) spent = RETRY_ATTEMPTS;
    }
    this.patch(paneId, { status: 'ended', prompt: null, end, retry, automatic: false, wasReady: false, retriesSpent: spent });
    if (retry) this.schedule(paneId, retry);
    else this.unschedule(paneId);
  }

  private schedule(paneId: string, r: Retry) {
    this.unschedule(paneId);
    this.retryTimers.set(paneId, setTimeout(() => this.fire(paneId), Math.max(0, r.at - Date.now())));
  }

  private unschedule(paneId: string) {
    const timer = this.retryTimers.get(paneId);
    if (timer !== undefined) clearTimeout(timer);
    this.retryTimers.delete(paneId);
  }

  // A countdown reached zero: the try runs now, unless Flint is locked or a prompt is
  // open, where it waits for resumeHeld.
  private fire(paneId: string) {
    this.retryTimers.delete(paneId);
    const t = this.pane(paneId);
    if (!t?.retry || t.status !== 'ended') return;
    if (this.blocked()) { this.patch(paneId, { retry: { ...t.retry, held: true } }); return; }
    this.attempt(paneId, true);
  }

  private blocked(): boolean {
    return this.held || this.snap.panes.some((p) => p.status === 'prompt');
  }

  // Runs the pending try: `unattended` when it fires by itself, so it asks nothing; a
  // person's Reconnect now may be asked for a password.
  private attempt(paneId: string, unattended: boolean) {
    const t = this.pane(paneId);
    if (!t?.retry) return;
    this.unschedule(paneId);
    this.patch(paneId, { retry: { ...t.retry, at: 0, held: false }, automatic: true });
    this.writeLocal(paneId, '\r\n');
    this.connect(paneId, unattended);
  }

  // Held tries run once Flint is unlocked and no prompt is open.
  private resumeHeld() {
    if (this.blocked()) return;
    for (const p of this.snap.panes) if (p.retry?.held && p.status === 'ended') this.attempt(p.id, true);
  }

  /** Reconnect now (design 11c): the pending try runs at once, and the retries go on if it fails. */
  retryNow(paneId: string) {
    const t = this.pane(paneId);
    if (!t?.retry || t.status !== 'ended') return;
    this.attempt(paneId, false);
  }

  /** Stop retrying (design 11c): the pane keeps its card with Reconnect. */
  stopRetry(paneId: string) {
    this.unschedule(paneId);
    const t = this.pane(paneId);
    if (!t?.retry) return;
    this.patch(paneId, { retry: null, automatic: false });
    // A try still connecting is hung up; its end then starts nothing.
    if (t.status !== 'ended' && t.session) this.endSession(t);
  }

  /** Settings → Terminal → Reconnect on its own; turned off, every pending try stops. */
  setAutoReconnect(on: boolean) {
    this.autoReconnect = on;
    if (!on) for (const p of this.snap.panes) if (p.retry && p.status === 'ended') this.stopRetry(p.id);
  }

  /** Flint was locked or unlocked (the vault or the window): a countdown waits meanwhile. */
  setHeld(held: boolean) {
    this.held = held;
    this.resumeHeld();
  }

  // Text of Flint's own in a pane's terminal (not the server's).
  private writeLocal(paneId: string, text: string) {
    const bytes = new TextEncoder().encode(text);
    const w = this.writers.get(paneId);
    if (w) { w(bytes); return; }
    const q = this.pending.get(paneId) ?? [];
    q.push(bytes);
    this.pending.set(paneId, q);
  }

  private newPane(tabId: string, alias: string, noCommand: boolean, kind: HostType = 'ssh'): Pane {
    return { id: mint('p'), kind, desktop: null, tab: tabId, alias, session: '', status: 'connecting', prompt: null, changedKey: null, end: null, connectedAt: 0, endedAt: 0, noCommand, cwd: '', graphics: '', graphicsSwitching: false, graphicsNote: '', suggest: '', from: '', leftBroadcast: false, missing: '', retry: null, automatic: false, wasReady: false, retriesSpent: 0, remoteFiles: false };
  }

  // A place waiting for a host (milestone 72): no session until `fill`.
  private emptyPane(tabId: string, from: Pane | undefined): Pane {
    const p = this.newPane(tabId, '', from?.noCommand ?? false);
    return { ...p, status: 'empty', suggest: from && from.status !== 'empty' ? from.alias : from?.suggest ?? '', from: from && from.status !== 'empty' ? from.id : from?.from ?? '' };
  }

  /** Opens `alias` in a new tab; returns the new pane's id. An RDP host's tab is a remote desktop. */
  open(alias: string, noCommand = false, kind: HostType = 'ssh'): string {
    const id = mint('t');
    const pane = this.newPane(id, alias, noCommand, kind);
    const tab: Tab = { id, panes: [pane.id], layout: 'cols', focus: pane.id, ...defaultTracks('cols', 1), broadcast: [], workspace: '' };
    this.set({ tabs: [...this.snap.tabs, tab], panes: [...this.snap.panes, pane], active: id });
    this.connect(pane.id);
    return pane.id;
  }

  /**
   * The shape of a tab (milestone 74): its layout, tracks and each pane's host, ''
   * for an empty pane. Null for a remote desktop's tab, which a workspace never holds.
   */
  shapeOf(tabId: string | null): TabShape | null {
    const tab = this.tab(tabId);
    if (!tab) return null;
    const panes = tab.panes.map((id) => this.pane(id)).filter((p): p is Pane => !!p);
    if (panes.some((p) => p.kind === 'rdp')) return null;
    return { layout: tab.layout, cols: [...tab.cols], rows: [...tab.rows], places: panes.map((p) => (p.status === 'empty' ? '' : p.alias)) };
  }

  /**
   * Opens a new tab in `shape` (milestone 74): each place with a host connects, each
   * without one is an empty pane, its picker offering nothing first; `missing` names
   * the host a place held when it was removed. The first place takes the focus.
   * Broadcast starts off, as on every tab (Principle 22). Returns the tab's id.
   */
  openShape(shape: TabShape, workspace = '', missing: string[] = []): string | null {
    const places = shape.places.slice(0, MAX_PANES);
    if (places.length === 0) return null;
    const id = mint('t');
    const panes = places.map((alias, i) => {
      if (alias) return this.newPane(id, alias, false);
      return { ...this.emptyPane(id, undefined), missing: missing[i] ?? '' };
    });
    const n = panes.length;
    const tracks = tracksFit(shape.layout, n, shape.cols, shape.rows) ? { cols: [...shape.cols], rows: [...shape.rows] } : defaultTracks(shape.layout, n);
    const tab: Tab = { id, panes: panes.map((p) => p.id), layout: shape.layout, focus: panes[0].id, ...tracks, broadcast: [], workspace };
    this.set({ tabs: [...this.snap.tabs, tab], panes: [...this.snap.panes, ...panes], active: id });
    for (const p of panes) this.connect(p.id);
    return id;
  }

  /** The open tab of a workspace, if any. */
  tabOfWorkspace(workspace: string): Tab | undefined {
    return workspace ? this.snap.tabs.find((t) => t.workspace === workspace) : undefined;
  }

  /** A tab saved as a workspace now stands for it (Save as workspace). */
  setTabWorkspace(tabId: string, workspace: string) {
    // One tab per workspace: another tab that stood for it no longer does.
    this.set({ tabs: this.snap.tabs.map((t) => (t.id === tabId ? { ...t, workspace } : t.workspace === workspace ? { ...t, workspace: '' } : t)) });
  }

  /** A workspace was deleted, or is no longer in the vault: its tabs stay, as plain tabs. */
  forgetWorkspaces(keep: Set<string>) {
    if (!this.snap.tabs.some((t) => t.workspace && !keep.has(t.workspace))) return;
    this.set({ tabs: this.snap.tabs.map((t) => (t.workspace && !keep.has(t.workspace) ? { ...t, workspace: '' } : t)) });
  }

  /**
   * Splits the active tab right after the focused pane, which the new pane takes the
   * focus from. With `alias` (the palette's ⇧⌘↵) the new pane connects that host; without
   * it (⌘D, ⇧⌘D, the Split menu; milestone 72) the pane is empty, its picker offering the
   * focused pane's host first. Returns its id, or null when there is no tab, it already
   * holds MAX_PANES or it is a remote desktop's.
   */
  split(dir: SplitDir, alias?: string, noCommand = false): string | null {
    const tab = this.tab(this.snap.active);
    if (!tab || tab.panes.length >= MAX_PANES) return null;
    const from = this.pane(tab.focus);
    // A remote desktop is alone in its tab (spec v8: no split panes).
    if (from?.kind === 'rdp') return null;
    const pane = alias ? this.newPane(tab.id, alias, noCommand) : this.emptyPane(tab.id, from);
    const at = Math.max(0, tab.panes.indexOf(tab.focus)) + 1;
    const panes = [...tab.panes.slice(0, at), pane.id, ...tab.panes.slice(at)];
    const layout = layoutForSplit(panes.length, dir);
    // The new pane starts at its neighbour's size, so its first prompt fits.
    const size = from ? this.sizes.get(from.id) : undefined;
    if (size) this.sizes.set(pane.id, size);
    this.set({
      panes: [...this.snap.panes, pane],
      tabs: this.snap.tabs.map((t) => (t.id === tab.id ? { ...t, panes, layout, focus: pane.id, ...defaultTracks(layout, panes.length) } : t)),
    });
    this.connect(pane.id);
    return pane.id;
  }

  /**
   * Lays the active tab out as `layout`. A tab with fewer panes than the layout's places
   * gets empty panes for the rest (milestone 72), and the first of them takes the focus.
   */
  setLayout(layout: Layout) {
    const tab = this.tab(this.snap.active);
    if (!tab) return;
    const from = this.pane(tab.focus);
    if (from?.kind === 'rdp') return;
    const want = Math.min(MAX_PANES, layoutPlaces(layout));
    if (tab.panes.length >= want) {
      if (tab.panes.length < 2) return;
      this.patchTab(tab.id, { layout, ...defaultTracks(layout, tab.panes.length) });
      return;
    }
    const added: Pane[] = [];
    for (let i = tab.panes.length; i < want; i++) added.push(this.emptyPane(tab.id, from));
    const panes = [...tab.panes, ...added.map((p) => p.id)];
    this.set({
      panes: [...this.snap.panes, ...added],
      tabs: this.snap.tabs.map((t) => (t.id === tab.id ? { ...t, panes, layout, focus: added[0].id, ...defaultTracks(layout, panes.length) } : t)),
    });
  }

  /**
   * Connects an empty pane to `alias` (milestone 72): it becomes that host's session,
   * with the same prompts as any connect. The suggested host keeps the no-command choice
   * of the pane it came from; another host runs its own command.
   */
  fill(paneId: string, alias: string) {
    const p = this.pane(paneId);
    if (!p || p.status !== 'empty' || !alias) return;
    const noCommand = alias === p.suggest ? p.noCommand : false;
    this.patch(paneId, { alias, noCommand, status: 'connecting', suggest: '', from: '', missing: '' });
    this.connect(paneId);
  }

  /** A divider was dragged (or reset). */
  setTracks(tabId: string, axis: 'cols' | 'rows', tracks: number[]) {
    this.patchTab(tabId, { [axis]: tracks });
  }

  focusPane(paneId: string) {
    const p = this.pane(paneId);
    if (!p) return;
    const tab = this.tab(p.tab);
    if (tab && tab.focus !== paneId) this.patchTab(p.tab, { focus: paneId });
    if (this.snap.active !== p.tab) this.set({ active: p.tab });
  }

  /** Moves the focus to the next (1) or previous (-1) pane of the active tab. */
  cycleFocus(dir: 1 | -1) {
    const tab = this.tab(this.snap.active);
    if (!tab || tab.panes.length < 2) return;
    const i = tab.panes.indexOf(tab.focus);
    this.patchTab(tab.id, { focus: tab.panes[(i + dir + tab.panes.length) % tab.panes.length] });
  }

  reconnect(paneId: string) {
    const t = this.pane(paneId);
    if (!t || t.status === 'empty') return;
    // ⌘R on a pane counting down is Reconnect now: the retries go on if it fails.
    if (t.retry && t.status === 'ended') { this.retryNow(paneId); return; }
    if (t.status !== 'ended' && t.session) this.endSession(t);
    if (t.session) this.bySession.delete(t.session);
    // A person's reconnect ends any automatic one (milestone 92).
    this.unschedule(paneId);
    if (t.retry || t.automatic || t.retriesSpent) this.patch(paneId, { retry: null, automatic: false, retriesSpent: 0 });
    if (t.kind === 'ssh') this.writers.get(paneId)?.(new TextEncoder().encode('\r\n'));
    this.connect(paneId);
  }

  private endSession(t: Pane) {
    if (t.kind === 'rdp') api.rdpClose(t.session).catch(() => {});
    else api.sessionClose(t.session).catch(() => {});
  }

  private hangUp(t: Pane) {
    this.unschedule(t.id);
    if (t.session && t.status !== 'ended') this.endSession(t);
    this.bySession.delete(t.session);
    this.pending.delete(t.id);
    this.sizes.delete(t.id);
    this.areas.delete(t.id);
  }

  /** Ends a remote desktop and keeps its tab, which offers to connect again. */
  disconnect(paneId: string) {
    const t = this.pane(paneId);
    if (!t || t.kind !== 'rdp' || !t.session || t.status === 'ended') return;
    this.endSession(t);
  }

  /**
   * An RDP pane's view measured `width` x `height` CSS pixels: the first size opens
   * the connection; a later one, once it settles, resizes the desktop.
   */
  /**
   * Back on one monitor (milestone 38): the desktop takes the area's size as it is
   * now. Leaving asks for the main window's size measured when the span began, which
   * may be stale (the full screen still settling then), and the area may not change
   * again to correct it.
   */
  fitDesktopToArea(paneId: string) {
    const p = this.pane(paneId);
    const area = this.areas.get(paneId);
    if (p && area && p.session && p.status === 'ready') api.rdpResize(p.session, area.width, area.height).catch(() => {});
  }

  desktopArea(paneId: string, width: number, height: number) {
    const w = Math.floor(width);
    const h = Math.floor(height);
    if (w < 1 || h < 1) return;
    const prev = this.areas.get(paneId);
    if (prev && prev.width === w && prev.height === h) return;
    this.areas.set(paneId, { width: w, height: h });
    const t = this.pane(paneId);
    if (!t) return;
    if (!prev && !t.session) { this.connectDesktop(paneId); return; }
    // Spanning monitors (milestone 38): the main window's size goes into the layout.
    if (monitors.spanning(paneId)) { monitors.mainArea(paneId, w, h); return; }
    clearTimeout(this.resizeTimers.get(paneId));
    this.resizeTimers.set(paneId, setTimeout(() => {
      this.resizeTimers.delete(paneId);
      const p = this.pane(paneId);
      const area = this.areas.get(paneId);
      // A size that changed just before the span began (the window going full screen)
      // settles after it: it goes into the layout, as a resize would take the desktop
      // back to one monitor (seen in gui-e2e's multimon run).
      if (area && monitors.spanning(paneId)) { monitors.mainArea(paneId, area.width, area.height); return; }
      if (p && area && p.session && p.status === 'ready') api.rdpResize(p.session, area.width, area.height).catch(() => {});
    }, DESKTOP_SETTLE_MS));
  }

  /**
   * "Full screen on all monitors" for RDP tab `tabId` (milestone 38): the window goes
   * full screen on its monitor and the desktop spans the monitors chosen.
   */
  enterAllMonitors(tabId: string, enterFullScreen: (tab: string) => void, picks?: string[]) {
    const tab = this.tab(tabId);
    const p = tab ? this.pane(tab.focus) : undefined;
    if (!p || p.kind !== 'rdp' || p.status !== 'ready' || !p.desktop || !p.session) return;
    const area = this.areas.get(p.id) ?? { width: window.innerWidth, height: window.innerHeight };
    enterFullScreen(tabId);
    // The main window's size is the full screen's: its area reports it once it settles.
    monitors.enter(p.id, p.session, area, { port: p.desktop.port, token: p.desktop.token }, picks).catch(() => {});
  }

  /**
   * The desktop's size as its frames arrive: a resize (or full screen) changes it after
   * the connect, and the toolbar and the full-screen bar say the size drawn.
   */
  desktopDrawn(paneId: string, width: number, height: number) {
    const d = this.pane(paneId)?.desktop;
    if (!d || (d.width === width && d.height === height)) return;
    this.patch(paneId, { desktop: { ...d, width, height } });
  }

  /** Closes one pane and hangs up its session; the last pane closes its tab. */
  close(paneId: string) {
    const t = this.pane(paneId);
    if (!t) return;
    const tab = this.tab(t.tab);
    if (!tab || tab.panes.length <= 1) { this.closeTab(t.tab); return; }
    this.leaveBroadcast(paneId, false);
    this.hangUp(t);
    const i = tab.panes.indexOf(paneId);
    const panes = tab.panes.filter((id) => id !== paneId);
    const focus = tab.focus === paneId ? panes[Math.min(Math.max(0, i - 1), panes.length - 1)] : tab.focus;
    const layout = layoutAfterClose(panes.length, tab.layout);
    this.set({
      panes: this.snap.panes.filter((x) => x.id !== paneId),
      tabs: this.snap.tabs.map((x) => (x.id === tab.id ? { ...x, panes, focus, layout, ...defaultTracks(layout, panes.length) } : x)),
    });
  }

  /** Closes a tab and hangs up each of its panes. */
  closeTab(tabId: string) {
    const tab = this.tab(tabId);
    if (!tab) return;
    for (const id of tab.panes) { const p = this.pane(id); if (p) this.hangUp(p); }
    const idx = this.snap.tabs.findIndex((x) => x.id === tabId);
    const tabs = this.snap.tabs.filter((x) => x.id !== tabId);
    let active = this.snap.active;
    if (active === tabId) active = tabs[Math.min(idx, tabs.length - 1)]?.id ?? null;
    this.set({ tabs, panes: this.snap.panes.filter((p) => p.tab !== tabId), active });
  }

  // The vault closed: the backend already ended every session.
  closeAll() {
    for (const timer of this.retryTimers.values()) clearTimeout(timer);
    this.retryTimers.clear();
    this.bySession.clear();
    this.pending.clear();
    this.sizes.clear();
    this.areas.clear();
    this.set({ tabs: [], panes: [], active: null });
  }

  activate(tabId: string | null) {
    this.set({ active: tabId });
  }

  /** `save`: Save to vault ticked on a password or passphrase prompt (milestone 94). */
  answer(paneId: string, ok: boolean, value: string, save = false) {
    const t = this.pane(paneId);
    if (!t?.prompt) return;
    const prompt = t.prompt.prompt;
    this.patch(paneId, { prompt: null, status: 'connecting' });
    api.sessionAnswer(t.session, prompt, ok, value, ok && save).catch(() => {});
    this.resumeHeld();
  }

  /** The shell said where it is (OSC 7). */
  setCwd(paneId: string, cwd: string) {
    const t = this.pane(paneId);
    if (t && t.cwd !== cwd) this.patch(paneId, { cwd });
  }

  // Broadcast input (milestone 73, D-149 (4), Principle 22). The set lives on the tab,
  // in memory only; a pane joins it only by a person's toggle (`toggleBroadcast`, Broadcast
  // to all panes) and leaves it when it closes, drops or reconnects.

  /** Whether a pane can receive broadcast input: a terminal that is up. */
  canBroadcast(paneId: string): boolean {
    const p = this.pane(paneId);
    return !!p && p.kind === 'ssh' && p.status === 'ready';
  }

  /** Adds a pane to its tab's broadcast, or takes it out. */
  toggleBroadcast(paneId: string) {
    const p = this.pane(paneId);
    const tab = this.tab(p?.tab ?? null);
    if (!p || !tab) return;
    if (tab.broadcast.includes(paneId)) { this.leaveBroadcast(paneId, false); return; }
    if (!this.canBroadcast(paneId)) return;
    this.patchTab(tab.id, { broadcast: tab.panes.filter((id) => id === paneId || tab.broadcast.includes(id)) });
    if (p.leftBroadcast) this.patch(paneId, { leftBroadcast: false });
  }

  /** Every pane of the tab that can receive (Broadcast to all panes). Returns how many. */
  broadcastAll(tabId: string | null): number {
    const tab = this.tab(tabId);
    if (!tab) return 0;
    const set = tab.panes.filter((id) => this.canBroadcast(id));
    if (set.length < 2) return 0;
    this.set({
      tabs: this.snap.tabs.map((t) => (t.id === tab.id ? { ...t, broadcast: set } : t)),
      panes: this.snap.panes.map((p) => (p.tab === tab.id && p.leftBroadcast ? { ...p, leftBroadcast: false } : p)),
    });
    return set.length;
  }

  /** Turns the tab's broadcast off. */
  stopBroadcast(tabId: string | null) {
    const tab = this.tab(tabId);
    if (!tab) return;
    this.set({
      tabs: this.snap.tabs.map((t) => (t.id === tab.id ? { ...t, broadcast: [] } : t)),
      panes: this.snap.panes.map((p) => (p.tab === tab.id && p.leftBroadcast ? { ...p, leftBroadcast: false } : p)),
    });
  }

  /**
   * The panes besides `paneId` that receive what is typed into it: none unless the pane
   * is itself in its tab's broadcast, and only those that are up.
   */
  receivers(paneId: string): string[] {
    const p = this.pane(paneId);
    const tab = this.tab(p?.tab ?? null);
    if (!p || !tab || !tab.broadcast.includes(paneId)) return [];
    return tab.broadcast.filter((id) => id !== paneId && this.canBroadcast(id));
  }

  // A pane leaves its tab's broadcast; `dropped` (lost or reconnecting) says so in its
  // header while the broadcast goes on. The last one out turns it off.
  private leaveBroadcast(paneId: string, dropped: boolean) {
    const p = this.pane(paneId);
    const tab = this.tab(p?.tab ?? null);
    if (!p || !tab || !tab.broadcast.includes(paneId)) return;
    const rest = tab.broadcast.filter((id) => id !== paneId);
    if (rest.length === 0) { this.stopBroadcast(tab.id); return; }
    this.patchTab(tab.id, { broadcast: rest });
    if (dropped) this.patch(paneId, { leftBroadcast: true });
  }

  input(paneId: string, data: string) {
    const t = this.pane(paneId);
    if (t && t.status === 'ready') this.inputs.push(t.session, data);
  }

  // The shell hears of a new size once it settles: a split resizes a pane in two
  // steps (its header appears, then the width changes) and a divider drag in many,
  // and a shell answers each one by drawing its prompt again (M20 owner check).
  private resizeTimers = new Map<string, ReturnType<typeof setTimeout>>();

  resize(paneId: string, cols: number, rows: number) {
    const prev = this.sizes.get(paneId);
    if (prev && prev.cols === cols && prev.rows === rows) return;
    this.sizes.set(paneId, { cols, rows });
    clearTimeout(this.resizeTimers.get(paneId));
    this.resizeTimers.set(paneId, setTimeout(() => {
      this.resizeTimers.delete(paneId);
      const t = this.pane(paneId);
      const size = this.sizes.get(paneId);
      if (t && size && t.session && t.status !== 'ended') api.sessionResize(t.session, size.cols, size.rows).catch(() => {});
    }, RESIZE_SETTLE_MS));
  }

  attach(paneId: string, writer: Writer) {
    this.writers.set(paneId, writer);
    for (const chunk of this.pending.get(paneId) ?? []) writer(chunk);
    this.pending.delete(paneId);
  }

  detach(paneId: string) {
    this.writers.delete(paneId);
  }
}

export const sessions = new SessionStore();

export function useSessions(): Snapshot {
  return useSyncExternalStore(sessions.subscribe, sessions.get);
}

/** A pane that holds a session (connecting, asking or up): not ended, not empty. */
export function isLive(p: Pane): boolean {
  return p.status !== 'ended' && p.status !== 'empty';
}

export function statusLabel(pane: Pane): { dot: string; meta: string; metaClass: string } {
  if (pane.status === 'empty') return { dot: 'st-off', meta: '', metaClass: '' };
  if (pane.status === 'ready') return { dot: 'st-on', meta: '', metaClass: '' };
  if (pane.status === 'prompt') {
    const verify = pane.kind === 'rdp' ? t('sessions.status.verify_certificate') : t('sessions.status.verify_host');
    return { dot: 'st-wait', meta: pane.prompt?.kind === 'host_key' ? verify : t('sessions.status.needs_input'), metaClass: 'accent-t' };
  }
  if (pane.status === 'connecting') return { dot: 'st-wait', meta: t('sessions.status.connecting'), metaClass: 'faint' };
  if (pane.kind === 'rdp') return rdpStatusLabel(pane);
  if (pane.retry) return { dot: 'st-wait', meta: t('sessions.status.reconnecting'), metaClass: 'faint' };
  if (pane.end?.code === 'host_key' && pane.changedKey) return { dot: 'st-fail', meta: t('sessions.status.host_key_changed'), metaClass: 'danger-t' };
  if (pane.end?.code) return { dot: 'st-fail', meta: pane.end.code === 'auth' ? t('sessions.status.auth_failed') : t('sessions.status.disconnected'), metaClass: 'danger-t' };
  return { dot: 'st-off', meta: t('sessions.status.closed'), metaClass: 'faint' };
}

/** Why a remote desktop ended, as its tab says it (design 22c). */
/** The core's phrase for a server that closed during setup (domain/rdp.cf, milestone 59). */
export const RDP_SERVER_CLOSED_SETUP = 'the server closed the connection during setup'; // i18n-ignore: matched, never shown

export function rdpEndKind(t: Pane): 'closed' | 'auth' | 'cert-changed' | 'unreachable' | 'timeout' | 'rdp-off' | 'legacy-security' | 'setup-closed' | 'refused' | 'lost' | 'other' {
  const code = t.end?.code ?? '';
  if (!code) return 'closed';
  if (code === 'auth') return 'auth';
  if (code === 'host_key') return t.changedKey ? 'cert-changed' : 'other';
  if (code === 'timeout') return 'timeout';
  if (code === 'refused') {
    const msg = t.end?.message ?? '';
    if (msg.includes('Remote Desktop port')) return 'rdp-off';
    if (msg.includes('Standard RDP Security')) return 'legacy-security';
    // Milestone 59: it answered, took the sign-in, then closed while the session was set up.
    if (msg.includes(RDP_SERVER_CLOSED_SETUP)) return 'setup-closed';
    return 'refused';
  }
  if (code === 'network') return t.connectedAt > 0 ? 'lost' : 'unreachable';
  return 'other';
}

function rdpStatusLabel(pane: Pane): { dot: string; meta: string; metaClass: string } {
  const k = rdpEndKind(pane);
  const meta: Record<typeof k, string> = {
    closed: 'sessions.status.disconnected', auth: 'sessions.status.sign_in_failed', 'cert-changed': 'sessions.status.certificate_changed', unreachable: 'sessions.status.unreachable',
    timeout: 'sessions.status.timed_out', 'rdp-off': 'sessions.status.refused', 'legacy-security': 'sessions.status.refused', 'setup-closed': 'sessions.status.closed_during_setup',
    refused: 'sessions.status.refused', lost: 'sessions.status.disconnected', other: 'sessions.status.failed',
  };
  return { dot: k === 'closed' ? 'st-off' : 'st-fail', meta: t(meta[k]), metaClass: k === 'closed' ? 'faint' : 'danger-t' };
}
