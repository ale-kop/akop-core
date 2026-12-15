# PPR — the format

Version 0.1 · 2026-12-15

PPR keeps a repository's guidance for coding agents in one place, `ppr/`,
sorted by **what makes an agent read it**, and derives every agent's own
format from that source. This document is the format. `bin/ppr.js` is its
reference implementation; another one is valid if it accepts and refuses the
same projects.

## 1. Three kinds, three folders

| kind | holds | read when | where |
|---|---|---|---|
| **Rules** | how the code *is* | a file it covers is touched | `ppr/rules/<name>.md` |
| **Processes** | how we *do* something that repeats | that thing is about to be done | `ppr/processes/<name>/SKILL.md` |
| **Progress** | one piece of work with an end | someone asks to work on it | `ppr/progress/<name>.md` |

What applies everywhere, always, is neither: it is a short line in
`AGENTS.md`, which every agent reads at the start of every session.

One fact, one home. Nothing under `ppr/` is copied by hand anywhere else.

## 2. Rules

A Markdown file with YAML frontmatter:

```yaml
---
description: "One line: what this rule is about. The trigger an agent decides on."
paths:
  - "app/Mcp/**"
  - "app/Models/McpToken.php"
---
```

- `description` — a non-empty string of at most 300 characters.
- `paths` — a non-empty list of globs. A rule without `paths` is refused: an
  agent that loads rules by path loads a rule without them into every session.
- Every glob matches at least one file of the project today. Files ignored by
  `.gitignore`, and the folders listed in §6 and §7, do not count.
- Glob semantics are Claude Code's, the one agent that loads a rule by itself
  when a matching file is read: `**` crosses folders, hidden ones included;
  `*` and `?` do not cross a `/`; `{a,b}` expands; a glob **without a `/`**
  matches a file name at any depth.
- Agents disagree on that last case, so a glob without a `/` is valid only
  when it matches the same files at any depth as at the project root
  (`artisan`, when no other file is named `artisan`). Otherwise write
  `**/*.txt`, or name the folder.

## 3. Processes

A folder with a `SKILL.md` in the [Agent Skills](https://agentskills.io)
format, read as a skill by every agent that supports skills.

- `name` equals the folder's name.
- `description` — a non-empty string of at most 1024 characters, saying what
  the process does AND when to use it.
- The frontmatter holds only keys of the Agent Skills format: `name`,
  `description`, `license`, `compatibility`, `metadata`, `allowed-tools`.
- The body holds none of the syntax one agent expands and the others read as
  literal text: Claude Code's argument placeholder (`$` followed by
  `ARGUMENTS`), its `${CLAUDE_…}` variables, and its inline commands (`!`
  followed by a backquoted command). Describe the request in words.

A skill that only makes sense in one agent, or to one person, does not belong
in the repository: it lives in that agent's user folder or in a plugin.

## 4. Progress

- A spec is `ppr/progress/<name>.md`. One of its first six lines is
  `Status: <status>`; the text before a `·` is its status in the map.
- A file whose name starts with `_` is a template, not a spec.
- A finished spec moves to `ppr/progress/done/` and is no longer listed.

## 5. The map in AGENTS.md

`AGENTS.md` holds two markers. Everything between them is generated:

```
<!-- ppr:map:start -->
### Rules — read before touching these files

- `ppr/rules/<name>.md` — <description>. Files: `<glob 1>`, `<glob 2>`, …

### Processes — read before doing this

`ppr/processes/<name>/SKILL.md`, loaded as skills by every agent here: `<name>`, ….

### Progress — open work

- `ppr/progress/<name>.md` — <status>
<!-- ppr:map:end -->
```

Rules and specs are listed by file name, processes by folder name, each in
byte order. A rule shows its first two globs, then `, …` if it has more. With
no open spec the last list is `- (none)`. The map is what an agent without
path-scoped rules (Codex) follows; one with them is told the same.

## 6. ppr/config.json

```json
{
    "command": "npx ppr",
    "rule_targets": ["antigravity"],
    "links": { ".claude/rules": "ppr/rules", ".claude/skills": "ppr/processes", ".agents/skills": "ppr/processes" },
    "link_mode": "symlink"
}
```

- `rule_targets` — the agents that get a generated copy of each rule (§7).
- `links` — a path an agent reads, and the `ppr/` folder it shows. With
  `link_mode` `"symlink"` (the default) it is a relative symbolic link. With
  `"copy"`, for checkouts where links do not work, it is a copy of the folder
  holding a `.ppr-copy` file, compared file by file.
- `command` — how this project runs the tool; used in its messages.

## 7. Generated rule files

One file per rule and target, named after the rule:

| target | file | frontmatter |
|---|---|---|
| `cursor` | `.cursor/rules/<name>.mdc` | `description`, `globs` (comma-joined), `alwaysApply: false` |
| `copilot` | `.github/instructions/<name>.instructions.md` | `applyTo` (comma-joined) |
| `antigravity` | `.agents/rules/<name>.md` | `trigger: "glob"`, `description`, `globs` (comma-joined) |
| `windsurf` | `.windsurf/rules/<name>.md` | `trigger: "glob"`, `globs` (comma-joined) |
| `kiro` | `.kiro/steering/<name>.md` | `inclusion: "fileMatch"`, `fileMatchPattern` (list) |

Each value is written as JSON. After the frontmatter comes the line
`<!-- GENERATED by ppr from ppr/rules/<name>.md — edit that file, not this one. -->`,
a blank line, and the rule's body. When the whole file would pass
**12,000 characters** for `antigravity`, which cuts longer files silently, the
body is replaced by a pointer telling the agent to read the canonical file.

A file in those folders that carries the GENERATED line but is not expected
(its rule was renamed or removed, its target turned off) is an orphan.

## 8. Which agent reads what

| agent | entry | rules | processes |
|---|---|---|---|
| Claude Code | `CLAUDE.md` with `@AGENTS.md` | `.claude/rules` → `ppr/rules`, by `paths` | `.claude/skills` → `ppr/processes` |
| Codex | `AGENTS.md` | the map | `.agents/skills` → `ppr/processes` |
| Antigravity | `AGENTS.md` | `.agents/rules/` (generated) | `.agents/skills` → `ppr/processes` |
| Gemini CLI | `AGENTS.md`, via `.gemini/settings.json` | the map | `.agents/skills` → `ppr/processes` |
| Cursor | `AGENTS.md` | `.cursor/rules/` (generated) | `.agents/skills` → `ppr/processes` |
| GitHub Copilot | `AGENTS.md` | `.github/instructions/` (generated) | `.github/skills` → `ppr/processes` |
| Windsurf | `AGENTS.md` | `.windsurf/rules/` (generated) | — |
| Kiro | `AGENTS.md` | `.kiro/steering/` (generated) | — |
| Cline | `AGENTS.md` | `.clinerules` → `ppr/rules` | — |

## 9. In sync

A project is in sync when every rule, process and spec is valid (§2–§4), the
map equals §5, every expected generated file exists with exactly the content
of §7, there is no orphan, and every link of §6 is in place. The check runs
in the project's test suite or CI and fails on anything else.
