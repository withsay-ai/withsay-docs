# Article template and wording

For every page under `content/docs/`. `scripts/check-links.mjs` checks links, heading ids and the banned phrases.

## Page shape

1. The reader's outcome and a visible result.
2. Prerequisites, supported languages, tested revision, network needs and side effects.
3. One runnable example, before any configuration option.
4. One intentional failure: what to expect, how to fix it, how to clean up.
5. One next lesson.

Put each caveat beside the action that creates the risk. One page has one job; link to the page that owns a fact
instead of repeating it. Keep every route and every heading id in `scripts/anchors.json`.

## Guide frontmatter

Pages under `frameworks/`, `memory/` and `guides/`, except `index.mdx`:

```yaml
capability: observe # observe | retry | guard | protected delivery | withdraw | restore
tested: openai-agents 0.27.0, 2026-12-12
evidence: fixture # fixture | live | mixed
```

## Wording

| Concept | Say | Keep exact in reference pages |
| --- | --- | --- |
| Witness | "Check this claim against the evidence." | Command and API names, trace source, probe and tier. |
| Erratum and strike | "Record a correction" and "update a stored copy." | Which copies changed, whether undo is supported and how conflicts are handled. |
| Unlearn | "Withdraw a fact from selected application records." | Name the `unlearn` command. Training data, model weights and external copies stay outside it. |
| Verified | "The stated evidence supports this claim." | Evidence level, source, identity match, time and scope. |
| Unverifiable | "We could not confirm this change." | Missing report, unavailable probe, insufficient evidence, partial scan and remediation. |
| Strict | "Choose what happens when a check fails or cannot finish." | Daemon profile, transport errors, guard completeness, retry exhaustion and protected delivery. |

The product is Withsay; the command and imports are `withsay`; the domain is withsay.ai; evaluation is Withsay Bench.
No universal promise: nothing "proves" every action, removes every false statement or erases every copy.
