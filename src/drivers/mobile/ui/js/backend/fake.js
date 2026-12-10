// The fake backend: contract.js implemented over canned data held in memory, so the
// page can be clicked through in a browser with no core behind it. Every value is
// invented. Spec 2 does not replace this file: rpc.js stands beside it and the fake
// stays for the browser (screenshots, the scripted flow).
//
// The rules below (who may get which duration, a grant opened by an allow, a request
// denied at 0:00) are the core's; the core enforces them. The fake only mimics them,
// as little as the flow needs.
//
// Scenarios (?scenario=, read by createFake's caller):
//   flow (default)  the approval flow: a request on the Mac and a root one on forge
//   home            milestone 2's data, for the B2.1 and B2.2 screenshots
//   pair            nothing paired yet (B1.0): the pairing screens
//   paired          the Mac alone, paired (B1.3): the second pairing
//   quiet           every Flint closed (B8.1, milestone 106)
//   expiring        the flow's Mac request, 2 s from its end (B4.3)
//   scopes          grants that are not one host's commands: reads of the whole vault,
//                   a group (milestone 106's fix of "any command on ,"), reads beside
//                   one host's commands; a running line and a stopped grant's line in home's tail
//
// Pairing: links made by fakeLink() pair with the fake's computers; the computer's side
// is `globalThis.flintFakeDesk` (confirm, reject, timeout, unpair), for dev.js and flow.mjs.

import { commandText, duration } from './contract.js';

const MIN = 60_000;

