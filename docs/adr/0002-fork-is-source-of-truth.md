# 2. Make the public fork my source of truth

- **Status:** Accepted
- **Date:** 2026-12-02
- **Supersedes:** [ADR 0001](0001-split-homebase-from-contribution-fork.md)

## Context

ADR 0001 split my setup into a private `homebase` repo and kept this fork for contributions only. In practice that meant two repos to keep in step with Kyle (`nothingalike/headquarters`), and most of what homebase protected was a handful of personal values: calendar ids, a Harvest user id, Monday boards, a GitHub login. Those now live in `~/.headquarters/settings.local.json`, and the skills read them from there (see the guide's Personal settings). With the personal values out of the skills, the skills themselves are safe to publish.

## Decision

- Retire `homebase`. The public fork `kate-hansen/headquarters` is the installed source of truth: its `skills/` are what `~/.claude/skills` links to.
- The fork's `main` is mine and may diverge from Kyle's to customize the skills (`hq-` prefixes, Beads, the dashboard, standup and morning skills).
- Personal details live only in `~/.headquarters/settings.local.json`, which stays on the machine. Nothing personal is committed here, because this repo is public.
- Kyle's changes come in by merging `upstream/main` into `main`, not by resetting `main` to it.
- Contributions to Kyle go on short-lived branches cut from `upstream/main`, written in his conventions.
- Beads stays out of this repo: no `bd init`, no `.beads/` folder.

## Consequences

- One repo to maintain instead of two.
- A merge from upstream can conflict where the fork renamed or rewrote a skill; those are resolved by hand.
- Before each push, check that nothing personal slipped into the diff. A leak in a public repo can't be taken back.
