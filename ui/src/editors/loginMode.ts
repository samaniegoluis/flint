import type { HostView } from '../api/types';

export type Mode = 'credential' | 'key' | 'password' | 'agent';

// The SSH host editor's login tab: a host's own way in, and Password for a new host
// (milestone 95: the Credential tab with none chosen read as a credential host, and a
// password is the common case; the RDP editor already opens on it).
export function initialMode(h?: HostView): Mode {
  if (!h) return 'password';
  if (h.credential) return 'credential';
  if (h.key) return 'key';
  if (h.has_password) return 'password';
  return 'agent';
}
