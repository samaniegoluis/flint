// The contract between the page and the core: the calls the views may make and the
// shapes they get back. No logic. Spec 1 implements it with a fake (fake.js); spec 2
// with the ext:webui RPC bindings under the same names (rpc.js), and the views do not
// change. Milestone 4 (docs/mobile/protocol.md) checks every field here against the
// protocol's messages and corrects this file, the one place the shapes live.
//
// Besides the shapes, two helpers both sides share: the durations a ticket offers and
// how a command is written out. Every call is async and returns plain JSON, as an RPC would. Times are Unix ms from
// the phone's clock (now()).

/**
 * @typedef {'wait'|'work'|'idle'|'lock'|'off'} MachineState
 *   From the machine's heartbeat: an agent waits for you, an agent is working, idle,
 *   the vault is locked, Flint is not running.
 *
 * @typedef {object} Machine
 * @property {string} id
 * @property {string} name      the computer's name, as paired
 * @property {string} os        e.g. "macOS", "Fedora 41"
 * @property {'laptop'|'server'|'window'} kind   picks the icon
 * @property {'mac'|'forge'|'win'|'tp'} colour   the design's machine colour class
 * @property {MachineState} state
 * @property {number} [lastSeen] when state is 'off'
 *
 * @typedef {object} Request   An agent waits for an answer.
 * @property {string} id
 * @property {string} machine   Machine.id
 * @property {string} caller    the agent, e.g. "Claude Code"
 * @property {string[]} argv    the exact command, as it will run (without Flint's sudo)
 * @property {string} host      the vault host it runs on
 * @property {string} [via]     the jump host, if any
 * @property {string} user      the remote user it logs in as
 * @property {boolean} root     runs as root: Flint adds `sudo --` (shown, never hidden)
 * @property {number} askedAt
 * @property {number} expiresAt at this time Flint denies it on the computer
 *
 * @typedef {'once'|'15m'|'1h'|'4h'|'locked'} Duration       a normal command
 * @typedef {'once'|'2m'|'5m'|'15m'} RootDuration            root: minutes only, never 'locked'
 *
 * @typedef {object} Answer
 * @property {boolean} allow
 * @property {Duration|RootDuration} [duration]   required when allow
 *
 * @typedef {object} Grant   What an allow for longer than once leaves open.
 * @property {string} id
 * @property {string} caller
 * @property {string[]} hosts
 * @property {boolean} root
 * @property {boolean} [untilLocked]   no end time: it ends when the vault locks
 * @property {number} [startedAt]
 * @property {number} [endsAt]
 *
 * @typedef {object} ActivityLine   One line of a machine's activity tail.
 * @property {number} at
 * @property {string} command    as it ran, Flint's `sudo -- ` included
 * @property {string} host
 * @property {boolean} ok
 * @property {number} [exit]     when it failed
 * @property {boolean} [denied]  never ran: denied on the phone or at 0:00
 * @property {boolean} [fresh]   the newest line, still highlighted
 * @property {string} [requestId] the request it answered, if any
 *
 * @typedef {object} MachineDetail
 * @property {Request[]} pending
 * @property {Grant[]} grants
 * @property {ActivityLine[]} recent   newest first
 *
 * @typedef {object} AnswerResult
 * @property {Request} request   as it was answered
 * @property {Grant|null} grant  the grant it opened; null for once and for a deny
 *
 * @typedef {{type: 'ran', machine: string, requestId: string, line: ActivityLine}
 *         | {type: 'changed'}} BackendEvent
 *   'ran': the first line after an allow. 'changed': anything else moved (a request
 *   arrived or expired, a grant ended); the page reloads what it shows.
 */

/** The calls, by name: rpc.js must provide each one. */
export const CALLS = Object.freeze([
  'machines',  // () → Machine[]
  'machine',   // (id) → MachineDetail
  'pending',   // () → Request[], every machine's, in the order the agents asked
  'request',   // (id) → Request | null (null once answered or expired)
  'answer',    // (id, Answer) → AnswerResult
  'onEvent',   // (fn: (BackendEvent) → void) → unsubscribe
  'now',       // () → number, sync
]);

/** Durations a ticket offers, in order, with the words the design uses. */
export const DURATIONS = Object.freeze({
  normal: [
    { id: 'once', label: 'Once', ms: 0 },
    { id: '15m', label: '15 min', ms: 15 * 60_000 },
    { id: '1h', label: '1 h', ms: 60 * 60_000 },
    { id: '4h', label: '4 h', ms: 4 * 60 * 60_000 },
    { id: 'locked', label: 'Until locked', ms: null },
  ],
  root: [
    { id: 'once', label: 'Once', ms: 0 },
    { id: '2m', label: '2 m', ms: 2 * 60_000 },
    { id: '5m', label: '5 m', ms: 5 * 60_000 },
    { id: '15m', label: '15 m', ms: 15 * 60_000 },
  ],
});

/** The duration entry for a request kind, or undefined if that kind does not offer it. */
export function duration(root, id) {
  return DURATIONS[root ? 'root' : 'normal'].find((d) => d.id === id);
}

/** The command as Flint shows it: each argument quoted only when it must be. */
export function commandText(argv) {
  return argv.map((a) => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replaceAll("'", `'\\''`)}'`)).join(' ');
}
