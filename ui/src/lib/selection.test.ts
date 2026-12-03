import { describe, expect, it } from 'vitest';
import { followSelection } from './selection';

describe('the sidebar selection follows the catalog (milestone 93)', () => {
  const before = ['web', 'db', 'nas'];

  it('stays while its host stays', () => {
    expect(followSelection('db', before, ['web', 'db', 'nas', 'new'], 'web')).toBe('db');
    expect(followSelection(null, before, ['web'], 'web')).toBeNull();
  });

  it('follows a rename', () => {
    expect(followSelection('db', before, ['web', 'db-01', 'nas'], 'web')).toBe('db-01');
  });

  it('a deleted host falls back to the active tab\'s host, or none', () => {
    expect(followSelection('db', before, ['web', 'nas'], 'nas')).toBe('nas');
    expect(followSelection('db', before, ['web', 'nas'], '')).toBeNull();
    // The active tab's host gone too.
    expect(followSelection('db', before, ['web'], 'nas')).toBeNull();
  });

  it('several changes at once are no rename', () => {
    expect(followSelection('db', before, ['web', 'x', 'y'], '')).toBeNull();
  });
});
