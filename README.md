# ppr

**Rules, Processes, Progress** for coding agents. One source of guidance
under `ppr/`, sorted by what makes an agent read it; every agent's own format
generated from it; a check that fails when anything drifts.

- **Rules** (`ppr/rules/*.md`, with `paths:`) — how the code is; read when a
  file they cover is touched.
- **Processes** (`ppr/processes/*/SKILL.md`) — how we do something that
  repeats; read as skills by every agent.
- **Progress** (`ppr/progress/*.md`, with `Status:`) — one piece of work with
  an end; listed until it moves to `done/`.

`AGENTS.md` keeps what applies always, plus a generated map to the rest. The
format is in [SPEC.md](SPEC.md); `examples/demo` is a project that uses it.

## Use

Node 20 or later. Not on the npm registry yet: npx runs it from GitHub, pinned
to a tag.

```sh
cd your-project
npx --yes github:ale-kop/ppr#v0.1.0 init --agents claude,codex,antigravity
npx --yes github:ale-kop/ppr#v0.1.0 sync     # after any change under ppr/
npx --yes github:ale-kop/ppr#v0.1.0 check    # in the test suite or CI: exit 1 on drift
```

Or from a clone (faster, no network): `node <clone>/bin/ppr.js check`.

Set `"command"` in `ppr/config.json` to however your project runs it, so its
messages name the right command. Agents known to `init`: claude, codex,
antigravity, gemini, cursor, copilot, windsurf, kiro, cline.

## What the check refuses

- a rule without `paths`, or whose glob matches no file (a rule that never
  loads fails silently)
- a glob without a `/` that matches different files at any depth than at the
  root (Claude Code and other agents read it differently)
- frontmatter that is not valid YAML (agents drop the file)
- a skill whose `name` is not its folder, with keys outside the Agent Skills
  format, or with syntax only Claude Code expands
- a spec without a `Status:` line
- a stale, missing or orphan generated file; a missing or wrong link

## Develop

```sh
npm install
npm test
npm run typecheck
PPR_PARITY_REPO=/path/to/a/project/using/ppr/sync.php npm test   # parity with the PHP predecessor
```

JavaScript checked by TypeScript (JSDoc), so it runs from a clone or a local
folder with no build step. Globs go through picomatch, matched the way Claude
Code was observed to match them (`src/globs.js`, `test/globs.test.js`).
