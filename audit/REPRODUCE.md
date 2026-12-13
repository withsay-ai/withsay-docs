# Reproducing the vectors and running every reader

Every command below runs offline from the root of a checkout of the repository. Cargo commands use `--offline` and need
the dependencies already in the local registry cache. Nothing here contacts a network, a provider or a log.

The pack is files to read and to hash. From an extracted pack, sections 1 (vector regeneration), 3 (the second
reader), 6 (`check_pack.py --dir .`) and the reading of the documents work with Python and Node alone. Sections 2, 4
and 5 need the Rust workspace: the pack carries the source files in scope and `Cargo.lock`, not the workspace manifest
or the other crates, so cargo cannot build from it.

Needs: a Rust toolchain that satisfies the workspace `rust-version`, Node 20 or later (`node:test`), Python 3.9 or
later with the `cryptography` package (`jsonschema` is optional; without it the schema checks are skipped and the
script says so).

Use a scratch build directory so nothing is written beside other work:

```
export CARGO_TARGET_DIR="$PWD/target" CARGO_PROFILE_DEV_DEBUG=0
cargo build --offline -p withsay-cli          # makes target/debug/withsay
W="$PWD/target/debug/withsay"
KEY="$(cat spec/vectors/ledger/trusted.pub)"
```

## 1. Regenerate the vectors

```
python3 spec/vectors/gen.py
```

It rewrites `spec/vectors/vectors.json`, `spec/vectors/ledger/**` and `expected.json` from fixed seeds (the RFC 8032
test keys), after checking the contract values hard-coded in the script. The output is deterministic. In a git
checkout, `git diff --exit-code -- spec/vectors` must print nothing afterwards. In an extracted pack, run
`python3 scripts/audit/check_pack.py --dir .` instead: it re-hashes every file against `MANIFEST.sha256`.

The ledger vectors were written by the script and checked by the script's own reference verifier. They were not
written by the Rust writer. That is a property of the vectors, not a finding.

## 2. Run the Rust ledger reader on them

```
$W verify spec/vectors/ledger/valid             --key "$KEY"     # exit 0: ok, 5 entries, 2 checkpoints
$W verify spec/vectors/ledger/tampered-entry    --key "$KEY"     # exit 4
$W verify spec/vectors/ledger/tampered-checkpoint --key "$KEY"   # exit 4
$W verify spec/vectors/ledger/dropped-entry     --key "$KEY"     # exit 4
cargo test --offline -p withsay-ledger                           # unit, integration, property and mutation tests
```

`spec/vectors/ledger/expected.json` names, for each case, whether it must verify and which step must fail. The `valid`
ledger has a key rotation at entry 2: entries 3 and 4 and the second checkpoint are signed by key B, which a verifier
given only key A learns from that receipt.

## 3. Run the second reader on the same ledgers

```
node --test spec/verifier/verify.test.mjs
node spec/verifier/verify.mjs spec/vectors/ledger/valid --key "$KEY"
```

`verify.mjs` shares no code with the Rust reader and was written from the spec. The same authors wrote both. It skips
steps 3 and 4 of a bundle check (the graph rebuild) and says so.

## 4. Check the bundles

```
for d in own-key before-rotation after-rotation retired-key redacted changed-byte missing-proof; do
  args=(); while IFS= read -r k; do args+=(--key "$k"); done < spec/lineage/bundles/$d/keys.txt
  (cd spec/lineage/bundles/$d && "$W" lineage --check-bundle bundle "${args[@]}" --json)
done
cargo test --offline -p withsay-cli --test bundle_check
```

Run it with bash or zsh. The output of each run, apart from `verified_at`, equals `expected.json` in the same directory. The keys of a fixture
are the lines of its `keys.txt`; an empty file means no `--key`, and the result is then `signer_unconfirmed`.
Fixtures are written by the binary over a throwaway ledger with fresh keys, so regenerating them gives different bytes
(`WITHSAY_WRITE_BUNDLE_FIXTURES=1 cargo test --offline -p withsay-cli --test bundle_check fixtures_are_regenerated`).
The committed bytes are what the pack hashes.

## 5. Run the parser mutation suites

```
cargo test --offline -p withsay-ledger --test mutation_ledger -- --nocapture
cargo test --offline -p withsay-cli    --test mutation_bundle -- --nocapture
```

Both are deterministic. `SEED` (default 1) and `ROUNDS` change the random part:

| Variable | Ledger suite | Bundle suite |
| --- | --- | --- |
| `ROUNDS` default | 500 per file and per phase | 150 per fixture file |
| `ROUNDS` large | 6000 or more also changes every byte of `entries.jsonl` once (the default changes every fifth) | more random cases per file |
| `SEED` | the random streams of phases B, C and D | the random streams of the file cases and the `--key` cases |

What each case is:

- Ledger, phase A: every byte of `origin` and `checkpoints.txt` changed once; every truncation length; the same for
  every fifth byte of `entries.jsonl`; every line of each file dropped, repeated, or swapped with its neighbour.
- Ledger, phase B: random changes (a flipped byte or bit, a cut, a dropped or repeated range, a repeated, swapped or
  copied line, invalid UTF-8 bytes, a number replaced by `-0`, `1e999`, `18446744073709551616` and similar, an
  oversize run up to 1 MiB, a literal replaced by a nested value up to 400,000 levels deep, a run of unmatched
  openers, a repeated `"key":value` pair, a NUL, CR or LF, a replaced file).
- Ledger, phase C: one entry's signed payload changed and signed again with the test key, so the statement reader runs
  past the signature check. The entry is then different, so the chain and the Merkle root must fail whatever the
  reader does with the payload.
- Ledger, phase D: `Checkpoint::parse_all`, `PublicKey::parse_line` and `open_unverified` called directly.
- Bundle: the same mutators on `proofs.json`, `receipts.jsonl`, `lineage.json` and `local.json` of three fixtures,
  with the binary run once per case and a 30 second limit; a mutated `--key` argument; fixed cases for the
  defects listed in `QUESTIONS.md`.

A case counts as a failure when the reader panics, runs too long, ends without a reason for its refusal, or reports a
changed ledger or bundle as holding. A failure writes the mutated files under `target/mutation-failures/` with the
seed in the directory name.

## 6. Build and check the pack

```
sh scripts/audit/make_pack.sh audit-pack.tar
python3 scripts/audit/check_pack.py audit-pack.tar --tree . --rev
```

`make_pack.sh` packs only the pinned revision: `HEAD` for a core file, and for a file of a submodule (`docs/`) the
commit that `HEAD` pins. When a member differs from that, or its submodule is checked out at another commit, it lists
what differs, writes no pack and exits 1. It also exits 1 when a submodule that holds a member is not checked out, its
pinned commit is not available, or a listed member is missing. `sh scripts/audit/make_pack.sh --dev audit-pack.tar`
packs differing files anyway: the manifest then says `# pack: non-release` and has one `# differs: <path>` line for
each, and that pack is not a release pack.

`check_pack.py --rev` reads the revision and the submodule commits from the manifest and compares every member with its
content at those commits, in the `--tree` checkout (the current directory without `--tree`). A commit that is not
available there is a failure.

`check_pack.py` re-hashes every member against `MANIFEST.sha256` and, with `--tree`, against the file of the same path
in a checkout. It prints the hash of the manifest itself. A match shows the bytes are the bytes named; it does not show
who made the manifest. Compare that hash with one you were sent through another channel.

## What a successful run shows

That these readers, on these inputs, give the results listed. It does not show that the formats are sound or that no
other input is accepted. See `THREAT-MODEL.md`, "What has not been observed".