function scenario(name, t0) {
  const machines = [
    { id: 'mac', name: 'MacBook Pro', os: 'macOS', kind: 'laptop', colour: 'mac', state: 'wait', device: 'dev-mac' },
    { id: 'forge', name: 'forge', os: 'Fedora 41', kind: 'server', colour: 'forge', state: 'work', device: 'dev-forge' },
    { id: 'win', name: 'win11-vm', os: 'Windows 11', kind: 'window', colour: 'win', state: 'lock', lockWaitSince: t0 - (8 * MIN + 40_000), device: 'dev-win' },
    { id: 'tp', name: 'thinkpad', os: 'Ubuntu 24.04', kind: 'laptop', colour: 'tp', state: 'off', lastSeen: t0 - 3 * 24 * 60 * MIN, device: 'dev-tp' },
  ];
  const requests = [{
    id: 'req-1', machine: 'mac', caller: 'Claude Code', argv: ['git', 'pull', '--ff-only'],
    host: 'prod-api-01', jump: 'bastion', user: 'luis', root: false,
    askedAt: t0 - 48_000, expiresAt: t0 + 252_000,
  }];
  const detail = {
    mac: {
      grants: [
        { id: 'g-1', caller: 'Codex', hosts: ['CodeBox'], root: false, duration: '1h', startedAt: t0 - 8 * MIN, endsAt: t0 + 52 * MIN, approved: { by: 'desk', at: t0 - 8 * MIN }, ran: 3 },
      ],
      recent: [
        { at: t0 - 20 * MIN, ok: true, command: 'docker compose ps', host: 'CodeBox' },
        { at: t0 - 60 * MIN, ok: true, command: 'journalctl -u api -n 50', host: 'prod-api-01' },
      ],
    },
    forge: {
      grants: [
        { id: 'g-2', caller: 'Claude Code', hosts: ['db1', 'nas'], root: false, duration: 'lock', untilLocked: true, startedAt: t0 - 84 * MIN, approved: { by: 'phone', device: 'dev-forge', at: t0 - 84 * MIN }, ran: 14 },
        { id: 'g-3', caller: 'Claude Code', hosts: ['db1'], root: true, duration: '5m', startedAt: t0 - 50_000, endsAt: t0 + 250_000, approved: { by: 'phone', device: 'dev-forge', at: t0 - 50_000 }, ran: 1 },
      ],
      recent: [
        { at: t0 - 1 * MIN, ok: true, command: 'pg_dump -Fc app', host: 'db1', fresh: true },
        { at: t0 - 2 * MIN, ok: true, command: 'du -sh /backups', host: 'nas' },
        { at: t0 - 4 * MIN, ok: false, exit: 1, command: 'sudo -- systemctl restart nginx', host: 'db1' },
      ],
    },
    win: {
      grants: [],
      recent: [{ at: t0 - 35 * MIN, ok: true, command: 'Get-Service sshd', host: 'win11-vm' }],
    },
    tp: { grants: [], recent: [] },
  };

  if (name === 'quiet') {
    const ago = [12 * MIN, 2 * 60 * MIN, 0, 3 * 24 * 60 * MIN];
    const yesterday = new Date(t0 - 24 * 60 * MIN);
    yesterday.setHours(18, 20, 0, 0);
    ago[2] = t0 - yesterday.getTime();
    return {
      machines: machines.map((m, i) => ({ ...m, state: 'off', lastSeen: t0 - ago[i], lockWaitSince: undefined })),
      requests: [],
      detail: { mac: { grants: [], recent: [] }, forge: { grants: [], recent: [] }, win: { grants: [], recent: [] }, tp: { grants: [], recent: [] } },
    };
  }
  if (name === 'scopes') {
    detail.mac.grants = [
      { id: 'g-r', caller: 'Claude Code', hosts: [], all: true, actions: ['read'], root: false, duration: '1h', startedAt: t0 - 5 * MIN, endsAt: t0 + 55 * MIN, approved: { by: 'desk', at: t0 - 5 * MIN }, ran: 2 },
      { id: 'g-g', caller: 'Codex', hosts: [], groups: ['ops/db'], actions: ['read', 'exec'], root: false, duration: 'lock', untilLocked: true, startedAt: t0 - 30 * MIN, approved: { by: 'desk', at: t0 - 30 * MIN }, ran: 9 },
      { id: 'g-h', caller: 'Claude Code', hosts: ['zorinos'], actions: ['read', 'exec'], root: false, duration: '1h', startedAt: t0 - 2 * MIN, endsAt: t0 + 58 * MIN, approved: { by: 'desk', at: t0 - 2 * MIN }, ran: 1 },
    ];
    detail.mac.recent = [{ at: t0 - 20_000, ok: false, running: true, command: 'flint exec zorinos -- uptime', host: 'zorinos', outcome: 'allowed' }, { at: t0 - 3 * MIN, ok: false, event: 'grant_stopped', command: '', host: 'CodeBox', outcome: 'stopped' }, ...detail.mac.recent];
    return { machines: [{ ...machines[0], state: 'idle' }], requests: [], detail: { mac: detail.mac } };
  }
  if (name === 'flow' || name === 'expiring') {
    // forge asks for root after the Mac's request (root waits 3 minutes, not 5); its
    // root grant would already cover it, so it is not there.
    requests.push({
      id: 'req-2', machine: 'forge', caller: 'Claude Code', argv: ['systemctl', 'restart', 'nginx'],
      host: 'db1', jump: 'bastion', user: 'luis', root: true,
      askedAt: t0 - 30_000, expiresAt: t0 + 150_000,
    });
    machines[1].state = 'wait';
    detail.forge.grants = detail.forge.grants.filter((g) => !g.root);
    if (name === 'expiring') requests[0].expiresAt = t0 + 2000;
  } else if (name === 'pair' || name === 'paired') {
    const mac = { ...machines[0], os: 'macOS 15', state: 'idle' };
    return { machines: name === 'paired' ? [mac] : [], requests: [], detail: name === 'paired' ? { mac: { grants: [], recent: [] } } : {} };
  } else if (name !== 'home') {
    throw new Error(`fake backend: unknown scenario ${name}`);
  }
  return { machines, requests, detail };
}

// The computers a fake link pairs with: their hello and the code both ends show.
const COMPUTERS = {
  mac: { name: 'MacBook Pro', os: 'macOS 15', kind: 'laptop', code: '4821 7730 9152' },
  forge: { name: 'forge', os: 'Fedora 41', kind: 'server', code: '0396 5518 2207' },
};
const PAIR_TTL = 10 * MIN;
const b64url = (s) => btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const unb64url = (s) => atob(s.replaceAll('-', '+').replaceAll('_', '/'));

/**
 * A pairing link as the desktop's Copy gives it, with invented keys, for the fake:
 *   ok, forge      the Mac's, forge's            expired   ran out
 *   notflint       not a link                    newer     flint-pair:2:
 *   https          an http:// server             unreach   a server that does not answer
 *   used           another phone offered first   busy      the server's caps
 */
export function fakeLink(kind = 'ok', now = Date.now()) {
  if (kind === 'notflint') return 'https://sync.example.com/pair?code=4821';
  const host = { https: 'http://sync.example.com', unreach: 'https://down.example.com', busy: 'https://busy.example.com' }[kind] ?? 'https://sync.example.com';
  const payload = {
    u: host, m: kind === 'forge' ? 'forge' : 'mac', p: kind === 'used' ? 'p-used' : `p-${kind}-${now}`,
    s: 'c2VjcmV0LWludmVudGVkLWZvci10aGUtZmFrZQ', k: 'a2V5LWludmVudGVkLWZvci10aGUtZmFrZQ',
    e: kind === 'expired' ? now - MIN : now + PAIR_TTL,
  };
  return `flint-pair:${kind === 'newer' ? 2 : 1}:${b64url(JSON.stringify(payload))}`;
}

