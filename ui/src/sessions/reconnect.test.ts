import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Milestone 92 (design 11c): the retry schedule, and the store driving it from the
// core's session events.

type Handler = (ev: unknown) => void;
const handlers = new Map<string, Handler>();
const opens: { session: string; unattended: boolean }[] = [];
const closed: string[] = [];
vi.mock('../api/backend', () => ({
  on: (name: string, fn: Handler) => { handlers.set(name, fn); return () => {}; },
  api: {
    sessionOpen: (session: string, _alias: string, _c: number, _r: number, _nc = false, _fo = false, unattended = false) => { opens.push({ session, unattended }); return Promise.resolve(); },
    sessionClose: (session: string) => { closed.push(session); return Promise.resolve(); },
    sessionInput: () => Promise.resolve(),
    sessionResize: () => Promise.resolve(),
    sessionAnswer: () => Promise.resolve(),
  },
}));

const { firstRetry, nextRetry, retries, secondsLeft, RETRY_ATTEMPTS, RETRY_DELAYS_MS } = await import('./reconnect');
const { sessions, statusLabel } = await import('./store');

describe('the retry schedule', () => {
  it('waits longer before each try, five tries, then stops', () => {
    expect(RETRY_DELAYS_MS).toEqual([5000, 10000, 20000, 40000, 60000]);
    const lost = { code: 'network', message: 'the connection was lost' };
    let r = firstRetry(1000, lost);
    expect(r).toEqual({ attempt: 1, at: 6000, held: false, lostAt: 1000, lost });
    const waits = [r.at - 1000];
    for (let now = r.at; ; now = r.at) {
      const n = nextRetry(r, now);
      if (!n) break;
      waits.push(n.at - now);
      expect(n.lostAt).toBe(1000);
      expect(n.lost).toBe(lost);
      r = n;
    }
    expect(waits).toEqual(RETRY_DELAYS_MS);
    expect(r.attempt).toBe(RETRY_ATTEMPTS);
    expect(nextRetry(r, r.at)).toBeNull();
  });

  it('counts whole seconds down to zero', () => {
    const r = firstRetry(0, { code: 'network', message: '' });
    expect(secondsLeft(r, 0)).toBe(5);
    expect(secondsLeft(r, 4001)).toBe(1);
    expect(secondsLeft(r, 5000)).toBe(0);
    expect(secondsLeft(r, 9000)).toBe(0);
  });

  it('retries only a lost SSH session that was up, or a try that could not reach the host', () => {
    const base = { kind: 'ssh' as const, enabled: true, wasReady: true, automatic: false, code: 'network' };
    expect(retries(base)).toBe(true);
    expect(retries({ ...base, code: 'timeout' })).toBe(true);
    // A try that could not reach the host yet goes on.
    expect(retries({ ...base, wasReady: false, automatic: true })).toBe(true);
    // Never: a shell that exited, a failed sign-in, a changed host key, anything else.
    for (const code of ['', 'auth', 'host_key', 'locked', 'not_found', 'internal']) expect(retries({ ...base, code })).toBe(false);
    // Never a first connect that failed, an RDP tab, or with the setting off.
    expect(retries({ ...base, wasReady: false })).toBe(false);
    expect(retries({ ...base, kind: 'rdp' })).toBe(false);
    expect(retries({ ...base, enabled: false })).toBe(false);
  });
});

