#!/usr/bin/env node
// Collects Beads issues from every headquarters project into one list.
//
//   node beads.mjs [--closed-since YYYY-MM-DD] [--report-only] [--hq <dir>]
//
// Prints JSON: { generatedAt, projects: [...], issues: [...], errors: [...] }.
// `issues` holds every open, in-progress, blocked and deferred bead, plus beads
// closed on or after --closed-since. --report-only drops projects whose
// project.md says `report: false` (personal lists that never go in a standup).
//
// A project is a folder `~/.headquarters/<slug>/` with a `project.md`. Its
// Beads database is found in this order:
//   1. `~/.headquarters/<slug>/.beads`        a project with no repo of its own
//   2. `~/.headquarters/clones.local.tsv`     `<slug><TAB><absolute clone path>`, this machine only
//   3. a legacy `repo:` line in project.md    an absolute clone path
// A project with none of these has no Beads and is listed with `beadsDir: null`.
//
// No dependencies. BD_BIN overrides the `bd` executable (tests use a stub).

import { execFile } from "node:child_process";
import { realpathSync } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const OPEN_STATUSES = ["open", "in_progress", "blocked", "deferred"];

export function parseFrontMatter(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const fields = {};
  if (!match) return fields;
  for (const line of match[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (kv) fields[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, "");
  }
  return fields;
}

function titleOf(text, fallback) {
  const heading = /^# (.+)$/m.exec(text);
  return heading ? heading[1].trim() : fallback;
}

async function exists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function readClones(hq) {
  const clones = new Map();
  let text;
  try {
    text = await fs.readFile(path.join(hq, "clones.local.tsv"), "utf8");
  } catch {
    return clones;
  }
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.startsWith("#")) continue;
    const [slug, dir] = line.split("\t");
    if (slug && dir) clones.set(slug.trim(), dir.trim().replace(/^~(?=\/|$)/, os.homedir()));
  }
  return clones;
}

export async function readProjects(hq) {
  const clones = await readClones(hq);
  const entries = await fs.readdir(hq, { withFileTypes: true }).catch(() => []);
  const projects = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    const folder = path.join(hq, entry.name);
    let text;
    try {
      text = await fs.readFile(path.join(folder, "project.md"), "utf8");
    } catch {
      continue;
    }
    const fm = parseFrontMatter(text);
    const slug = fm.project || entry.name;
    let beadsDir = null;
    if (await exists(path.join(folder, ".beads"))) beadsDir = folder;
    else if (clones.has(slug)) beadsDir = clones.get(slug);
    else if (fm.repo && path.isAbsolute(fm.repo)) beadsDir = fm.repo;
    if (beadsDir && !(await exists(path.join(beadsDir, ".beads")))) beadsDir = null;
    projects.push({
      slug,
      title: titleOf(text, slug),
      emoji: fm.emoji || null,
      report: fm.report !== "false",
      beadsDir,
    });
  }
  return projects.sort((a, b) => a.slug.localeCompare(b.slug));
}

// bd's JSON is the producer's contract; check each field we rely on so drift fails loudly.
export function toIssue(raw, project) {
  const problems = [];
  const str = (k) => typeof raw?.[k] === "string";
  if (!str("id")) problems.push("id");
  if (!str("title")) problems.push("title");
  if (!str("status")) problems.push("status");
  if (typeof raw?.priority !== "number") problems.push("priority");
  if (raw?.labels !== undefined && !Array.isArray(raw.labels)) problems.push("labels");
  if (problems.length) throw new Error(`bd issue missing or malformed: ${problems.join(", ")}`);
  return {
    project: project.slug,
    emoji: project.emoji,
    report: project.report,
    id: raw.id,
    title: raw.title,
    status: raw.status,
    priority: raw.priority,
    type: str("issue_type") ? raw.issue_type : null,
    labels: raw.labels ?? [],
    today: (raw.labels ?? []).includes("today"),
    assignee: str("assignee") ? raw.assignee : null,
    updatedAt: str("updated_at") ? raw.updated_at : null,
    closedAt: str("closed_at") ? raw.closed_at : null,
    closeReason: str("close_reason") ? raw.close_reason : null,
  };
}

async function bdList(dir, args) {
  const bd = process.env.BD_BIN || "bd";
  const { stdout } = await run(bd, ["-C", dir, "list", "--json", "--flat", "-n", "0", ...args], {
    maxBuffer: 64 * 1024 * 1024,
  });
  const parsed = JSON.parse(stdout || "[]");
  if (!Array.isArray(parsed)) throw new Error("bd list did not return a JSON array");
  return parsed;
}

export async function collect({ hq, closedSince = null, reportOnly = false }) {
  const projects = (await readProjects(hq)).filter((p) => !reportOnly || p.report);
  const issues = [];
  const errors = [];
  await Promise.all(
    projects
      .filter((p) => p.beadsDir)
      .map(async (project) => {
        try {
          const lists = [await bdList(project.beadsDir, ["--status", OPEN_STATUSES.join(",")])];
          if (closedSince) lists.push(await bdList(project.beadsDir, ["--status", "closed", "--closed-after", closedSince]));
          const seen = new Set();
          for (const raw of lists.flat()) {
            if (raw?.issue_type === "gate" || raw?.is_template) continue;
            const issue = toIssue(raw, project);
            if (seen.has(issue.id)) continue;
            seen.add(issue.id);
            issues.push(issue);
          }
        } catch (err) {
          errors.push({ project: project.slug, message: String(err.message || err).split("\n")[0] });
        }
      }),
  );
  const statusRank = { in_progress: 0, open: 1, blocked: 2, deferred: 3, closed: 4 };
  issues.sort(
    (a, b) =>
      Number(b.today) - Number(a.today) ||
      (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9) ||
      a.priority - b.priority ||
      a.project.localeCompare(b.project),
  );
  return { generatedAt: new Date().toISOString(), projects, issues, errors };
}

function parseArgs(argv) {
  const opts = { hq: path.join(os.homedir(), ".headquarters"), closedSince: null, reportOnly: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--closed-since") opts.closedSince = argv[++i];
    else if (a === "--report-only") opts.reportOnly = true;
    else if (a === "--hq") opts.hq = argv[++i];
    else throw new Error(`unknown argument: ${a}`);
  }
  if (opts.closedSince && !/^\d{4}-\d{2}-\d{2}$/.test(opts.closedSince)) {
    throw new Error("--closed-since takes YYYY-MM-DD");
  }
  return opts;
}

// Compare real paths: ~/.claude/skills/hq is usually a symlink, and Node resolves
// import.meta.url through it while argv[1] keeps the path as typed.
function isMain() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  try {
    const result = await collect(parseArgs(process.argv.slice(2)));
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    process.exit(1);
  }
}
