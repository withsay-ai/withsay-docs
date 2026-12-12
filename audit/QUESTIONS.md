# Questions for an auditor

Status: written by the project, 12 December 2026, for a reviewer who has not seen the code. These are the places where
the authors are least sure, or where a choice was made that a second reading might reject. The answers are not known
to the authors. Each question names where to look.

## A. What the project's own mutation run found

The mutation suites (`tests/`, run as `REPRODUCE.md` section 5) found eight defects in the readers. Each was fixed where
the fix is local to the parser, and each has a fixed test. They are listed so a reviewer knows what was already
touched and can judge whether the fixes are right.

| # | Reader | What was accepted | Change |
| --- | --- | --- | --- |
| 1 | `bundle.rs`, step 2 | A `proofs.json` that is `{}`, `null`, `[]`, `0` or a string was read as an empty one: no checkpoint, nothing to anchor, and the bundle reported `holds` when the caller supplied the keys. Receipts that were neither proved nor listed in `unanchored` were not noticed when no checkpoint was present. | Refuse a `proofs.json` that is not an object or has no `origin`; with no checkpoint, every receipt must be listed in `unanchored`, and a bundle without receipts and without a checkpoint is refused. |
| 2 | `bundle.rs`, step 2 | `receipts.jsonl` with its lines in a different order than their indexes (the format says index order). | Refuse, naming the line. |
| 3 | `bundle.rs`, step 2 | An `unanchored` list holding values that are not indexes (`[[[0]]]`): the values were dropped without a word. A missing or non-list `items` or `unanchored` (a renamed key) was read as an empty list. | Refuse. |
| 4 | `verify.rs` (ledger) and `bundle.rs` (bundle), step 1 or 2 | A payload signed by a trusted key that holds a byte sequence that is not UTF-8 inside a field the statement reader skips. The JSON reader does not check the bytes of a skipped string. | Refuse a payload that is not UTF-8. |
| 5 | `bundle.rs`, step 2 | Hex in `proofs.json` with upper-case digits, or a pair such as `+f` (the standard library parses both). The spec says lower case. | Lower-case digits only. |
| 6 | `bundle.rs`, trust from the bundle's own keys | Each `keys` entry is `name+<8 hex>+<key>`; the name and the 8 hex digits were not looked at, only the key. | The name must equal `origin` and the digits must be the note key id of the name and key. |
| 7 | `bundle.rs`, steps 1 and 2 | An object in `proofs.json` or in a `receipts.jsonl` envelope that repeats a key: the parser keeps the last value, so a repeated `size` or `index` with another first value was not noticed. | Refuse a repeated key. |
| 8 | `bundle.rs`, step 1 | `receipts.jsonl` with CR LF line ends was read as the LF file (`str::lines` drops the CR). `verify.mjs` refused the same file. | Refuse a carriage return. |

Behaviour change to know about (defect 1): a redacted bundle holds no receipts, and its only check is step 2. When the
ledger's `checkpoints.txt` cannot be read, the writer writes a bundle with no checkpoint (the command exits 4 and says
so), and by the earlier code (read, not re-run) that redacted bundle reported `holds` with nothing checked. It now fails step 2 with "no checkpoint and
no receipts in the bundle: nothing to check". A non-redacted bundle from the same ledger lists every receipt as
unanchored and still holds. Both results are pinned in `bundles_written_from_a_ledger_with_unreadable_checkpoints`.

Not fixed, because the fix is not local to a parser or the file is not part of this package:

- `spec/verifier/verify.mjs` was not hardened. On a bundle whose `proofs.json` is `{}` it stops with an uncaught
  `TypeError` (no reason, a stack trace); on a bundle whose `receipts.jsonl` has two lines swapped it reports `holds`
  (the defects 1 and 2 above, as they stood in the Rust reader), and it holds a bundle whose `proofs.json` repeats a key
  (defect 7). It has not been run against the other fixed cases. On CR LF line ends it refuses where the Rust reader
  used to hold (defect 8), so the two readers differ in both directions until it is changed.
- `lineage.json` and `local.json`: the suite changes them and prints where a changed bundle was still reported as
  holding. Most of those landed on boundary, aggregate and summary nodes, which the output's `carried` list names. A
  direct check of the other fields (a changed `statement`, a node label or id, a story sentence, an evidence receipt or
  kind) showed step 3 or 4 failing. Three fields can change while every step reports ok, and are not in the `carried`
  list: `evidence[].time`, `subject.query` and `input.origin`. `local.json` rows are unsigned by design and several
  of them can change without effect. Adding the three names to `carried` changes the pinned text of every
  `expected.json`, so it was left for the owner.

Question A1: are there changes of the same kind (a wrongly shaped value read as empty, a list read leniently) in the
parts of the bundle reader the mutation cases do not reach, for example in `citations` or `rebuild`?

## B. Canonicalisation

