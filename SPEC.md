# PPR — the format

Version 0.6 · 2026-12-16

PPR keeps a repository's guidance for coding agents in one place, `ppr/`,
sorted by **what makes an agent read it**, and derives every agent's own
format from that source. This document is the format. `bin/ppr.js` is its
reference implementation; another one is valid if it passes the conformance
suite in `conformance/` (§12).

## 1. Three kinds, three folders

| kind | holds | read when | where |
|---|---|---|---|
| **Rules** | how the code *is* | a file it covers is touched | `ppr/rules/<name>.md` |
| **Processes** | how we *do* something that repeats | that thing is about to be done | `ppr/processes/<name>/SKILL.md` |
| **Progress** | one piece of work with an end | before any change: found, or opened if none covers it | `ppr/progress/<name>.md` |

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
- Every glob matches at least one file of the project today. The project's
  files are those git lists as tracked, or as untracked and not ignored, so
  `.gitignore` applies; outside a git repository, every file except under
  `.git`, `node_modules` and `vendor`. Files in the folders of §7 and behind
  the links of §6 are the tool's own and never count.
- Glob semantics are Claude Code's, the one agent that loads a rule by itself
  when a matching file is read: `**` crosses folders, hidden ones included;
  `*` and `?` do not cross a `/`; `{a,b}` expands; a glob **without a `/`**
  matches a file name at any depth.
  `conformance/globs.json` lists the cases, most of them observed.
- Agents disagree on that last case, so a glob without a `/` is valid only
  when it matches the same files at any depth as at the project root
  (`artisan`, when no other file is named `artisan`). Otherwise write
  `**/*.txt`, or name the folder.
- A rule whose frontmatter is invalid, or whose `paths` are missing or
  invalid, is left out of the map and of §7. A rule with a glob or
  description problem is reported and still synced.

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

A skill whose frontmatter is invalid is left out of the map; one with any
other problem is reported and still listed.

A skill that only makes sense in one agent, or to one person, does not belong
in the repository: it lives in that agent's user folder or in a plugin.

## 4. Progress

- A spec is `ppr/progress/<name>.md`. One of its first six lines is
  `Status: <status>`; the text before a `·` is its status in the map.
- The status starts, after any `*` or `_` and in any case, with one of
  `draft`, `in progress`, `on hold`, `implemented`, `done`, followed by
  anything (`**implemented (phases 0–3); open: the calibration** · revision 3`).
- `done` belongs in `done/`: a spec outside it whose status is `done` is a
  problem. `implemented` is not: a spec whose phases shipped while a question
  is still open is a legitimate state, and closing it is a person's decision
  (or an agent's, following a process), not the tool's.
- `on hold` is a spec a person paused, with work still left in it. It stays
  outside `done/` and in the map, so whoever reads the map sees it stopped
  rather than taking it for work under way; what follows the word says why
  (`**on hold — waiting for the vendor's API**`).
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
  holding a `.ppr-copy` file, compared file by file. That file reads, with
  `<folder>` the source: `A copy of <folder>, made by ppr: edit <folder>, not this folder.`
  and a newline. Sync never replaces something at a link's path that is
  neither a link nor such a copy.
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
**12,000 characters** (Unicode code points) for `antigravity`, which cuts
longer files silently, the body is replaced by this pointer:

```
# <description>

This rule is longer than this agent loads. Before changing any file it
covers, read `ppr/rules/<name>.md` in full: it is the canonical text.
```

A file in those folders that carries the GENERATED line but is not expected
(its rule was renamed or removed, its target turned off) is an orphan, and
sync deletes it. The line written by the PHP predecessor,
`GENERATED by ppr/sync.php from`, counts too. A file without the line is
someone's own and is never touched.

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

## 10. Command line

```
ppr sync  [--root <dir>] [--json]
ppr check [--root <dir>] [--json]
ppr match <glob>... [--root <dir>] [--json]
ppr init  [--root <dir>] [--agents <a,b,...>] [--json]
```

- `--root` — the project; without it, the nearest folder upward that holds
  `ppr/config.json`.
- `sync` writes what §5–§7 describe and reports what it cannot fix; `check`
  changes nothing and reports everything that is not in sync.
- `match` lists the project files each glob matches, as §2 matches a rule's
  paths, in byte order.
- Exit status: 0 with no problem, 1 with any, 2 for a usage error.
- With `--json`, standard output is one JSON object and nothing else:
  `{"problems": [{"code", "path", "glob"?, "message"}]}` for `sync`, `check`
  and `init`; `{"matches": {"<glob>": ["<file>", …]}}` for `match`.

## 11. Problems

A problem's `code` and `path` are part of the format; its `message` is not.
`path` is the file the problem is about, relative to the project (a folder
for `skill-no-file`, empty when there is no project). A glob problem also
names its `glob`.

| code | when |
|---|---|
| `config-missing` | ppr/config.json does not exist |
| `config-invalid` | ppr/config.json is not valid JSON, or a key has the wrong type |
| `config-unknown-target` | rule_targets names a target this format does not define |
| `config-link-mode` | link_mode is neither "symlink" nor "copy" |
| `frontmatter-invalid` | a rule or skill whose frontmatter is not valid YAML or not a set of keys |
| `rule-no-paths` | a rule without paths, or with an empty list |
| `rule-paths-invalid` | a paths entry that is not a non-empty string |
| `rule-glob-no-match` | a glob that matches no project file |
| `rule-glob-ambiguous` | a glob without "/" that matches different files at any depth than at the root |
| `description-missing` | a rule or skill without a description |
| `description-too-long` | a description over the limit (300 for a rule, 1024 for a skill) |
| `skill-no-file` | a folder in ppr/processes without SKILL.md |
| `skill-name-mismatch` | a skill whose name is not its folder |
| `skill-key-not-portable` | a skill frontmatter key outside the Agent Skills format |
| `skill-harness-syntax` | a skill body using syntax only one agent expands |
| `spec-no-status` | a spec without a Status line in its first six lines |
| `spec-status-unknown` | a spec whose Status does not start with draft, in progress, on hold, implemented or done |
| `spec-done-not-archived` | a spec whose Status is done, still outside ppr/progress/done/ |
| `agents-missing` | AGENTS.md does not exist |
| `map-markers-missing` | AGENTS.md lacks the map markers |
| `file-missing` | a file sync would write does not exist (check) |
| `file-stale` | a file sync would write has other content (check) |
| `file-orphan` | a generated file no rule or target accounts for (check) |
| `link-wrong` | a link of ppr/config.json is missing, points elsewhere, or its copy differs (check) |
| `link-blocked` | sync will not replace something that is not a link or a ppr copy (sync) |
| `link-failed` | the system refused to create a link (sync) |
| `init-unknown-agent` | init was given an agent it does not know (init) |
| `no-project` | no ppr/config.json in the folder or any parent (sync, check) |

## 12. Conformance

`conformance/` holds the suite: glob vectors (`globs.json`) and small projects
with what `check` and `sync` must report, write, delete and link (`cases/`).
`node conformance/run.js -- <command>` runs it against any implementation
through §10. See `conformance/README.md`.
