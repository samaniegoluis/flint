# cfire — Upstream Requests from Flint on iOS

What Flint's iOS app needed from [cfire](https://github.com/gsandoval/cfire) and did not
find, found broken, or had to write in native code. Kept apart from
`docs/cfire-upstream.md` so the iOS target's gaps read as one list; at integration the
owner decides whether they stay apart or fold into it.

## Conventions

The same as `docs/cfire-upstream.md` (kinds, statuses, **At** lines with **[ran]**,
**[compiled]** or **[read]**), except:

- IDs are `CFI-NNN`, never reused, and shims are tagged `// CFIRE-UPSTREAM: CFI-NNN`.
- Every entry is written against the cfire version Flint pins at the time, with a repro.
  The branch builds nothing on iOS before cfire 0.12.7 (DM-002), so gaps that 0.12.2 had
  and 0.12.7 answers are not recorded.

## Entries

None yet.
