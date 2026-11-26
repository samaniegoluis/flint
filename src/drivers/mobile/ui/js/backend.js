// The page's only way to the core. Spec 1: a fake with canned data, shaped like the
// RPC bindings spec 2 will put behind the same names (async, plain JSON), so the
// views never change when it becomes real. Every value here is invented.

const MIN = 60_000;
const t0 = Date.now();

// Machine states, as the heartbeat will report them (mobile-approver.md):
// wait (an agent waits for you), work (agent working), idle, lock (vault locked),
// off (Flint not running; lastSeen says when it was).
const MACHINES = [
  { id: 'mac', name: 'MacBook Pro', os: 'macOS', kind: 'laptop', colour: 'mac', state: 'wait' },
  { id: 'forge', name: 'forge', os: 'Fedora 41', kind: 'server', colour: 'forge', state: 'work' },
  { id: 'win', name: 'win11-vm', os: 'Windows 11', kind: 'window', colour: 'win', state: 'lock' },
  { id: 'tp', name: 'thinkpad', os: 'Ubuntu 24.04', kind: 'laptop', colour: 'tp', state: 'off', lastSeen: t0 - 3 * 24 * 60 * MIN },
];

const DETAIL = {
  mac: {
    pending: [{
      id: 'req-1', caller: 'Claude Code', command: 'git pull --ff-only',
      host: 'prod-api-01', via: 'bastion', root: false,
      askedAt: t0 - 48_000, expiresAt: t0 + 252_000,
    }],
    grants: [
      { id: 'g-1', caller: 'Codex', hosts: ['CodeBox'], root: false, startedAt: t0 - 8 * MIN, endsAt: t0 + 52 * MIN },
    ],
    recent: [
      { at: t0 - 20 * MIN, ok: true, command: 'docker compose ps', host: 'CodeBox' },
      { at: t0 - 60 * MIN, ok: true, command: 'journalctl -u api -n 50', host: 'prod-api-01' },
    ],
  },
  forge: {
    pending: [],
    grants: [
      { id: 'g-2', caller: 'Claude Code', hosts: ['db1', 'nas'], root: false, untilLocked: true },
      { id: 'g-3', caller: 'Claude Code', hosts: ['db1'], root: true, startedAt: t0 - 50_000, endsAt: t0 + 250_000 },
    ],
    recent: [
      { at: t0 - 1 * MIN, ok: true, command: 'pg_dump -Fc app', host: 'db1', fresh: true },
      { at: t0 - 2 * MIN, ok: true, command: 'du -sh /backups', host: 'nas' },
      { at: t0 - 4 * MIN, ok: false, exit: 1, command: 'sudo -- systemctl restart nginx', host: 'db1' },
    ],
  },
  win: {
    pending: [],
    grants: [],
    recent: [
      { at: t0 - 35 * MIN, ok: true, command: 'Get-Service sshd', host: 'win11-vm' },
    ],
  },
  tp: { pending: [], grants: [], recent: [] },
};

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const copy = (v) => structuredClone(v);

export const backend = {
  /** The paired machines and their heartbeat state. */
  async machines() {
    await delay(0);
    return copy(MACHINES);
  },

  /** One machine's pending requests, active grants and last activity. */
  async machine(id) {
    await delay(0);
    const d = DETAIL[id];
    if (!d) throw new Error(`unknown machine ${id}`);
    return copy(d);
  },

  /** The phone's clock; the real one is checked against the server's. */
  now() {
    return Date.now();
  },
};
