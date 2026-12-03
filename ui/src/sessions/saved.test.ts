import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Milestone 94 (designs 10a, 10b): Save to vault's line, its toast, and the answer
// that carries the tick.

type Handler = (ev: unknown) => void;
const handlers = new Map<string, Handler>();
const opens: string[] = [];
const answers: { session: string; prompt: string; ok: boolean; value: string; save: boolean }[] = [];
vi.mock('../api/backend', () => ({
  on: (name: string, fn: Handler) => { handlers.set(name, fn); return () => {}; },
  api: {
    sessionOpen: (session: string) => { opens.push(session); return Promise.resolve(); },
    sessionClose: () => Promise.resolve(),
    sessionInput: () => Promise.resolve(),
    sessionResize: () => Promise.resolve(),
    sessionAnswer: (session: string, prompt: string, ok: boolean, value: string, save = false) => { answers.push({ session, prompt, ok, value, save }); return Promise.resolve(); },
  },
}));

const { saveHint, savedNotice } = await import('./saved');
const { sessions } = await import('./store');
const { setLanguage } = await import('../i18n');

describe('Save to vault', () => {
  afterEach(() => setLanguage('en'));

  it('says what a save will do, in both languages', () => {
    expect(saveHint('new_credential', 'luis-web')).toBe('Creates the credential “luis-web” and links it.');
    expect(saveHint('credential', 'ops')).toBe('Saves it as the password of the credential “ops”.');
    expect(saveHint('host', '')).toBe('Replaces the password saved on this host.');
    expect(saveHint('', '')).toBe('');
    expect(saveHint(undefined, '')).toBe('');
    setLanguage('es');
    expect(saveHint('new_credential', 'luis-web')).toBe('Crea la credencial «luis-web» y la enlaza.');
  });

  it('tells what was saved, or why not', () => {
    const base = { session: 's', alias: 'web', name: '', code: '', message: '' };
    expect(savedNotice({ ...base, what: 'passphrase', name: 'box' })).toEqual({ text: 'The passphrase of key box is saved in the vault', kind: 'ok' });
    expect(savedNotice({ ...base, what: 'new_credential', name: 'luis-web' }).text).toBe('Credential luis-web created and linked to web');
    expect(savedNotice({ ...base, what: 'host' }).text).toBe('The password of web is saved in the vault');
    expect(savedNotice({ ...base, what: 'credential', name: 'ops' }).text).toBe('The password is saved in the credential ops');
    const failed = savedNotice({ ...base, what: 'host', code: 'io', message: 'disk full' });
    expect(failed).toEqual({ text: 'Could not save to the vault for web: disk full', kind: 'error' });
    setLanguage('es');
    expect(savedNotice({ ...base, what: 'passphrase', name: 'box' }).text).toBe('La frase de contraseña de la clave box está guardada en la bóveda');
  });
});

describe('a prompt answered with Save to vault', () => {
  beforeEach(() => { sessions.start(); sessions.closeAll(); answers.length = 0; });

  const ask = (session: string, kind: string) => handlers.get('session:prompt')!({ session, prompt: `${kind}-1`, kind, user: 'u', alias: 'web', host_key: null,
    key: { alias: 'web', key: 'box', key_type: 'ssh-ed25519', fingerprint: 'SHA256:k', retry: false, can_save: true }, save_to: 'new_credential', save_name: 'u-web' });

  it('sends the tick with the typed value, and never on a cancel', () => {
    const p = sessions.open('web');
    const session = opens[opens.length - 1];
    ask(session, 'passphrase');
    expect(sessions.pane(p)).toMatchObject({ status: 'prompt', prompt: { kind: 'passphrase', key: { key: 'box' } } });
    sessions.answer(p, true, 'pp', true);
    expect(answers.at(-1)).toEqual({ session, prompt: 'passphrase-1', ok: true, value: 'pp', save: true });
    expect(sessions.pane(p)!.prompt).toBeNull();
    ask(session, 'password');
    sessions.answer(p, false, '', true);
    expect(answers.at(-1)).toMatchObject({ ok: false, save: false });
  });
});
