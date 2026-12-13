# Audit scope

Status: material for an independent reviewer, written 12 December 2026. No outside party has reviewed the formats or the
code listed here. This pack makes a review cheaper to start; it is not a review and it does not say the formats hold up.
Read `THREAT-MODEL.md` for the limits the project states about itself.

Withsay.ai records signed receipts about what an agent claimed and what a probe observed. It does not change a model's
weights and nothing in this pack says it does. The formats below carry records; they do not carry any guarantee about a
model.

## In scope

Each item names the bytes, the document that defines them, the code that reads or writes them, and the vectors that
exist for them. Line counts change; the file list is pinned by the hashes in the pack (`MANIFEST.sha256`).

| Format | Defined in | Code | Vectors and fixtures |
| --- | --- | --- | --- |
| Receipt (in-toto Statement v1 with the Withsay predicate), kinds `verdict`, `erratum`, `key_rotation` | `spec/receipt-v1.0-rc1.md` sections 6 and 7, `spec/schemas/` | `crates/withsay-core/src/receipt.rs`, `crates/withsay-ledger/src/verify.rs` (`check_entry`) | `spec/vectors/ledger/` |
| Ledger line: one DSSE envelope per line of `entries.jsonl`, the PAE, the receipt hash and the hash chain | spec sections 3, 5 and 8 | `crates/withsay-ledger/src/dsse.rs`, `ledger.rs`, `verify.rs` | `spec/vectors/vectors.json`, `spec/vectors/ledger/` |
| Merkle tree (RFC 6962 leaves and nodes, inclusion and consistency proofs) | spec section 9 | `crates/withsay-ledger/src/merkle.rs` | `spec/vectors/vectors.json` |
| Checkpoint note: the seven-line C2SP signed note with the `config-sha256` line | spec section 10 | `crates/withsay-ledger/src/checkpoint.rs` | `spec/vectors/ledger/*/log/checkpoints.txt` |
| Origin file and the three-file layout | spec section 3 | `crates/withsay-ledger/src/ledger.rs` (`read_origin`) | `spec/vectors/ledger/*/log/origin` |
| Key lines, key ids, note key ids | spec section 4 | `crates/withsay-ledger/src/keys.rs`, `checkpoint.rs` (`note_key_id`, `vkey`) | `spec/vectors/vectors.json` |
| Key rotation: a `key_rotation` receipt signed by a key already trusted adds `new_key` for later entries and checkpoints | spec sections 4 and 11 step 1 | `crates/withsay-ledger/src/verify.rs` (the `keys` and `added_at` lists) | the golden ledger (entry 2), `spec/lineage/bundles/*-rotation`, `retired-key` |
| Evidence bundle: `proofs.json`, `receipts.jsonl`, `lineage.json`, `local.json` and the offline check | `docs/design/lineage.md` section 7, `spec/lineage/bundles/README.md` | `crates/withsay-cli/src/bundle.rs` | `spec/lineage/bundles/` (seven bundles with expected output) |
| Anchors of verify step 6: a pushed checkpoint file and a transparency-log entry | spec section 11.1 | `crates/withsay-ledger/src/anchor.rs`, `crates/withsay-cli/src/anchor.rs` | `crates/withsay-cli/tests/anchor.rs` (stand-ins only) |
| The second reader | `spec/verifier/README.md` | `spec/verifier/verify.mjs` | `spec/verifier/verify.test.mjs` |

The DSSE envelope is standard DSSE v1.0 around an in-toto Statement. The audit question is how Withsay.ai uses it (one
signature, a fixed key order, a byte-for-byte re-encoding check), not whether DSSE itself is sound.

## Behaviours inside the scope

- What `withsay verify DIR --key KEY` reports for a ledger, step by step (`verify.rs`): keys, envelopes, roots,
  consistency between checkpoints, chain and errata.
- What `withsay lineage --check-bundle DIR [--key KEY]` reports for a bundle, step by step (`bundle.rs`): signatures,
  inclusion, citations, rebuild. The fields it carries without checking are listed in its own output (`carried`).
- What each reader refuses and the reason it gives. The mutation suites in this pack exercise that.

## Out of scope, and why

| Item | Why it is outside this pack |
| --- | --- |
| Ed25519, SHA-256, base64 as primitives | Taken from `ed25519-dalek`, `sha2` and `base64`. An auditor may review how they are called (`verify_strict`, the lengths checked) but not the libraries. |
| The probes and the claim extractors | They decide what a receipt says, not how a receipt is stored or checked. A receipt that states a probe result says nothing about whether that result was true. |
| The daemon, the hooks, the harness clients, the MCP server | Not part of the bytes a verifier reads. |
| `index.sqlite` | A cache rebuilt from `entries.jsonl`. The verifier never reads it. |
| The key store (`<key_dir>/key`) beyond its file format | Storage in the operating system keychain is not implemented. File mode and location are in the threat model. |
| The hosted network behaviour of a public transparency log | The anchor code is tested against local stand-ins only. See `THREAT-MODEL.md`, "What has not been observed". |
| The withholding, revocation and strike features as product behaviour | Their receipts are in scope as receipt content (spec sections 6.5 and 6.6). Whether a channel was acted on is not something a verifier reads from the format. |
| Anything about model weights | Withsay.ai cannot change them and the formats say nothing about them. |

## What the pack contains

`make_pack.sh` writes `audit-pack.tar`. Every member keeps its path in the repository, so a member can be compared with
the checkout by path. `MANIFEST.sha256` is the first member and lists the SHA-256 and path of every other member.
`check_pack.py` re-hashes a tar, or an extracted pack, against that manifest, with `--tree` against a checkout, and with `--rev` against the commits the manifest states. `make_pack.sh` refuses to pack bytes that differ from the pinned revision unless it is given `--dev`, which labels the pack non-release.

| Paths in the tar | Content |
| --- | --- |
| `docs/audit/` | This file, `THREAT-MODEL.md`, `REPRODUCE.md`, `QUESTIONS.md` |
| `docs/design/contract.md`, `docs/design/lineage.md` | The byte-format decisions the spec follows, and the bundle design |
| `spec/` | The receipt specs, schemas, vectors, bundle fixtures, the second verifier |
| `crates/*/src/`, `crates/*/Cargo.toml`, `Cargo.lock` | The source files named in the table above, copied unchanged, and the dependency pins |
| `crates/*/tests/` | The existing ledger, anchor and bundle tests and the mutation tests with their helper |
| `scripts/audit/` | The two scripts |
| `MANIFEST.sha256` | One line per member, and comment lines with the revision, the submodule commits it pins, any non-release label and the size of the Rust source in scope |

## Size of the code in scope

Counted at pack time by `make_pack.sh` and printed in `MANIFEST.sha256` as a comment line (Rust source files in the
pack, tests excluded). It is a rough measure for quoting a review; it is not a claim about complexity.
