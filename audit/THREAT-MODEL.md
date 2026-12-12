# Threat model for the receipt formats

Status: the project's own statement, 12 December 2026. Nobody outside the project has reviewed it. It lists what the
formats are meant to make visible, who can do what, and where the design stops. Where this file and the code differ,
the code is what runs and this file is wrong; please report the difference.

Withsay.ai records what an agent said it did and what a probe observed. It changes no model weights and the formats
carry nothing about weights. A receipt shows who signed which bytes and that those bytes were not changed afterwards.
It does not show that what the bytes record was true.

## Assets

| Asset | Where it lives | What depends on it |
| --- | --- | --- |
| Signing seed | `<key_dir>/key`, base64 of 32 bytes, file mode 0600, outside the repository | Every receipt and checkpoint signature. Whoever holds it can write any receipt that verifies. |
| Ledger files | `.withsay/log/{origin,entries.jsonl,checkpoints.txt}` | The record itself. Append-only by convention; nothing enforces it. |
| Trusted key set | Held by the verifier: `--key` arguments, or `key.pub` beside the signing key | What a result means. A key taken from the thing being checked proves nothing about who signed. |
| Anchor copies | A pushed git ref, a transparency-log entry | The only copy of a checkpoint that the writer cannot rewrite alone. Optional. |
| Evidence bundle | A directory handed to a third party | What that party can check without the ledger. |

## Who can do what

| Actor | Can | Cannot, by the format |
| --- | --- | --- |
| Reader of a bundle or ledger, no key | Check signatures, inclusion and chain against keys they hold | Learn whether the keys they were given are the right ones |
| Someone who can write `.withsay/log/` but does not hold the seed | Change, drop, repeat or reorder bytes; in the single changes the mutation suites tried, the readers refused each one that reaches a covered entry or a checkpoint | Produce a signature. Cut the end off both files at a checkpoint boundary: the result is a shorter valid ledger (see "Truncation") |
| Holder of the seed | Write any receipt, rewrite the whole ledger from index 0, sign new checkpoints, add a key by rotation | Change a checkpoint someone already holds an anchor copy of, without that copy then disagreeing |
| An agent running as the same user as Withsay.ai | Everything the seed holder can, by reading the seed; also edit hooks and config | Nothing the format can prevent. See "The same-user limit" |
| Whoever builds a bundle | Choose which keys appear inside `proofs.json`. With no `--key`, the check trusts those keys and says `signer_unconfirmed` | Make a bundle check report `holds` unless the checker supplies the keys |
| The operator of a transparency log or a git remote | Refuse, delay or drop a submission | Alter what a verifier recomputes from the ledger files |

## What the formats are meant to make visible

1. Any change to a covered entry line, after the fact, by a party without the seed. A line is bound three ways: the
   signature over the PAE, the leaf hash in the Merkle tree, and the `prev_receipt` link of the next line.
2. Insertion, dropping, repetition or reordering of lines inside the range a checkpoint covers. The checkpoint root and
   the chain both change.
3. A checkpoint whose root or size does not match the entries, or whose signature is by an untrusted key.
4. A checkpoint that does not extend the one before it (step 4 recomputes the consistency proof from the leaves).
5. An erratum that cites a receipt that is not an earlier `CONTRADICTED` receipt of its claim.
6. In a bundle: a receipt changed since the bundle was made, a receipt with no proof, an inclusion proof that does not
   reach the signed root, and receipts out of index order or a `proofs.json` that is not an object.

## Where the design stops

### The same-user limit

