# Headquarters guide

Headquarters is shared memory for agents and the user, kept outside every code repo at `~/.headquarters` (on Windows, `%USERPROFILE%\.headquarters`). It holds what helps the next session work well: project knowledge, a wiki of notes, story-level working memory, handoffs, and review reports. Every headquarters skill (`hq`, `hq-setup`, `hq-init`, `hq-handoff`, `hq-pickup`, `hq-review`, `hq-meetings`, `hq-dashboard`, `hq-standup`, `hq-morning`) follows this guide. Pages written for the user to read follow `hq-artifact-design`.

If `~/.headquarters/me.md` is missing, the machine hasn't been set up: point it out and suggest `/hq-setup`.

## Layout

```
~/.headquarters/
  .gitignore                     what stays on this machine when headquarters syncs (see Syncing between machines)
  me.md                          the user's cross-project working preferences
  tags.md                        the tag vocabulary every note draws from
  clones.local.tsv               `<slug><TAB><absolute clone path>` per repo project; this machine only
  settings.local.json            the user's personal settings (see Personal settings); this machine only
  notes/                         wiki notes that span projects or belong to none (see NOTES.md)
    index.md  log.md  <slug>.md
  calendars/calendars.json       the user's calendar feeds, read by `hq-meetings`; holds secret URLs, so it stays local
  meetings/YYYY-MM-DD-HHMM-<slug>.md   one meeting's notes, summary, and full transcript, kept by `hq-meetings`
  <project-slug>/
    project.md                   what the project is, how it runs, dependencies, quirks, Related list
    .beads/                      only for a project with no repo: its own Beads database
    notes/                       the project's wiki notes: index.md, log.md, <slug>.md (see NOTES.md)
    stories/<ID>/
      notes.md                   story-level memory that isn't a handoff
      handoffs/YYYY-MM-DD-HHMM-<slug>.md
      reviews/YYYY-MM-DD-HHMM-<slug>/index.html   plus assets/ for screenshots
      reports/YYYY-MM-DD-HHMM-<slug>/index.html   other reports, such as analyses
    general/                     work that belongs to no story
      handoffs/...
      reviews/...
```

A project folder can hold more than `project.md` and `stories/`. Add a file or folder when a kind of knowledge outgrows `project.md`, and link it from `project.md`. The layout is meant to grow as the workflow matures.

## Resolving the project

A project's memory has to be found from any machine, wherever the repo is cloned and whatever its folder is called. Resolve the project folder in this order:

1. **Remote**: normalize `git remote get-url origin` to `host/owner/repo`, lowercased, with no scheme, user, or `.git`: `git@github.com:Acme/Shop.git` and `https://github.com/acme/shop` both become `github.com/acme/shop`. The project is the folder whose `project.md` has that `remote:` (`grep -l "^remote: <value>$" ~/.headquarters/*/project.md`).
2. **Folder name**: the git root folder's name (`git rev-parse --show-toplevel`), lowercased, with spaces and underscores turned into hyphens: `Acme Shop` → `acme-shop`. Outside a git repo, use the current folder's name the same way. A home folder or a folder that only holds other repos (`~/source/repos`) is no project: ask which project the work belongs to.

When the folder name matched and the repo has a remote that `project.md` lacks, add the `remote:` line and report it, so the next machine matches by remote.

If no `project.md` matches, point it out and suggest `/hq-init`. Carry on either way, creating the project folder as needed.

## Resolving the story

A story is a Beads issue (`bd`). IDs look like `<project-slug>-<shortid>` (`shop-fb7`, `tussle-town-a12`); some work is also tracked in Monday, where IDs are numeric board-item ids. Resolve the story in this order:

1. **Argument**: a `bd` id (or Monday id) the user passed.
2. **Branch**: the convention is `feat/<slug>` and usually carries no id. Only when a branch embeds a `bd` id (`feat/shop-fb7-...`) match `[a-z0-9]+-[a-z0-9]{3,}` from it.
3. **`bd` / ask**: run `bd list` to show open issues and ask which one, or ask the user directly. For work tied to no issue, use `general/`.

The branch rarely names the story here, so prefer the argument or `bd list` over parsing it.

The story itself lives in Beads, not a repo file: read it with `bd show <id>`, query with `bd list` / `bd query`. Headquarters keys its `stories/<ID>/` folder on that id.

## Tracking work

Beads (`bd`) is the only tracker. Headquarters keeps no task list and no daily log of its own, and nothing here writes a Markdown TODO list.

