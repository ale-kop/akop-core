# PPR conformance

An implementation of PPR conforms when it passes every vector and case here.
The runner drives it only through its command line (SPEC.md §10), so it
checks an implementation written in any language:

```sh
node conformance/run.js -- node bin/ppr.js     # this repository's implementation
node conformance/run.js -- ./ppr               # any other, as a command
node conformance/run.js --only 05-glob-no-match -- ./ppr
```

The runner needs Node 20 and git, and nothing else. Each vector and case runs
in a new temporary git repository, so `.gitignore` applies as SPEC.md §2 says.

## globs.json

How a rule's glob matches a file. Each vector is a glob, a file and whether it
matches. For each glob, the runner writes every file of its vectors into an
empty project and runs `match <glob> --root <dir> --json`. The files reported
must be exactly the ones whose vector says `"match": true`.

`"source": "observed"` means Claude Code 2.1.347 was seen loading the rule (or
not) when that file was read, on 2026-12-15, each negative next to a positive
control. `"spec"` follows from the observed vectors without being observed
itself. When an agent update changes what is observed, the vectors change
first, then the implementations.

## cases/

Each case is a small project and what the tool must do to it:

```
cases/<name>/
  case.json   description, setup, and the expected results
  input/      the project before
  output/     every file sync writes (new or changed), with its exact content
```

`case.json`:

| key | meaning |
|---|---|
| `setup.files` | extra files written into the project first (a `.gitignore` lives here, so it cannot affect this repository) |
| `setup.links` | symbolic links created first: path → target |
| `check` | the problems `check` reports on the input |
| `sync` | the problems `sync` reports |
| `removed` | the files `sync` deletes |
| `links` | every symbolic link in the project after `sync`: path → target |
| `after` | the problems `check` reports after `sync` |

A problem is compared by `code`, `path` and, for a glob problem, `glob`;
never by its message, which is for people. Each command's exit status must
be 1 when it reports a problem and 0 otherwise. Every file that is not in
`output/` and not in `removed` must be left as it was.

## Adding a case

Write its `input/` and a `case.json` with a description, then record what the
reference implementation does:

```sh
node conformance/run.js --record --only <name> -- node bin/ppr.js
```

Review every expectation and every file in `output/` before committing it:
a recorded bug becomes the standard.
