---
name: maintain-ppr
description: "Keeping the PPR structure right: where a new rule, process or spec goes, and regenerating the map and every agent's files. Use when adding, renaming or changing anything under ppr/ or in AGENTS.md, or when the PPR check fails."
---

# Maintain PPR

## Which kind is it?

- It describes how the code IS, and touching certain files should bring it up
  → a rule, `ppr/rules/<name>.md`, with a `description` (one line, the
  trigger) and `paths` (a list of globs that match files today). A rule with
  no `paths` is refused: an agent would load it into every session. Give every
  glob a "/" (`**/*.ts`, `src/*.ts`): agents disagree on what a glob without
  one matches.
- It describes how we DO something that repeats → a process,
  `ppr/processes/<name>/SKILL.md`, with `name` (equal to the folder) and a
  `description` that says what it does AND when to use it. Every agent reads
  it, so it stays agnostic: only the Agent Skills frontmatter keys, and none
  of the syntax one agent expands and the others read literally. Describe the
  request in words. The check refuses both and says why.
- It only makes sense in one agent, or only to one person → not in this
  repository: that agent's own user folder, or a plugin.
- It is one piece of work with an end → a spec, `ppr/progress/<name>.md`,
  copied from `ppr/progress/_template.md`, whose first lines carry a
  `Status:` line starting with `draft`, `in progress`, `on hold`,
  `implemented` or `done`. A spec someone paused is `on hold`, followed by
  why. When everything in it shipped and nothing in it is still open, move
  it to `ppr/progress/done/`: the check refuses a `done` spec left outside.
- It applies everywhere, always → a short line in `AGENTS.md`. Every byte
  there is paid by every session of every agent.

## After any change

Run the sync: the command is `command` in `ppr/config.json` followed by
`sync` (`npx @alekop/ppr sync` unless the project says otherwise). It rewrites the map
in `AGENTS.md`, every enabled agent's generated rule files, and the links.
Then the same command with `check` must pass; run it in the test suite or CI.
Never edit a generated file: it says so at the top, and the next sync
overwrites it.

## Adding an agent

Add its rule target to `ppr/config.json` (`rule_targets`) or its folder to
`links`, run the sync, and commit what it generated.
