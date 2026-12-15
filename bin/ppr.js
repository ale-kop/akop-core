#!/usr/bin/env node
// @ts-check
import path from 'node:path';
import { parseArgs } from 'node:util';
import { init, AGENTS } from '../src/init.js';
import { findRoot } from '../src/project.js';
import { sync } from '../src/sync.js';

const USAGE = `ppr — Rules, Processes, Progress for coding agents

  ppr sync    write the AGENTS.md map, each enabled agent's rule files and the links
  ppr check   change nothing; exit 1 if anything is stale, broken or missing
  ppr init    create ppr/ and the AGENTS.md section, then sync

Options:
  --root <dir>        the project (default: the nearest folder with ppr/config.json)
  --agents <a,b,...>  for init (default: claude,codex). Known: ${Object.keys(AGENTS).join(', ')}

The format is described in SPEC.md.`;

const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
        root: { type: 'string' },
        agents: { type: 'string', default: 'claude,codex' },
        check: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
    },
});

const command = positionals[0] ?? (values.help ? 'help' : 'sync');
/** @param {string} line */
const log = (line) => process.stdout.write(`${line}\n`);

/** @param {string[]} problems */
function finish(problems, done = 'PPR: synced.') {
    if (problems.length) {
        process.stderr.write(`PPR: ${problems.length} problem(s)\n  - ${problems.join('\n  - ')}\n`);
        process.exit(1);
    }

    log(done);
}

if (command === 'help' || values.help) {
    log(USAGE);
} else if (command === 'init') {
    const root = path.resolve(values.root ?? '.');
    const { problems } = init({ root, agents: values.agents.split(',').map((agent) => agent.trim()).filter(Boolean), log });

    if (problems.length) {
        finish(problems);
    } else {
        finish(sync({ root, check: false, log }).problems);
    }
} else if (command === 'sync' || command === 'check') {
    const root = values.root ? path.resolve(values.root) : findRoot(process.cwd());

    if (root === null) {
        finish(['no ppr/config.json here or in any parent folder — run ppr init']);
    } else {
        const check = command === 'check' || values.check;
        finish(sync({ root, check, log }).problems, check ? 'PPR: everything is in sync.' : 'PPR: synced.');
    }
} else {
    process.stderr.write(`${USAGE}\n`);
    process.exit(2);
}