describe('a pane that lost its session', () => {
  const state = (session: string, st: string, code = '', message = '') => handlers.get('session:state')!({ session, state: st, code, message, exit_code: code ? -1 : 0 });
  const prompt = (session: string) => handlers.get('session:prompt')!({ session, prompt: 'password-1', kind: 'password', user: 'u', alias: 'web', host_key: null });
  const lastOpen = () => opens[opens.length - 1];
  // Opens `web` and brings its first session up.
  const up = () => {
    const p = sessions.open('web');
    state(lastOpen().session, 'ready');
    return p;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
    sessions.start();
    sessions.closeAll();
    sessions.setHeld(false);
    sessions.setAutoReconnect(true);
    opens.length = 0;
    closed.length = 0;
  });
  afterEach(() => vi.useRealTimers());

  it('counts down, tries unattended, and goes on until a try comes back', () => {
    const p = up();
    state(lastOpen().session, 'ended', 'network', 'the connection was lost');
    expect(sessions.pane(p)).toMatchObject({ status: 'ended', retry: { attempt: 1, at: 1_005_000, held: false, lostAt: 1_000_000 } });
    expect(statusLabel(sessions.pane(p)!).meta).toBe('reconnecting');
    vi.advanceTimersByTime(4999);
    expect(opens).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(opens).toHaveLength(2);
    expect(lastOpen().unattended).toBe(true);
    expect(sessions.pane(p)).toMatchObject({ status: 'connecting', automatic: true, retry: { attempt: 1 } });
    // The host is still down: the second try waits 10 s, and the card keeps why the
    // session was lost beside the try's own failure (the pane's end).
    state(lastOpen().session, 'ended', 'network', 'connect to web:22 failed');
    expect(sessions.pane(p)!.retry).toMatchObject({ attempt: 2, at: 1_015_000, lostAt: 1_000_000, lost: { message: 'the connection was lost' } });
    expect(sessions.pane(p)!.end).toMatchObject({ message: 'connect to web:22 failed' });
    vi.advanceTimersByTime(10_000);
    expect(opens).toHaveLength(3);
    state(lastOpen().session, 'ready');
    expect(sessions.pane(p)).toMatchObject({ status: 'ready', retry: null, automatic: false, wasReady: true });
    // Lost again later: a fresh round of five.
    state(lastOpen().session, 'ended', 'network');
    expect(sessions.pane(p)!.retry).toMatchObject({ attempt: 1 });
  });

  it('stops after the last try and says how many it made', () => {
    const p = up();
    state(lastOpen().session, 'ended', 'network');
    for (let i = 0; i < RETRY_ATTEMPTS; i++) {
      vi.advanceTimersByTime(RETRY_DELAYS_MS[i]);
      state(lastOpen().session, 'ended', 'timeout');
    }
    expect(opens).toHaveLength(1 + RETRY_ATTEMPTS);
    expect(sessions.pane(p)).toMatchObject({ status: 'ended', retry: null, retriesSpent: RETRY_ATTEMPTS });
    vi.advanceTimersByTime(600_000);
    expect(opens).toHaveLength(1 + RETRY_ATTEMPTS);
    expect(statusLabel(sessions.pane(p)!).meta).toBe('disconnected');
  });

  it('never retries an exit, a failed sign-in, a changed key or a first connect that failed', () => {
    for (const code of ['', 'auth', 'host_key']) {
      const p = up();
      state(lastOpen().session, 'ended', code);
      expect(sessions.pane(p)!.retry).toBeNull();
    }
    const p = sessions.open('web');
    state(lastOpen().session, 'ended', 'network', 'connect to web:22 failed');
    expect(sessions.pane(p)!.retry).toBeNull();
    vi.advanceTimersByTime(600_000);
    expect(opens).toHaveLength(4);
  });

  it('a try that meets a changed host key or a refused sign-in stops the retries', () => {
    for (const code of ['host_key', 'auth']) {
      const p = up();
      state(lastOpen().session, 'ended', 'network');
      vi.advanceTimersByTime(5000);
      state(lastOpen().session, 'ended', code);
      expect(sessions.pane(p)).toMatchObject({ status: 'ended', retry: null, retriesSpent: 0, end: { code } });
      const before = opens.length;
      vi.advanceTimersByTime(600_000);
      expect(opens).toHaveLength(before);
    }
  });

  it('Stop retrying ends the countdown, and a try still connecting is hung up', () => {
    const p = up();
    state(lastOpen().session, 'ended', 'network');
    sessions.stopRetry(p);
    expect(sessions.pane(p)!.retry).toBeNull();
    vi.advanceTimersByTime(600_000);
    expect(opens).toHaveLength(1);
    // Reconnect by hand, lost again, the try starts, Stop while it connects.
    sessions.reconnect(p);
    state(lastOpen().session, 'ready');
    state(lastOpen().session, 'ended', 'network');
    vi.advanceTimersByTime(5000);
    const trying = lastOpen().session;
    sessions.stopRetry(p);
    expect(closed).toContain(trying);
    state(trying, 'ended', 'io', 'the session was closed');
    expect(sessions.pane(p)!.retry).toBeNull();
    vi.advanceTimersByTime(600_000);
    expect(opens).toHaveLength(3);
  });

  it('Reconnect now (and ⌘R) runs the try at once, attended, and the retries go on', () => {
    const p = up();
    state(lastOpen().session, 'ended', 'network');
    sessions.retryNow(p);
    expect(opens).toHaveLength(2);
    expect(lastOpen().unattended).toBe(false);
    state(lastOpen().session, 'ended', 'network');
    expect(sessions.pane(p)!.retry).toMatchObject({ attempt: 2 });
    sessions.reconnect(p);
    expect(opens).toHaveLength(3);
    state(lastOpen().session, 'ended', 'network');
    expect(sessions.pane(p)!.retry).toMatchObject({ attempt: 3 });
  });

  it('waits while Flint is locked or a prompt is open, then tries', () => {
    const p = up();
    state(lastOpen().session, 'ended', 'network');
    sessions.setHeld(true);
    vi.advanceTimersByTime(5000);
    expect(opens).toHaveLength(1);
    expect(sessions.pane(p)!.retry).toMatchObject({ held: true });
    sessions.setHeld(false);
    expect(opens).toHaveLength(2);
    // Another pane asking for a password holds this one's try.
    state(lastOpen().session, 'ended', 'network');
    const q = sessions.open('db');
    const qs = lastOpen().session;
    prompt(qs);
    vi.advanceTimersByTime(10_000);
    expect(opens).toHaveLength(3);
    expect(sessions.pane(p)!.retry).toMatchObject({ attempt: 2, held: true });
    sessions.answer(q, false, '');
    expect(opens).toHaveLength(4);
    expect(sessions.pane(p)).toMatchObject({ status: 'connecting', retry: { attempt: 2, held: false } });
  });

  it('turning the setting off stops every countdown and starts none', () => {
    const p = up();
    state(lastOpen().session, 'ended', 'network');
    sessions.setAutoReconnect(false);
    expect(sessions.pane(p)!.retry).toBeNull();
    sessions.reconnect(p);
    state(lastOpen().session, 'ready');
    state(lastOpen().session, 'ended', 'network');
    expect(sessions.pane(p)!.retry).toBeNull();
    vi.advanceTimersByTime(600_000);
    expect(opens).toHaveLength(2);
  });

  it('closing the pane or the vault ends its countdown', () => {
    const p = up();
    state(lastOpen().session, 'ended', 'network');
    sessions.close(p);
    const q = up();
    state(lastOpen().session, 'ended', 'network');
    sessions.closeAll();
    expect(sessions.pane(q)).toBeUndefined();
    vi.advanceTimersByTime(600_000);
    expect(opens).toHaveLength(2);
  });

  it('keeps the pane opened without its command that way', () => {
    const p = sessions.open('web', true);
    state(lastOpen().session, 'ready');
    state(lastOpen().session, 'ended', 'network');
    vi.advanceTimersByTime(5000);
    expect(sessions.pane(p)).toMatchObject({ noCommand: true, status: 'connecting' });
  });
});