export function createFake(name = 'flow', { ranDelay = 600 } = {}) {
  const t0 = Date.now();
  const db = scenario(name, t0);
  const listeners = new Set();
  let seq = 0;

  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  const copy = (v) => structuredClone(v);
  const emit = (ev) => listeners.forEach((fn) => fn(copy(ev)));
  const now = () => Date.now();

  const line = (r) => (r.root ? 'sudo -- ' : '') + commandText(r.argv, r.kind);

  const machineOf = (id) => db.machines.find((x) => x.id === id);

  function settle(machineId) {
    const m = db.machines.find((x) => x.id === machineId);
    const waiting = db.requests.some((r) => r.machine === machineId);
    if (m.state === 'wait' && !waiting) m.state = 'work';
  }

  function addLine(machineId, line) {
    const recent = db.detail[machineId].recent;
    recent.forEach((l) => { l.fresh = false; });
    recent.unshift({ ...line, fresh: true });
  }

  // At 0:00 Flint denies the request on the computer and tells the agent.
  setInterval(() => {
    const t = now();
    const gone = db.requests.filter((r) => r.expiresAt <= t);
    if (!gone.length) return;
    db.requests = db.requests.filter((r) => r.expiresAt > t);
    for (const r of gone) {
      addLine(r.machine, { at: r.expiresAt, ok: false, denied: true, outcome: 'expired', command: line(r), host: r.host, requestId: r.id });
      settle(r.machine);
    }
    emit({ type: 'changed' });
  }, 500);

  // Pairing (contract.js's PairStart, PairPoll, Pairing). The core's checks, mimicked.
  const pairings = new Map();
  const taken = () => db.machines.map((m) => m.colour);
  function readLink(text) {
    const m = /^flint-pair:(\d+):([\w-]+)$/.exec(text.trim());
    if (!m) throw new Error('not_a_link');
    if (m[1] !== '1') throw new Error('newer');
    let p;
    try { p = JSON.parse(unb64url(m[2])); } catch { throw new Error('not_a_link'); }
    if (!p.u || !p.m || !p.p || !p.e || !(p.m in COMPUTERS)) throw new Error('not_a_link');
    if (!p.u.startsWith('https://')) throw new Error('insecure');
    if (now() >= p.e) throw new Error('expired');
    return p;
  }
  const desk = {
    // The person on the computer: the codes match, they don't, or nobody answers.
    confirm() { for (const p of pairings.values()) if (p.state === 'pending') p.desk = 'active'; },
    reject() { for (const p of pairings.values()) if (p.state === 'pending') p.desk = 'ended'; },
    timeout() { for (const p of pairings.values()) if (p.state === 'pending') { p.expires = now() - 1; p.desk = 'ended'; } },
    // Settings → Phone → Unpair on the computer: the phone forgets the pairing (§2.3).
    unpair(machine) {
      for (const [id, p] of pairings) if (p.machine === machine) pairings.delete(id);
      db.machines = db.machines.filter((m) => m.id !== machine);
      db.requests = db.requests.filter((r) => r.machine !== machine);
      delete db.detail[machine];
      emit({ type: 'changed' });
    },
  };
  globalThis.flintFakeDesk = desk;

  return {
    async pairBegin(link) {
      await delay(0);
      const p = readLink(link);
      const host = new URL(p.u).host;
      if (host.startsWith('down.')) throw new Error(`unreachable ${host}`);
      if (host.startsWith('busy.')) throw new Error(`busy ${host}`);
      if (p.p === 'p-used' || pairings.has(p.p)) throw new Error('used');
      // A computer paired again keeps its colour (B1.2r, milestone 105).
      const again = db.machines.find((m) => m.id === p.m);
      const free = again?.colour ?? ['mac', 'forge', 'win', 'tp'].find((c) => !taken().includes(c)) ?? 'mac';
      const rec = { pairing: p.p, machine: p.m, state: 'pending', colour: free, host, code: COMPUTERS[p.m].code, expires: p.e, paired_at: 0, name: '', os: '', desk: 'pending' };
      pairings.set(p.p, rec);
      return copy({ pairing: rec.pairing, code: rec.code, host, colour: rec.colour, expires: rec.expires });
    },

    async pairPoll(id) {
      await delay(0);
      const p = pairings.get(id);
      if (!p) return 'ended';
      if (p.state === 'active') return 'active';
      if (p.desk === 'ended' || now() >= p.expires) {
        pairings.delete(id);
        return 'ended';
      }
      if (p.desk !== 'active') return 'pending';
      const c = COMPUTERS[p.machine];
      Object.assign(p, { state: 'active', code: '', paired_at: now(), name: c.name, os: c.os });
      // The older pairing of the same computer goes; the new one keeps its place.
      for (const [id2, o] of pairings) if (o.machine === p.machine && id2 !== id) pairings.delete(id2);
      const at = db.machines.findIndex((m) => m.id === p.machine);
      const row = { id: p.machine, name: c.name, os: c.os, kind: c.kind, colour: p.colour, state: 'idle', device: `dev-${p.machine}-${seq++}` };
      if (at >= 0) db.machines[at] = row; else db.machines.push(row);
      db.detail[p.machine] = { grants: [], recent: [] };
      emit({ type: 'changed' });
      return 'active';
    },

    async pairCancel(id) {
      await delay(0);
      if (pairings.get(id)?.state === 'pending') pairings.delete(id);
    },

    async pairColour(id, colour) {
      await delay(0);
      const p = pairings.get(id);
      if (!p) throw new Error('not_found');
      p.colour = colour;
      const m = db.machines.find((x) => x.id === p.machine);
      if (m) m.colour = colour;
    },

    async pairings() {
      await delay(0);
      return copy([...pairings.values()].map(({ desk: _desk, ...p }) => p));
    },

    async machines() {
      await delay(0);
      return copy(db.machines);
    },

    async machine(id) {
      await delay(0);
      const d = db.detail[id];
      if (!d) throw new Error(`unknown machine ${id}`);
      return copy({ pending: db.requests.filter((r) => r.machine === id), ...d });
    },

    async pending() {
      await delay(0);
      return copy([...db.requests].sort((a, b) => a.askedAt - b.askedAt));
    },

    async request(id) {
      await delay(0);
      return copy(db.requests.find((r) => r.id === id) ?? null);
    },

    async answer(id, a) {
      await delay(0);
      const r = db.requests.find((x) => x.id === id);
      if (!r) throw new Error('closed');  // contract.js's codes, as rpc.js rejects
      let grant = null;
      if (a.allow) {
        const d = duration(r.root, a.duration);
        if (!d) throw new Error('bad_duration');
        if (d.ms !== 0) {
          const t = now();
          grant = d.ms == null
            ? { id: `g-${++seq}`, caller: r.caller, hosts: [r.host], root: r.root, duration: d.id, untilLocked: true, startedAt: t, approved: { by: 'phone', device: machineOf(r.machine).device, at: t }, ran: 0 }
            : { id: `g-${++seq}`, caller: r.caller, hosts: [r.host], root: r.root, duration: d.id, startedAt: t, endsAt: t + d.ms, approved: { by: 'phone', device: machineOf(r.machine).device, at: t }, ran: 0 };
          db.detail[r.machine].grants.unshift(grant);
        }
      }
      db.requests = db.requests.filter((x) => x.id !== id);
      settle(r.machine);

      if (a.allow) {
        // The command runs on the computer; its first line arrives a moment later.
        setTimeout(() => {
          const l = { at: now(), ok: true, exit: 0, command: line(r), host: r.host, requestId: r.id };
          addLine(r.machine, l);
          emit({ type: 'ran', machine: r.machine, requestId: r.id, line: { ...l, fresh: true } });
        }, ranDelay);
      } else {
        addLine(r.machine, { at: now(), ok: false, denied: true, outcome: 'denied', command: line(r), host: r.host, requestId: r.id });
      }
      emit({ type: 'changed' });
      return copy({ request: r, grant });
    },

    // B6.2 (milestone 105): the computer ends the grant and logs its line; a machine that
    // is off cannot be reached (contract.js's `unreachable`).
    async stop(machine, grantId) {
      await delay(0);
      const m = machineOf(machine);
      if (!m || m.state === 'off') throw new Error('unreachable');
      const d = db.detail[machine];
      const g = d.grants.find((x) => x.id === grantId);
      if (!g) return;
      d.grants = d.grants.filter((x) => x.id !== grantId);
      addLine(machine, { at: now(), ok: false, event: 'grant_stopped', command: '', host: g.hosts.join(', '), outcome: 'stopped' });
      emit({ type: 'changed' });
    },

    onEvent(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    now,

    // The browser has no core: no version line, nobody to tell.
    async version() { return null; },
    async language() { return null; },
    async ready() {},
  };
}
