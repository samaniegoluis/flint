---
title: SSH keys
description: Store private keys inside the vault, by content.
---

Flint stores SSH private keys **by content**, inside the vault. There is no key file to
keep on disk next to it, and the vault works the same on every machine you sync it to.

## Add a key

Import a key file, or pipe the key in:

```sh
flint key add laptop --file ~/.ssh/id_ed25519
pbpaste | flint key add deploy --key-stdin
```

Flint parses the key before storing it. If the key has a passphrase, give it with
`--passphrase` (Flint asks for it) or `--passphrase-stdin`:

```sh
flint key add laptop --file ~/.ssh/id_ed25519 --passphrase
```

A wrong passphrase, a public key or anything that is not an SSH private key is refused.
Flint keeps the passphrase too (encrypted), so it never has to ask for it again.

### A key without its passphrase

You can also store an encrypted key **without** its passphrase. Flint reads its public
half, which the OpenSSH key format keeps unencrypted, so the fingerprint is the one
`ssh-keygen -l` shows:

```text
$ flint key add laptop --file ~/.ssh/id_ed25519
Added key 'laptop' (ssh-ed25519 SHA256:…).
flint: key 'laptop' is encrypted and its passphrase is not stored: it is asked for at each connect
```

Flint then asks for the passphrase each time it uses the key, up to three tries, and
wipes it from memory afterwards. In the desktop app the prompt has **Store passphrase in
the vault**. Tick it and the passphrase is saved (encrypted) once it has opened the key,
so later connections do not ask. The CLI asks on the terminal and never saves it.

An older PEM key (`-----BEGIN RSA PRIVATE KEY-----` with `Proc-Type: 4,ENCRYPTED`)
encrypts its public half too, so it still needs its passphrase when you add it. In the
app, leave **Passphrase** empty in **Add key** to store an OpenSSH key without it.

## Change a key's passphrase

Set, change or remove the passphrase Flint keeps for a key, or rename it, with
`flint key edit`:

```sh
flint key edit laptop --passphrase          # asked twice on the terminal
printf '%s\n' "$PASS" | flint key edit laptop --passphrase-stdin
flint key edit laptop --no-passphrase       # asked at each connect from now on
flint key edit laptop --name work-laptop
```

Flint never changes the key itself: the passphrase it keeps is the one that opens the
key as you added it. So a passphrase is kept only if it opens the key, and only on a key
that is encrypted:

- **A wrong passphrase** is refused (`key.wrong_passphrase`, exit 7) and nothing changes.
- **A key that is not encrypted** takes no passphrase (`key.not_encrypted`, exit 7). To
  protect it with one, encrypt the file with `ssh-keygen -p` and add it again.
- **Removing** the passphrase of an encrypted key, OpenSSH or PEM, is always allowed:
  Flint then asks for it at each connect, as above.

In the desktop app, open **Keys**, then the key's row menu, **Edit**: the drawer shows the
key's type and fingerprint, its name, and its passphrase (**Set**, **Change** or
**Remove**). The passphrase is never shown back.

## See and manage keys

```sh
flint key list
flint key show laptop      # type, SHA-256 fingerprint and public key
flint key rename laptop work-laptop
flint key rm work-laptop
```

Output shows the public key and fingerprint only. The private key and the passphrase are
never printed, with or without `--json`.

A key that a host or a credential uses cannot be removed. Unlink it first
(`flint host edit <alias> --key ""`).

## Use a key

Link a key to a host directly, or through a [credential](/guides/credentials/):

```sh
flint host edit web-01 --key laptop
```
