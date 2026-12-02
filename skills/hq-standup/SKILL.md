---
name: hq-standup
description: Generate today's standup in the team standup channel's format (one :blue-todo:/:blue-progress:/:blue-done: line per item, with a project emoji) from every project's Beads, Monday, PRs, and the calendar, as a dated headquarters note ready to paste into Slack. Use when the user asks for their standup or "what's my standup".
argument-hint: "[optional date YYYY-MM-DD]"
---

Read [../hq/GUIDE.md](../hq/GUIDE.md) first. Personal details (calendars, Harvest user id, standup channel, time
zone) come from `~/.headquarters/settings.local.json`; see the GUIDE's "Personal settings".

A standup-only refresh for headquarters. It writes nothing to the Obsidian vault. It writes one dated note and
prints the Slack text ready to paste. It never posts: sending to the standup channel needs the user's go-ahead for that message.

## 1. Gather (default date = today, local)

**Since** = the previous **weekday** (Monday–Friday only; never a weekend). On a Monday that is Friday; after PTO,
the last worked weekday.

- **Beads, every project.** Run
  `node ~/.claude/skills/hq/scripts/beads.mjs --report-only --closed-since <since>`. It reads each
  `~/.headquarters/<slug>/project.md`, finds that project's Beads, and drops `report: false` projects (the private
  `personal` list), so nothing private reaches the standup. Tell the user about any `errors` it returns; don't guess
  around them.
- **Calendar**: today's meetings on every calendar in `calendars`, in the settings' `timezone`.
- **Monday** (if the settings list `monday.boards`): items the user moved to a done status since `<since>`, and
  their in-progress items.
- **PRs**: PRs the user merged since `<since>`, and PRs where they are a direct, individually named reviewer
  (`user-review-requested:@me`). Never team-routed review requests.
- **Harvest** (for the note only, not Slack): `<since>`'s time via `list_time_entries`, `user_ids: [<harvest.userId>]`,
  `rounded_hours`, summed by project → task with a total. Leave it out and say so if Harvest isn't authenticated.

## 2. Build the lines

One flat list, one line per item: `<status> <project emoji> <text>`.

| Source | Status |
| --- | --- |
| Bead closed since `<since>`, merged PR, Monday item moved to done | `:blue-done:` |
| Bead `in_progress`, Monday item in progress | `:blue-progress:` |
| Open bead labeled `today`, today's meetings, review requests, blockers | `:blue-todo:` |

- The project emoji is the issue's `emoji` from the collector (`project.md` → `emoji:`). If a project has none,
  ask the user which Slack emoji to use and add it to that `project.md`.
- A meeting starts with its time: `:blue-todo: :briefcase: 1pm weekly meeting`.
- A cancelled item keeps its line, in ~strikethrough~.
- Open beads without the `today` label stay off; they are the backlog, not today's plan.
- A blocker says what it waits on.
- Order: done, then progress, then todo. Write each line the way a teammate would say it: plain words, no bead IDs.

## 3. Write and print

Write `~/.headquarters/standups/YYYY-MM-DD.md` (create the folder):

```md
# Standup YYYY-MM-DD

## Slack
:blue-done: :briefcase: <done item>
:blue-progress: :briefcase: <in-progress item>
:blue-todo: :other-project: <today item>

## Time (Harvest, <since>)
- <Project · Task> — <N>h
- Total: <N>h
```

Print the `## Slack` block in the terminal, ready to paste, and give the note's path. Offer a Slack draft in
the settings' `standup.slackChannel`, and send it only when the user says to send that message.
