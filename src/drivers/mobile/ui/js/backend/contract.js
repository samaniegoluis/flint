// The contract between the page and the core: the calls the views may make and the
// shapes they get back. No logic. Spec 1 implements it with a fake (fake.js); spec 2
// with the ext:webui RPC bindings under the same names (rpc.js), and the views do not
// change. Checked in milestone 4 against docs/mobile/protocol.md: each field names the
// message it comes from (§ numbers are that page's), or says it is the phone's own
// (local) or the page's (derived). The core turns the desktop's times into the phone's
// clock with the offset of protocol §4 (`state.now`).
//
// Besides the shapes, two helpers both sides share: the durations a ticket offers and
// how a command is written out. Every call is async and returns plain JSON, as an RPC
// would. Times are Unix ms from the phone's clock (now()).

/**
 * @typedef {'wait'|'work'|'idle'|'lock'|'off'} MachineState
 *   `state.state` (§8): an agent waits for you, an agent is working, idle, the vault is
 *   locked. 'off' is never sent: the core derives it from the relay's `last_seen`.
 *
 * @typedef {object} Machine
 * @property {string} id        the machine id of the pairing (§2.1)
 * @property {string} name      `hello.name`
 * @property {string} os        `hello.os`, e.g. "macOS 15", "Fedora 41"
 * @property {'laptop'|'server'|'window'} kind   picks the icon: from `hello.os_family`
 *   and `hello.battery` (window for Windows, laptop with a battery, server without)
 * @property {'mac'|'forge'|'win'|'tp'} colour   local: chosen on the phone at pairing
 * @property {MachineState} state
 * @property {string} [device]   this phone's device id in that pairing (B6.1: "this iPhone")
 * @property {number} [lastSeen]       the relay's `last_seen`, when state is 'off'
 * @property {number} [lockWaitSince]  `state.lock_wait_since`, when state is 'lock'
 * @property {number} [offAt]          its socket closed under 30 s ago: it keeps its last
 *   state until then, when the page asks again (§8, milestone 106)
 *   and a CLI waits for the vault to open (B4.4)
 * @property {number} [deskWaits]      `state.desk_waits`: approvals only the computer
 *   can answer (DM-011)
 * @property {string} [keyId]   `hello.key_id`, the machine's key as paired (B5.4)
 * @property {boolean} [approve]       `state.approve`: *Approve from this phone* is on
 *   there; off, home says where to turn it on (mobile milestone 17)
 * @property {string} [flint]     `hello.flint`, the machine's Flint (B8.4, milestone 108)
 * @property {number} [pairedAt]  local: when this phone paired with it (B8.4)
 * @property {'ntfy'|''|'unknown'} [alerts]  `state.alerts`: how it alerts its person,
 *   read-only here (B8.2, B8.4, D-204 (3)); 'unknown' from a Flint before 108
 *
 * @typedef {'exec'|'sudo'|'read'} RequestKind   the kinds that reach the phone (DM-011)
 *
 * @typedef {object} Request   An agent waits for an answer: a `state.pending` entry (§4).
 * @property {string} id
 * @property {string} machine   Machine.id
 * @property {RequestKind} kind
 * @property {string} caller    the agent, e.g. "Claude Code"
 * @property {string[]} argv    the exact command, as it will run (without Flint's sudo);
 *   for 'read', one element: the flint command as the computer shows it
 * @property {string} host      the vault host alias it runs on ("" for 'read')
 * @property {string} [jump]    the jump host, if any
 * @property {string} user      the remote user it logs in as
 * @property {boolean} root     runs as root ('sudo'): Flint adds `sudo --` (shown, never hidden)
 * @property {boolean} [hasPassword]  'sudo' only: Flint has the host's sudo password;
 *   false means the phone cannot allow it (DM-011)
 * @property {Array<Duration|RootDuration>} [durations]  what may be offered now
 *   (root periods only while *Allow sudo for a while* is on); the core's word, the page
 *   shows DURATIONS filtered by it
 * @property {number} askedAt
 * @property {number} expiresAt at this time Flint denies it on the computer
 *
 * @typedef {'once'|'15m'|'1h'|'4h'|'lock'} Duration       a normal command; 'lock' = until locked
 * @typedef {'once'|'2m'|'5m'|'15m'} RootDuration          root: minutes only, never 'lock'
 *
 * @typedef {object} Answer   The page's choice; the core signs an allow (§5) behind Face ID.
 * @property {boolean} allow
 * @property {Duration|RootDuration} [duration]   required when allow
 *
 * @typedef {object} Grant   What an allow for longer than once leaves open: a
 *   `state.grants` entry, or `answered.grant` (§4).
 * @property {string} id
 * @property {string} caller
 * @property {string[]} hosts
 * @property {boolean} [all]       it covers the whole vault (milestone 106)
 * @property {string[]} [groups]   the groups it covers, by path
 * @property {string[]} [actions]  `read`, `exec`, `write`; none from a desktop before 106
 * @property {boolean} root
 * @property {Duration|RootDuration} [duration]
 * @property {boolean} [untilLocked]   `expires` 0: it ends when the vault locks
 * @property {number} [startedAt]      `created`
 * @property {number} [endsAt]         `expires`
 * @property {{by: 'phone'|'desk', device?: string, at: number}} [approved]   B6.1
 * @property {number} [ran]            commands run under it (B6.1)
 *
 * @typedef {'allowed'|'denied'|'expired'} Outcome
 *
 * @typedef {object} ActivityLine   One activity line: a `state.recent` or `log_page` entry.
 * @property {number} at
 * @property {string} command    as it ran, Flint's `sudo -- ` included
 * @property {string} host
 * @property {string} [caller]
 * @property {string} [jump]
 * @property {boolean} [root]
 * @property {Outcome} [outcome]
 * @property {boolean} ok        derived: allowed, ended, exit 0
 * @property {number} [exit]     when it failed
 * @property {boolean} [denied]  derived: never ran (outcome denied, or expired at 0:00)
 * @property {number} [took]     ms it ran
 * @property {number} [waited]   ms it waited for an answer
 * @property {string} [grantDuration]  the duration of the grant that allowed it
 * @property {boolean} [fresh]   derived: the newest line, still highlighted
 * @property {string} [requestId] the request it answered, if any
 * @property {boolean} [running] still running: neither ok nor failed yet
 * @property {string} [event]    '' for a command; 'grant_stopped' for the line a Stop leaves
 * @property {number} [id]       the machine's line id (milestone 107): a live view's end of
 *   a command replaces its start; a page's `before`
 * @property {string} [grant]    the grant that allowed it, or that a Stop ended
 * @property {string} [device]   the phone that approved it or stopped the grant ("" for the
 *   computer): "this iPhone" when it is Machine.device
 *
 * @typedef {object} LogQuery   A `log_query` (§4, milestone 107), on the phone's clock.
 * @property {string} query     the page's own id, echoed by the answer
 * @property {number} from      window start; 0 for none
 * @property {number} to        window end (exclusive); 0 up to now
 * @property {string[]} hosts
 * @property {string[]} callers
 * @property {Array<'allowed'|'denied'|'expired'|'failed'>} outcomes   'failed': allowed, ran, exit ≠ 0
 * @property {string} grant     only the lines that grant allowed (B5.1g); '' for any
 * @property {number} before    the last line id of the previous page; 0 for the first
 * @property {number} limit     ≤ 100
 *
 * @typedef {object} LogPage    A `log_page` (§4).
 * @property {ActivityLine[]} lines   newest first
 * @property {boolean} more
 * @property {number} total     how many lines match
 * @property {string[]} hosts   the window's hosts, before the filters (B5.2's choices)
 * @property {string[]} callers
 *
 * @typedef {object} MachineDetail   The machine's last `state`.
 * @property {Request[]} pending
 * @property {Grant[]} grants
 * @property {ActivityLine[]} recent   newest first
 *
 * @typedef {object} AnswerResult   From `answered` (§4). A refused answer rejects the
 *   call with one of its codes: closed, expired, desk_only, no_password, periods_off,
 *   bad_duration, not_allowed, bad_signature, locked; Face ID refused rejects with
 *   'cancelled'.
 * @property {Request} request   as it was answered
 * @property {Grant|null} grant  the grant it opened; null for once and for a deny
 *
 * @typedef {{type: 'ran', machine: string, requestId: string, line: ActivityLine}
 *         | {type: 'line', machine: string, live: string, line: ActivityLine}
 *         | {type: 'changed'}} BackendEvent
 *   'ran': the first `state.recent` line whose request is the one just allowed.
 *   'line': a live view's line (§4 `line`, milestone 107), as a command starts and again
 *   as it ends (same id); `live` is the grant's or the request's id.
 *   'changed': any other new `state` or `hello`; the page reloads what it shows.
 *
 * Pairing (B1.0–B1.3b, protocol §2, mobile milestone 16). The pasted link holds the
 * pairing's secret: the page hands it to pairBegin() and to no other call, and never
 * logs or notes it.
 *
 * @typedef {object} PairStart   What the offer left (B1.2a).
 * @property {string} pairing   the pairing id, for the calls below
 * @property {string} code      the 12 digits both ends show, in three groups of four
 *   (`4821 7730 9152`, as the core writes it)
 * @property {string} host      the server's host, "via <host>" until the name is known
 * @property {'mac'|'forge'|'win'|'tp'} colour   the first colour no machine has
 * @property {number} expires   the pairing ends at this time unless the computer confirms
 *
 * @typedef {'pending'|'active'|'ended'} PairPoll   the computer has not confirmed yet;
 *   it confirmed (the pairing is kept); it said the codes differ, or the pairing ran out
 *   (nothing is kept). A refused begin or poll rejects with one of the codes: not_a_link,
 *   newer, expired, insecure, used, unreachable, busy, failed; `unreachable` and `busy`
 *   carry the server's host after a space ("unreachable sync.example.com").
 *
 * @typedef {object} Pairing   One pairing on this phone, never its keys or its token.
 * @property {string} pairing
 * @property {string} machine
 * @property {'pending'|'active'} state
 * @property {string} colour
 * @property {string} host
 * @property {string} code      while pending, else ""
 * @property {number} expires   while pending
 * @property {number} paired_at
 * @property {string} name      the machine's `hello.name`, "" until the first hello
 * @property {string} os        `hello.os`
 *
 * @typedef {object} Language   The app's language (B8.5, milestone 108), kept on the phone.
 * @property {'system'|'en'|'es'} setting
 * @property {'en'|'es'} language   what the page and the Face ID prompt use
 * @property {'en'|'es'} system     what System stands for now (the iPhone's language)
 */

