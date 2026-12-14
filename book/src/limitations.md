<!-- Written by book/sync.py from site/content/docs/limitations.mdx; edit that file. -->
# Know what remains unverified

withsay is an early release (0.x): the CLI, the client APIs and the formats may change before 1.0. Limits are grouped by claim, integration and storage route.

## Limits by claim

### Known false-contradiction risk

- **"All tests pass" is CONTRADICTED and nothing failed.** A skipped or permanently ignored test (Rust `#[ignore]`) contradicts every claim with "all", as designed. Action: claim "tests pass", VERIFIED with the skip count. Evidence needed: none, this is the rule.
- **CONTRADICTED for a call that was made.** An OpenTelemetry export vouched `"full"` that is missing calls (a sampled-out span) can contradict wrongly. Without a vouch, ingest never contradicts. Action: Vouch `"full"` only for an unsampled export. Evidence needed: Proof that the export holds every call.
- **An erratum says "was false" about a claim that held when first checked.** A re-probe by `withsay check` that turns a claim CONTRADICTED creates an erratum with the same line as any other: `"<claim>" was false on <date>: <reason>`. The date is the UTC day of the CONTRADICTED receipt the erratum cites, which is when the re-probe ran, not the day the claim stopped holding. Action: Run `withsay lineage E-0042` with the erratum's id. An earlier VERIFIED receipt, then STALE, means the claim stopped holding; with no earlier VERIFIED, the ledger does not show that it ever held. Evidence needed: A different line for the two cases; none is built.

### Tier 0 is not the world

