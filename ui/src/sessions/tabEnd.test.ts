import { describe, expect, it } from 'vitest';
import { tabEnd } from './tabEnd';

// Milestone 109: a ✕ on an inactive tab while hovered, the same as the active tab's.
describe('tabEnd', () => {
  const base = { index: 1, panes: 1, os: 'mac' as const };
  it('the active tab shows its ✕ and no chord', () => {
    expect(tabEnd({ ...base, on: true, hovered: false })).toEqual({ close: 'Close tab (⌘W)' });
  });
  it('an inactive tab shows its chord, and the active tab\'s ✕ while hovered', () => {
    expect(tabEnd({ ...base, on: false, hovered: false })).toEqual({ chord: '⌘2' });
    const hovered = tabEnd({ ...base, on: false, hovered: true });
    expect(hovered.close).toBe(tabEnd({ ...base, on: true, hovered: false }).close);
    expect(hovered.chord).toBe('⌘2'); // kept, hidden, for the width
  });
  it('a tab of panes names them; a tenth tab has no chord but its ✕ on hover', () => {
    expect(tabEnd({ ...base, panes: 3, on: false, hovered: true }).close).toBe('Close tab and its panes');
    expect(tabEnd({ ...base, index: 9, on: false, hovered: false })).toEqual({});
    expect(tabEnd({ ...base, index: 9, on: false, hovered: true }).close).toBeTruthy();
  });
  it('the chord follows the OS notation', () => {
    expect(tabEnd({ ...base, os: 'linux', on: false, hovered: false })).toEqual({ chord: 'Ctrl+Shift+2' });
  });
});
