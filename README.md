# Headquarters

> **Kate's fork** of [nothingalike/headquarters](https://github.com/nothingalike/headquarters) — all credit to
> nothingalike for the system. Adaptation plan: **[DESIGN.md](DESIGN.md)**; why this fork is the source of truth:
> **[ADR 0002](docs/adr/0002-fork-is-source-of-truth.md)**. All skills carry an `hq-` prefix, story tracking runs on
> Beads, and dashboard, standup and morning skills are added. Personal values (calendars, Harvest id, Monday boards)
> live in `~/.headquarters/settings.local.json`, never in this repo.

Shared memory and workflow skills for agentic programming. Agents keep project knowledge, story-level working memory, and handoffs in `~/.headquarters`, outside every code repo, so any agent (Claude Code, Codex, ...) can pick up where another left off.

## Install

This fork is cloned locally and its skills are symlinked into `~/.claude/skills`, so editing the repo
updates the live skills:

```bash
git clone https://github.com/kate-hansen/headquarters.git ~/Desktop/github/headquarters
for skill in ~/Desktop/github/headquarters/skills/*/; do
  ln -s "$skill" ~/.claude/skills/"$(basename "$skill")"
done
```

Each skill reads the shared guide at `../hq/GUIDE.md`. Then run `/hq-setup` once on your machine, and
`/hq-init` inside each project you work on.

### More than one machine

Make `~/.headquarters` a git repo with a private remote, and run `/hq sync` whenever you want to share memory. Calendars, meeting transcripts, and screenshots stay on the machine that made them (`.gitignore`). On another machine, `/hq-setup` clones it as a sparse checkout of just the projects you work on there. Projects are matched by their git remote, so a clone can live in any folder and on any operating system.

## Skills

| Skill | Invoked by | What it does |
|---|---|---|
| `hq` | you or the agent | Recall, remember, update, or forget memory. Say "save this" and it decides where the information goes, filing documentation-style knowledge as tagged, cross-linked wiki notes in Google's [Open Knowledge Format](https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md) ([format](skills/hq/NOTES.md)). Holds [the guide](skills/hq/GUIDE.md) every other skill follows. |
| `hq-setup` | you, once per machine | Creates `~/.headquarters`, writes your working preferences (`me.md`), and points your agents at it. |
| `hq-init` | you, once per project | Interactive questionnaire that sets up or refreshes a project's `project.md`. |
| `hq-handoff` | you | Writes a dated handoff for the current story so a fresh session can continue. |
| `hq-pickup` | you | Reads a story's handoff trail and briefs you before resuming. |
| `hq-review` | you or the agent | When a slice is done, opens an HTML report in your browser: sections about behaviour in review order, risk chips, every claim linked into VS Code, short snippets, the tests that prove each section, and a suggested commit message. |
| `hq-meetings` | you, each morning | Reads your calendar feeds (listed in `~/.headquarters/calendars/calendars.json`) and shows the day's meetings. Brings in each recorded meeting's summary and full transcript (from a recorder such as Wispr Flow) as a file in `~/.headquarters/meetings/`, proposes your follow-ups as beads (`bd create`, run only once you confirm), and takes quick notes with `/hq-meetings note`. |
| `hq-dashboard` | you or the agent | Opens one HTML page across all your projects: headquarters projects, PRs awaiting your review, today's Beads, open Monday items, this week's calendar, and yesterday's Harvest time. |
| `hq-standup` | you | Writes today's standup (one done / in-progress / to-do line per item, ready for Slack) from Beads, Monday, PRs, and the calendar as a dated headquarters note. |
| `hq-morning` | you | One-shot that runs `hq-standup` and `hq-dashboard` from a single data pull. |
| `hq-artifact-design` | the agent | House method for HTML pages people read: tokens, type, light/dark, layout, copy, and local-page mechanics. Our own version of the artifact-design method, used by `hq-review`, `hq-dashboard`, and any report an agent writes. |

## Workflow

Working on a user story moves through four states. Each transition is a skill, or an action you take yourself.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Fresh
    Fresh --> Working: /hq-start (new story)<br/>/hq-pickup (has a handoff)
    Working --> Fresh: /hq-handoff
    Working --> InReview: /hq-review
    InReview --> Working: course-correct<br/>or commit, next slice
    Working --> Closed: /hq-finish
    Closed --> [*]

    InReview: In review
