# Using RPI — prompt & command cheat-sheet

Two kinds of input: **plain-English prompts** to the agent (Claude Code), which trigger the RPI
workflow, and **terminal commands** (the `humanlayer` CLI + the scripts in this repo).

> Shortest version to remember: open a repo, then type **`set up rpi for <ticket-or-task>`**.

## 1. Start a piece of real work

Say it in plain English to the agent — the words **"rpi"** or **"humanlayer"** trigger the workflow.
Point it at a repo first (open it in your editor, or give the path) — RPI runs *inside* a git repo.

```
set up rpi for TYL-7
set up rpi for this repo, then research <the feature/bug>
run a full RPI cycle on: <describe the task>
```

This runs the loop: **research doc → plan doc → implement → PR → update the ticket.**

## 2. Drive it phase by phase (optional, for more control)

```
research <topic> and write it to thoughts/
turn that research into a plan
implement the plan and open a PR
what's the next rpi step for TYL-7?
```

## 3. Linear (via the MCP server — just ask naturally)

```
what's in my Linear backlog?
create a Linear issue for <thing>
move TYL-8 to In Review and link the PR
```

## 4. Terminal commands

```powershell
node scripts\setup-rpi-windows.mjs                 # set up RPI in a new repo
node scripts\setup-rpi-windows.mjs --linear-mcp    # ...and wire Linear MCP into ~/.claude.json
node scripts\check-rpi.mjs                          # verify a setup (the "doctor")

humanlayer thoughts status                          # is this repo wired up?
humanlayer thoughts sync                            # rebuild search index + push notes
```

## Note on skills

The `rpi-setup-humanlayer` skill is installed, but the deeper phase skills it references
(`create-research-questions`, etc.) come from a larger plugin bundle that isn't installed here. In
practice the cycle runs by the **agent following the RPI pattern** (research → plan → implement),
not via those named sub-skills — same result, nothing extra to memorize.

See [`README.md`](README.md) for setup and the Windows-specific background.
