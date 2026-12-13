# withsay-docs

Usually checked out as `docs/` inside the core workspace (github.com/withsay-ai/withsay). The site
reads core's spec, the examples and the usability scripts, so build and test from the workspace,
not from a lone clone. Core's CLAUDE.md has the safety rules and the cross-repo flow.

| Directory | What it is |
| --- | --- |
| `site/` | Next.js (fumadocs) docs app, recordings and the interactive walkthrough |
| `website/` | Landing page and brand guide (published at the withsay.ai root) |
| `book/` | mdBook user guide |
| `design/` | Design decisions and test contracts; behaviour changes start here |
| `ops/`, `usability/`, `audit/` | Operations guide, study materials, audits |

## Checks (Node 24+, pnpm 11, Python 3; run from `docs/site` in the workspace)

```sh
pnpm install --frozen-lockfile
pnpm run check:recordings
pnpm run test:demo
DOCS_BASE_PATH=/docs pnpm build
pnpm run check:budget
```

Book: `mdbook build docs/book` from the workspace root.

## Landing a change

- Branch inside this submodule, open the PR here, and note the core PR it goes with.
- The live site only changes after core pins the merged commit and core's Pages workflow runs.
- Design changes cite the section numbers they add or replace (`design: ... (§N)`).