```

| State | What's happening |
|---|---|
| **Fresh** | A new session with no context loaded. |
| **Working** | The agent is oriented on the story and building. |
| **In review** | The agent has reported what it did and why, and waits for you. |
| **Closed** | The agent's work on the story is done; lessons are promoted and the final record is written. |

| Transition | Skill | What it does |
|---|---|---|
| Fresh → Working | `/hq-start` *(planned)* | Begins a new story: sets up its headquarters folder and analyzes the story. |
| Fresh → Working | `/hq-pickup` | Resumes from the story's handoff trail and briefs you first. |
| Working → Fresh | `/hq-handoff` | Captures the session so a fresh one can continue with a clear head. |
| Working → In review | `/hq-review` | Reports what was done and why, linking files and lines. |
| In review → Working | you | Course-correct, or commit and move on to the next slice. |
| Working → Closed | `/hq-finish` *(planned)* | Promotes lessons, writes the story's final record, and produces an outcome report for the team: evidence of what changed, alongside the code review. |

Nothing stores the current state: it's worked out from what's in the story's headquarters folder and from the conversation. These states are separate from your tracker's story statuses, which change only when you ask.

The `mattpocock-skills` plugin supplies **companion skills** that pair with each state — `research` / `domain-modeling` / `codebase-design` / `grilling` when orienting, `tdd` / `prototype` / `diagnosing-bugs` when building, `code-review` alongside `/hq-review`, plus `resolving-merge-conflicts`, `wizard`, and `writing-for-agents` as utilities. The guide's [Companion skills](skills/hq/GUIDE.md) section maps each one; the transition skills point at the fitting one in context.

## Daily close-out

Separate from the per-story flow, a daily rhythm logs time. A LaunchAgent in [`reminders/harvest-timesheet/`](reminders/harvest-timesheet/) nudges once each weekday afternoon (3:45pm ET) to run `/harvest-timesheet`. The timesheet skills are [nothingalike/harvest-skills](https://github.com/nothingalike/harvest-skills); only the reminder lives here, and every Harvest entry is yours to confirm.

## Notes wiki

Not everything you learn belongs to a story. Tell `hq` to save it, in plain words or with `/hq`, and it picks the home:

| What you're saving | Where it goes |
|---|---|
| How you like to work, across every project | `me.md` |
| Working memory for one story | `<project>/stories/<ID>/notes.md` |
| A one- or two-line fact every session should see | the project's `project.md` |
| Documentation: how something works, how to do something, terms, decisions, what someone explained | a note in the project's `notes/`, or in `~/.headquarters/notes/` when it spans projects or belongs to none |

Each note is one Markdown page per topic in Google's [Open Knowledge Format](https://github.com/GoogleCloudPlatform/knowledge-catalog/blob/main/okf/SPEC.md). Its frontmatter carries a `type` (how-to, reference, explainer, decision, troubleshooting, glossary), a one-line `description`, `tags` drawn from a shared `~/.headquarters/tags.md`, `aliases`, a `status` (draft, stable, deprecated), and `sources` linking back to the meeting or story it came from. Notes link to each other with relative Markdown links. Every `notes/` folder keeps an `index.md` listing its notes and a `log.md` of changes. [NOTES.md](skills/hq/NOTES.md) has the full format.

Before creating a note, the agent looks for one on the same topic and extends it instead. Agents also file notes on their own when they learn something worth keeping, and tell you where they put it.

### Examples

```text
save this: Bob says billing-api deploys go through the staging slot; swap after the worker shows the new release
  → billing-api/notes/deploying-to-staging.md (how-to), listed in billing-api/notes/index.md

note that Shopify app proxies strip cookies, so auth goes through the signed query params
  → notes/shopify-app-proxy.md: true for any Shopify store, so it goes outside the project

remember we picked a queue worker over serverless functions because the payment provider calls need retries with backoff
  → a decision note

save this: build the theme with `npm ci --engine-strict=false`
  → one line under "Things to know" in project.md

what do we know about deploying billing-api?
  → searches indexes, tags, aliases, stories, handoffs, and meetings; answers with the file behind each fact

the staging deploy note is wrong, we use blue-green now
  → updates the note, logs the change, and reports the old and new claim

forget the Node 18 workaround note, we upgraded
  → marks it deprecated with what replaced it ("delete it" removes it outright)
```

Say where the knowledge came from ("Bob said", "from today's standup") so the note links back to it. Open `~/.headquarters` as an Obsidian vault to browse notes by tag and link.
