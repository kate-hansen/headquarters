// node --test skills/hq/scripts/beads.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { collect, parseFrontMatter, toIssue } from "./beads.mjs";

// A fake `bd` that answers `bd -C <dir> list ...` from <dir>/.beads/issues.json,
// honoring --status and --closed-after the way the real one filters.
const STUB = `#!/usr/bin/env node
const fs = require("node:fs");
const a = process.argv.slice(2);
const dir = a[a.indexOf("-C") + 1];
const statuses = a.includes("--status") ? a[a.indexOf("--status") + 1].split(",") : null;
const after = a.includes("--closed-after") ? a[a.indexOf("--closed-after") + 1] : null;
let issues = JSON.parse(fs.readFileSync(dir + "/.beads/issues.json", "utf8"));
if (statuses) issues = issues.filter((i) => statuses.includes(i.status));
if (after) issues = issues.filter((i) => i.closed_at && i.closed_at >= after);
process.stdout.write(JSON.stringify(issues));
`;

const issue = (id, status, extra = {}) => ({ id, title: id, status, priority: 2, issue_type: "task", ...extra });

async function fixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "hq-beads-"));
  const hq = path.join(root, "hq");
  const clone = path.join(root, "clones", "work");
  const write = async (p, body) => {
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, body);
  };
  // A repo project found through clones.local.tsv.
  await write(path.join(hq, "work", "project.md"), "---\nproject: work\nemoji: :briefcase:\n---\n\n# Work\n");
  await write(path.join(hq, "clones.local.tsv"), `# slug\tpath\nwork\t${clone}\n`);
  await write(
    path.join(clone, ".beads", "issues.json"),
    JSON.stringify([
      issue("work-1", "in_progress"),
      issue("work-2", "open", { labels: ["today"] }),
      issue("work-3", "closed", { closed_at: "2026-12-01T15:00:00Z" }),
      issue("work-4", "closed", { closed_at: "2026-11-01T15:00:00Z" }),
    ]),
  );
  // A repo-less, private project with its own .beads in its headquarters folder.
  await write(path.join(hq, "personal", "project.md"), "---\nproject: personal\nreport: false\n---\n\n# Personal\n");
  await write(path.join(hq, "personal", ".beads", "issues.json"), JSON.stringify([issue("personal-1", "open")]));
  // A project with no Beads at all.
  await write(path.join(hq, "notes-only", "project.md"), "# Notes only\n");
  const bin = path.join(root, "bd");
  await write(bin, STUB);
  await fs.chmod(bin, 0o755);
  process.env.BD_BIN = bin;
  return hq;
}

test("parseFrontMatter reads key: value lines and strips quotes", () => {
  assert.deepEqual(parseFrontMatter('---\nproject: a\nemoji: ":briefcase:"\nreport: false\n---\n# A'), {
    project: "a",
    emoji: ":briefcase:",
    report: "false",
  });
  assert.deepEqual(parseFrontMatter("# no front matter"), {});
});

test("toIssue rejects bd output that lost a field we depend on", () => {
  const project = { slug: "p", emoji: null, report: true };
  assert.throws(() => toIssue({ id: "p-1", title: "t", status: "open" }, project), /priority/);
  assert.equal(toIssue(issue("p-1", "open", { labels: ["today"] }), project).today, true);
});

test("collect merges every project, today first, closed only within the window", async () => {
  const hq = await fixture();
  const result = await collect({ hq, closedSince: "2026-12-01" });
  assert.deepEqual(result.errors, []);
  assert.deepEqual(
    result.issues.map((i) => i.id),
    ["work-2", "work-1", "personal-1", "work-3"],
  );
  const work = result.projects.find((p) => p.slug === "work");
  assert.equal(work.emoji, ":briefcase:");
  assert.equal(result.projects.find((p) => p.slug === "notes-only").beadsDir, null);
});

test("--report-only leaves private projects out", async () => {
  const hq = await fixture();
  const result = await collect({ hq, reportOnly: true });
  assert.ok(result.issues.every((i) => i.project !== "personal"));
  assert.ok(result.projects.every((p) => p.report));
});
