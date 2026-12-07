// A link in a terminal pane (milestone 104): ⌘-click on macOS, Ctrl+click elsewhere,
// opens it in this machine's browser; a plain click stays a selection. Only http(s):
// the core checks it again (domain.link_open_allowed) before it opens anything.

export type Os = 'mac' | 'windows' | 'linux' | string;

// Whether a click on a link asks to open it: ⌘ alone on macOS, Ctrl elsewhere.
export function linkClickOpens(e: { metaKey: boolean; ctrlKey: boolean }, os: Os): boolean {
  return os === 'mac' ? e.metaKey : e.ctrlKey;
}

// The schemes a terminal's link may open in the browser.
export function isWebLink(url: string): boolean {
  return /^https?:\/\/[^\s/?#]/i.test(url);
}

// What the hover shows of a long URL: its start and its end, at most `max` characters.
export function shortUrl(url: string, max = 120): string {
  if (url.length <= max) return url;
  const head = Math.ceil((max - 1) * 0.65);
  return url.slice(0, head) + '…' + url.slice(url.length - (max - 1 - head));
}
