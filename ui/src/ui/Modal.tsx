import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

// A modal over a scrim. Esc and a click on the scrim close it (unless
// `scrimCloses` is false, for a dialog where closing means an answer); focus moves
// into it and stays inside while it is open.
// `layer` 2 is a modal over another one (the full command over the approval window,
// 16e2a): it renders at the window's root, above the first, on a second scrim.
export function Modal({ label, onClose, children, width = 560, top = 72, className = '', scrimCloses = true, layer = 1 }: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  width?: number;
  top?: number;
  className?: string;
  scrimCloses?: boolean;
  layer?: 1 | 2;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useTrapFocus(ref, onClose);
  const s2 = layer === 2 ? ' s2' : '';
  const body = (
    <>
      <div className={'scrim' + s2} onMouseDown={scrimCloses ? onClose : undefined} />
      <div
        ref={ref}
        className={'modal' + s2 + ' ' + className}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        style={{ left: '50%', marginLeft: -width / 2, top, width, maxHeight: `calc(100% - ${top + 24}px)` }}
      >
        {children}
      </div>
    </>
  );
  if (layer === 1) return body;
  // Into the vault's lock screen when it is up: it covers the window (z-index 1000),
  // so a modal at the window's root would sit behind it.
  return createPortal(body, document.querySelector('.lock-screen') ?? document.querySelector('.app') ?? document.body);
}

// The open dialogs, innermost last: only the top one handles keys and holds the focus.
const stack: HTMLElement[] = [];

/** The innermost open dialog or drawer, or null (milestone 109: app chords ask it first). */
export function topLayer(): HTMLElement | null {
  return stack[stack.length - 1] ?? null;
}

// Moves focus into `ref` on mount, keeps it inside (Tab wraps, and focus that lands
// behind the dialog, such as a terminal refocusing itself, is pulled back), and calls
// onClose on Esc wherever the focus is.
export function useTrapFocus(ref: React.RefObject<HTMLElement>, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    stack.push(el);
    const prev = document.activeElement as HTMLElement | null;
    const focusFirst = () => (el.querySelector<HTMLElement>('[data-autofocus]') ?? el.querySelector<HTMLElement>('input, textarea, button, [tabindex="0"]'))?.focus();
    focusFirst();
    const top = () => stack[stack.length - 1] === el;
    // A menu drawn over the dialog (the field menu, milestone 64) counts as inside it:
    // its focus and its Esc are its own.
    const inside = (t: EventTarget | null) => el.contains(t as Node) || (t instanceof Element && !!t.closest('[data-floating-menu]'));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = [...el.querySelectorAll<HTMLElement>('input:not([disabled]), textarea, select, button:not([disabled]), [tabindex="0"]')]
        .filter((n) => n.offsetParent !== null);
      if (items.length === 0) return;
      const i = items.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && (i <= 0)) { e.preventDefault(); items[items.length - 1].focus(); }
      else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
    };
    // Keys aimed behind the dialog: caught before xterm, which swallows Esc.
    const onKeyOutside = (e: KeyboardEvent) => {
      if (top() && !inside(e.target) && (e.key === 'Escape' || e.key === 'Tab')) {
        if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); focusFirst(); } else onKey(e);
      }
    };
    const onFocusIn = (e: FocusEvent) => {
      if (top() && !inside(e.target)) focusFirst();
    };
    el.addEventListener('keydown', onKey);
    window.addEventListener('keydown', onKeyOutside, true);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      el.removeEventListener('keydown', onKey);
      window.removeEventListener('keydown', onKeyOutside, true);
      document.removeEventListener('focusin', onFocusIn);
      stack.splice(stack.indexOf(el), 1);
      prev?.focus?.();
    };
  }, [ref]);
}
