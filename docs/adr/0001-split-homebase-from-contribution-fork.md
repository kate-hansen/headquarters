# 1. Split my setup (homebase) from the upstream contribution fork

- **Status:** Superseded by [ADR 0002](0002-fork-is-source-of-truth.md)
- **Date:** 2026-11-30
- **Supersedes:** DESIGN.md decision 1 ("Public fork at `kate-hansen/headquarters`")

## Context

`kate-hansen/headquarters` does two jobs that pull against each other:

1. **My daily setup.** It's installed into `~/.claude/skills` and full of my choices: Beads and Monday instead of `pmt`, `hq-` prefixes, the dashboard, standup and morning skills, Harvest close-out.
2. **Where I'd send improvements to Kyle (`nothingalike/headquarters`).** A PR to him has to follow his conventions (bare skill names, his tracker, nothing personal).

When one repo does both, every contribution means stripping my customizations out by hand, and it's easy to branch from the wrong base. The fork is also public, so it exposes my company, org and workflow details.

## Decision

Use two repos, each with one job:

- **`kate-hansen/homebase`** (new, private, not a GitHub fork): my setup. All customizations live here. It's the only repo symlinked into `~/.claude/skills`. It pulls Kyle's changes through an `upstream` remote.
- **`kate-hansen/headquarters`** (the existing fork): contribution only. Its `main` mirrors Kyle's `main`. Each contribution gets a short-lived branch from Kyle's latest and goes to him as a PR. It is never installed. A local, unpushed note in the clone tells agents to follow Kyle's conventions there.

`~/.headquarters` keeps its name and layout. It's the shared data format both versions read and write, so Kyle's skills still work against my data when I test a contribution. Renaming the slash-command prefix (for example to `/hb-*`) is optional, since only homebase is installed.

Ideas move in one direction at a time. I prove a change in homebase first, then rewrite it cleanly in Kyle's style on a contribution branch. Kyle's updates come in with `git pull upstream main` in homebase. Where I can, I'll contribute options upstream (such as a choice of tracker) so homebase carries fewer hand-made differences.

## Options rejected

- **Rename the current fork to homebase.** GitHub allows one fork of a repo per account, so I'd be left with no clean place to contribute from.
- **One repo with a "clean" branch for contributions.** It works on paper, but it's the setup where customizations leak into PRs.

## Consequences

- Setup steps, in order:
  1. Commit the pending upstream merge.
  2. Create `kate-hansen/homebase` (private), push the current `main`, add Kyle as `upstream`.
  3. Re-point the `~/.claude/skills/hq*` symlinks at the homebase clone.
  4. Move Beads: rename the remote repo to `homebase-beads` and update `~/.headquarters/beads-remotes.tsv`. The guard's slug comes from the folder name, so a `homebase` folder needs a `homebase` line.
  5. Only after homebase holds the custom history: reset the fork's `main` to Kyle's `main`. This is destructive, so check first.
  6. Optional: rename the prefix.
- Two repos to keep in sync with Kyle instead of one. The contribution fork stays trivial because it never diverges.
- Docs that describe "the fork" (DESIGN.md, README) describe homebase from here on.
