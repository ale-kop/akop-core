#!/usr/bin/env node
// @ts-check
/*
 * The PPR conformance runner. It drives an implementation only through its
 * command line (SPEC.md §10), so it checks one written in any language:
 *
 *   node conformance/run.js -- node bin/ppr.js
 *   node conformance/run.js -- ./ppr-go
 *   node conformance/run.js --only 05-glob-no-match -- node bin/ppr.js
 *
 * --record rewrites each case's expectations from what the implementation
 * did. Only for writing a new case: review every recorded change, because a
 * recorded bug becomes the standard.
 *
 * Needs Node 20 and git. No dependency.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const split = argv.indexOf('--');
const options = split === -1 ? argv : argv.slice(0, split);
const command = split === -1 ? [] : argv.slice(split + 1);
const record = options.includes('--record');
const only = options.includes('--only') ? options[options.indexOf('--only') + 1] : null;

if (!command.length) {
    process.stderr.write('usage: node conformance/run.js [--record] [--only <case>] -- <implementation command>\n');
    process.exit(2);
}

/**
 * @typedef {{ code: string, path: string, glob?: string }} Problem
 * @typedef {{
 *   description: string,
 *   setup?: { files?: Record<string, string>, links?: Record<string, string> },
 *   check: Problem[], sync: Problem[], after: Problem[],
 *   removed: string[], links: Record<string, string>,
 * }} Case
 * @typedef {{ files: Map<string, Buffer>, links: Map<string, string> }} Tree
 */

/**
 * @param {string} root
 * @param {string[]} args
 */
function implementation(root, args) {
    const result = spawnSync(command[0], [...command.slice(1), ...args, '--root', root, '--json'], { encoding: 'utf8' });
    let json = null;

    try {
        json = JSON.parse(result.stdout);
    } catch {
        // reported by the caller
    }

    return { status: result.status, json, output: `${result.stdout}${result.stderr}`.trim().slice(0, 2000) };
}

/** A temporary git repository, so .gitignore applies as SPEC.md §2 says. */
function scratch() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ppr-conformance-'));
    execFileSync('git', ['init', '-q'], { cwd: root });

    return root;
}

/**
 * Every file and link under root, without following links, .git left out.
 *
 * @param {string} root
 * @returns {Tree}
 */
function tree(root) {
    /** @type {Tree} */
    const found = { files: new Map(), links: new Map() };

    /** @param {string} prefix */
    const walk = (prefix) => {
        for (const entry of fs.readdirSync(path.join(root, prefix), { withFileTypes: true })) {
            const relative = prefix ? `${prefix}/${entry.name}` : entry.name;

            if (relative === '.git') {
                continue;
            }

            if (entry.isSymbolicLink()) {
                found.links.set(relative, fs.readlinkSync(path.join(root, relative)));
            } else if (entry.isDirectory()) {
                walk(relative);
            } else {
                found.files.set(relative, fs.readFileSync(path.join(root, relative)));
            }
        }
    };
    walk('');

    return found;
}

/** @param {Problem[]} problems */
const keys = (problems) => problems.map((p) => `${p.code} ${p.path}${p.glob === undefined ? '' : ` ${p.glob}`}`).sort();

/** @param {Problem[]} problems */
const plain = (problems) => problems
    .map(({ code, path: file, glob }) => (glob === undefined ? { code, path: file } : { code, path: file, glob }))
    .sort((a, b) => keys([a])[0].localeCompare(keys([b])[0]));

/**
 * @param {string} label
 * @param {ReturnType<typeof implementation>} result
 * @param {Problem[]} expected
 * @param {string[]} failures
 * @returns {Problem[]}
 */
function compareProblems(label, result, expected, failures) {
    if (!result.json || !Array.isArray(result.json.problems)) {
        failures.push(`${label}: no JSON with "problems" on stdout — ${result.output}`);

        return [];
    }

    const actual = /** @type {Problem[]} */ (result.json.problems);

    if (!record && JSON.stringify(keys(actual)) !== JSON.stringify(keys(expected))) {
        failures.push(`${label}: expected [${keys(expected).join('; ')}], got [${keys(actual).join('; ')}]`);
    }

    if (result.status !== (actual.length ? 1 : 0)) {
        failures.push(`${label}: exit status ${result.status} with ${actual.length} problem(s)`);
    }

    return actual;
}

/**
 * @param {string} name
 * @returns {string[]} failures
 */
