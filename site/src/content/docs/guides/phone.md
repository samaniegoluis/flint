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
- The vault **unlocked**: the relay's connection is open only while it is.
- **On Linux**, a libcurl with WebSocket support (`curl --version` lists `ws` and `wss`
  under *Protocols*): Debian 13 has it; **Ubuntu 24.04 and its derivatives
  do not**, so there a phone pairs but Flint cannot reach the relay to send it requests.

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

## Grants on the phone

The phone shows every live grant and root period of each computer, whether it was given
on the phone or at the desk: the program it is for, its hosts, when it ends (or *until
locked*), who approved it and how many commands ran under it. Tap one to see it whole.

**Stop** (on the grant, on home's grant line, or beside the grant on the screen an Allow
leads to) asks *Stop it now?* first, with no Face ID: stopping never gives anything. The
computer ends the grant as **Settings → Access** does; a command already running is
allowed to finish. The activity log keeps a *Grant stopped* line that says whether it was
stopped on this computer or from a phone. A phone can stop grants with **Approve from this
phone** off too. If the computer cannot be reached, the phone says so and the grant stays
on.

## Unpair

**Unpair** on a phone's row removes it from the server, so its connection closes, then
here. Grants already running keep going until they end; other phones are untouched. On
the server, `flint-vault-server relay remove` does the same for a lost phone.

## What the phone never gets

The phone never holds the vault, a password, a key or a command's output: only the
request's details above, sealed end to end, kept in memory. Its signing key lives in the
iPhone's Secure Enclave and never leaves it. The server relays sealed messages and cannot
read or answer them. See the [security model](/reference/security-model/#a-paired-iphone).
