---
title: Credentials
description: Reusable login profiles that many hosts share.
---

A **credential** is a reusable login: a user, plus a password or a key, or both. Its name
is 1–64 letters, digits, `.`, `_` or `-`, not starting with `-` or `.` (in the app, a space
you type becomes `-`). Link it to many hosts and change it in one place, for example a
domain account used on many servers (`DOMAIN\user` or `user@domain` as its user).

## Add a credential

```sh
flint cred add domain --user 'CORP\luis' --password
flint cred add deploy --user deploy --key deploy-key
```

| Flag | Meaning |
|---|---|
| `--user <user>` | Login user. Required |
| `--key <name>` | A stored [key](/guides/keys/) |
| `--password` | Ask for the password |
| `--password-stdin` | Read the password from stdin |

## Link it to hosts

```sh
flint host add dc1 --hostname dc1.corp.example --cred domain
flint host edit web-01 --cred domain
```

In the desktop app, the host editor's credential picker ends with **New credential…**
(**New credential with a password…** for an RDP host): the credential drawer opens above
the editor, and saving it chooses the new credential for the host you are editing. See
[Hosts, keys and credentials](/guides/desktop-app/#hosts-keys-and-credentials).

## Change or remove a credential

```sh
flint cred show domain
flint cred edit domain --password            # new password, asked on the terminal
flint cred edit domain --name corp --key ""  # rename and unlink the key
flint cred edit corp --no-password
flint cred list
flint cred rm corp
```

The password is encrypted and never printed; output shows only whether it is set. A
credential that a host uses cannot be removed.

## Credential or host settings?

A host's own `--user`, `--key` and `--password` come before its credential's. Link a
credential for the shared login and set a field on the host only where that host
differs. [Connecting](/guides/connecting/#how-flint-logs-in) lists the full order.
