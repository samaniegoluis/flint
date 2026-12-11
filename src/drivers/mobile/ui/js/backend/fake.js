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
//   settings        B8.2's machines: idle, working, locked and one closed 2 h ago (milestone 108)
//   scopes          grants that are not one host's commands: reads of the whole vault,
//                   a group (milestone 106's fix of "any command on ,"), reads beside
//                   one host's commands; a running line and a stopped grant's line in home's tail
//
// Pairing: links made by fakeLink() pair with the fake's computers; the computer's side
// is `globalThis.flintFakeDesk` (confirm, reject, timeout, unpair), for dev.js and flow.mjs.
//
// The log (milestone 107): each machine keeps a longer log than home's tail (logOf);
// log() answers a query from it as the core would, live() follows a grant or a request.
// `flintFakeDesk.mute(machine)` makes a machine leave queries unanswered (B5.6b),
// `hold(machine)` keeps them waiting (B5.4), `run(machine, grant, command)` runs a
// command under a grant (its line starts, then ends).

import { commandText, duration } from './contract.js';

const MIN = 60_000;
// B8.4's *Paired 12 Nov 2026* (milestone 108).
const PAIRED_AT = Date.UTC(2026, 10, 12, 12);

function scenario(name, t0) {
  const machines = [
    { id: 'mac', name: 'MacBook Pro', os: 'macOS', kind: 'laptop', colour: 'mac', state: 'wait', device: 'dev-mac', keyId: '3c7e1a90b2d4', flint: '0.45.0', pairedAt: PAIRED_AT, alerts: 'ntfy' },
    { id: 'forge', name: 'forge', os: 'Fedora 41', kind: 'server', colour: 'forge', state: 'work', device: 'dev-forge', keyId: '9f3a51c077e2', flint: '1.4.0', pairedAt: PAIRED_AT, alerts: 'ntfy' },
    { id: 'win', name: 'win11-vm', os: 'Windows 11', kind: 'window', colour: 'win', state: 'lock', lockWaitSince: t0 - (8 * MIN + 40_000), device: 'dev-win', flint: '0.45.0', pairedAt: PAIRED_AT, alerts: '' },
    { id: 'tp', name: 'thinkpad', os: 'Ubuntu 24.04', kind: 'laptop', colour: 'tp', state: 'off', lastSeen: t0 - 3 * 24 * 60 * MIN, device: 'dev-tp', flint: '0.45.0', pairedAt: PAIRED_AT, alerts: 'ntfy' },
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
  if (name === 'settings') {
    // B8.2 (milestone 108): one machine in each state, thinkpad gone 2 h ago.
    const st = { mac: 'idle', forge: 'work', win: 'lock', tp: 'off' };
    return {
      machines: machines.map((m) => ({ ...m, state: st[m.id], lastSeen: m.id === 'tp' ? t0 - 2 * 60 * MIN : undefined, lockWaitSince: undefined })),
      requests: [],
      detail,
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

// Each machine's log, newest first (B5.1 on the Mac, B5.1g's grant on forge, nothing on
// win11-vm today, B5.5). `ago` in minutes; every value is invented.
function logOf(name, t0) {
  let id = 900;
  const L = (ago, l) => ({ id: id--, at: t0 - ago * MIN, caller: 'Claude Code', host: 'prod-api-01', jump: '', root: false, outcome: 'allowed', ok: true, exit: 0, took: 1200, waited: 0, grant: '', grantDuration: '', device: '', event: '', ...l });
  const DAY = 24 * 60;
  const mac = [
    L(0.2, { command: 'git log -3 --oneline', jump: 'bastion' }),
    L(0.5, { command: 'git pull --ff-only', jump: 'bastion', device: 'dev-mac', requestId: 'req-old', grantDuration: '' }),
    L(1, { command: 'npm run migrate', caller: 'Codex', host: 'CodeBox', outcome: 'expired', ok: false, denied: true, waited: 5 * MIN, took: 0 }),
    L(8, { command: 'sudo -- systemctl restart nginx', host: 'db1', jump: 'bastion', root: true, ok: false, exit: 1, took: 2400, device: 'dev-mac', requestId: 'req-root' }),
    L(16, { command: 'sudo -- rm -rf /var/cache/app', host: 'db1', root: true, outcome: 'denied', ok: false, denied: true, took: 0 }),
    L(23, { command: '', caller: 'Codex', host: 'CodeBox', outcome: 'stopped', ok: false, event: 'grant_stopped', grant: 'g-old', grantDuration: '4h', device: 'dev-mac', took: 85 * MIN }),
    L(26, { command: 'docker compose ps', caller: 'Codex', host: 'CodeBox', grant: 'g-old', grantDuration: '4h', took: 800 }),
    L(28, { command: 'git status', caller: 'Codex', host: 'CodeBox', grant: 'g-1', grantDuration: '1h' }),
    L(49, { command: 'df -h /srv', caller: 'herdr', host: 'nas' }),
    L(66, { command: 'journalctl -u api -n 50' }),
    L(67, { command: 'uptime' }),
    L(DAY + 30, { command: 'make deploy', caller: 'ci-deploy', host: 'prod-api-01' }),
    L(DAY + 95, { command: 'pg_isready', host: 'db1', ok: false, exit: 2 }),
    L(3 * DAY, { command: 'ls -la /var/log', caller: 'Codex', host: 'CodeBox' }),
  ];
  const forge = [
    L(0.1, { command: 'vacuumdb --analyze app', host: 'db1', ok: false, running: true, grant: 'g-2', grantDuration: 'lock', device: 'dev-forge' }),
    L(1, { command: 'pg_dump -Fc app', host: 'db1', grant: 'g-2', grantDuration: 'lock', device: 'dev-forge' }),
    L(4, { command: 'du -sh /backups', host: 'nas', grant: 'g-2', grantDuration: 'lock', device: 'dev-forge' }),
    L(7, { command: 'ls -la /backups', host: 'nas', grant: 'g-2', grantDuration: 'lock', device: 'dev-forge' }),
    L(25, { command: "psql -c 'select count(*) from jobs'", host: 'db1', grant: 'g-2', grantDuration: 'lock', device: 'dev-forge' }),
    L(53, { command: 'df -h /srv', host: 'nas', grant: 'g-2', grantDuration: 'lock', device: 'dev-forge' }),
    L(79, { command: 'pg_isready', host: 'db1', ok: false, exit: 2, grant: 'g-2', grantDuration: 'lock', device: 'dev-forge' }),
    L(84, { command: 'systemctl status postgresql', host: 'db1', grant: 'g-2', grantDuration: 'lock', device: 'dev-forge' }),
  ];
  const win = [L(DAY + 35, { command: 'Get-Service sshd', host: 'win11-vm', caller: 'Codex' })];
  return name === 'quiet' ? {} : { mac, forge, win, tp: [] };
}

// What a fake line counts as for the query's outcomes (the core's rule, §4).
function outcomeIs(l, o) {
  if (l.event) return false;
  const outcome = l.outcome ?? (l.denied ? 'denied' : 'allowed');
  if (o === 'failed') return outcome === 'allowed' && !l.ok && !l.running;
  return outcome === o;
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
  db.log = logOf(name, t0);
  const listeners = new Set();
  let seq = 0;
  let lineId = 5000;
  // The live view open (milestone 107): { machine, id }; machines that leave a query
  // unanswered or waiting.
  let watching = null;
  const muted = new Set();
  const held = new Set();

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
    const full = { id: line.id ?? ++lineId, caller: 'Claude Code', jump: '', root: false, waited: 0, grant: '', grantDuration: '', device: '', event: '', ...line };
    const at = recent.findIndex((l) => l.id === full.id);
    if (at >= 0) recent[at] = { ...full, fresh: true };
    else recent.unshift({ ...full, fresh: true });
    // The longer log keeps it too, and a live view on its grant or request gets it.
    const log = (db.log[machineId] ??= []);
    const li = log.findIndex((l) => l.id === full.id);
    if (li >= 0) log[li] = full; else log.unshift(full);
    if (watching?.machine === machineId && (full.grant === watching.id || full.requestId === watching.id)) {
      emit({ type: 'line', machine: machineId, live: watching.id, line: full });
    }
    return full;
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

  // B8.5 (milestone 108): the language setting, the device's as ?lang= or the browser's.
  let langSetting = 'system';
  const systemLang = () => {
    const tag = new URLSearchParams(globalThis.location?.search ?? '').get('lang') ?? globalThis.navigator?.language ?? 'en';
    return String(tag).toLowerCase().startsWith('es') ? 'es' : 'en';
  };
  const languageNow = () => ({ setting: langSetting, language: langSetting === 'system' ? systemLang() : langSetting, system: systemLang() });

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
  // The log (milestone 107): a query answered from the machine's log as the core
  // would; a machine that is off is unreachable.
  async function logQuery(machine, q) {
    await delay(0);
    const m = machineOf(machine);
    if (!m || m.state === 'off') throw new Error('unreachable');
    if (held.has(machine)) return new Promise(() => {});
    if (muted.has(machine)) { await delay(300); throw new Error('no_answer'); }
    const all = (db.log[machine] ?? []).filter((l) => l.at >= (q.from || 0) && (!q.to || l.at < q.to));
    const hosts = [...new Set(all.map((l) => l.host).filter(Boolean))];
    const callers = [...new Set(all.map((l) => l.caller).filter(Boolean))];
    const kept = all.filter((l) => (!q.grant || l.grant === q.grant)
      && (!q.hosts?.length || q.hosts.some((h) => h.toLowerCase() === l.host.toLowerCase()))
      && (!q.callers?.length || q.callers.includes(l.caller))
      && (!q.outcomes?.length || q.outcomes.some((o) => outcomeIs(l, o))));
    const after = q.before ? kept.filter((l) => l.id < q.before) : kept;
    const limit = Math.min(q.limit || 50, 100);
    return copy({ lines: after.slice(0, limit), more: after.length > limit, total: kept.length, hosts, callers });
  }

  // The log's machine side (milestone 107).
  desk.mute = (machine) => { muted.add(machine); };
  desk.hold = (machine) => { held.add(machine); };
  desk.answer = (machine) => { muted.delete(machine); held.delete(machine); };
  desk.state = (machine, st) => { const m = machineOf(machine); if (m) { m.state = st; emit({ type: 'changed' }); } };
  desk.run = (machine, grant, command, host = 'db1') => {
    const g = db.detail[machine]?.grants.find((x) => x.id === grant);
    const l = addLine(machine, { at: now(), command, host, ok: false, running: true, caller: g?.caller ?? 'Claude Code', grant, grantDuration: g?.duration ?? '', device: g?.approved?.device ?? '' });
    emit({ type: 'changed' });
    return { end: (exit = 0) => { addLine(machine, { ...l, running: false, ok: exit === 0, exit, took: 900 }); emit({ type: 'changed' }); } };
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
      const row = { id: p.machine, name: c.name, os: c.os, kind: c.kind, colour: p.colour, state: 'idle', device: `dev-${p.machine}-${seq++}`, flint: '0.46.0', pairedAt: now(), alerts: '' };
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
      // The scenario's machines count as paired through the example server (B5.4 names it).
      const rows = [...pairings.values()].map(({ desk: _desk, ...p }) => p);
      for (const m of db.machines) {
        if (!rows.some((r) => r.machine === m.id)) rows.push({ pairing: `p-${m.id}`, machine: m.id, state: 'active', colour: m.colour, host: 'sync.example.com', code: '', expires: 0, paired_at: t0 - 30 * 24 * 60 * MIN, name: m.name, os: m.os });
      }
      return copy(rows);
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
            ? { id: `g-new-${++seq}`, caller: r.caller, hosts: [r.host], root: r.root, duration: d.id, untilLocked: true, startedAt: t, approved: { by: 'phone', device: machineOf(r.machine).device, at: t }, ran: 0 }
            : { id: `g-new-${++seq}`, caller: r.caller, hosts: [r.host], root: r.root, duration: d.id, startedAt: t, endsAt: t + d.ms, approved: { by: 'phone', device: machineOf(r.machine).device, at: t }, ran: 0 };
          db.detail[r.machine].grants.unshift(grant);
        }
      }
      db.requests = db.requests.filter((x) => x.id !== id);
      settle(r.machine);

      if (a.allow) {
        // The command runs on the computer; its first line arrives a moment later, and
        // its end a moment after (a live view replaces the one with the other).
        const dev = machineOf(r.machine).device;
        const base = { command: line(r), host: r.host, jump: r.jump ?? '', caller: r.caller, root: r.root, requestId: r.id, grant: grant?.id ?? '', grantDuration: grant ? a.duration : '', device: dev };
        setTimeout(() => {
          const l = addLine(r.machine, { ...base, at: now(), ok: false, running: true });
          setTimeout(() => {
            const done = addLine(r.machine, { ...l, ok: true, running: false, exit: 0, took: 400 });
            emit({ type: 'ran', machine: r.machine, requestId: r.id, line: { ...done, fresh: true } });
            emit({ type: 'changed' });
          }, Math.max(200, ranDelay / 2));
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
      addLine(machine, { at: now(), ok: false, event: 'grant_stopped', command: '', host: g.hosts.join(', '), outcome: 'stopped', caller: g.caller, grant: g.id, grantDuration: g.duration, device: m.device, took: now() - (g.startedAt ?? now()) });
      emit({ type: 'changed' });
    },

    log: logQuery,

    async live(machine, { grant = '', request = '' } = {}) {
      const id = grant || request;
      if (!id) throw new Error('invalid');
      const page = await logQuery(machine, { from: 0, to: 0, grant, limit: 50 });
      const lines = grant ? page.lines : (db.log[machine] ?? []).filter((l) => l.requestId === request);
      watching = { machine, id };
      return copy({ ...page, lines, total: grant ? page.total : lines.length, hosts: [], callers: [] });
    },

    async liveStop(machine) {
      await delay(0);
      if (watching?.machine === machine) watching = null;
    },

    onEvent(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    now,

    // B8.4 (milestone 108): the machine goes at once, as the core's leaving pairing does.
    async unpair(machine) {
      await delay(0);
      if (!machineOf(machine)) throw new Error('not_found');
      desk.unpair(machine);
    },

    // B8.5: kept in memory; System stands for the page's ?lang= or the browser's.
    async languageGet() {
      await delay(0);
      return copy(languageNow());
    },
    async setLanguage(setting) {
      await delay(0);
      if (!['system', 'en', 'es'].includes(setting)) throw new Error('usage');
      langSetting = setting;
      return copy(languageNow());
    },

    // The browser has no core: no version line, nobody to tell.
    async version() { return null; },
    async language() { return null; },
    async ready() {},
  };
}
