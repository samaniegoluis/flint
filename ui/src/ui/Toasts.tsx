// The toast stack's view (milestone 46, designs 24a, 24b, 24j1): the store's toasts
// in the corner Settings → Appearance → Notifications chose. The newest sits closest
// to the corner. Hover or focus anywhere on the stack pauses every timer; F6 reaches
// the stack like any other region of the window, and Escape closes the toast that
// holds the focus, giving the focus back where it came from. Screen readers hear each toast through two
// live regions mounted before the first one, so the first toast is never missed.

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ToastCorner } from '../api/types';
import type { ToastItem, ToastStore } from '../lib/toasts';
import { Icon } from './Icon';
import { t } from '../i18n';

const CORNER_ATTR: Record<ToastCorner, string> = {
  'bottom-right': 'br', 'bottom-left': 'bl', 'top-right': 'tr', 'top-left': 'tl',
};

export function Toasts({ store, corner }: { store: ToastStore; corner: ToastCorner }) {
  const list = useSyncExternalStore(store.subscribe, store.list);
  const said = useSyncExternalStore(store.subscribe, store.announcement);
  const hover = useRef(false);
  const focus = useRef(false);
  // Where the focus was before it came into the stack (often the terminal), given
  // back when Escape closes the last toast.
  const before = useRef<HTMLElement | null>(null);
  const top = corner.startsWith('top');

  const sync = () => (hover.current || focus.current ? store.pause() : store.resume());
  // A stack that empties under the pointer gets no mouseleave: the next toasts must
  // not start paused.
  const empty = list.length === 0;
  useEffect(() => {
    if (empty && (hover.current || focus.current)) { hover.current = false; focus.current = false; store.resume(); }
  }, [empty, store]);

  // Top corners grow downward: the newest first, under the tab bar.
  const ordered = top ? [...list].reverse() : list;
  return (
    <>
      <div className="sr-only" aria-live="polite" aria-atomic="true" data-toast-live="polite">{said && said.kind !== 'error' ? said.text : ''}</div>
      <div className="sr-only" aria-live="assertive" aria-atomic="true" data-toast-live="assertive">{said && said.kind === 'error' ? said.text : ''}</div>
      {list.length > 0 && (
        <div className="toasts" data-corner={CORNER_ATTR[corner]} data-toasts
          onMouseEnter={() => { hover.current = true; sync(); }}
          onMouseLeave={() => { hover.current = false; sync(); }}
          onFocus={(e) => {
            const from = e.relatedTarget as HTMLElement | null;
            if (!e.currentTarget.contains(from)) before.current = from;
            focus.current = true; sync();
          }}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) { focus.current = false; sync(); } }}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            const el = (e.target as HTMLElement).closest<HTMLElement>('[data-toast]');
            if (!el) return;
            e.preventDefault();
            e.stopPropagation();
            // The focus moves to another toast's ✕, or back where it came from.
            const other = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-toast]:not(.leaving)')].find((t) => t !== el);
            store.dismiss(Number(el.dataset.toast));
            const back = other?.querySelector<HTMLElement>('[data-toast-close]') ?? before.current;
            if (back?.isConnected) back.focus();
          }}>
          {ordered.map((t) => <ToastView key={t.id} toast={t} store={store} />)}
        </div>
      )}
    </>
  );
}

function ToastView({ toast, store }: { toast: ToastItem; store: ToastStore }) {
  const text = useRef<HTMLSpanElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [clamped, setClamped] = useState(false);

  // More appears only when the text runs past its two lines.
  useLayoutEffect(() => {
    const el = text.current;
    if (!el || expanded) return;
    setClamped(el.scrollHeight > el.clientHeight + 1);
  }, [toast.text, expanded]);

  const cls = ['toast', toast.wide ? 'save-t' : '', expanded ? 'expanded' : '', toast.leaving ? 'leaving' : ''].filter(Boolean).join(' ');
  return (
    <div className={cls} data-kind={toast.kind} data-toast={toast.id} data-toast-kind={toast.kind}>
      {toast.kind === 'error'
        ? <Icon name="alert" className="t-mark" />
        : toast.kind === 'root' ? <Icon name="shield" className="t-mark" />
        : <span className="t-mark" aria-hidden="true" />}
      <span className="t-body">
        <span className="t-text" ref={text}>{toast.text}</span>
        {(clamped || expanded) && (
          <button type="button" className="t-more" aria-expanded={expanded} data-toast-more
            onClick={() => setExpanded((x) => !x)}>{expanded ? t('toasts.less') : t('toasts.more')}</button>
        )}
        {toast.bar !== undefined && (
          <span className="save-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(toast.bar)} data-toast-bar>
            <i style={{ width: `${Math.max(0, Math.min(100, toast.bar))}%` }} />
          </span>
        )}
        {toast.meta && toast.meta.length > 0 && (
          <span className="save-meta" data-toast-meta>{toast.meta.map((m) => <span key={m}>{m}</span>)}</span>
        )}
        {(toast.sub || (toast.names && toast.names.length > 0)) && (
          <span className="t-sub" data-toast-sub>
            {toast.sub}{toast.sub && toast.names && toast.names.length > 0 ? ' · ' : ''}
            {(toast.names ?? []).map((n, i) => <span key={i}>{i > 0 ? ', ' : ''}<span className="mono">{n}</span></span>)}
          </span>
        )}
      </span>
      {toast.progress !== undefined && (
        <span className="t-prog" aria-label={t('toasts.p_done', { p: Math.round(toast.progress) })}>{Math.round(toast.progress)}%</span>
      )}
      {toast.side !== undefined && <span className="t-prog wide" aria-label={t('toasts.time_left')} data-toast-side>{toast.side}</span>}
      {toast.actions.map((a, i) => (
        <button key={a.label} type="button" className={'btn btn-sm ' + (a.primary ? 'btn-primary' : 'btn-secondary')} data-toast-action={i}
          onClick={() => store.act(toast.id, i)}>{a.label}</button>
      ))}
      {toast.closable !== false && (
        <button type="button" className="t-x" aria-label={t('toasts.dismiss')} data-toast-close
          onClick={() => store.dismiss(toast.id)}><Icon name="x" size="sm" /></button>
      )}
    </div>
  );
}
