// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { isBare, matchesAnchored, matchesAnyDepth } from './globs.js';
import { renderMap, withMap, MAP_END, MAP_START } from './map.js';
import { loadConfig, loadOpenSpecs, loadProcesses, loadRules, projectFiles } from './project.js';
import { GENERATED_PATTERN, renderRule, TARGETS } from './targets.js';

const COPY_MARKER = '.ppr-copy';

/**
 * Bring every agent's files in line with ppr/, or with `check` change nothing
 * and report what is stale, broken or missing.
 *
 * @param {{ root: string, check: boolean, log?: (line: string) => void }} options
 * @returns {{ problems: string[] }}
 */
export function sync({ root, check, log = () => {} }) {
    /** @type {string[]} */
    const problems = [];
    const config = loadConfig(root, problems);

    if (!config) {
        return { problems };
    }

    const rules = loadRules(root, problems);
    const processes = loadProcesses(root, problems);
    const specs = loadOpenSpecs(root, problems);
    const rerun = `run ${config.command} sync`;

    // --- The canonical files' globs -----------------------------------------

    const generatedDirs = [...Object.values(TARGETS).map((target) => target.dir), ...Object.keys(config.links)];
    const files = projectFiles(root, generatedDirs);

    for (const rule of rules) {
        for (const glob of rule.paths) {
            const matches = files.filter(matchesAnyDepth(glob));

            if (!matches.length) {
                problems.push(`${rule.file}: path "${glob}" matches no file — a rule that never loads fails silently`);

                continue;
            }

            if (isBare(glob)) {
                const atRoot = files.filter(matchesAnchored(glob)).length;

                if (atRoot !== matches.length) {
                    problems.push(`${rule.file}: path "${glob}" has no "/", and agents read that differently — `
                        + `Claude Code matches it at any depth (${matches.length} files), an agent that anchors globs `
                        + `at the project root matches ${atRoot}. Write "**/${glob}" for any depth, or name the folder`);
                }
            }
        }
    }

    // --- Everything the sync would write: path => content -------------------

    /** @type {Map<string, string>} */
    const expected = new Map();

    for (const name of config.ruleTargets) {
        const target = TARGETS[name];

        for (const rule of rules) {
            expected.set(`${target.dir}/${target.name(rule.slug)}`, renderRule(target, rule));
        }
    }

    const agentsFile = path.join(root, 'AGENTS.md');
    const agents = fs.existsSync(agentsFile) ? fs.readFileSync(agentsFile, 'utf8') : null;
    const updated = agents === null ? null : withMap(agents, renderMap(rules, processes, specs));

    if (agents === null) {
        problems.push('AGENTS.md: missing — run ppr init');
    } else if (updated === null) {
        problems.push(`AGENTS.md: the map markers are missing (${MAP_START} … ${MAP_END})`);
    } else {
        expected.set('AGENTS.md', updated);
    }

    // --- Compare with the disk, write unless check --------------------------

    for (const [file, content] of expected) {
        const absolute = path.join(root, file);
        const current = fs.existsSync(absolute) ? fs.readFileSync(absolute, 'utf8') : null;

        if (current === content) {
            continue;
        }

        if (check) {
            problems.push(`${file} is ${current === null ? 'missing' : 'stale'} — ${rerun}`);

            continue;
        }

        fs.mkdirSync(path.dirname(absolute), { recursive: true });
        fs.writeFileSync(absolute, content);
        log(`wrote   ${file}`);
    }

    // A generated file whose canonical rule is gone (renamed, deleted), or
    // whose agent was turned off, is stale too.
    for (const target of Object.values(TARGETS)) {
        const dir = path.join(root, target.dir);

        if (!fs.existsSync(dir) || !fs.lstatSync(dir).isDirectory()) {
            continue;
        }

        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const file = `${target.dir}/${entry.name}`;

            if (!entry.isFile() || expected.has(file)
                || !GENERATED_PATTERN.test(fs.readFileSync(path.join(dir, entry.name), 'utf8'))) {
                continue;
            }

            if (check) {
                problems.push(`${file} is an orphan generated file — ${rerun}`);
            } else {
                fs.unlinkSync(path.join(dir, entry.name));
                log(`removed ${file}`);
            }
        }
    }

    // --- Links: one folder, seen by an agent under its own name -------------

    for (const [link, source] of Object.entries(config.links)) {
        const syncLink = config.linkMode === 'copy' ? syncCopy : syncSymlink;
        const problem = syncLink(root, link, source, check, log);

        if (problem) {
            problems.push(problem.replace('{rerun}', rerun));
        }
    }

    return { problems };
}

