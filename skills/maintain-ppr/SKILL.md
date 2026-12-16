---
name: maintain-ppr
description: "Keeping the PPR structure right: where a new rule, process or spec goes, and regenerating the map and every agent's files. Use when adding, renaming or changing anything under ppr/ or in AGENTS.md, or when the PPR check fails."
---

# Maintain PPR

## Which kind is it?

- It is already said by the code, or could be said in a comment beside it
  (what a function does, which options a module reads) → not a rule: a
  comment in that file. A rule pays for every read and can drift from the
  code it copies.
- It describes how the code IS in a way the code cannot say — the why, a
  trap, a decision, which of two ways is the house's — and touching certain
  files should bring it up → a rule, `ppr/rules/<name>.md`, with a
  `description` (one line, the trigger) and `paths` (a list of globs that
  match files today). A rule with no `paths` is refused: an agent would load
  it into every session. Give every glob a "/" (`**/*.ts`, `src/*.ts`):
  agents disagree on what a glob without one matches. Claude Code loads a
  rule when a covered file is read, never when one is created: a rule about
  making a new file of a kind reaches a session that looked at the folder
  first, not one that writes blind.
- A rule lists no uses of what it describes (the screens that call a
  module, the files that follow a pattern): `grep` finds them, and a list
  invites every new use to add itself to it.
- It describes how we DO something that repeats → a process,
  `ppr/processes/<name>/SKILL.md`, with `name` (equal to the folder) and a
  `description` that says what it does AND when to use it. Every agent reads
  it, so it stays agnostic: only the Agent Skills frontmatter keys, and none
  of the syntax one agent expands and the others read literally. Describe the
  request in words. The check refuses both and says why.
- It only makes sense in one agent, or only to one person → not in this
  repository: that agent's own user folder, or a plugin.
- It is one piece of work with an end → a spec, `ppr/progress/<name>.md`,
  opened from `write-spec`'s template, whose first lines carry a
  `Status:` line starting with `draft`, `in progress`, `on hold`,
  `implemented` or `done`. A spec someone paused is `on hold`, followed by
  why. When everything in it shipped and nothing in it is still open, move
  it to `ppr/progress/done/`: the check refuses a `done` spec left outside.
- It applies everywhere, always → a short line in `AGENTS.md`. Every byte
  there is paid by every session of every agent.

## After any change

From the project root, run

    node ppr/processes/maintain-ppr/scripts/ppr.mjs sync

It rewrites the map in `AGENTS.md`, Antigravity's copy of each rule in
`.agents/rules/`, and the links Claude Code and the other agents read
(`.claude/rules`, `.claude/skills`, `.agents/skills`). Then the same command
with `check` must pass; run it in the test suite or CI. Never edit a
generated file: it says so at the top, and the next sync overwrites it.

## A project without ppr/

From its root, run this skill's `scripts/ppr.mjs init`. It copies this skill
and `write-spec` into `ppr/processes/`, adds the PPR section and its map to
`AGENTS.md`, points `CLAUDE.md` and `.gemini/settings.json` at it, and syncs.
It never overwrites a file that exists.