function runCase(name) {
    const dir = path.join(HERE, 'cases', name);
    /** @type {Case} */
    const spec = JSON.parse(fs.readFileSync(path.join(dir, 'case.json'), 'utf8'));
    const failures = [];
    const root = scratch();

    if (fs.existsSync(path.join(dir, 'input'))) {
        fs.cpSync(path.join(dir, 'input'), root, { recursive: true });
    }

    for (const [file, content] of Object.entries(spec.setup?.files ?? {})) {
        fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        fs.writeFileSync(path.join(root, file), content);
    }

    for (const [link, target] of Object.entries(spec.setup?.links ?? {})) {
        fs.mkdirSync(path.dirname(path.join(root, link)), { recursive: true });
        fs.symlinkSync(target, path.join(root, link));
    }

    const check = compareProblems('check', implementation(root, ['check']), spec.check ?? [], failures);
    const before = tree(root);
    const sync = compareProblems('sync', implementation(root, ['sync']), spec.sync ?? [], failures);
    const after = tree(root);
    const again = compareProblems('check after sync', implementation(root, ['check']), spec.after ?? [], failures);

    // What sync changed, against what the case expects of it.
    const outputDir = path.join(dir, 'output');
    const written = [...after.files].filter(([file, content]) => !before.files.get(file)?.equals(content));
    const removed = [...before.files.keys()].filter((file) => !after.files.has(file)).sort();
    const links = Object.fromEntries([...after.links].sort(([a], [b]) => a.localeCompare(b)));

    if (record) {
        fs.rmSync(outputDir, { recursive: true, force: true });

        for (const [file, content] of written) {
            fs.mkdirSync(path.dirname(path.join(outputDir, file)), { recursive: true });
            fs.writeFileSync(path.join(outputDir, file), content);
        }

        const recorded = {
            description: spec.description,
            ...(spec.setup ? { setup: spec.setup } : {}),
            check: plain(check),
            sync: plain(sync),
            removed,
            links,
            after: plain(again),
        };
        fs.writeFileSync(path.join(dir, 'case.json'), `${JSON.stringify(recorded, null, 2)}\n`);

        return failures;
    }

    const expectedOutput = fs.existsSync(outputDir) ? tree(outputDir).files : new Map();

    for (const [file, content] of written) {
        if (!expectedOutput.has(file)) {
            failures.push(`sync wrote ${file}, which the case does not expect`);
        } else if (!expectedOutput.get(file)?.equals(content)) {
            failures.push(`sync wrote ${file} with other content than output/${file}`);
        }
    }

    for (const file of expectedOutput.keys()) {
        if (!written.some(([w]) => w === file)) {
            failures.push(`sync did not write ${file}`);
        }
    }

    if (JSON.stringify(removed) !== JSON.stringify([...(spec.removed ?? [])].sort())) {
        failures.push(`removed [${removed.join(', ')}], expected [${(spec.removed ?? []).join(', ')}]`);
    }

    if (JSON.stringify(links) !== JSON.stringify(spec.links ?? {})) {
        failures.push(`links ${JSON.stringify(links)}, expected ${JSON.stringify(spec.links ?? {})}`);
    }

    fs.rmSync(root, { recursive: true, force: true });

    return failures;
}

/** @returns {Array<[string, string[]]>} glob => failures */
function runGlobs() {
    /** @type {Array<{ glob: string, file: string, match: boolean, source: string }>} */
    const vectors = JSON.parse(fs.readFileSync(path.join(HERE, 'globs.json'), 'utf8')).vectors;
    const globs = [...new Set(vectors.map((vector) => vector.glob))];

    return globs.map((glob) => {
        const mine = vectors.filter((vector) => vector.glob === glob);
        const root = scratch();

        for (const { file } of mine) {
            fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
            fs.writeFileSync(path.join(root, file), 'x\n');
        }

        const result = implementation(root, ['match', glob]);
        const expected = mine.filter((vector) => vector.match).map((vector) => vector.file).sort();
        const actual = result.json?.matches?.[glob];
        fs.rmSync(root, { recursive: true, force: true });

        if (!Array.isArray(actual)) {
            return [glob, [`no JSON with "matches" on stdout — ${result.output}`]];
        }

        return [glob, JSON.stringify([...actual].sort()) === JSON.stringify(expected)
            ? []
            : [`matched [${actual.join(', ')}], expected [${expected.join(', ')}]`]];
    });
}

const results = [
    ...(only ? [] : runGlobs().map(([glob, failures]) => /** @type {[string, string[]]} */ ([`glob ${glob}`, failures]))),
    ...fs.readdirSync(path.join(HERE, 'cases')).sort()
        .filter((name) => !only || name === only)
        .map((name) => /** @type {[string, string[]]} */ ([`case ${name}`, runCase(name)])),
];

for (const [label, failures] of results) {
    process.stdout.write(failures.length ? `FAIL ${label}\n${failures.map((f) => `     ${f}\n`).join('')}` : `ok   ${label}\n`);
}

const failed = results.filter(([, failures]) => failures.length).length;
process.stdout.write(`\n${results.length - failed} passed, ${failed} failed${record ? ' (recorded)' : ''}\n`);
process.exitCode = failed ? 1 : 0;