/**
 * @param {string} file
 */
function lstat(file) {
    try {
        return fs.lstatSync(file);
    } catch {
        return null;
    }
}

/**
 * @param {string} root
 * @param {string} link
 * @param {string} source
 * @param {boolean} check
 * @param {(line: string) => void} log
 * @returns {string | null}
 */
function syncSymlink(root, link, source, check, log) {
    const absolute = path.join(root, link);
    const relative = path.posix.relative(path.posix.dirname(link), source);
    const stat = lstat(absolute);

    if (stat?.isSymbolicLink() && fs.readlinkSync(absolute) === relative) {
        return null;
    }

    if (check) {
        return `${link} should be a link to ${source} — {rerun}`;
    }

    if (stat && !stat.isSymbolicLink()) {
        return `${link} exists and is not a link — move its content under ${source}, then sync again`;
    }

    fs.mkdirSync(path.dirname(absolute), { recursive: true });

    if (stat) {
        fs.unlinkSync(absolute); // a link pointing elsewhere: rmSync would follow it
    }

    try {
        fs.symlinkSync(relative, absolute, 'dir');
    } catch (error) {
        const code = /** @type {NodeJS.ErrnoException} */ (error).code;

        return `${link}: cannot create a link here (${code}) — on Windows without symbolic-link rights, `
            + 'set "link_mode": "copy" in ppr/config.json';
    }

    log(`linked  ${link} -> ${relative}`);

    return null;
}

/**
 * For a checkout where links do not work (Windows without symbolic-link
 * rights, Kiro, a tool that refuses links): a copy marked as one, compared
 * file by file.
 *
 * @param {string} root
 * @param {string} link
 * @param {string} source
 * @param {boolean} check
 * @param {(line: string) => void} log
 * @returns {string | null}
 */
function syncCopy(root, link, source, check, log) {
    const absolute = path.join(root, link);
    const stat = lstat(absolute);
    const marked = stat?.isDirectory() && fs.existsSync(path.join(absolute, COPY_MARKER));

    if (marked && sameTree(path.join(root, source), absolute)) {
        return null;
    }

    if (check) {
        return `${link} should be a copy of ${source} — {rerun}`;
    }

    if (stat && !stat.isSymbolicLink() && !marked) {
        return `${link} exists and is not a copy made by ppr — move its content under ${source}, then sync again`;
    }

    if (stat?.isSymbolicLink()) {
        fs.unlinkSync(absolute);
    } else {
        fs.rmSync(absolute, { recursive: true, force: true });
    }

    fs.mkdirSync(path.dirname(absolute), { recursive: true });
    fs.cpSync(path.join(root, source), absolute, { recursive: true });
    fs.writeFileSync(path.join(absolute, COPY_MARKER), `A copy of ${source}, made by ppr: edit ${source}, not this folder.\n`);
    log(`copied  ${source} -> ${link}`);

    return null;
}

/**
 * @param {string} source
 * @param {string} copy
 */
function sameTree(source, copy) {
    /** @param {string} dir @param {string} [prefix] @returns {string[]} */
    const list = (dir, prefix = '') => fs.readdirSync(path.join(dir, prefix), { withFileTypes: true })
        .flatMap((entry) => {
            const relative = prefix ? `${prefix}/${entry.name}` : entry.name;

            return entry.isDirectory() ? list(dir, relative) : [relative];
        })
        .filter((file) => file !== COPY_MARKER)
        .sort();

    const left = list(source);
    const right = list(copy);

    return left.length === right.length && left.every((file, i) => file === right[i]
        && fs.readFileSync(path.join(source, file)).equals(fs.readFileSync(path.join(copy, file))));
}