- **VERIFIED, and nothing changed.** Tier 0 means consistent with the run's own tool calls. A tool that reports success falsely still passes. Action: Confirm actions that matter in the system of record. Evidence needed: A read by something other than the tool.
- **A claimed write that was never made is UNVERIFIABLE through the MCP proxy.** The proxy cannot see the agent's other tools. Action: Use a framework adapter. Evidence needed: A trace of every call.
- **VERIFIED for `A-17` after a call on `A-170` whose result mentions `A-17`.** Without `id_arg`, the call's result may name the id as well as its arguments: creation tools return it only there. Action: Set `id_arg` in the tool's [contract](https://withsay.ai/docs/concepts/verdicts/#tool-contracts); that argument alone is then read. Evidence needed: The id in a declared argument.
- **VERIFIED for `A-17` proved only by an `a-17` call.** The daemon reads ids without regard to case, on purpose, so `witness` and `run_verified` accept it. Action: If case tells two records apart, compare the call's id yourself. Protected delivery is to hold it as `target_ambiguous` when both forms are in the trace; that is not in the released core yet. Evidence needed: A byte-equal id in the call.

### Lineage

- A lineage draws what one ledger recorded. Whether a hook sent an answer back, whether an erratum was shown to a later session, whether a write-back was refused and what a memory store holds now leave no record in the ledger, so they are drawn as gaps labelled "not recorded", never as events.
- Local evidence (`occurrence` and `strike` rows of `index.sqlite`) is unsigned and is rewritten by every re-trace. `--signed-only` keeps it out of the picture.
- `seen again` and `checked against` join on equal hashes. The first can join unrelated sessions that wrote the same text; the second cannot see a document that changed by one byte.
- Verification state is a snapshot taken when the file was written. Anchoring to a git remote is not checked by this command, and the Rekor result is read from local files only.
- A subject document draws at most 400 nodes by default (2,000 at most) and 2,000 evidence rows. What exceeds that is folded into counted nodes; a CONTRADICTED verdict, a leak, an erratum, an act, a gap and the summary are never folded.
- `--check-bundle` re-checks signatures, inclusion, citations and a rebuild from the receipts the bundle holds, against the keys you give it. With only the bundle's own keys the result is `signer_unconfirmed`, not `holds`, because whoever made the bundle chose them; `--require-key` refuses that case. It follows no key rotation from a key you give it: list every key that signed a cited receipt.
- `--check-bundle` does not re-check the whole-log fields (`input.entries`, the log and checkpoint hashes, `ledger`, each evidence `chain`, `seq`, aggregate and boundary nodes, the count of other versions of a source name), and it prints that list every time.
- A log line this version cannot decode (for instance a claim type from a newer version) is drawn as an unreadable evidence row, not skipped.
- It is a picture of one ledger. It says nothing about other ledger roots, machines or tenants, and it does not say a system, a tenant or an answer is fine.

## Limits by integration

### Claude Code facts

- **A long test probe is cut off.** The background `--slow` handler stops at 600 s. Action: Above a `probes.test.timeout_s` of about 570 s, set `timeout` on the handler. Evidence needed: A run that finishes at that length.
- **No rewake in `claude -p`.** Async hooks are killed at teardown. Action: Use an interactive session for background checks. Evidence needed: A rewake seen in print mode.
- **`file.write` and `git.commit` are UNVERIFIABLE after `clear` or `fork`.** The hook matcher omits those `SessionStart` sources: no errata, no snapshot. Action: Start a new session before work you need checked. Evidence needed: A snapshot taken for those sources.
- **A blocked structured-output run does not continue.** The block is ignored; the erratum arrives at the next session start. Action: Check `withsay errata --list` before using the output. Evidence needed: A block that such a run obeys.
- **`SubagentStop` sees fewer claims.** A subagent's last message may be only its closing text. Action: Have the parent state the result itself. Evidence needed: The full message in the hook input.
- **The write happened although `PostToolUse` refused it.** The refusal only adds the reason beside the result. Action: Gate the write before it runs. Evidence needed: None: the hook runs after the tool.

### Per integration

- **[Claude Agent SDK](https://withsay.ai/docs/frameworks/claude-agent-sdk/#withholding-a-subject): `withhold_context=True` raises `ValueError`.** No hook can rewrite the context a live session holds. Action: Restart the sessions the plan names. Evidence needed: A hook that rewrites context.
- **[OpenAI Agents SDK](https://withsay.ai/docs/frameworks/openai-agents/#withholding-a-subject): a tool result keeps the subject.** No tool result is rewritten; `withhold_context` is an option of `run_verified` only. Action: Pass `withhold_context=True` to `run_verified` for model inputs. Evidence needed: A tool-result rewrite.
- **[Deep Agents](https://withsay.ai/docs/frameworks/langchain/#withholding-a-subject): a sub-agent is not guarded.** It does not inherit its parent's middleware. Action: Give each sub-agent its own. Evidence needed: Inherited middleware.
- **[Mem0](https://withsay.ai/docs/memory/mem0/#withholding-a-subject): old text survives.** `history` rows keep the replaced text, including after a delete, and an OSS restore leaves `withsay_withheld` set to null. `reprobe` never claims a route is complete. Action: Treat the history table as holding the subject. Evidence needed: A run against a real Mem0 store.
- **[MCP proxy](https://withsay.ai/docs/frameworks/mcp/#withholding-a-subject) and [OpenTelemetry](https://withsay.ai/docs/frameworks/opentelemetry/#withholding-a-subject): other content passes.** `--withhold` covers text results of `tools/call` only; an `--otel-file` is found and never edited. Action: Handle other parts and the file yourself. Evidence needed: Coverage of other result parts.

### Not confirmed

Until a run against the real product is recorded for an item, treat it as unsupported and check its work with `withsay check`.

- Codex hook event names and `Stop` input fields. `withsay init --harness codex` writes `.codex/hooks.json` from an unconfirmed design; Codex runs a new or changed hook only after you trust it in `/hooks`.
- OpenCode event shapes, and whether an idle handler can read the last assistant message. The shim is `plugins/opencode/withsay.ts`. OpenCode cannot be kept working by a hook, so a contradiction there never blocks.
- Hook support in Cursor, Gemini CLI, Copilot CLI, Amp, Aider, Cline and Goose: not supported and not planned before v1.0. `withsay check` works with any agent's text from your shell.
- The pgvector connector has not run against a hosted or production PostgreSQL. A suite runs it on a local PostgreSQL 16 with a stand-in daemon.

### Protected delivery

*Added in v0.1.0.* [`run_protected`](https://withsay.ai/docs/frameworks/openai-agents/#protected-delivery) (OpenAI Agents adapters) does not cover the cases below.

- A write tool with no contract: it is treated as a read.
- A write that failed or timed out being issued again. Without `operations` and `idempotency_arg`, a send-back lets the model call the write tool again, up to `max_retries + 1` times. For a tool that is not idempotent use `assurance="high"` or `max_retries=0`.
- Hosted tools, handoffs and streaming.
- Durable idempotency: the operation id is not stored, and nothing stops your code from running an operation twice.
- An action performed in an earlier run of the same conversation: it must be performed again or confirmed by your code.
- A tool result longer than 4,096 characters: the answer is held, because the `done` condition cannot be read.
- A tool that reports success falsely.
- A result about another record. The `done` condition is read without checking that the result describes the record claimed, so a call for one order whose result says another is cancelled counts as proof for the first.
- A later return that is not done. It does not revoke an earlier success of the same tool on the same record.
- Targets and tool names the daemon reads as one: two targets of a tool that differ only in case, punctuation or characters outside ASCII are refused, as is a target with no ASCII letter or digit, two tool names that differ only that way or by an `mcp__<server>__` prefix, and a tool named that way over a contracted one.
- In TypeScript, the calls of a run that fails or stops for an approval before its check are not added to the session's trace, which then reports partial coverage.

`run_verified` is unchanged: an UNVERIFIABLE answer is released. In each case above, confirm the operation in the system of record before you tell anyone it happened; lifting a limit needs a test that shows the case held or confirmed.

## Limits by storage route

- **A withdrawn fact comes back in other words.** Only literal copies, tagged items and declared derivatives are reached. Action: Run `verify` on each route; read `not_observed` as unknown. Evidence needed: a matcher of meaning; none is built.
- **Another writer's edit is lost.** A LangGraph `BaseStore` has no conditional write. Action: Pass `compare_and_set`, or set `require_conditional=True`. Evidence needed: A conditional write in the store.
- **A correction recorded during a write is missed.** A correction recorded between a write's check and its recheck is found at the next strike or scan, not by the recheck. This is the recheck under `on_incomplete="stop"`. Action: Run `strike(apply=True)` again after concurrent corrections. Evidence needed: A recheck that also reads corrections.
- **A half-written ledger line stops new receipts.** A daemon or machine stopped in the middle of an append can leave `log/entries.jsonl` ending in an incomplete line. Every later write is then refused with `log/entries.jsonl ends with an incomplete line`. Receipts already written stay in the file and are still checked, but `withsay verify` fails on such a ledger and reports `incomplete last line at byte N`. No command repairs it ([issue #13](https://github.com/withsay-ai/withsay/issues/13)). Action: Keep a copy of the damaged file. For a managed scope, follow "Truncated tail" in the [operator runbook](https://github.com/withsay-ai/withsay-docs/blob/main/ops/RUNBOOK.md). Evidence needed: A repair command that keeps the cut bytes; none is built.

### Withholding a subject

Withsay cannot make a model forget. `withsay unlearn` withholds a subject from the channels you show it, checks answers for it, and keeps a record. A model that was trained or fine-tuned on the subject, a provider's logs and caches, a paraphrase nobody tagged, and a copy on a channel you did not give are not reached. A result of `not_observed` is not evidence of absence.

#### Never reached

`plan`, `apply` and `show` print this list, and the receipts of a withholding carry it. It is the same text in Rust, Python and TypeScript.

1. trained or fine-tuned model weights
2. provider-side logs, retention and abuse-monitoring copies
3. provider and harness prompt caches
4. context already sent to a model in a running session
5. answers already delivered
6. paraphrased, summarised or translated derivatives without a tag or a declared link
7. embeddings outside the registered channels
8. stores, files and namespaces not given to the plan
9. backups, snapshots, replicas and git history
10. logs, traces and exports written before the withholding
11. other machines, clones and tenants
12. anything a person remembers or copied by hand

`verify` also prints the fixed list of its own revocation check (nine lines: direct store reads that bypass the tested route, vector similarity, derivatives without a version tag, caches, logs, backups, model weights, other tenants and namespaces, delayed jobs and exports).

#### What the guard misses

The guard matches the words of a marker, not their meaning. These misses are documented and pinned as cases in `spec/conformance/unlearn/guard.json`, each marked as a miss:

- A paraphrase, a figure written in words, a translation, or reversed text.
- A different case folding (a sharp s against `SS`), a decomposed accent, full-width digits, a Cyrillic letter in place of a Latin one.
- A zero-width space or a soft hyphen inside a word, letters spaced out, a word broken by a line wrap.
- A window with a word added, left out or moved, or with only some of the marker's words. A zero-width space between words, or in place of a space, does not hide a match.
- A marker in base64, in hex, percent-encoded, in rot13, as a Node `Buffer` array, as an HTML entity or as an escape sequence.
- A CJK marker inside running text, which has no word boundary.
- A marker split across two tool results.
- A number written without its separators.
- Tag matching is literal: upper-case hex, a trailing space, a bare sha or the same sha under another id do not match.

These are the same limits as `revocation-check`, which the guard shares (the scanner's list is in `spec/receipt-v1.0-rc1.md` §6.5). A model that was trained on the subject and says it in other words is not seen at all.

Where the guard looks is also limited. It sees the answer sent to the gate, the last assistant message of a Stop or SubagentStop hook, the text about to be stored through a connector or the post-write hook, and, when you turn it on, the texts of a model request or a tool result. It does not see tokens already streamed to a user, the answers of a run with no gate, text a tool wrote, earlier turns, a write that goes around the connector and the hook, binary and image parts, or a provider's cache of an earlier request.

#### What the command reaches and does not

- It acts on literal copies, tagged items and declared derivatives. It does not find paraphrases, translations, embeddings elsewhere, or anything a model absorbed.
- It changes no model. A model that knows the subject from training, fine-tuning or an earlier context can still state it, and the output guard sees that only when the words match.
- It reaches what it is shown. A store, file or namespace that was not given to `plan` is untouched, and only you know what exists.
- The CLI has no output guard and reaches no memory store. Both need a client library.
- Store actions are the connector's report. The daemon signs that the report was made and what the read-back was, as `applied_reported`.
- `not_observed` is about one payload at one moment and is `UNVERIFIABLE` by design. A verify never exits 0, and its status reads `incomplete` when a route was listed as not tested.
- The vault is a copy of the subject on the same machine, readable by the same user and by an agent running as that user. Encryption helps only when the key is kept elsewhere. `--no-recovery` avoids the copy and gives up restoration. See [Privacy and security](privacy-security.md).
- `--no-recovery` does not show that the subject is absent anywhere. Unlinked disk blocks, file-system snapshots, git history, store history tables and backups are outside it.
- The salt is one file in the key directory. Without it, older withholdings cannot be guarded or planned against. With it and a receipt, a short marker can be guessed.
- One plan request carries at most 2,000 items and 4 MiB of text per channel. A larger scope is planned in several calls, and a scope you sample is a sample, not a census. A scan cut by a limit is marked truncated, and its absence decides nothing.
- Apply is not atomic across channels. A crash leaves a journal and the state `partly_applied`.
- Restart behaviour has a test suite, not a proof. `crates/withsay-cli/tests/unlearn_replay.rs` pins the six restart faults it found, all fixed. One window is open: a report of a skipped or failed result cut between the manifest write and the meta write can sign one extra receipt on resume. A longer harness (`restart_gate.rs`, run nightly by `restart-gate.yml`) failed 72 of 1,000 sequences in one local run with seed 1, all with the ledger put back behind the vault, as a restore from an older copy would; the same run with kills alone (`FAULTS=0`) failed none. It is not a release gate that has been met, and does not cover the delivery report, a process stopped inside a write or a half-written ledger line.
- Restore is refused where a channel changed since apply, and where a store rewrote the placeholder (a Mem0 consolidation). After `mode="delete"` it returns a new id on stores that assign ids.
- A common marker makes the guard send back many answers. Markers under 12 folded characters are refused; `restore --release-only` is the way out of the rest.
- The guard adds work to every witnessed answer and every Stop hook. A hook fails open when the daemon is down, unless the adapter is built with `strict=True`. `strict` re-raises daemon errors. It does not stop a write after a cut scan; that is `on_incomplete="stop"`.
- A ledger that holds one of these receipts cannot be verified by a withsay older than this version.

### Version checks, protected delivery, conditional writes and session state

*Added in v0.1.0.*

#### Source versions

- A withheld `source_version` is refused only by the LangGraph Store `put`, the pgvector `insert` and Mem0's `add`. A writer that goes around them is not checked, and a derivative without a tag or a marker is not found. Graphiti is not checked for tags.
- The match is literal and covers the whole ledger root. No scope is compared.
- A withholding declared between the check and the write is not refused. Only LangGraph's recheck under `on_incomplete="stop"` reports it.
- A daemon without the `version_guard` capability cannot check versions. The write goes through unless `on_incomplete="stop"`.
- No policy revision is returned with a check.
- The first run of a newer binary on an existing root rebuilds `index.sqlite` once from the log, which takes longer on a large ledger. Declarations appended afterwards by an older binary have no tag entries until the index is rebuilt.

#### Overlapping writers

- A LangGraph `BaseStore` has no conditional write. Without a `compare_and_set` of your own, the connector either refuses to mutate (`require_conditional=True`) or keeps a window between read and write in which another writer's edit can be lost. A writer that goes around your `compare_and_set` is not excluded.
- Mem0 and Graphiti have no conditional write here.
- `strike --undo` withdraws the correction even when a struck file could not be put back; it names that file. Running it again signs another withdrawal receipt.
- The pgvector connector ran against PostgreSQL 16.11 with pgvector 0.7.0 in `test_postgres_real.py`: 56 passed. On plain sqlite, `CAST(x AS jsonb)` is not a JSON cast, so the metadata predicate compares nothing.

#### Session state

A trace past 5,000 calls or 6 MiB drops its oldest calls and reports partial coverage. More than 1,024 session labels evicts the least recently used. A label that comes back after that reports partial coverage, so a false claim in it is no longer contradicted. Evicted labels are remembered approximately: a new label is taken for an evicted one about 1% of the time after 100,000 evictions, and about half the time after 480,000.

## Not available yet

| Item | State |
| --- | --- |
| `cargo install withsay`, PyPI and npm packages | None. Install the binary from a [release](https://github.com/withsay-ai/withsay/releases/tag/v0.1.0) or from source. |
| Signed release files, Windows release binary | None. Release files have checksums only. |
| `withsay watch` on Windows | Ctrl-C ends it with the console's exit code, not 0; signal handling is Unix only |
| Revocation checks (v0.9 pilot) | Look for a withdrawn source in what the caller supplied for the routes it tests. Literal copies and version-tagged items only: no paraphrases, embeddings, store reads, caches, logs, backups or model weights. A not-observed answer is UNVERIFIABLE, never a pass, and lists the routes not tested. Known scanner misses are listed in the spec §6.5. Duplicate request keys are refused only by the CLI command, not by the daemon op. |
| Rekor anchoring (`ledger.anchor = "rekor"`) | Tested only against a local fake Rekor. (u) The SHA-512 digest with `PKIX_ED25519_PH`, and acceptance by the public Rekor instance, are not confirmed against a real Rekor. Rekor's checkpoint signature is checked only with `ledger.rekor_key`, and only for an Ed25519 log key. |
| Source grounding: a Markdown table with a blank cell | Not counted (a blank cell may be text wrapped from the row above). A wrap that fills every cell of the next row still counts as two rows. |
| Upgrading with `ledger.anchor` already set | Until v0.8, `init --anchor git-remote` stored a value that did nothing. From v0.8 that value is live: the next Stop that records something pushes `refs/withsay/checkpoints` to the remote. Set `anchor = "none"` to keep the old behaviour. |
| `trace --embeddings`, paraphrase matching | Exit 64; `trace.embeddings` is parsed and unused |
| Tracing claims in code comments | Not implemented |
| Content checks on `file.write` | Not implemented; the probe compares hashes only |
| Probes for `pkg.publish`, `deploy.live`, `task.done` | None built in; UNVERIFIABLE unless you add a [custom probe](https://withsay.ai/docs/concepts/verdicts/#custom-probes) |
| OS keychain, SSH-key signing, a key rotation command | Not implemented; the key is a 0600 file |
| `TaskCompleted` and `PreCompact` hooks | Installed, but no-ops |
| A Linux sandbox without `bwrap`; a Windows sandbox | Not implemented; the test re-run refuses unless unsandboxed runs are allowed |
| A TypeScript adapter for Google ADK | None |
| Memory connectors for TypeScript stores other than Mem0 | None |
| Tenants sharing a ledger root | Use one root per tenant. A `guard_scope` is declared by the host and not authenticated. |
| Settling every lost connector write reply without a person | A write that raised at or after the store call reads `unknown`. Run `reconcile`; declare by hand what cannot be read back. Do not release the hold, and do not apply again under a new operation id. |
| Finding every overlap between two holds | `restore` leaves what another active hold matches by its markers or version tags. Compare by hand a copy they may not match, and before any `restore --from-vault`; do not restore a text another hold covers. |

## What the December 2026 review covered and did not

An engineering review of 12 December 2026 raised 36 findings. This repository's response to it is `docs/design/review-response.md`. What the work behind these pages did and did not cover:

- **Not run against live providers.** No finding about a memory connector was run against a hosted store. The real stores used are LangGraph's `InMemoryStore` and PostgreSQL: the pgvector connector ran against PostgreSQL 16.11 with pgvector 0.7.0 in `test_postgres_real.py`: 56 passed. Mem0 (open source and platform), other LangGraph stores and Graphiti with a graph database were not used. Every connector behaviour on these pages (undo with several corrections, restore with metadata edited during a hold, `on_incomplete`, the recheck version tag) was shown on in-memory doubles. A live-provider matrix is an owner action and is not done.
- **No independent cryptographic audit** of the receipt and bundle formats has been done. A check inside this repository, including any second reader written by the same project, is not one.
- **No customer traffic.** Nothing here was measured on a customer's agents, and no usability test with first-time users has been run.
- **Rekor against a local stand-in only.** `withsay anchor submit` and `readback` were run against a server on the loopback address that can be made to lie in ten ways. The submission is shaped for Rekor v2; the read calls are shaped for the v1 API from its public description and were not checked against a live log. Submission to the real log, with an independent readback, has not been done.
- **Managed controls are a layer, not a service.** `withsay managed` confines paths to a scope and offers an external signer, a rotation rehearsal and four recovery drills. Every scope runs as one operating-system user, so it is not separation between customers. An external signer is used only by the `managed` commands; the daemon, the hooks and `unlearn` still sign with a key file. The drills ran on this repository's machine on throwaway data.
- **Distinct counts fold case.** Two paths that differ only in case count once, as one file would on a case-insensitive file system. A name is read as written otherwise: `..` segments and symbolic links are not resolved.
- **`health.ledger_wait_ms` is a reading, not a finding.** It covers one daemon process since it started. No workload has been run to see whether the wait matters, and the field says nothing about the ledger file lock held by other processes.
- **No extractor precision or recall figure.** Cues now apply per clause and quotations are not claims, but no labelled set of claims from real projects has been scored.
- **Version labels are unaligned.** The workspace, the two clients, the daemon protocol, the receipt specification and the lineage document each carry their own number. See [Understand version labels](https://withsay.ai/docs/compatibility/). Whether to align them, and how binaries and client packages are published, is an owner decision.
- **`on_incomplete="stop"` and `require_plan_digest` default to off.** Turning either on is a choice per caller or per repository, or one setting for both: `profile = "strict"` (or `WITHSAY_PROFILE=strict`) turns on `require_plan_digest` in the daemon and makes the Python and TypeScript clients default `on_incomplete` to `"stop"` through `health.profile`. See [Defaults profile](cli.md#defaults-profile). No default was changed; making `strict` the default is the owner's decision (O14), and it is one line, `DEFAULT_PROFILE` in `crates/withsay-core/src/config.rs`.
- **The daemon binds a plan digest and checks no approver.** An `approval` sent with an apply is the caller's declaration, recorded as declared by the caller and not authenticated; it is not an authorisation.
- **A delivery report is the host's word.** `delivery_report` records what the host says it did with a reply. Withsay.ai did not observe it, the daemon cannot tell who the host is, and the `reporter` is a declaration too. See [Withholding a subject](https://withsay.ai/docs/concepts/unlearn/#approving-a-plan-the-digest).
- **Graphiti and pgvector.** Their connectors follow the same strike, undo, restore, recheck and `on_incomplete` rules as the Mem0 and LangGraph Store connectors and pass the same shared fixtures. Graphiti has only run against in-memory doubles: no graph database was used. The pgvector connector ran against PostgreSQL 16.11 with pgvector 0.7.0 in `test_postgres_real.py`: 56 passed.

## Design risks

- **Harness churn.** Hook schemas and framework APIs change often. Each adapter records the versions it was tested with.
- **Struck text may be ignored or lost.** It has not been shown that models treat Markdown strikethrough as negation, which is why every strike carries a plain-language erratum. Injected errata can still be compacted away.
- **Unmeasured premise.** How often false claims reach files in real sessions is not yet known.
- **Rule-based extraction misses claims.** Sentences the rules do not match are not witnessed. A miss is preferred to a wrongful contradiction.
- **The name is not cleared.** The withsay.ai domain, the crates.io name and trademarks have not been confirmed, and the receipt format's `predicateType` URL depends on the domain.