/** The calls, by name: rpc.js must provide each one. */
export const CALLS = Object.freeze([
  'machines',  // () → Machine[]
  'machine',   // (id) → MachineDetail
  'pending',   // () → Request[], every machine's, in the order the agents asked
  'request',   // (id) → Request | null (null once answered or expired)
  'answer',    // (id, Answer) → AnswerResult
  'stop',      // (machine, grantId) → void: B6.2, the grant ended; rejects `unreachable` when the machine did not end it
  'log',       // (machine, LogQuery) → LogPage: B5.1–B5.5; rejects `unreachable` (off: B5.6) or `no_answer` (10 s: B5.6b)
  'live',      // (machine, {grant?, request?}) → LogPage: a live view opens; its lines come as 'line' events
  'liveStop',  // (machine) → void: the live view ends
  'onEvent',   // (fn: (BackendEvent) → void) → unsubscribe
  'now',       // () → number, sync
  'version',   // () → string | null: the app's version, from the core (null in the browser)
  'language',  // () → string | null: the device's language tag, from the core (null in the browser)
  'ready',     // (language) → void: the page has drawn home in that language (the app logs it, sim.sh waits for it)
  'pairBegin', // (link) → PairStart: the link checked, the offer sent
  'pairPoll',  // (pairing) → PairPoll: asks the server once whether the computer confirmed
  'pairCancel', // (pairing) → void: *They don't match*, or closed while pending; nothing kept
  'pairColour', // (pairing, colour) → void
  'pairings',  // () → Pairing[]
  'unpair',    // (machine) → void: B8.4, the pairing leaves through its computer (D-205); the machine goes from machines()
  'languageGet', // () → Language
  'setLanguage', // ('system'|'en'|'es') → Language
]);