The signature covers the payload bytes exactly as written. No reader re-serialises the payload. The envelope line is
re-encoded and compared byte for byte, which rejects extra fields, a different key order, whitespace and a non-canonical
base64 form.

B1. The statement reader ignores unknown fields and accepts any JSON spacing and field order inside the signed
payload. Is any attack available to someone who holds a signing key, or to a reader that interprets the payload more
loosely than `verify` does (a viewer, an exporter, `open_unverified`), that a canonical-form requirement would close?
Where would you put the check?

B2. Duplicate keys. Run by hand on entry 0 of the golden ledger, re-signed (pinned by `statement_reader_on_hand_picked_inputs`
in `mutation_ledger.rs`): a repeated `kind` and a repeated key inside `claim.object` (a struct) are refused. A repeated
key inside `probe.inputs` or `probe.observed` (a free-form value) is read and the last one wins. `verify.mjs` also keeps
the last. A reader that keeps the first would see another receipt. This was not changed: spec section 5 has no
canonical form for the payload, and the key holder is the only party who can write such a payload. Should the payload
be required to be free of repeated keys?

B3. `bundle.rs` decodes base64 itself and accepts missing padding and non-zero trailing bits, while the ledger reader
requires the canonical form. In a bundle the leaf hash is taken over the line as it is, so a non-canonical line fails
its proof when it is covered. Is there a case where an uncovered (unanchored) receipt gains anything from this?

B4. Numbers. Run by hand on the same entry (same test): `"index":-0`, `0.0`, `0e0`, `00` and a value past 2^64, and
`"duration_ms":-0` and `412.0`, are all refused. Are there readers of these fields elsewhere in the pack that take a
float?

## C. Domain separation

One seed signs three message shapes: the DSSE PAE of a receipt (`DSSEv1 <len> <type> <len> <body>`), the text of a
checkpoint note (origin line first), and the Ed25519ph digest of a note in an optional transparency-log submission.

C1. The PAE cannot be mistaken for a note text because an origin may not contain a space and the PAE starts with
`DSSEv1` and a space. Is that argument complete? Does anything on the write path accept an origin another reader would
read differently, or a `payloadType` that makes a PAE look like a note?

C2. Is it acceptable that the receipt key and the checkpoint key are the same key? What would separating them cost
the format?

C3. The note key id is four bytes of a hash. It selects among keys and is not itself a protection. Is anything
treating it as one?

## D. Key rotation

D1. After a `key_rotation` receipt the old key stays in the trusted set, and entries signed by it are still accepted
(`verify.rs`: `keys` only grows). The fixture `retired-key` relies on this. Should the format say that a key is
retired from index N, and what would a verifier do with a receipt that the old key signed afterwards?

D2. Spec section 11 step 1 says the contract does not define when a checkpoint counts as later than an entry and calls
other readings unspecified. A rotation receipt is trusted when a key already trusted signs it. A checkpoint is trusted by a key whose
`added_at` is not after the checkpoint size; a receipt is trusted by any key present when the line is read. Is the
asymmetry intended and sufficient? What happens when the rotation entry sits exactly at a checkpoint boundary?

D3. A bundle check never follows a rotation from a key you give it: the caller lists every key that signed a cited
receipt. Is that the right choice for a bundle that cites receipts on both sides of a rotation?

## E. Truncation and rollback

E1. A ledger cut back to an earlier checkpoint, in both files, verifies. A `checkpoints.txt` cut back alone verifies
with a warning ("3 entries after the last checkpoint"), `unchecked_tail > 0` and exit 0. Should the second case fail by default? Which flag or anchor should be required
before a result of `ok` can be shown?

E2. A checkpoint is written only when entries were appended. Is there a sequence of writer crashes (a line appended,
no checkpoint, then a second writer) that leaves a ledger a verifier refuses although nothing was altered? The
restart behaviour of the writer is in `ledger.rs`.

E3. The anchors (a pushed ref, a log entry) are checked by `verify --against`. Is the comparison in `anchor.rs`
strict about the size and root of the newest anchored checkpoint against the local file? The log anchor has not been
confirmed against a public instance.

## F. Replay and copying

F1. Receipts carry the origin and the index, and the chain links each receipt to the one before. A receipt copied
into another ledger with the same origin and index (a fork of the same repository identifier) verifies if the earlier
entries match. Is the origin, a lower-cased ULID, enough to tell two ledgers apart, and does anything let two writers
share one?

F2. A bundle states the receipts it cites by index. Can a bundle cite a receipt from one ledger and a checkpoint from
another that share an origin string?

## G. Things the authors did not try

- Differential tests of the two readers beyond the seven bundle fixtures and four ledger vectors.
- Any input that is large enough to exhaust memory. The readers load a whole file; there is no size limit in the format.
- Timing differences between a refusal at one step and another.
- Concurrent writers: the writer takes a file lock; the verifier does not.
- The Windows build.
