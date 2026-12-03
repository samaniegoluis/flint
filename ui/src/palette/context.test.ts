import { afterEach, describe, expect, it } from 'vitest';
import { contextTitle, recencyBonus } from './context';
import { setLanguage } from '../i18n';

const none = { group: '', pane: '', ssh: false };

describe('the palette in context (milestone 93, design 09)', () => {
  afterEach(() => setLanguage('en'));

  it('names the group, the focused pane and its terminal', () => {
    const ctx = { group: 'Production/api', pane: 'prod-api-02', ssh: true };
    expect(contextTitle('newHost', 'New host…', ctx)).toEqual({ title: 'New host in Production / api', contextual: true });
    expect(contextTitle('reconnect', 'Reconnect', ctx)).toEqual({ title: 'Reconnect prod-api-02', contextual: true });
    expect(contextTitle('viewFiles', 'Files view', ctx)).toEqual({ title: 'Open Files on prod-api-02', contextual: true });
    expect(contextTitle('settings', 'Settings', ctx)).toEqual({ title: 'Settings', contextual: false });
  });

  it('keeps the plain title with no context, and offers no Reconnect without a pane', () => {
    expect(contextTitle('newHost', 'New host…', none)).toEqual({ title: 'New host…', contextual: false });
    expect(contextTitle('viewFiles', 'Files view', none)).toEqual({ title: 'Files view', contextual: false });
    expect(contextTitle('reconnect', 'Reconnect', none)).toBeNull();
    // A remote desktop reconnects, but has no Files.
    expect(contextTitle('viewFiles', 'Files view', { group: '', pane: 'win', ssh: false })!.contextual).toBe(false);
    expect(contextTitle('reconnect', 'Reconnect', { group: '', pane: 'win', ssh: false })!.title).toBe('Reconnect win');
  });

  it('speaks Spanish', () => {
    setLanguage('es');
    const ctx = { group: 'Producción', pane: 'web', ssh: true };
    expect(contextTitle('newHost', 'Nuevo host…', ctx)!.title).toBe('Nuevo host en Producción');
    expect(contextTitle('reconnect', 'Reconectar', ctx)!.title).toBe('Reconectar web');
    expect(contextTitle('viewFiles', 'Vista Archivos', ctx)!.title).toBe('Abrir Archivos en web');
  });

  it('orders hosts by recency with nothing typed, and only breaks ties while typing', () => {
    const recent = ['db', 'web', 'nas'];
    expect(recencyBonus('db', recent, false)).toBeGreaterThan(recencyBonus('web', recent, false));
    expect(recencyBonus('api', recent, false)).toBe(0);
    expect(recencyBonus('db', recent, true)).toBeLessThan(1);
    expect(recencyBonus('db', recent, true)).toBeGreaterThan(recencyBonus('nas', recent, true));
  });
});
