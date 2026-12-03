// Small DOM helpers: escaped HTML templates and the design's icons.

const RAW = Symbol('raw');

/** Marks a string as already-safe HTML, so `html` does not escape it. */
export function raw(s) {
  return { [RAW]: String(s) };
}

function esc(v) {
  return String(v)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function part(v) {
  if (v == null || v === false) return '';
  if (Array.isArray(v)) return v.map(part).join('');
  if (typeof v === 'object' && RAW in v) return v[RAW];
  return esc(v);
}

/** Tagged template: interpolated values are escaped unless wrapped in raw() or html``. */
export function html(strings, ...values) {
  let out = strings[0];
  values.forEach((v, i) => { out += part(v) + strings[i + 1]; });
  return raw(out);
}

/** An icon from the design's sprite (assets/icons.svg, inlined at start-up). */
export function icon(id, cls = 'i', style = '') {
  return html`<svg class="${cls}"${style ? html` style="${style}"` : ''} aria-hidden="true"><use href="#${id}"></use></svg>`;
}

export function mount(el, view) {
  el.innerHTML = view[RAW];
}

/**
 * Inlines the design's icon sprite once, so every <use href="#id"> resolves in the
 * same document (an external <use> is blocked on file:// and fragile in web views).
 */
export async function loadSprite(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`sprite: ${res.status}`);
  const box = document.createElement('div');
  box.hidden = true;
  box.innerHTML = await res.text();
  const svg = box.querySelector('svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  document.body.prepend(svg);
}

/** m:ss for a number of seconds, never negative. */
export function clock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
