// @ts-check
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseFrontmatter } from './frontmatter.js';
import { problem } from './problems.js';
import { TARGETS } from './targets.js';

export const RULE_DESCRIPTION_MAX = 300;
export const SKILL_DESCRIPTION_MAX = 1024; // the Agent Skills format's own limit

// A process is read by every agent, so it holds only what every agent reads:
// the frontmatter keys of the Agent Skills format (agentskills.io), and a body
// free of the syntax one harness expands and the others show as literal text.
export const SKILL_KEYS = ['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools'];

// What a spec's Status starts with. `done` belongs in ppr/progress/done/; an
// `implemented` spec with open questions is a legitimate state, and stays; an
// `on hold` spec was paused by a person, and stays listed until it moves again.
export const SPEC_STATUSES = ['draft', 'in progress', 'on hold', 'implemented', 'done'];

/** @type {Array<[RegExp, string]>} */
export const HARNESS_ONLY_SYNTAX = [
    [/\$ARGUMENTS\b/, '$ARGUMENTS (Claude Code substitutes it; other agents read the literal word — describe the request in words instead)'],
    [/\$\{CLAUDE_[A-Z_]+\}/, '${CLAUDE_…} (a Claude Code variable; other agents read it literally)'],
    [/!`[^`\n]+`/, '!`command` (Claude Code runs it before the skill loads; other agents read it literally)'],
];

/**
 * @typedef {import('./targets.js').Rule} Rule
 * @typedef {import('./map.js').Process} Process
 * @typedef {import('./map.js').Spec} Spec
 * @typedef {import('./problems.js').Problem} Problem
 * @typedef {{
 *   ruleTargets: string[],
 *   links: Record<string, string>,
 *   linkMode: 'symlink' | 'copy',
 *   command: string,
 * }} Config
 */

/**
 * The folder that holds ppr/config.json: `from` or the nearest parent.
 *
 * @param {string} from
 */
export function findRoot(from) {
    for (let dir = path.resolve(from); ; dir = path.dirname(dir)) {
        if (fs.existsSync(path.join(dir, 'ppr', 'config.json'))) {
            return dir;
        }

        if (path.dirname(dir) === dir) {
            return null;
        }
    }
}

/**
 * @param {string} root
 * @param {Problem[]} problems
 * @returns {Config | null}
 */
export function loadConfig(root, problems) {
    const file = path.join(root, 'ppr', 'config.json');
    let raw;

    try {
        raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
        problems.push(fs.existsSync(file)
            ? problem('config-invalid', 'ppr/config.json', 'ppr/config.json: not valid JSON')
            : problem('config-missing', 'ppr/config.json', 'ppr/config.json: missing — run ppr init'));

        return null;
    }

    const isObject = (/** @type {unknown} */ value) => typeof value === 'object' && value !== null && !Array.isArray(value);

    if (!isObject(raw)
        || (raw.rule_targets !== undefined && !(Array.isArray(raw.rule_targets) && raw.rule_targets.every((/** @type {unknown} */ t) => typeof t === 'string')))
        || (raw.links !== undefined && !(isObject(raw.links) && Object.values(raw.links).every((t) => typeof t === 'string')))
        || (raw.command !== undefined && typeof raw.command !== 'string')) {
        problems.push(problem('config-invalid', 'ppr/config.json',
            'ppr/config.json: rule_targets must be a list of names, links a map of path to folder, command a string'));

        return null;
    }

    const config = {
        ruleTargets: raw.rule_targets ?? [],
        links: raw.links ?? {},
        linkMode: raw.link_mode ?? 'symlink',
        command: raw.command ?? 'npx --yes @alekop/ppr',
    };

    for (const target of config.ruleTargets) {
        if (!(target in TARGETS)) {
            problems.push(problem('config-unknown-target', 'ppr/config.json',
                `ppr/config.json: unknown rule target "${target}" (known: ${Object.keys(TARGETS).join(', ')})`));
        }
    }

    if (!['symlink', 'copy'].includes(config.linkMode)) {
        problems.push(problem('config-link-mode', 'ppr/config.json',
            `ppr/config.json: link_mode must be "symlink" or "copy", not "${config.linkMode}"`));
    }

    config.ruleTargets = config.ruleTargets.filter((/** @type {string} */ target) => target in TARGETS);

    return config;
}

/**
 * @param {string} dir
 * @param {(entry: fs.Dirent) => boolean} keep
 */
function sortedEntries(dir, keep) {
    if (!fs.existsSync(dir)) {
        return [];
    }

    return fs.readdirSync(dir, { withFileTypes: true }).filter(keep).map((entry) => entry.name).sort();
}

/**
 * @param {string} file
 * @param {Record<string, unknown>} front
 * @param {Problem[]} problems
 * @param {number} max
 */
function requireDescription(file, front, problems, max) {
    const description = front.description;

    if (typeof description !== 'string' || description.trim() === '') {
        problems.push(problem('description-missing', file, `${file}: no description — it is the trigger an agent decides on`));
    } else if ([...description].length > max) {
        problems.push(problem('description-too-long', file, `${file}: description over ${max} characters — every session pays for it`));
    }
}

/**
 * @param {string} root
 * @param {Problem[]} problems
 * @returns {Rule[]}
 */
export function loadRules(root, problems) {
    /** @type {Rule[]} */
    const rules = [];
    const dir = path.join(root, 'ppr', 'rules');

    for (const name of sortedEntries(dir, (entry) => entry.isFile() && entry.name.endsWith('.md'))) {
        const file = `ppr/rules/${name}`;
        const { front, body, error } = parseFrontmatter(fs.readFileSync(path.join(dir, name), 'utf8'));

        if (error) {
            problems.push(problem('frontmatter-invalid', file, `${file}: ${error}`));

            continue;
        }

        const paths = front.paths;

        // Claude Code loads a rule WITHOUT paths into every session: in
        // ppr/rules that is never what was meant, so it is refused rather than
        // paid for.
        if (!Array.isArray(paths) || !paths.length) {
            problems.push(problem('rule-no-paths', file, `${file}: no paths — a rule here must say which files bring it up`));

            continue;
        }

        if (!paths.every((glob) => typeof glob === 'string' && glob.trim() !== '')) {
            problems.push(problem('rule-paths-invalid', file, `${file}: every entry of paths must be a glob string`));

            continue;
        }

        requireDescription(file, front, problems, RULE_DESCRIPTION_MAX);
        rules.push({
            file,
            slug: name.slice(0, -'.md'.length),
            description: typeof front.description === 'string' ? front.description : '',
            paths,
            body,
        });
    }

    return rules;
}

/**
 * @param {string} root
 * @param {Problem[]} problems
 * @returns {Process[]}
 */
export function loadProcesses(root, problems) {
    /** @type {Process[]} */
    const processes = [];
    const dir = path.join(root, 'ppr', 'processes');

    for (const folder of sortedEntries(dir, (entry) => entry.isDirectory())) {
        const file = `ppr/processes/${folder}/SKILL.md`;

        if (!fs.existsSync(path.join(root, file))) {
            problems.push(problem('skill-no-file', `ppr/processes/${folder}`, `ppr/processes/${folder}/: no SKILL.md`));

            continue;
        }

        const { front, body, error } = parseFrontmatter(fs.readFileSync(path.join(root, file), 'utf8'));

        if (error) {
            problems.push(problem('frontmatter-invalid', file, `${file}: ${error}`));

            continue;
        }

        if (front.name !== folder) {
            problems.push(problem('skill-name-mismatch', file,
                `${file}: name must equal the folder name (${folder}) — several agents refuse it otherwise`));
        }

        for (const key of Object.keys(front).filter((key) => !SKILL_KEYS.includes(key))) {
            problems.push(problem('skill-key-not-portable', file,
                `${file}: frontmatter key "${key}" is not in the Agent Skills format — only one agent reads it; keep processes agnostic`));
        }

        for (const [pattern, why] of HARNESS_ONLY_SYNTAX) {
            if (pattern.test(body)) {
                problems.push(problem('skill-harness-syntax', file, `${file}: uses ${why}`));
            }
        }

        requireDescription(file, front, problems, SKILL_DESCRIPTION_MAX);
        processes.push({ file, name: folder });
    }

    return processes;
}

/**
 * Specs still in progress: ppr/progress/*.md, minus done/ and _templates.
 *
 * @param {string} root
 * @param {Problem[]} problems
 * @returns {Spec[]}
 */
export function loadOpenSpecs(root, problems) {
    /** @type {Spec[]} */
    const specs = [];
    const dir = path.join(root, 'ppr', 'progress');

    for (const name of sortedEntries(dir, (entry) => entry.isFile() && entry.name.endsWith('.md'))) {
        if (name.startsWith('_')) {
            continue;
        }

        const file = `ppr/progress/${name}`;
        const head = fs.readFileSync(path.join(dir, name), 'utf8').split('\n').slice(0, 6).join('\n');
        const match = /^Status:\s*(.+)$/m.exec(head);

        if (!match) {
            problems.push(problem('spec-no-status', file, `${file}: no Status line in its first lines — nobody can tell where it stands`));

            continue;
        }

        const status = match[1].split('·')[0].trim();
        const word = SPEC_STATUSES.find((known) => new RegExp(`^${known}\\b`).test(status.replace(/^[*_\s]+/, '').toLowerCase()));

        if (word === undefined) {
            problems.push(problem('spec-status-unknown', file,
                `${file}: Status "${status}" does not start with ${SPEC_STATUSES.join(', ')} — nobody can tell where it stands`));
        } else if (word === 'done') {
            problems.push(problem('spec-done-not-archived', file,
                `${file}: Status says done, so it belongs in ppr/progress/done/ — move it there (the finish process)`));
        }

        specs.push({ file, status });
    }

    return specs;
}

const WALK_SKIP = new Set(['.git', 'node_modules', 'vendor']);

/**
 * @param {string} root
 * @param {string} [prefix]
 * @returns {string[]}
 */
function walk(root, prefix = '') {
    return fs.readdirSync(path.join(root, prefix), { withFileTypes: true }).flatMap((entry) => {
        const relative = prefix ? `${prefix}/${entry.name}` : entry.name;

        if (entry.isDirectory()) {
            return WALK_SKIP.has(entry.name) ? [] : walk(root, relative);
        }

        return [relative];
    });
}

/**
 * The folders this tool writes or links: every target's, and every link of
 * the config. Their files never count as the project's own.
 *
 * @param {Config | null} config
 */
export function ownedPaths(config) {
    return [...Object.values(TARGETS).map((target) => target.dir), ...Object.keys(config?.links ?? {})];
}

/**
 * The project's own files, relative, with "/" separators: what git tracks
 * plus what it would track (so .gitignore is respected), or a plain walk
 * outside a git repository. Folders this tool generates or links are left
 * out: a rule's glob must match a real file, not a copy of a rule.
 *
 * @param {string} root
 * @param {string[]} excluded
 */
export function projectFiles(root, excluded) {
    let files;

    try {
        const output = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
            cwd: root,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'ignore'],
            maxBuffer: 512 * 1024 * 1024,
        });
        files = output.split('\0').filter((file) => file && fs.existsSync(path.join(root, file)));
    } catch {
        files = walk(root);
    }

    return files.filter((file) => !excluded.some((dir) => file === dir || file.startsWith(`${dir}/`)));
}