- **What's open**: `bd ready` for unblocked work, `bd list` for everything open, `bd blocked` for what's held up.
- **New work** (a follow-up, an email to send, an answer to chase): `bd create "<title>" -t task -p 2`, in the repo whose `.beads/` owns the work. Some work lives in Monday instead; leave Monday items to the user.
- **In progress**: `bd update <id> --status in_progress`. **Blocked or waiting**: `bd update <id> --status blocked` plus a `bd comment` saying what holds it up, or `bd dep add` when another bead blocks it.
- **Done**: `bd close <id> --reason "<what was done>"`. The user decides when work is finished: when an agent completes it, it records what it did with `bd note` and leaves the bead `in_progress` until the user says to close it.
- **Which project a new bead goes in**: work for a repo goes in that repo's `.beads/`; work for a project with no repo goes in `~/.headquarters/<slug>/` (`bd -C ~/.headquarters/<slug> create …`); anything personal or not for work goes in the private list, `bd -C ~/.headquarters/personal create …`. When it's unclear which, ask.
- **Across projects**: `node ~/.claude/skills/hq/scripts/beads.mjs [--closed-since <YYYY-MM-DD>] [--report-only]` prints every project's open beads (and those closed since the date) as one JSON list. It finds a project's Beads in `<slug>/.beads/` (a project with no repo), then `clones.local.tsv`, then a legacy `repo:` path. Two `project.md` fields steer it: `emoji:` is the Slack emoji the standup puts on that project's lines, and `report: false` marks a private list (such as `personal`) that `--report-only` and the standup leave out. A `today` label marks what's planned for today.
- **The done log** is Beads itself: `bd list --status closed --closed-after <YYYY-MM-DD>` for what got finished, and `bd list --all --updated-after <YYYY-MM-DD>` for what moved.

## Personal settings

Skills never name the user's accounts. Their calendar ids, Harvest user id, GitHub login, Monday boards, time zone and standup channel live in `~/.headquarters/settings.local.json`, which stays on this machine:

```json
{
  "timezone": "America/New_York",
  "github": { "login": "<login>" },
  "calendars": [{ "label": "Work", "id": "<calendar id or email>" }],
  "harvest": { "userId": 0 },
  "monday": { "boards": [{ "label": "Stories", "id": 0, "assigneeColumn": "<column id>", "statusColumn": "<column id>" }] },
  "standup": { "slackChannel": "#standup" }
}
```

Read it at the start of any skill that needs one of these values. When it's missing, or lacks the value, ask the user and add it. Leave out any section the user doesn't use, and skip that source.

## Related projects

`project.md` has a **Related** list naming other headquarters projects this one depends on (a shared library, a sibling service). When loading a project's memory, also read each Related project's `project.md`.

## Where knowledge goes

Apply the **audience test** first, then the **lifespan test**:

1. **Audience**: would a teammate picking up this story need it, with or without an agent?
   - Yes → the **Beads issue**: decisions that change the plan, open questions, scope changes, progress. Record them on the bead with `bd comment` / `bd note` / `bd update`.
   - No → **headquarters**: handoffs, session context, how-to-work-here lessons, notes that are noise to a teammate.
2. **Lifespan**: does it outlive the story and describe the code?
   - Facts the repo needs to build, run, or be understood (a build quirk, an architectural decision) → the **repo**: its docs, `CLAUDE.md`/`AGENTS.md`, or an ADR.
   - Knowledge about working in the project that spans stories → **headquarters** `project.md`.
   - Documentation-style knowledge (how something works, how to do something, terms, decisions, what someone explained) → a **note** in the project's `notes/` wiki, or in `~/.headquarters/notes/` when it spans projects or belongs to none. [NOTES.md](NOTES.md) defines the note format, tags, and index.

When something fits two places, write it once in the more shared place and link to it from the other.

## Writing rules

- **Affirmative guidance.** Write every lesson as what to do or rely on: "Auth tokens refresh in `middleware.ts`; extend there." Capture past decisions as decisions with their reason ("We chose X because Y"), so the next agent follows the chosen path.
- **Paths that travel.** Headquarters syncs between machines with different operating systems and folder layouts, so write paths relative to the repo root (`src/billing/invoice.ts`) or to headquarters (`~/.headquarters/notes/index.md`). Identify a repo by its `remote:`. Absolute paths belong only in pages made for this machine, such as a review's VS Code links.
- **Reference over repetition.** Link specs, story files, ADRs, commits, and files by path instead of copying them.
- **No secrets.** Redact API keys, passwords, tokens, connection strings, and personal information.
- **Report every write.** After writing to headquarters or a story file, tell the user what changed and where: "Saved to `billing-api/project.md`: the build runs from `src/`." When fixing stale memory, call the fix out explicitly with the old and new claim, so the user can course-correct.
- **Reports stay in headquarters.** Every report (reviews, analyses, any other page written for the user) is a file in the project's headquarters folder, kept local even when the harness can publish pages elsewhere.
- **Reports follow the report skill when one is set.** Before writing a report, read `~/.headquarters/settings.md` if it exists. When it names a `report-skill:`, follow that skill to write the report; it may hand the format back to the calling skill. Without one, write the report as the calling skill describes.
- **Hand over pages ready to open.** When a page is written, open it in the default browser (`start "" "<path>"` on Windows, `open` on macOS, `xdg-open` on Linux), and give the user a clickable `file:///` link with the full absolute path and forward slashes (`file:///C:/Users/<you>/.headquarters/<project>/.../index.html` on Windows, `file:///Users/<you>/.headquarters/...` on macOS, `file:///home/<you>/.headquarters/...` on Linux). Terminals open a `file:///` link on Ctrl+click; a `~` path can't be clicked.
- **The user commits.** Leave all git commits and pushes to the user, who reviews work first.