The agent being checked runs on the same machine, as the same user, as Withsay.ai. If it can read `<key_dir>/key` it
can sign. If it can write the ledger and the config it can rewrite the history from index 0 with a new key and a new
checkpoint list, and a verifier given that new key will accept it. Withsay.ai is built for agents that are mistaken or
over-confident. Against deliberate tampering it only makes the change leave a trace: a ledger a verifier has already
seen, or an anchor copy, will disagree with the rewrite. This is stated in the README ("What it does not defend
against") and is repeated here so a reviewer does not have to look for it.

### Truncation

Entries and checkpoints are separate files. Cutting both back to a size where a checkpoint exists gives a ledger that
verifies, with fewer entries (run on the golden ledger: two entries and the first checkpoint verify, exit 0). Cutting
`checkpoints.txt` back to an earlier record while leaving `entries.jsonl` gives a ledger that verifies with a warning,
an `unchecked_tail` greater than zero and exit 0 (the mutation suites count these as the valid shorter checkpoint
lists). Spec section 11 step 3 makes the tail a warning on purpose: a crash can leave entries that the next writer
covers. Spec section 12 says what follows: consistency proofs prove nothing about entries after the last checkpoint,
and nothing against someone who rewrites both files with the same key. Only a copy held elsewhere (an anchor, or an
earlier bundle) shows that a longer ledger once existed, and only for the checkpoints it covers. The verifier does not
know how long the ledger ought to be.

### Replay and copying

Spec section 12 says an old `VERIFIED` receipt cannot pass as new work unnoticed because it is bound to its session and
turn ids, its position in the chain and the probe's `started` time; those are fields a reader compares by hand, not
something `verify` checks. A valid ledger copied to another place verifies there. The origin (`withsay.local/<repo-id>`) is inside every signed
receipt and checkpoint, so entries cannot be moved between ledgers with different origins, but nothing ties an origin
to a machine or a person. A receipt is evidence about one ledger.

### Keys and rotation

Rotation adds a key. No receipt retires one. After a `key_rotation`, a receipt signed by the old key is still accepted
by `verify`, because the old key stays in the trusted set. The fixture named `retired-key` shows both keys in use. If
an old key leaks, the format has no way to say "this key signed nothing after index N". This is a gap in the design
and `QUESTIONS.md` asks about it.

Checkpoint signatures follow `added_at`: a key added by the receipt at index i is trusted for checkpoints of size i+1
or more. Receipt signatures have no such bound; any key in the set at the time that line is read is accepted, and the
set is built in line order.

### One key, three message shapes

The same Ed25519 seed signs the PAE of a receipt, the text of a checkpoint note, and (for the optional transparency-log
submission) an Ed25519ph digest. The first bytes differ by construction: a PAE begins with `DSSEv1` and a space, a note
begins with the origin, and the origin may not contain a space (`read_origin`). The prehashed variant is a different
algorithm and does not share signatures with the plain one. Whether this is enough separation is a question for the
reviewer, not a finding.

### Signature strictness

The Rust reader verifies with `verify_strict`. Spec section 11 step 2.3 leaves "strict RFC 8032 or cofactored" open.
`verify.mjs` uses the platform's `node:crypto` verification. A signature that one accepts and the other refuses is
possible in principle; no such signature is in the vectors.

### Time

Timestamps in a receipt (`probe.started`) are the writer's clock. No trusted time source is used by any reader. A
receipt shows an ordering inside one ledger, not a time.

### What a bundle check carries

`withsay lineage --check-bundle` prints a `carried` list: fields it takes from the bundle without checking. The
mutation suite changed bytes of `lineage.json` and `local.json`. Three fields outside that list can change while every
step reports ok: `evidence[].time`, `subject.query` and `input.origin`. The signed receipts carry the time and the
origin, so a reader who relies on those two fields in `lineage.json` relies on the bundle's author, not on the
signatures. `local.json` is unsigned by design. `QUESTIONS.md` section A lists this with the other findings.

### Parser behaviour that is by design

- A signed payload is accepted in any JSON spacing and field order, and unknown fields are ignored (spec section 5:
  there is no canonicalisation step). Two readers can differ on a payload that uses duplicate keys inside a map-valued
  field, because each keeps the last value. Both are in the pack: Rust and `verify.mjs`.
- `verify.mjs` does not rebuild the lineage graph (steps 3 and 4 are skipped), so it cannot confirm those steps.
- `verify.mjs` was not part of the hardening pass. Two inputs the Rust bundle reader now refuses (a `proofs.json` of
  `{}`, and `receipts.jsonl` with two lines swapped) are not refused by it: the first ends in an uncaught `TypeError`,
  the second in `holds`. The two readers therefore differ on those inputs until the second one is changed.

## What has not been observed

- No independent party has reviewed these formats or this code.
- No second implementation written by a different team exists. `spec/verifier/verify.mjs` is by the same authors.
- The transparency-log anchor has not been confirmed against a public instance.
- The mutation suites change one thing at a time, in the files and fields they know. They show that those readers refused
  those inputs. They do not show that no other input is accepted, and they do not cover the writer.

## Wording

This file states what the project designed the formats to show, who can defeat each part, and what has not been looked
at. It makes no claim that anyone outside the project has reviewed the formats.
