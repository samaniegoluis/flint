import { describe, expect, it } from 'vitest';
import { chordTakes } from './layers';

// Milestone 109: a layer the person cannot see takes no key.
describe('chordTakes', () => {
  it('every chord runs with no layer open', () => {
    expect(chordTakes('palette', 'none')).toBe(true);
    expect(chordTakes('closeTab', 'none')).toBe(true);
  });
  it('over the palette only ⌘K runs', () => {
    expect(chordTakes('palette', 'palette')).toBe(true);
    expect(chordTakes('gotoHost', 'palette')).toBe(false);
  });
  it('over a drawer or a modal no chord runs, ⌘K included', () => {
    expect(chordTakes('palette', 'other')).toBe(false);
    expect(chordTakes('newHost', 'other')).toBe(false);
  });
});