## Syncing between machines

Headquarters can be a git repo with a private remote, so every machine the user works on shares the same memory. Each machine keeps a sparse checkout of the projects it works on: `git sparse-checkout set notes <project-slug> ...` checks out every top-level file (`me.md`, `tags.md`, `.gitignore`) plus the listed folders, and `git sparse-checkout add <project-slug>` adds a project later.

`.gitignore` keeps what is secret, sensitive, bulky, or tied to one machine out of the repo:

```
calendars/                       # private iCal URLs
meetings/                        # notes and full transcripts
**/assets/                       # screenshots and other media
*.png  *.jpg  *.jpeg  *.gif  *.webp  *.mp4  *.webm
*.rpt  *.csv  *.xlsx             # data exported from client systems
*.log                            # output captured during verification runs
*.local.*                        # machine-only files such as clones.local.tsv
*/.beads/  */.gitignore          # a repo-less project's Beads database (bd init also leaves a nested .git; don't sync it)
.DS_Store  Thumbs.db  desktop.ini  .obsidian/workspace*.json  .vscode/  node_modules/  *.tmp  *.swp
```

Write one pattern per line in the real file. Save data exports and run logs beside the work as usual; the story's notes or report summarize what they showed, so the summary travels and the raw data stays local.

Links into ignored folders (a bead comment pointing at a meeting file) resolve only on the machine that wrote them, which is expected.

Syncing runs only when the user asks for it, with `/hq sync` (see the `hq` skill), since the user decides what gets committed.

## Workflow states

The agentic workflow for a story moves through **fresh → working → in review → closed**. Its transitions are skills: `/hq-pickup` (or a future `/hq-start`) takes fresh to working, `/hq-handoff` takes working back to fresh, `/hq-review` takes working to in review, and the user's reply to a review takes it back to working. Finish comes later. These states are worked out from what exists in `stories/<ID>/` and from the conversation; nothing stores them.

They are separate from the project's story statuses (backlog, todo, in-progress, complete). Change a story's status only when the user asks.

**Soft guards**: when a transition's preconditions look off (no handoff to pick up, a branch without an ID), say what you noticed and ask whether to continue.

## Companion skills

The `mattpocock-skills` plugin supplies focused skills that pair with these states. Reach for one when its moment arrives, and invoke it by its exact `mattpocock-skills:<name>` id.

- **Fresh → working (orient and plan)**: `mattpocock-skills:research` to settle an open question against primary sources before building; `mattpocock-skills:domain-modeling` when the story reshapes terminology, a `CONTEXT.md`, or an ADR; `mattpocock-skills:codebase-design` when designing a module's interface and seams; `mattpocock-skills:grilling` to stress-test the plan before committing to it.
- **Working (build)**: `mattpocock-skills:tdd` for the red-green-refactor loop; `mattpocock-skills:prototype` for throwaway code that settles a design question; `mattpocock-skills:diagnosing-bugs` when a hard bug or regression has you stuck.
- **Working → in review**: `mattpocock-skills:code-review` alongside `/hq-review` — it reviews the diff on the Standards and Spec axes in parallel sub-agents, and its findings feed the review report.
- **Any state (utilities)**: `mattpocock-skills:resolving-merge-conflicts` for an in-progress merge or rebase; `mattpocock-skills:wizard` for setup steps only a human can do (credentials, CI secrets, a third-party dashboard); `mattpocock-skills:writing-for-agents` when editing a skill, `CLAUDE.md`, or `AGENTS.md`.

## Daily close-out

Separate from any story's workflow, a daily rhythm runs the day. `/hq-morning` starts it — standup plus dashboard
in one pull. `/hq-dashboard` is the live surface — this week's calendar, PRs awaiting review, open Monday items,
Beads, and yesterday's Harvest time — replacing the retired Obsidian vault. `/hq-standup` writes the day's standup
to `~/.headquarters/standups/`. And it closes out logged time: A LaunchAgent nudges once each weekday afternoon (3:45pm ET) to log the day in Harvest — the reminder lives in `reminders/harvest-timesheet/` and points at the timesheet skill. Run `/harvest-timesheet` to gather the day's work, compare it against what Harvest already has, and log the rest; `/weekly-harvest-report` and `/monthly-harvest-report` summarise logged time. The timesheet skills are [nothingalike/harvest-skills](https://github.com/nothingalike/harvest-skills); every Harvest entry is the user's to confirm, and nothing writes to Harvest unattended.
