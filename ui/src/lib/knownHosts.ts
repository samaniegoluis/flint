// Settings → Known hosts' filter (milestone 103): what was typed, matched without case
// against the address, the host, the key type and the fingerprint. The fingerprint is
// matched with its separators ignored too, so the cards' grouped form ("4F A2 …") and
// the table's ("4f:a2:…" or "SHA256:…") find each other.
import type { KnownHostView } from '../api/types';

const compact = (s: string) => s.toLowerCase().replace(/[\s:]/g, '');

export function knownHostMatches(k: KnownHostView, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (k.addr.toLowerCase().includes(q) || k.host.toLowerCase().includes(q)) return true;
  if (`${k.key_type} ${k.fingerprint}`.toLowerCase().includes(q)) return true;
  const c = compact(q);
  return c.length > 0 && compact(k.fingerprint).includes(c);
}

export function filterKnownHosts(list: KnownHostView[], query: string): KnownHostView[] {
  return list.filter((k) => knownHostMatches(k, query));
}
