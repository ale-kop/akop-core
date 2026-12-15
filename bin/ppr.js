#!/usr/bin/env node
// @ts-check
import path from 'node:path';
import { parseArgs } from 'node:util';
import { init, AGENTS } from '../src/init.js';
import { match } from '../src/match.js';
import { problem } from '../src/problems.js';
import { findRoot } from '../src/project.js';
import { sync } from '../src/sync.js';

/** @typedef {import('../src/problems.js').Problem} Problem */

const USAGE = `ppr — Rules, Processes, Progress for coding agents

  ppr sync              write the AGENTS.md map, each enabled agent's rule files and the links
  ppr check             change nothing; exit 1 if anything is stale, broken or missing
  ppr init              create ppr/ and the AGENTS.md section, then sync
  ppr match <glob>...   list the project files each glob matches, as a rule's paths do

Options:
  --root <dir>        the project (default: the nearest folder with ppr/config.json)
  --agents <a,b,...>  for init (default: claude,codex). Known: ${Object.keys(AGENTS).join(', ')}
  --json              print one JSON object instead of text (SPEC.md §10)

The format is described in SPEC.md.`;

let parsed;

try {
    parsed = parseArgs({
        allowPositionals: true,
        options: {
            root: { type: 'string' },
            agents: { type: 'string', default: 'claude,codex' },
            check: { type: 'boolean', default: false },
            json: { type: 'boolean', default: false },
            help: { type: 'boolean', short: 'h', default: false },
        },
    });
} catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : error}\n\n${USAGE}\n`);
    process.exit(2);
}

const { values, positionals } = parsed;
const [command = values.help ? 'help' : 'sync', ...args] = positionals;
const json = values.json;
/** @param {string} line */
const log = (line) => json || process.stdout.write(`${line}\n`);

/**
 * @param {Problem[]} problems
 * @param {string} done
 */
function finish(problems, done) {
    if (json) {
        process.stdout.write(`${JSON.stringify({ problems }, null, 2)}\n`);
    } else if (problems.length) {
        process.stderr.write(`PPR: ${problems.length} problem(s)\n  - ${problems.map((p) => p.message).join('\n  - ')}\n`);
    } else {
        log(done);
    }

    // exitCode, not exit(): exit() can cut a long JSON short on a pipe.
    process.exitCode = problems.length ? 1 : 0;
}

/** The project: --root, else the nearest folder with ppr/config.json. */
function projectRoot() {
    return values.root ? path.resolve(values.root) : findRoot(process.cwd());
}

if (command === 'help' || values.help) {
    process.stdout.write(`${USAGE}\n`);
} else if (command === 'init') {
    const root = path.resolve(values.root ?? '.');
    const agents = values.agents.split(',').map((agent) => agent.trim()).filter(Boolean);
    const { problems } = init({ root, agents, log });

    finish(problems.length ? problems : sync({ root, check: false, log }).problems, 'PPR: synced.');
} else if (command === 'sync' || command === 'check') {
    const root = projectRoot();
    const check = command === 'check' || values.check;

    if (root === null) {
        finish([problem('no-project', '', 'no ppr/config.json here or in any parent folder — run ppr init')], '');
    } else {
        finish(sync({ root, check, log }).problems, check ? 'PPR: everything is in sync.' : 'PPR: synced.');
    }
} else if (command === 'match' && args.length) {
    const matches = match({ root: projectRoot() ?? process.cwd(), globs: args });

    if (json) {
        process.stdout.write(`${JSON.stringify({ matches }, null, 2)}\n`);
    } else {
        for (const [glob, files] of Object.entries(matches)) {
            process.stdout.write(`${glob}  (${files.length})\n${files.map((file) => `  ${file}\n`).join('')}`);
        }
    }
} else {
    process.stderr.write(`${USAGE}\n`);
    process.exit(2);
}
