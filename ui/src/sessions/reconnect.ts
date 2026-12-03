// Milestone 92 (design 11c): a terminal pane whose session was lost retries on its own.
// Only a lost session retries: one that had come up and then ended with a network
// failure or a timeout. A close, an exit from the shell, a failed sign-in or a changed
// host key never does. Each try waits longer than the last, the countdown is held while
// Flint is locked or a prompt is open, and after the last try the pane offers Reconnect
// as before. The tries themselves ask nothing (the core's unattended session_open).

/** The wait before each try, in ms: one per try, so its length is the number of tries. */
export const RETRY_DELAYS_MS = [5_000, 10_000, 20_000, 40_000, 60_000];
export const RETRY_ATTEMPTS = RETRY_DELAYS_MS.length;

/** The core error codes of a lost connection (domain/errors.cf: ERR_NETWORK, ERR_TIMEOUT). */
const LOST_CODES = new Set(['network', 'timeout']);

/** A pane's pending or running automatic reconnect. */
export interface Retry {
  /** The try that is waiting or running, 1 to RETRY_ATTEMPTS. */
  attempt: number;
  /** When it fires (ms, Date.now's clock); 0 while it runs. */
  at: number;
  /** The countdown reached zero while Flint was locked or a prompt was open: it fires once neither is. */
  held: boolean;
  /** When the session was lost (ms), for the card's time. */
  lostAt: number;
  /** Why it was lost (the core's end of the session that was up); a try's own failure is the pane's `end`. */
  lost: { code: string; message: string; id?: string; params?: string[] };
}

/** What a session's end needs to tell whether it retries. */
export interface EndFacts {
  kind: 'ssh' | 'rdp';
  /** The setting (Settings → Terminal → Reconnect on its own). */
  enabled: boolean;
  /** The session that ended had come up (its shell was open). */
  wasReady: boolean;
  /** The session that ended was itself an automatic try. */
  automatic: boolean;
  /** The core's error code; '' for a shell that exited. */
  code: string;
}

/** Whether this end is a lost connection at all (a network failure or a timeout). */
export function isLost(code: string): boolean {
  return LOST_CODES.has(code);
}

/**
 * Whether the end of a session starts (or, for a try, continues) the retries. An SSH
 * pane only, with the setting on, and a lost connection: either a session that was up,
 * or a try that could not reach the host yet.
 */
export function retries(f: EndFacts): boolean {
  if (f.kind !== 'ssh' || !f.enabled || !isLost(f.code)) return false;
  return f.wasReady || f.automatic;
}

/** The first try after a loss at `now`. */
export function firstRetry(now: number, lost: Retry['lost']): Retry {
  return { attempt: 1, at: now + RETRY_DELAYS_MS[0], held: false, lostAt: now, lost };
}

/** The try after `r` failed at `now`, or null when it was the last: the retries stop. */
export function nextRetry(r: Retry, now: number): Retry | null {
  if (r.attempt >= RETRY_ATTEMPTS) return null;
  return { ...r, attempt: r.attempt + 1, at: now + RETRY_DELAYS_MS[r.attempt], held: false };
}

/** Whole seconds left before `r` fires, never below 0 (the card's "in 12 s"). */
export function secondsLeft(r: Retry, now: number): number {
  return Math.max(0, Math.ceil((r.at - now) / 1000));
}
