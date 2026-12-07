import { describe, expect, it } from 'vitest';
import { isWebLink, linkClickOpens, shortUrl } from './terminalLinks';

describe('terminal links', () => {
  it('opens on ⌘ on macOS and on Ctrl elsewhere', () => {
    expect(linkClickOpens({ metaKey: true, ctrlKey: false }, 'mac')).toBe(true);
    expect(linkClickOpens({ metaKey: false, ctrlKey: true }, 'mac')).toBe(false);
    expect(linkClickOpens({ metaKey: false, ctrlKey: false }, 'mac')).toBe(false);
    expect(linkClickOpens({ metaKey: false, ctrlKey: true }, 'linux')).toBe(true);
    expect(linkClickOpens({ metaKey: false, ctrlKey: true }, 'windows')).toBe(true);
    expect(linkClickOpens({ metaKey: true, ctrlKey: false }, 'windows')).toBe(false);
    expect(linkClickOpens({ metaKey: false, ctrlKey: false }, 'linux')).toBe(false);
  });

  it('takes http(s) links with a host only', () => {
    expect(isWebLink('https://example.com/x')).toBe(true);
    expect(isWebLink('HTTP://localhost:3000')).toBe(true);
    expect(isWebLink('http://[::1]:8080/')).toBe(true);
    expect(isWebLink('file:///etc/passwd')).toBe(false);
    expect(isWebLink('javascript:alert(1)')).toBe(false);
    expect(isWebLink('https://')).toBe(false);
    expect(isWebLink('https:///x')).toBe(false);
    expect(isWebLink('ftp://example.com')).toBe(false);
  });

  it('shortens a long URL keeping both ends', () => {
    expect(shortUrl('https://a.com/x')).toBe('https://a.com/x');
    const long = 'https://example.com/' + 'a'.repeat(200) + 'END';
    const s = shortUrl(long, 60);
    expect(s.length).toBe(60);
    expect(s.startsWith('https://example.com/')).toBe(true);
    expect(s.endsWith('END')).toBe(true);
    expect(s).toContain('…');
  });
});
