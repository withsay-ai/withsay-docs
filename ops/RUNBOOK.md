# Runbook for an operator running scopes

For an operator who runs `withsay managed` on their own machine. No managed service exists; this is a runbook for code you run yourself. Withsay changes no model. Every scope of one scope root belongs to one operating-system user, and a process running as that user can read all of them.

Each section below is a recovery that `withsay managed drill` runs against a throwaway scope. A drill shows that the steps behave so on the machine that ran it. Run the drills on your own machine and against copies of your own files before you rely on a step. Nothing here was run against your backups.

Variables used below: `ROOT` is the scope root, `NAME` a scope, `S=$ROOT/$NAME`. `eval "$(withsay managed --scope-root $ROOT env --scope $NAME | grep '^export')"` points ordinary commands at the scope.

## Before anything: keep copies

- Copy `S/.withsay/log/entries.jsonl`, `checkpoints.txt` and `origin` somewhere that is not `S`, on a schedule you choose. A lost or cut log tail is recovered only from such a copy.
- Keep a copy of `S/keys/key` (key file scopes) in a place only the owner can read. A lost key file cannot be recovered by withsay.
- `S/keys/origin.pub` is the scope's first public key. A verifier of a rotated ledger needs it.

## Drills

```text
withsay managed --scope-root DIR drill --kind lost-index
withsay managed --scope-root DIR drill --kind truncated-tail
withsay managed --scope-root DIR drill --kind missing-checkpoint
withsay managed --scope-root DIR drill --kind bad-key
withsay managed --scope-root DIR rehearse-rotation
```

Add `--json` for a machine-readable report and `--keep` to keep the throwaway scope. The exit code is 0 when every step behaved as written below and 3 when one did not.

## Lost index (`lost-index`)

Sign: `index.sqlite` is missing or fails to open; a command says the index is rebuilt.

1. Do nothing to the log files. `withsay managed verify --scope NAME` reads only the log and does not depend on the index.
2. Open the ledger with any read command (`withsay watch --no-follow`). The index is rebuilt from `log/entries.jsonl`.
3. Appends continue the chain.

Recovered: every receipt row. Not recovered: occurrence and strike rows. They are local, unsigned evidence that only a new `trace` writes.

## Truncated tail (`truncated-tail`)

Sign: `verify` says the file does not end with a newline (from v0.1.1: `incomplete last line at byte N`); an append is refused with "incomplete line". No command repairs it. These steps are by hand.

1. Stop every writer of the scope.
2. Copy the damaged `entries.jsonl` somewhere else.
3. If you hold a copy that begins with the bytes that remain: put the copy in place and run `withsay managed verify --scope NAME`. Expect ok.
4. If you hold no copy: cut the file back to the last complete line and keep the cut bytes. The entries left check one by one, but a checkpoint signed over the lost entry stays in `checkpoints.txt` and `verify` reports that its size exceeds the entries held. That entry is not recovered, and the report says so.

## Missing checkpoint (`missing-checkpoint`)

Sign: `verify` holds and warns that N entries follow the last checkpoint; or, with the whole file empty, fails with "entries are not covered by any checkpoint".

1. Run `withsay managed checkpoint --scope NAME`. It signs a checkpoint over every entry that no checkpoint covers, with the scope's custody.
2. Run `withsay managed verify --scope NAME`. Expect ok and no entries after the last checkpoint.

When the checkpoint, the key, the entries and the config hash are the same, the new record is byte for byte the lost one (Ed25519 signatures here are deterministic); the drill reports whether it was. Not recovered: any earlier checkpoint that a later one covers, and the time a lost checkpoint was first signed (the file holds none).

## Bad key (`bad-key`)

Sign: a command says the signing key file is readable by group or others, is not the key pinned in `keys/key.pub`, or is missing.

1. Mode: `chmod 600 S/keys/key`.
2. Replaced: put the owner's copy of the key file back (mode 600). The scope refuses a key file that is not the key in `keys/key.pub`, so nothing is signed with the wrong key.
3. Missing with no copy: the history still verifies against `keys/key.pub`. Nothing here can extend this ledger: a rotation entry must be signed by the old key. Starting a new ledger under a new key is the operator's decision and is not done by any command here.

## Rotating a key (`rehearse-rotation`)

Rehearse in a throwaway scope first: `withsay managed --scope-root DIR rehearse-rotation`. The report lists each step.

1. `withsay managed rotate --scope NAME`: a new key is written to `keys/pending/`, the old key signs a rotation entry and a checkpoint, the old key files move to `keys/retired/`, the new key takes `keys/key` and `keys/key.pub`.
2. Verify with the first key: `withsay verify --key S/keys/origin.pub`. With the current key alone the older entries are refused. Give `lineage --check-bundle` every key that signed a cited receipt.
3. An interrupted rotation is finished by running `rotate` again. A pending key the ledger already names is moved in; one it does not name is discarded. If the stop came after the old key files moved and before the new ones did, `rotate` cannot load a key: copy `keys/pending/key` and `keys/pending/key.pub` to `keys/key` and `keys/key.pub` by hand (mode 600) and delete `keys/pending/`. The ledger already names that key.
4. `keys/retired/` holds the old key file. Decide what to do with it; withsay does not destroy it.

For an external signer, rotate on the signer's side. withsay does not rotate an external signer.

## Operators

`withsay managed incomplete --scope NAME` lists the scope's withholdings in the state `partly_applied`, with age and operator, and exits 3 while any has none. `withsay managed operator --scope NAME --op W-0001 --name NAME` names one. Finish or restore the operation with `withsay unlearn`; naming an operator does not act on it.

