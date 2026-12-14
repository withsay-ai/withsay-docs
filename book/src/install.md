<!-- Written by book/sync.py from site/content/docs/install.mdx; edit that file. -->
# Build and verify a local installation

You end with one `withsay` binary that answers `withsay -V`, and you know which files it will write. Release [v0.1.0](https://github.com/withsay-ai/withsay/releases/tag/v0.1.0) has binaries for macOS and Linux; Windows and the client libraries build from the repository. `cargo install withsay --locked` installs the binary from crates.io. Nothing is on PyPI or npm. A build downloads crates; the binary writes no file until you run a command that records.

## Install a release binary

```sh
curl -fsSLO https://github.com/withsay-ai/withsay/raw/v0.1.0/install.sh
sh install.sh --version v0.1.0 --prefix ~/.local   # installs ~/.local/bin/withsay
```

The script checks the archive against `SHA256SUMS`. The release is not signed: the checksums show the archive matches the list, not who built it.

## The `withsay` binary

To run it you need `git` on your `PATH`; to build it, Rust 1.95 or newer (edition 2024). withsay asks the `git` binary for remote state, so your credential helpers and SSH config apply. The test re-run probe also needs a sandbox:

| System | Sandbox for the test re-run probe |
| --- | --- |
| macOS | `sandbox-exec`, present by default |
| Linux | `bwrap` (bubblewrap). Ubuntu 24.04 also needs `sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0`, which loosens a system protection |
| Windows | None. The probe refuses to run unless you allow unsandboxed runs |

```sh
cargo install withsay --locked
```

That is the whole install: one command, one `withsay` binary, no clone. The Python and TypeScript client libraries are separate and build from the repository.

To build the current source instead:

```sh
git clone --recurse-submodules https://github.com/withsay-ai/withsay.git
cd withsay
cargo install --path crates/withsay-cli
```

## Check the installation

```sh
command -v withsay     # Windows: where.exe withsay
withsay -V             # withsay 0.1.0
withsay --help         # the command list
```

If the shell says `command not found`, add Cargo's `bin` directory (`~/.cargo/bin` by default) to `PATH`. Claude Code hooks call `withsay` by name, so it must also be on the `PATH` your agent harness sees.

Next: [See a false claim become true](https://withsay.ai/docs/quick-start/).

## Where files go

| What | Where |
| --- | --- |
| User config | `$WITHSAY_HOME/config.toml`, else `$XDG_CONFIG_HOME/withsay/config.toml`, else `~/.config/withsay/config.toml` (Windows: `%APPDATA%\withsay`) |
| Signing key | `key` and `key.pub` in the key directory: `$WITHSAY_KEY_DIR`, else the user config directory |
| System config | `$WITHSAY_SYSTEM_CONFIG`, else `/etc/withsay/config.toml` |
| Ledger | `.withsay/` at the ledger root: the git repository, or the directory given by `--root` / `WITHSAY_ROOT`. It contains its own `.gitignore`, so git ignores it. |
| Claude Code settings | `$CLAUDE_CONFIG_DIR`, else `~/.claude` |

Nothing is written until you run `withsay init`. `withsay check` never creates a key or a `.withsay/` directory.

## Preview what `init` would change

```sh
withsay init --dry-run
```

`init --dry-run` prints the hook entries and the file each would go in, then says where it would create the ledger and the signing key if none exists. It writes nothing. Use `--harness` and `--scope` with it as you would with `init`.

## Uninstall

```sh
withsay uninstall --dry-run     # what would be taken out; writes nothing
withsay uninstall               # take out the hook entries init wrote
cargo uninstall withsay         # the binary, if you installed it with cargo
```

`uninstall` takes out the handlers that `init` wrote into the Claude Code settings file and the Codex hooks file, at project scope by default and at user scope with `--scope user`. Every other setting and hook in the file is kept, and a file that held nothing else is deleted. It then lists what it left in place.

What stays on disk:

| Left in place | Where | Why |
| --- | --- | --- |
| The ledger | `.withsay/` in each repository where `init` ran | It is your record. Run `withsay export` first if you want a copy. |
| The signing key | the key directory (`key`, `key.pub`) | The ledger can be verified only with the public key. Deleting the private key means new receipts cannot be signed with it. |
| The vault | `<WITHSAY_HOME>/vault/` | It holds what a withholding replaced, if you made one. It is a copy of that text on this machine. |
| The user config | `$WITHSAY_HOME/config.toml` | `uninstall` does not read or edit it. |

Deleting any of these is by hand. `uninstall` does not stop a `withsay serve` that is running, and it does not remove the client you installed (`pip uninstall withsay`, or `npm uninstall withsay`).

## The Python client

The client talks to `withsay serve` and holds the framework adapters. It needs Python 3.10 or newer (3.11 or newer for the LangChain, Deep Agents and Google ADK extras) and imports no agent framework by itself.

```sh
pip install ./clients/python                       # the client only
pip install "./clients/python[langchain]"          # plus an adapter's framework range
```

The extras are `claude-agent-sdk`, `langchain`, `deepagents`, `openai-agents` and `adk`; their ranges are on [Choose a compatible release](https://withsay.ai/docs/versions/). The memory connectors (`withsay.mem0`, `withsay.graphiti`, `withsay.langgraph_store`, `withsay.pgvector`) need no extra.

## The TypeScript client

Node 20 or newer. The package's `dist/` is not committed, so build it once, then install it from the path:

```sh
cd clients/typescript && npm ci && npm run build && cd ../..
npm install ./clients/typescript                   # from your project, with the right relative path
```

Entry points: `withsay`, and under it `claude-agent-sdk`, `langchain`, `openai-agents`, `mem0`, `strike`, `revocation`, `unlearn` and `testing`. The frameworks are optional peer dependencies: install the ones you use.

## Release pipeline

`.github/workflows/release.yml` builds binaries for macOS and Linux, the Python wheel and sdist, and the TypeScript tarball, with `SHA256SUMS` and a manifest. It runs when a maintainer pushes a tag beginning with `v`, and creates the release page with those files. Signing and each registry publish step stay off until the owner configures them, and the crates job would be refused today because workspace dependencies carry no version. Signing and publishing also wait for a release decision about the built files, read from the repository variable `RELEASE_DECISION`. No decision is recorded for v0.1.0, so its run shows that gate as failed and nothing is signed. The gate is a consistency check, not an authorization: anyone who can set repository variables can pass it. `scripts/release/dry_run.sh` builds what it can for your own machine and uploads nothing.

`install.sh` is for a release you name:

```sh
./install.sh --version <tag> --print-only      # shows what would be fetched, writes nothing
./install.sh --version <tag> --prefix ~/.local # installs <prefix>/bin/withsay after the check
```

It has no default version, and refuses on a checksum mismatch or an archive that `SHA256SUMS` does not list. The checksums come from the same place as the archive: they show the archive matches the list, not who built it. A signature on `SHA256SUMS` exists only if the owner has signed one.
