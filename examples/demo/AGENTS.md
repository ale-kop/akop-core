# Demo App — Agent Guidelines

A fictitious Laravel app used to demonstrate the **PPR** method. This file is
read by every agent at the start of a session: it holds only what applies
everywhere, plus the map to everything else.

## PPR — where knowledge lives

Every piece of guidance belongs to exactly one of three kinds. They differ in
how long they live and in what makes an agent read them:

| kind | holds | lives | read when | folder |
|---|---|---|---|---|
| **Rules** | how the code *is* | as long as the code | you touch a file it covers | `ppr/rules/` |
| **Processes** | how we *do* something that repeats | until we decide otherwise | you are about to do that thing | `ppr/processes/` |
| **Progress** | one piece of work with a start and an end | until it ships, then `done/` | before any change, and to know where work stands | `ppr/progress/` |

One fact, one home. Never copy a rule into this file or into a generated file:
edit the canonical file under `ppr/` and run the sync (`node ppr/processes/maintain-ppr/scripts/ppr.mjs sync`). Keeping this
structure right is itself a process: `ppr/processes/maintain-ppr/`.

**Code first.** Read the code a task touches before any rule: a rule holds what
that code cannot say about itself, never a second description of it. Claude Code
loads a rule by itself when a file it covers is read (not when one is created,
so read one beside it first); other agents open, from the map below, the rules
for the files they are about to change or create. The map is GENERATED from the
files' own frontmatter.

**A spec before any change.** Before changing anything in the repository,
however small, find the work's spec in `ppr/progress/`: if there is one, read
its Status and carry on from it; if there is none, open one (`write-spec`).
Keep its Status true as you go. Where the work stands lives in the spec, not
in a session: an agent that starts with no memory of yours reads it and
continues.

<!-- ppr:map:start -->
### Rules — read before touching these files

- `ppr/rules/blade-components.md` — Blade views: use the x-forms components, never raw controls. Files: `resources/views/**/*.blade.php`
- `ppr/rules/deploy-envoy.md` — Deploy script: root stays out of the app's folder. Files: `Envoy.blade.php`
- `ppr/rules/mcp-server.md` — MCP server: the tools, the bearer tokens, what a token may read. Files: `app/Mcp/**`, `app/Models/McpToken.php`, …

### Processes — read before doing this

`ppr/processes/<name>/SKILL.md`, loaded as skills by every agent here: `finish-spec`, `git-flow`, `maintain-ppr`, `write-spec`.

### Progress — open work

- `ppr/progress/mcp-write-tools.md` — **in progress — phase 2 of 3**
<!-- ppr:map:end -->

## Language

Code, comments, commit messages and everything under `ppr/` are in English.
Text the end user reads on screen stays in Portuguese (PT-BR).

## Conventions

- Thin controllers; logic in Services, single-purpose Actions with constructor DI.
- Validate every input in a Form Request, with array rule notation.
- Every mutating action is authorized by a Policy.
- `env()` only inside `config/*.php`.
- Every outbound HTTP call sets an explicit timeout.
- Never `dd()` committed, never raw queries, never heavy logic in Blade.
