# human-layer-project

Reference setup and automation for running **HumanLayer / Riptide RPI** (the
Research → Plan → Implement workflow) on **Windows**, inside Claude Code.

The official [`get-riptide.md`](https://hlyr.dev) install path is macOS-only
(`brew install --cask`, `/Applications/HumanLayer.app`). This repo captures the
cross-platform path that actually works on Windows, and automates the one step
that doesn't survive automation: `humanlayer thoughts init`.

**Already set up?** See [USAGE.md](USAGE.md) for the prompt + command cheat-sheet
(how to actually drive the RPI workflow day to day).

## TL;DR

```powershell
# 1. Core CLI (cross-platform; replaces the brew install)
npm install -g humanlayer

# 2. From inside the git repo you want to use RPI in:
node scripts/setup-rpi-windows.mjs

# 3. Verify (one-shot doctor: checks CLI, config, repo init, remote)
node scripts/check-rpi.mjs
```

That's it — thoughts/RPI is configured, the in-repo `thoughts/` symlinks, git
hooks, and `CLAUDE.md` are created, and the searchable index can be built with
`humanlayer thoughts sync`.

### Optional flags

Both are opt-in; without them the bootstrap behaves exactly as before.

```powershell
# Also wire Linear's MCP server into ~/.claude.json (cross-platform Linear access).
# Idempotent, writes a ~/.claude.json.bak. Afterward: restart Claude Code, run /mcp to OAuth.
node scripts/setup-rpi-windows.mjs --linear-mcp

# Also wire a remote for ~/thoughts and push (create the repo yourself first, e.g. gh repo create).
node scripts/setup-rpi-windows.mjs --thoughts-remote https://github.com/<you>/<thoughts-repo>.git
```

`--thoughts-remote` deliberately does **not** create the GitHub repo (that's an
external write under your identity) — it only adds `origin` and pushes, and
refuses if an `origin` already exists.

## Why the bootstrap script exists

`humanlayer thoughts init` is interactive, and its prompts can't be driven from a
non-TTY shell (an agent shell, CI, etc.):

- **Per-prompt readline bug** — it creates and closes a new `readline` interface
  per question, so a piped answer stream is consumed on the first prompt and lost
  on the rest. Feeding answers via a pipe stalls.
- **`winpty` doesn't help** — it needs a real console (cols/rows) and aborts with
  an assertion failure when there isn't one.

`scripts/setup-rpi-windows.mjs` sidesteps all of it by pre-seeding the global
config and the `~/thoughts` git repo exactly as the CLI would, then running
`thoughts init --directory <name>`, which is fully non-interactive. It is
idempotent and never overwrites an existing config.

See `thoughts/tyler/research/2026-06-04-rpi-windows-setup.md` and
`thoughts/tyler/plans/2026-06-04-windows-bootstrap-script.md` for the full
investigation and design (these live in the thoughts repo and are not committed
here — that's by design).

## Gotchas worth knowing on Windows

| Thing | Note |
| --- | --- |
| `/plugin` command | Not available in the VS Code Claude Code build — install the `rpi-setup-humanlayer` skill by copying it into `~/.claude/skills/`. |
| Linear | The `linear` CLI is **macOS-only** (`@humanlayer/linear-cli` ships only a macOS arm64 binary; the skill's `@codelayer/...` name is also dead). On Windows, use Linear's **MCP server** (`https://mcp.linear.app/mcp`) instead. `check-rpi.mjs` accepts either. Optional. |
| Directory symlinks | `thoughts init` creates `thoughts/` via `fs.symlinkSync(..., "dir")`, which needs Windows Developer Mode or admin rights. |
| Thoughts repo remote | `~/thoughts` is local by default; add a private git remote if you want cross-machine backup/sync. |

## Layout

```
human-layer-project/
├── README.md
├── USAGE.md                    # prompt + command cheat-sheet
├── scripts/
│   ├── setup-rpi-windows.mjs   # idempotent non-interactive RPI bootstrap
│   └── check-rpi.mjs           # read-only "doctor" — verify the setup
└── thoughts/                   # symlinks into ~/thoughts (gitignored, not committed)
```
