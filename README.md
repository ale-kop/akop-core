# AKOP Core

`akop-core`: **Rules, Processes, Progress** (PPR) for coding agents: Claude Code, Codex and
Gemini/Antigravity. One source of guidance under `ppr/`, sorted by what makes
an agent read it, and a check that fails when anything drifts.

- **Rules** (`ppr/rules/*.md`, with `paths:`): how the code is. Read when a
  file they cover is touched.
- **Processes** (`ppr/processes/*/SKILL.md`): how we do something that
  repeats. Every agent reads them as skills.
- **Progress** (`ppr/progress/*.md`, with `Status:`): one piece of work with
  an end. Opened before any change, so an agent with no session behind it
  knows where the work stands. Listed until it moves to `done/`.

`AGENTS.md` keeps what applies always, plus a generated map to the rest.

## It is two skills

```
skills/maintain-ppr/   where a piece of guidance goes, and the sync
  scripts/ppr.mjs      sync, check, init; Node 20+, no dependencies
  agents-section.md    the PPR section init adds to AGENTS.md
skills/write-spec/     opening a spec from template.md, and keeping its Status true
```

Set up a project from its root:

```sh
node /path/to/akop-core/skills/maintain-ppr/scripts/ppr.mjs init
```

That copies both skills into `ppr/processes/`, so the project carries its own
copy and needs nothing installed. From then on:

```sh
node ppr/processes/maintain-ppr/scripts/ppr.mjs sync    # after any change under ppr/
node ppr/processes/maintain-ppr/scripts/ppr.mjs check   # in the test suite or CI: exit 1 on drift
```

## Which agent reads what

| agent | entry | rules | processes |
|---|---|---|---|
| Claude Code | `CLAUDE.md` with `@AGENTS.md` | `.claude/rules` → `ppr/rules`, loaded by `paths` | `.claude/skills` → `ppr/processes` |
| Codex | `AGENTS.md` | the map | `.agents/skills` → `ppr/processes` |
| Gemini CLI | `AGENTS.md`, through `.gemini/settings.json` | the map | `.agents/skills` → `ppr/processes` |
| Antigravity | `AGENTS.md` | `.agents/rules/`, generated (`trigger: glob`) | `.agents/skills` → `ppr/processes` |

The arrows are symbolic links. The only generated files are the map between
`<!-- ppr:map:start -->` and `<!-- ppr:map:end -->` in `AGENTS.md`, and
Antigravity's copy of each rule. A rule over 12,000 characters, which
Antigravity cuts without a word, becomes a pointer to the canonical file.

## What the check refuses

- a rule without `paths`, or with a glob that matches no file (a rule that
  never loads fails silently)
- a glob without a `/` that matches different files at any depth than at the
  root (Claude Code matches it at any depth, other agents at the root)
- frontmatter an agent cannot parse
- a skill whose `name` is not its folder, with keys outside the Agent Skills
  format, or with syntax only Claude Code expands
- a spec without a `Status:` line, with a status that does not start with
  `draft`, `in progress`, `on hold`, `implemented` or `done`, or `done` but
  outside `ppr/progress/done/`
- a stale or missing generated file, an orphan one, a missing or wrong link

Globs match the way Claude Code was observed to match them:
`test/globs.json` lists the cases.

## Develop

```sh
node --test test/*.test.mjs
```

`examples/demo` is a project that uses it. `docs/akop-core.html` explains the
flow with diagrams (in Portuguese).
