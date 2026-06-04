#!/usr/bin/env node
// Non-interactive bootstrap for HumanLayer / Riptide RPI "thoughts" on Windows
// (or any non-TTY shell where `humanlayer thoughts init` would stall on prompts).
//
// Usage:   node scripts/setup-rpi-windows.mjs [thoughts-dir-name]
// Run from inside the git repository you want to set up. If no name is given,
// the sanitized basename of the current directory is used.
//
// What it does (see thoughts/tyler/plans/2026-06-04-windows-bootstrap-script.md):
//   1. Verify git repo + `humanlayer` CLI on PATH
//   2. Pre-seed the global config so the interactive first-run setup is skipped
//   3. Create the ~/thoughts git repo (repos/ + global/) like the CLI would
//   4. Create repos/<name> (required by the --directory non-interactive guard)
//   5. Run `humanlayer thoughts init --directory <name>` (now non-interactive)

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execSync, spawnSync } from "node:child_process";

const log = (m) => console.log(m);
const die = (m) => { console.error(`\n[setup-rpi] ERROR: ${m}\n`); process.exit(1); };

function sanitize(name) {
  return name.replace(/[^a-zA-Z0-9_-]/g, "_");
}

function run(cmd, opts = {}) {
  return execSync(cmd, { stdio: "pipe", encoding: "utf8", ...opts });
}

function have(cmd) {
  // shell:true so Windows .cmd shims (humanlayer.cmd) resolve via PATH.
  // Pass a command string (not an args array) to avoid the shell+args
  // deprecation (DEP0190).
  const r = spawnSync(`${cmd} --version`, { shell: true, stdio: "ignore" });
  return r.status === 0;
}

// 1. Preconditions ----------------------------------------------------------
try {
  run("git rev-parse --git-dir");
} catch {
  die("not inside a git repository. cd into your repo first.");
}

if (!have("humanlayer")) {
  die("`humanlayer` CLI not found on PATH. Install it with:  npm install -g humanlayer");
}

const repoRoot = run("git rev-parse --show-toplevel").trim();
const dirName = sanitize(process.argv[2] || path.basename(repoRoot));
log(`[setup-rpi] repo: ${repoRoot}`);
log(`[setup-rpi] thoughts dir name: ${dirName}`);

// 2. Resolve config path exactly like the CLI ------------------------------
const home = os.homedir();
const xdg = process.env.XDG_CONFIG_HOME || path.join(home, ".config");
const configPath = path.join(xdg, "humanlayer", "humanlayer.json");
const thoughtsRepo = path.join(home, "thoughts");
const reposDir = "repos";
const globalDir = "global";
const user = process.env.USER || process.env.USERNAME || "user";

// 3. Pre-seed global config (only if the `thoughts` key is missing) ---------
let configFile = {};
if (fs.existsSync(configPath)) {
  try { configFile = JSON.parse(fs.readFileSync(configPath, "utf8")); }
  catch { die(`existing config at ${configPath} is not valid JSON; fix or remove it.`); }
}
if (!configFile.thoughts) {
  configFile.thoughts = { thoughtsRepo, reposDir, globalDir, user, repoMappings: {} };
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(configFile, null, 2));
  log(`[setup-rpi] wrote global config: ${configPath}`);
} else {
  log(`[setup-rpi] global config already present, leaving it untouched`);
}

// Use whatever the config actually points at (respects a pre-existing config)
const tRepo = configFile.thoughts.thoughtsRepo.replace(/^~(?=[/\\])/, home);
const tReposDir = configFile.thoughts.reposDir || "repos";
const tGlobalDir = configFile.thoughts.globalDir || "global";

// 4. Ensure the thoughts repo exists (mirrors ensureThoughtsRepoExists) -----
for (const d of [tRepo, path.join(tRepo, tReposDir), path.join(tRepo, tGlobalDir)]) {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}
const isGit = fs.existsSync(path.join(tRepo, ".git"));
if (!isGit) {
  run("git init", { cwd: tRepo });
  fs.writeFileSync(
    path.join(tRepo, ".gitignore"),
    "# OS files\n.DS_Store\nThumbs.db\n\n# Editor files\n.vscode/\n.idea/\n*.swp\n*.swo\n*~\n\n# Temporary files\n*.tmp\n*.bak\n"
  );
  run("git add .gitignore", { cwd: tRepo });
  try { run('git commit -m "Initial thoughts repository setup"', { cwd: tRepo }); }
  catch { /* commit may fail if git user.* unset; not fatal for init */ }
  log(`[setup-rpi] initialized thoughts repo: ${tRepo}`);
} else {
  log(`[setup-rpi] thoughts repo already exists: ${tRepo}`);
}

// 5. Ensure repos/<name> exists (required by --directory guard) -------------
const targetDir = path.join(tRepo, tReposDir, dirName);
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
  log(`[setup-rpi] created ${targetDir}`);
}

// 6. Run the (now non-interactive) per-repo init ---------------------------
log(`[setup-rpi] running: humanlayer thoughts init --directory ${dirName}`);
// dirName is sanitized to [A-Za-z0-9_-] above, so it is safe to interpolate.
// A command string (not an args array) avoids the shell+args deprecation (DEP0190).
const init = spawnSync(`humanlayer thoughts init --directory ${dirName}`, {
  cwd: repoRoot,
  shell: true,
  stdio: "inherit",
});
if (init.status !== 0) die("`humanlayer thoughts init` failed (see output above).");

log(`\n[setup-rpi] Done. Check status with:  humanlayer thoughts status`);