/** Durations a ticket offers, in order; `label` is the catalog key of the words the
 * design uses (i18n/, milestone 10). */
export const DURATIONS = Object.freeze({
  normal: [
    { id: 'once', label: 'duration.once', ms: 0 },
    { id: '15m', label: 'duration.15m', ms: 15 * 60_000 },
    { id: '1h', label: 'duration.1h', ms: 60 * 60_000 },
    { id: '4h', label: 'duration.4h', ms: 4 * 60 * 60_000 },
    { id: 'lock', label: 'duration.lock', ms: null },
  ],
  root: [
    { id: 'once', label: 'duration.once', ms: 0 },
    { id: '2m', label: 'duration.2m', ms: 2 * 60_000 },
    { id: '5m', label: 'duration.5m', ms: 5 * 60_000 },
    { id: '15m', label: 'duration.root_15m', ms: 15 * 60_000 },
  ],
});

/** The duration entry for a request kind, or undefined if that kind does not offer it. */
export function duration(root, id) {
  return DURATIONS[root ? 'root' : 'normal'].find((d) => d.id === id);
}

/**
 * The command as Flint shows it. A plain `exec` runs its words joined on the remote
 * shell, so it is that line as it runs (mobile milestone 17: quoting it would look
 * safer than what runs), and a read's one word is the CLI command as the window shows
 * it; `exec --sudo` quotes each argument only when it must be, as Flint runs it.
 */
export function commandText(argv, kind) {
  if (kind === 'exec' || kind === 'read') return argv.join(' ');
  return argv.map((a) => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replaceAll("'", `'\\''`)}'`)).join(' ');
}
