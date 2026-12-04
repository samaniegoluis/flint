import { describe, expect, it } from 'vitest';
import type { HostView } from '../api/types';
import { initialMode } from './loginMode';

describe("the host editor's login tab", () => {
  it('opens on Password for a new host, on the host\'s own way in otherwise', () => {
    expect(initialMode()).toBe('password');
    const h = { credential: '', key: '', has_password: false } as unknown as HostView;
    expect(initialMode({ ...h, credential: 'ops' })).toBe('credential');
    expect(initialMode({ ...h, key: 'deploy' })).toBe('key');
    expect(initialMode({ ...h, has_password: true })).toBe('password');
    expect(initialMode(h)).toBe('agent');
  });
});