## Integration checklist: operations under manual review

This is not a drill. The first item is a rule to keep. v0.1.1 handles the other two in part (section 21 of `design/unlearn.md`), and a person handles the rest.

- [ ] **One ledger root per tenant.** A hold matches every scan on its root, and no scope is compared. Do not point two tenants at one root, and choose the root from trusted configuration, never from a label a user supplies. With `withsay managed`, give each tenant its own scope. Keep identities, keys and backups separate per tenant.
- [ ] **A connector write whose reply was lost** (the connector raised or timed out). From v0.1.1 an exception from the write, or after it, is reported `unknown`, not `failed` or `not_restored`, and the hold keeps its guard. Do not release the hold, and do not apply again under a new operation id. Follow [A write whose reply was lost](#a-write-whose-reply-was-lost-from-v011). A person is still needed while an action stays `unknown`, for example with a connector of your own that has no `read`, a store that cannot be read, or an item that no longer exists after anything but a delete: read the store yourself and record it with `--declare`. `withsay managed incomplete --scope NAME` lists `partly_applied` holds only, not `partly_restored` ones.
- [ ] **Overlapping holds.** From v0.1.1 a restore does not put back what it finds another active hold covers: see [Overlapping holds](#overlapping-holds-from-v011). It finds cover only by the other hold's markers and version tags, and a hold with a different `guard_scope` does not count, so a copy they do not match is put back. Before a restore that another hold may concern, still run `withsay unlearn list` and compare what each hold still in force withheld (`withsay unlearn show --content W-0002`). `restore --from-vault` checks no other hold. In both cases, do not restore while another hold covers the same text. The shipped connectors leave another hold's placeholder alone; make a connector of your own do the same. A hold declared while a store item is being restored is named in the reply's `reasons`, not stopped: plan that hold again.

## After restoring a store from a backup

A backup can bring back text that a hold had withheld, while the hold still reads `applied`. After restoring a store from a backup, do this before any reader uses it. It covers file-channel holds only. Set the scope variables and run it from `$WITHSAY_ROOT`, the directory that holds the files.

1. `withsay unlearn list`. Do steps 2 to 6 for each withholding that is `applied` or `partly_applied`.
2. `withsay unlearn show W --content --out FILE`, with FILE a new file outside the repository.
3. Copy the text under the `subject` line of FILE, up to the first `action` line, into SUBJECT, also outside the repository.
4. `withsay unlearn plan --text-file SUBJECT --label "replay of W" --paths GLOB`. Give `--paths` once for every file pattern to search. SUBJECT holds the text only: give again the `--marker`, `--tag`, `--scope`, `--purpose` and `--scope-file` options of the first plan. Read the plan: it must list every restored file that holds the subject.
5. `withsay unlearn apply P`, where P is the draft the plan printed. Add `--yes` when no terminal is attached. It prints the new id, called NEW here.
6. Delete FILE and SUBJECT. Then run `withsay unlearn verify NEW --request REQUEST` with a positive control. Exit 2 means the subject was found; a `not_observed` result exits 3. Without a control the result is `incomplete`.

REQUEST names each restored file as a route, and one fact the route must still return:

```json
{"routes": [{"kind": "resume", "name": "file:memory/notes.md", "checkpoint_b64": "BASE64"}],
 "control": {"source": {"id": "kept-line", "text": "A line that stays in the file."},
             "markers": ["A line that stays in the file."]},
 "unobserved": []}
```

`BASE64` is the base64 of `{"text": "<the whole file as it is now>"}`.

Do not release the old hold. Name an owner for the old hold and for every route under `routes not observed` or `not tested` (`withsay managed operator`, under Operators, takes the hold's id).

A hold planned with `--no-recovery` has no copy for step 2: plan it from your own record of the subject. A store channel (Mem0, a LangGraph Store, Graphiti, pgvector) is not covered by these steps: plan it again from the application with its connector, and check it there.

## A write whose reply was lost (from v0.1.1)

The action reads `unknown` and counts as held. Do not release the hold, and do not apply again under a new operation id.

1. `withsay --json unlearn show W` lists them under `unresolved`.
2. `withsay unlearn reconcile W` reads file actions itself. For store items, call `reconcile(client, W, connectors)` from the application: each connector reads its item and the daemon classifies what was read. Replaying `apply` with the same `operation_id` then sends what is still pending.
3. If an action stays unknown, read the item yourself and record what it holds: `withsay unlearn reconcile W --declare N=applied|not-applied|restored|not-restored --operator NAME --note TEXT`. It is signed as your statement, not as an observation.

`reconcile` exits 0 when nothing is left unresolved and 3 otherwise. A binary older than this cannot read a vault that holds an `unknown` action, so do not downgrade until none is left.

## Overlapping holds (from v0.1.1)

- `restore` does not put back text that another active hold covers. It lists the action as `still_withheld` with that hold's id and exits 3; `--dry-run` shows `would_stay_withheld`. Restore or release the other hold, then restore the first one again.
- A second hold on an item that already held a placeholder has nothing to put back: its action is `skipped`. End it with `withsay unlearn restore W --release-only`. That stops the hold's guard, so use it only when the hold wrote nothing of its own.
- `restore --from-vault` reads nothing from the ledger, so it checks no coverage by other holds. It says so before it writes. Compare the holds yourself first: `withsay unlearn list`, then `show --content` for each.

## Undoing a strike

`strike --undo` withdraws the correction even when a struck file could not be put back; it names that file. Running it again signs another withdrawal receipt.

## Not covered here

Isolation between operating-system users, machines and processes; the strength of whatever sits behind an external signer; backups, which are yours; a second failure during a recovery.
