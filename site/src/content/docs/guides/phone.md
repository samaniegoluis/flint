---
title: Approve from your iPhone
description: Pair an iPhone in Settings → Phone and answer what an agent asks Flint for with Face ID, through your vault server's relay.
---

:::caution[The iPhone app is in internal testing]
Flint for iPhone is on TestFlight for internal testers only, and not yet on the App Store
or open to outside testers. The desktop side described here ships today, so a phone can
pair as soon as the app reaches you.
:::

An agent that runs `flint exec`, `flint exec --sudo` or `flint read` waits for your
approval in Flint's window ([Use Flint with an AI agent](/guides/ai-agents/)). Away from
the desk, the iPhone app can answer it: the same request, approved or denied with Face
ID, and the agent goes on.

Phone alerts through ntfy ([Alerts on your phone](/guides/notifications/)) only tell you
to come back. A paired iPhone can answer.

## What it needs

- A vault that **syncs with a vault server**: the phone and this computer talk through
  that server's relay ([Self-host a remote vault](/guides/vault-server/#the-relay-for-phones)).
  A vault kept only on this computer shows *Pairing a phone needs a vault server*, with a
  link to **Settings → Vault**.
- The vault **unlocked once** since Flint started: the relay's connection opens then, and
  stays open while the vault is locked again (below), until Flint quits.
