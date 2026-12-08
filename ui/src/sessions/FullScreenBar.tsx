// The connection bar of a full-screen RDP tab (milestone 37, designs 22b1–22b3). It
// drops from the top edge when the pointer reaches it and goes again once the pointer
// leaves, unless pinned. On macOS the top edge also reveals the system's menu bar and
// the window's title bar, so the bar drops below them (`top`). The first time, a note
// says how to leave; while the connection is lost the bar stays open (22b3).

import { useEffect, useRef, useState } from 'react';
import { HostTypeIcon, Icon } from '../ui/Icon';
import { Kbd } from '../ui/Kbd';
import type { Pane } from './store';
import { useMonitors } from './monitors';
import { TypeMenuButton } from './RdpTypeMenu';
import { SaveFilesButton } from './RdpSave';
import { MonitorsButton } from './MonitorsUi';
import { fmtDate, t } from '../i18n';
import { tr } from '../i18n/react';

/** How long the bar stays after the pointer leaves it. */
const HIDE_AFTER_MS = 700;
/** How long the first-time note stays. */
export const NOTE_MS = 6000;

export function FullScreenBar({ pane, top, noteSeen, onNoteSeen, monitorsNoteSeen, onMonitorsNoteSeen, onSpan, onExit, onDisconnect, onSave }: {
  pane: Pane;
  /** Milestone 102 (30a3): Save copied files…. */
  onSave: () => void;
  /** Milestone 38: 22f4's note was shown once; spanning the monitors chosen in the popover. */
  monitorsNoteSeen: boolean;
  onMonitorsNoteSeen: () => void;
  onSpan: (picks: string[]) => void;
  /** macOS: what the revealed menu bar and title bar cover, in px. */
  top: number;
  noteSeen: boolean;
  onNoteSeen: () => void;
  onExit: () => void;
  onDisconnect: () => void;
}) {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [note, setNote] = useState(!noteSeen);
  // Milestone 38: across monitors, the bar says so (22f2a, 22f2b) and stays while the
  // popover is open; the first time, a note says where the bar is (22f4).
  const mon = useMonitors();
  const spanning = mon.phase !== 'off' && mon.pane === pane.id;
  const busy = spanning && (mon.phase === 'opening' || mon.phase === 'arranging');
  const [popover, setPopover] = useState(false);
  const [monNote, setMonNote] = useState(false);
  useEffect(() => {
    if (!spanning || mon.phase !== 'on' || monitorsNoteSeen || monNote) return;
    setMonNote(true);
    onMonitorsNoteSeen();
    const t = window.setTimeout(() => setMonNote(false), NOTE_MS);
    return () => window.clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spanning, mon.phase]);
  const timer = useRef<number | undefined>(undefined);
  const lost = pane.status === 'ended';

  useEffect(() => {
    if (!note) return;
    // Seen once shown, even when full screen ends before the note goes.
    onNoteSeen();
    const t = window.setTimeout(() => setNote(false), NOTE_MS);
    return () => window.clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const show = () => { window.clearTimeout(timer.current); setHover(true); };
  const hide = () => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setHover(false), HIDE_AFTER_MS); };

  const open = hover || pinned || lost || popover || busy;
  const kept = pinned || lost || popover || busy;
  const pinOn = pinned || lost;
  const d = pane.desktop;
  const at = (ms: number) => fmtDate(ms, { hour: '2-digit', minute: '2-digit' });
  const meta = lost
    ? `disconnected ${pane.endedAt ? at(pane.endedAt) : ''}`.trim()
    : d ? `${spanning && mon.span ? `${mon.span.monitors.length} monitors · ${mon.span.width} × ${mon.span.height}` : `${d.width} × ${d.height}`}${d.rttMs >= 0 ? ` · ${d.rttMs} ms` : ''}` : 'connecting';

  return (
    <>
      <div className="fs-edge" data-fs-edge onMouseEnter={show} onMouseLeave={hide} />
      {open ? (
        <div className="fs-bar" role="toolbar" aria-label={t('full_screen_bar.connection_bar')} data-fs-bar
          style={{ top: hover && !kept ? top : 0 }} onMouseEnter={show} onMouseLeave={hide}>
          <button className={'icon-btn' + (pinOn ? ' on' : '')} aria-pressed={pinOn} disabled={lost}
            aria-label={pinOn ? t('full_screen_bar.bar_kept_open') : t('full_screen_bar.keep_the_bar_shown')} title={pinOn ? t('full_screen_bar.bar_kept_open') : t('full_screen_bar.keep_the_bar_shown')}
            data-fs-pin onClick={() => setPinned((p) => !p)}>
            <Icon name="pin" size="sm" />
          </button>
          <HostTypeIcon type="rdp" size="md" />
          <span className="mono strong">{pane.alias}</span>
          {busy
            ? <span className="row faint" style={{ gap: 6, fontSize: 'var(--fs-xs)' }} data-fs-rearranging><span className="mini-spin" />{t('full_screen_bar.rearranging_the_desktop')}</span>
            : <span className="faint mono" style={{ fontSize: 'var(--fs-xs)' }}>{meta}</span>}
          <span className="sep" />
          {!lost && <MonitorsButton onOpenChange={setPopover} onSpan={onSpan} />}
          {!lost && pane.session && <TypeMenuButton bar session={pane.session} alias={pane.alias} onOpenChange={setPopover} />}
          {!lost && pane.session && <SaveFilesButton bar pane={pane} onSave={onSave} />}
          <button className="btn btn-ghost btn-sm" data-fs-exit onClick={onExit}>
            <Icon name="shrink" size="sm" />{t('full_screen_bar.exit_full_screen')}<Kbd action="fullscreen" />
          </button>
          {!lost && (
            <button className="btn btn-ghost btn-sm" data-fs-disconnect onClick={onDisconnect}>
              <Icon name="plug" size="sm" />{t('common.disconnect')}
            </button>
          )}
        </div>
      ) : (
        <span className="fs-tab" aria-label={t('full_screen_bar.connection_bar_hidden')} data-fs-tab onMouseEnter={show} />
      )}
      {monNote && !open && mon.span && (
        <div className="fs-note" role="status" data-fs-monitors-note>
          <Icon name="monitors" size="sm" />
          <span>{tr('full_screen_bar.the_desktop_spans_length_monitors', { length: mon.span.monitors.length })}</span>
        </div>
      )}
      {note && !monNote && !open && (
        <div className="fs-note" role="status" data-fs-note>
          <Icon name="info" size="sm" />
          <span>{tr('full_screen_bar.point_at_the_top_edge', { kbd: <Kbd action="fullscreen" /> })}</span>
        </div>
      )}
    </>
  );
}
