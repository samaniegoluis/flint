import { describe, expect, it } from 'vitest';
import type { KnownHostView } from '../api/types';
import { filterKnownHosts } from './knownHosts';

const kh = (addr: string, host: string, key_type: string, fingerprint: string): KnownHostView => ({ addr, host, key_type, fingerprint, added_at: '' });
const list = [
  kh('web-01.example.org', 'web-01', 'ssh-ed25519', 'SHA256:AbCdEf123'),
  kh('[10.0.0.5]:2222', 'db', 'ecdsa-sha2-nistp256', 'SHA256:zzz'),
  kh('rdp://win11.lan:3389', 'win', 'x509', '4f:a2:0b:99'),
  kh('[win11.lan]:3389', '', 'ssh-rsa', 'SHA256:other'),
];
const addrs = (q: string) => filterKnownHosts(list, q).map((k) => k.addr);

describe('the Known hosts filter', () => {
  it('shows everything when empty or blank', () => {
    expect(addrs('')).toHaveLength(4);
    expect(addrs('   ')).toHaveLength(4);
  });
  it('matches an address, whole or in part, without case', () => {
    expect(addrs('rdp://win11.lan:3389')).toEqual(['rdp://win11.lan:3389']);
    expect(addrs('WIN11')).toEqual(['rdp://win11.lan:3389', '[win11.lan]:3389']);
    expect(addrs('[10.0.0.5]:2222')).toEqual(['[10.0.0.5]:2222']);
  });
  it('matches the host and the key type', () => {
    expect(addrs('db')).toEqual(['[10.0.0.5]:2222']);
    expect(addrs('x509')).toEqual(['rdp://win11.lan:3389']);
  });
  it('matches a fingerprint as stored or as the cards group it', () => {
    expect(addrs('abcdef')).toEqual(['web-01.example.org']);
    expect(addrs('4F A2 0B')).toEqual(['rdp://win11.lan:3389']);
    expect(addrs('4f:a2')).toEqual(['rdp://win11.lan:3389']);
  });
  it('finds nothing for a word in no row', () => {
    expect(addrs('nowhere')).toEqual([]);
  });
});