- **On Linux**, a libcurl with WebSocket support: see [Linux and libcurl](#linux-and-libcurl).

With no phone paired, Flint opens no connection to the relay and sends nothing.

## Pair a phone

In **Settings → Phone**, **Pair a phone**:

1. Flint shows a QR code and a link, `flint-pair:1:…`. It works **once, for 10 minutes**,
   and only through your vault's server. Copy it, or scan it.
2. On the iPhone, open Flint, tap **Pair** and paste the link.
3. Both screens show the same **12-digit code**. Check every digit: a different code
   means the answer did not come from your phone. Click **They match** on the computer.
   **They don't match** cancels and keeps nothing on either side.
4. The phone is paired, with **Approve from this phone** **off**.

A pairing that runs out, a code you reject, or an answer that does not come from the phone
that saw the code ends with nothing saved. A new pairing gets a new code.

**Pairing the same computer again** (a new vault, a reinstalled app) is not an error: the
phone says it is already paired with that computer, and once the codes match the new
pairing takes the old one's place, colour and spot in the rail. The old pairing tells the
computer to forget it the next time that computer's Flint is open, and the computer
removes it from the server and from **Settings → Phone**. Turn **Approve from this phone**
on again for the new one.

## Approve from this phone

Each paired phone has its own switch, **off** until you turn it on. While it is off, the
phone is sent nothing to answer: it shows that requests wait at the computer, and how to
turn approving on.

With it on, a request that waits for you in Flint's window also reaches the phone, sealed:
the program that asks, the command, the host, the user, root or not, and the durations
Flint offers. Answer on either side; the first answer counts.

- **Allow** asks for **Face ID** on the phone, then the computer checks the phone's
  signature over exactly what it asked before it makes the grant. A signature that does
  not match (a changed command, host, duration) is refused, and nothing runs.
- **Root** (`exec --sudo`) is held for two seconds before Face ID, and a root period from
  the phone (2, 5 or 15 minutes) is offered only while **Allow sudo for a while** is on,
  with every rule of a root period from the desk.
- **Deny** ends the request, as at the computer.

## Home on the phone

Each paired computer has a page on the phone's home, and a dot in the rail at the top that
says how it is:

| Home says | When |
|---|---|
| **Waiting for you** | a request waits for an answer (on the phone, or one only the computer can answer) |
| **Agent working** | a command runs, or one ended in the last minute |
| **Idle** | Flint is open and unlocked, and nothing of the above |
| **Vault locked** | the vault is locked; with *An agent is waiting here* and how long when a `flint` command waits for you to unlock it |
| **Not running** | Flint is closed on that computer (or it has been unreachable for 30 seconds), with when it was last seen |

When every paired computer's Flint is closed, home says **All quiet** and lists when each
was last seen. Below the state come the computer's live grants and its last five lines of
activity.

**A locked vault still reaches the phone.** Flint keeps the phones' pairing keys it read at
the last unlock in memory while the vault is locked, so the phone can say *Vault locked*
instead of *Not running*. It holds nothing of the vault: no key, password or host, and
while locked it sends the phone only that it is locked. The phone cannot unlock it: a
request waiting on the unlock shows up on the phone the moment you unlock at the computer.
What a phone sends while the vault is locked (a Stop, say) is read once it opens.

**A request that runs out** while it is open on the phone turns into *Expired*: Flint
denied it on the computer at 0:00, the agent got `approval_timeout`, and nothing ran.

## Grants on the phone

The phone shows every live grant and root period of each computer, whether it was given
on the phone or at the desk: the program it is for, what it allows and where (its hosts,
its groups or the whole vault), when it ends (or *until locked*), who approved it and how
many commands ran under it. Tap one to see it whole.

**Stop** (on the grant, on home's grant line, or beside the grant on the screen an Allow
leads to) asks *Stop it now?* first, with no Face ID: stopping never gives anything. The
computer ends the grant as **Settings → Access** does; a command already running is
allowed to finish. The activity log keeps a *Grant stopped* line that says whether it was
stopped on this computer or from a phone. A phone can stop grants with **Approve from this
phone** off too. If the computer cannot be reached, the phone says so and the grant stays
on.

**What ran under a grant shows live** on its screen: what had already run, a dashed line,
and above it each command as it starts and again as it ends. The screen an Allow leads to
does the same for what you just allowed. **log ›** opens the grant's own log.

## The log on the phone

The **Log** tab reads each computer's activity log **from that computer, when you open
it**: nothing of it is kept on the phone or on the server. For each line: the time, the
command, the program that ran it, the host (and the jump host), how it ended (exit 0, the
exit code, *denied*, *expired* with how long it waited) and whether it ran as root. A phone
icon marks the lines this iPhone approved; a *Grant stopped* line says where the grant was
stopped (from this iPhone, from another phone, or at the computer).

- **The filter** (tap the query line): today, yesterday, the last 7 days or a range; the
  hosts and programs found in that period; allowed, denied, expired, or failed (ran, exit
  not 0). It counts what matches before you apply it.
- **Today's log is live**: new lines appear as they arrive while it is open.
- **A line opens its details**: when, the host, the jump host, the program, root, the
  grant that allowed it and who approved it (while the grant lives; once it has ended,
  only its duration), how long it took. A *Grant stopped* line shows how long the grant
  ran and who stopped it.
- **A computer whose Flint is closed** has no log on the phone: *The log lives on …*.
  One that does not answer within 10 seconds offers **Try again**, and a locked vault is
  read once you unlock it.

The log never carries what a command printed, a host's address or the chain of programs
that called Flint: only the activity line's fields above.

## Settings on the phone

The phone's **Settings** tab (the gear in the dock) lists:

- **Machines**: each paired computer and how it is now (*Idle*, *Working*, *Locked*, or
  when it was last seen), and **Pair a computer**.
- **Alerts**: whether each computer sends [ntfy alerts](/guides/notifications/) when an
  agent waits (*ntfy · on* or *off*). It is read-only: alerts are set in Flint on each
  computer, **Settings → Notifications**. A computer with a Flint older than 0.46 shows *—*.
- **Language**: *System* (the iPhone's language), *English* or *Español*. Flint's screens
  and the Face ID prompt follow the choice at once; it is kept on the phone.

A computer's row opens its page: its system and Flint version, when the phone paired with
it, its key (the same one **Settings → Phone** shows on the computer) and its alerts.

## Unpair

**On the phone**, a computer's page in **Settings** has **Unpair**. The computer goes from
the phone at once; the phone tells that computer the next time its Flint is open, and the
computer removes the phone from the server and from **Settings → Phone**, which closes the
phone's connection and deletes its keys. A computer that is not seen again within seven
days is left by the phone on its own. Unpairing the last computer takes the phone back to
its first screen.

**On the computer**, **Unpair** on a phone's row removes it from the server, so its
connection closes, then here.

Either way, grants already running keep going until they end (stop them first if you
want), and other phones and computers are untouched. On the server,
`flint-vault-server relay remove` does the same for a lost phone.

## Linux and libcurl

On Linux, Flint reaches the relay through the system's libcurl, which must have
WebSocket support: `curl --version` lists `ws` and `wss` under *Protocols*. Debian 13 has
it; **Ubuntu 24.04 and its derivatives** (Zorin OS 18, Linux Mint 22, Pop!_OS 24.04) ship
it without. There **Settings → Phone** says *This system's libcurl can't reach the relay*
and offers no pairing; phones paired on that computer before are listed read-only and can
still be unpaired. macOS and Windows are not affected.

## What the phone never gets

The phone never holds the vault, a password, a key or a command's output: only the
request's details above, sealed end to end, kept in memory. Its signing key lives in the
iPhone's Secure Enclave and never leaves it. The server relays sealed messages and cannot
read or answer them. See the [security model](/reference/security-model/#a-paired-iphone).
