#!/usr/bin/env node
// RPI "doctor" — verify the HumanLayer / Riptide RPI setup for the current repo.
// Read-only: never mutates config or repos.
//
// Usage:   node scripts/check-rpi.mjs
// Exit code: 0 if all REQUIRED checks pass (WARNs allowed), 1 otherwise.

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";

let failed = 0;
const tag = { PASS: "[PASS]", WARN: "[WARN]", FAIL: "[FAIL]", NA: "[ -- ]" };
function report(status, label, detail, fix) {
  console.log(`${tag[status]} ${label}${detail ? " — " + detail : ""}`);
  if (fix && (status === "FAIL" || status === "WARN")) console.log(`        fix: ${fix}`);
  if (status === "FAIL") failed++;
}

function onPath(cmd) {
  // shell:true so Windows .cmd shims resolve; command string avoids DEP0190.
  return spawnSync(`${cmd} --version`, { shell: true, stdio: "ignore" }).status === 0;
}
function git(args, cwd) {
  const r = spawnSync(`git ${args}`, { shell: true, encoding: "utf8", cwd });
  return r.status === 0 ? r.stdout.trim() : null;
}

const home = os.homedir();
const repoRoot = git("rev-parse --show-toplevel");

// Detect a configured Linear MCP server: scan mcpServers in ~/.claude.json
// (top-level + every project) and a repo-local .mcp.json. Returns the matching
// server key, or null. Read-only; never throws on missing/invalid config.
function linearMcpConfigured() {
  const maps = [];
  const claudeJson = path.join(home, ".claude.json");
  if (fs.existsSync(claudeJson)) {
    try {
      const c = JSON.parse(fs.readFileSync(claudeJson, "utf8"));
      if (c.mcpServers) maps.push(c.mcpServers);
      for (const p of Object.values(c.projects || {})) if (p && p.mcpServers) maps.push(p.mcpServers);
    } catch {}
  }
  if (repoRoot) {
    const mcpJson = path.join(repoRoot, ".mcp.json");
    if (fs.existsSync(mcpJson)) {
      try { const m = JSON.parse(fs.readFileSync(mcpJson, "utf8")); if (m.mcpServers) maps.push(m.mcpServers); }
      catch {}
    }
  }
  for (const m of maps)
    for (const [key, val] of Object.entries(m))
      if (/linear/i.test(key) || /linear\.app|linear/i.test(JSON.stringify(val))) return key;
  return null;
}

console.log("RPI setup check\n===============");

// 1. node ------------------------------------------------------------------
report("PASS", "node", process.version);

// 2. humanlayer CLI (required) ---------------------------------------------
const hasHL = onPath("humanlayer");
report(hasHL ? "PASS" : "FAIL", "humanlayer CLI", hasHL ? "on PATH" : "not found",
  "npm install -g humanlayer");

// 3. Linear integration (optional) — CLI or MCP server ---------------------
const linearCli = onPath("linear");
const linearMcp = linearMcpConfigured();
report(linearCli || linearMcp ? "PASS" : "WARN", "Linear integration (optional)",
  linearCli ? "linear CLI on PATH"
    : linearMcp ? `MCP server configured (${linearMcp})`
    : "no CLI and no Linear MCP server",
  "npm install -g @humanlayer/linear-cli (macOS only), or add the Linear MCP server (https://mcp.linear.app/mcp)");

// 4. Global thoughts config (required) -------------------------------------
const xdg = process.env.XDG_CONFIG_HOME || path.join(home, ".config");
const configPath = path.join(xdg, "humanlayer", "humanlayer.json");
let thoughts = null;
if (fs.existsSync(configPath)) {
  try { thoughts = JSON.parse(fs.readFileSync(configPath, "utf8")).thoughts || null; } catch {}
}
report(thoughts ? "PASS" : "FAIL", "thoughts config",
  thoughts ? configPath : "missing or has no `thoughts` key",
  "node scripts/setup-rpi-windows.mjs");

// 5. Current repo initialized (required when inside a git repo) -------------
if (!repoRoot) {
  report("NA", "repo initialized", "not inside a git repository (skipped)");
} else {
  // Config keys come from the CLI's process.cwd() (Windows backslashes); git
  // returns forward slashes. Compare normalized paths, case-insensitively.
  const norm = (p) => path.resolve(p).replace(/\\/g, "/").toLowerCase();
  const target = norm(repoRoot);
  let mapping;
  for (const [k, v] of Object.entries((thoughts && thoughts.repoMappings) || {})) {
    if (norm(k) === target) { mapping = v; break; }
  }
  const mappedName = typeof mapping === "string" ? mapping : mapping && mapping.repo;
  const hasThoughtsDir = fs.existsSync(path.join(repoRoot, "thoughts"));
  const ok = Boolean(mappedName) && hasThoughtsDir;
  report(ok ? "PASS" : "FAIL", "repo initialized",
    ok ? `${path.basename(repoRoot)} -> ${mappedName}`
       : mappedName ? "mapped but thoughts/ missing" : "not mapped",
    "node scripts/setup-rpi-windows.mjs");
}

// 6. Thoughts repo remote (optional) ---------------------------------------
if (thoughts && thoughts.thoughtsRepo) {
  const tRepo = thoughts.thoughtsRepo.replace(/^~(?=[/\\])/, home);
  const remote = git("remote get-url origin", tRepo);
  report(remote ? "PASS" : "WARN", "thoughts remote (optional)",
    remote ? remote : "no remote configured (~/thoughts is local-only)",
    "git -C \"" + tRepo + "\" remote add origin <private-repo-url> && git -C \"" + tRepo + "\" push -u origin HEAD");
} else {
  report("NA", "thoughts remote (optional)", "no thoughts config (skipped)");
}

console.log("");
if (failed === 0) {
  console.log("All required checks passed. RPI is ready.");
  process.exit(0);
} else {
  console.log(`${failed} required check(s) failed — see fixes above.`);
  process.exit(1);
}
