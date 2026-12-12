# Withsay documentation

| Directory | Contents |
| --- | --- |
| [site](site/) | Next.js documentation, example recordings and the interactive walkthrough |
| [website](website/) | Landing page and brand guide |
| [book](book/src/SUMMARY.md) | mdBook user guide |
| [design](design/) | Design decisions and test contracts |
| [ops](ops/) and [usability](usability/) | Operations guide and study materials |

## Build and check

The site reads the core specification, example directories and usability scripts. Use the [full workspace](https://github.com/withsay-ai/withsay/blob/main/REPOSITORIES.md) with Node.js 24+, pnpm 11 and Python 3.

```sh
git clone --recurse-submodules https://github.com/withsay-ai/withsay.git
cd withsay
cd docs/site
pnpm install --frozen-lockfile
pnpm run check:recordings
pnpm run test:demo
DOCS_BASE_PATH=/docs pnpm build
pnpm run check:budget
```

The static output is in `site/out`. The [Pages workflow](https://github.com/withsay-ai/withsay/blob/main/.github/workflows/pages.yml) assembles `website/` at the root and the exported guide at `/docs/`. Changes here reach that build when core updates its `docs` pin.
