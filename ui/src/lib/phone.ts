// Settings → Phone (mobile milestone 15, designs 29*): the page's side of pairing an
// iPhone. Pure helpers, tested in phone.test.ts; the core does the pairing itself
// (src/application/mobile_pair.cf) and never sends the pairing secret but inside the link.

/** What `phone_pair_*` say a pairing is at (29b). `unreachable` is the page's 29b4d. */
export type PairState = 'waiting' | 'answered' | 'paired' | 'expired' | 'refused' | 'mismatch' | 'cancelled' | 'unreachable' | '';

/** The row of the phone just paired (29b3): by its device id, never by name (every
 *  iPhone is "iPhone"); none until Settings → Phone's list holds it. */
export function pairedPhone<T extends { device: string }>(phones: T[], device: string): T | undefined {
  if (!device) return undefined;
  return phones.find((p) => p.device === device);
}

/** `m:ss` left until `expires` (ms), never below 0:00. */
export function expiresIn(expires: number, now: number): string {
  const s = Math.max(0, Math.ceil((expires - now) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The link as 29b1 shows it, the rest in its title: `flint-pair:1:eyJ1Ijoi…`. */
export function linkShort(link: string, keep = 34): string {
  return link.length <= keep ? link : link.slice(0, keep) + '…';
}

/** The code's three groups (`4821 7730 9152`). */
export function codeGroups(code: string): string[] {
  return code.split(' ').filter(Boolean);
}

/** Whether a pairing ended in one of 29b4's failures. */
export function pairFailed(state: PairState): boolean {
  return state === 'expired' || state === 'refused' || state === 'mismatch' || state === 'unreachable';
}
