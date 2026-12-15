// @ts-check
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { parseFrontmatter } from './frontmatter.js';
import { TARGETS } from './targets.js';

export const RULE_DESCRIPTION_MAX = 300;
export const SKILL_DESCRIPTION_MAX = 1024; // the Agent Skills format's own limit

// A process is read by every agent, so it holds only what every agent reads:
// the frontmatter keys of the Agent Skills format (agentskills.io), and a body
// free of the syntax one harness expands and the others show as literal text.
export const SKILL_KEYS = ['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools'];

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
 * @param {string[]} problems
 * @returns {Config | null}
 */
export function loadConfig(root, problems) {
    const file = path.join(root, 'ppr', 'config.json');
    let raw;

    try {
        raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
        problems.push(`ppr/config.json: ${fs.existsSync(file) ? 'not valid JSON' : 'missing — run ppr init'}`);

        return null;
    }

    const config = {
        ruleTargets: raw.rule_targets ?? [],
        links: raw.links ?? {},
        linkMode: raw.link_mode ?? 'symlink',
        command: raw.command ?? 'npx ppr',
    };

    for (const target of config.ruleTargets) {
        if (!(target in TARGETS)) {
            problems.push(`ppr/config.json: unknown rule target "${target}" (known: ${Object.keys(TARGETS).join(', ')})`);
        }
    }

    if (!['symlink', 'copy'].includes(config.linkMode)) {
        problems.push(`ppr/config.json: link_mode must be "symlink" or "copy", not "${config.linkMode}"`);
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
 * @param {string[]} problems
 * @param {number} max
 */
function requireDescription(file, front, problems, max) {
    const description = front.description;

    if (typeof description !== 'string' || description.trim() === '') {
        problems.push(`${file}: no description — it is the trigger an agent decides on`);
    } else if ([...description].length > max) {
        problems.push(`${file}: description over ${max} characters — every session pays for it`);
    }
}

/**
 * @param {string} root
 * @param {string[]} problems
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
            problems.push(`${file}: ${error}`);

            continue;
        }

        const paths = front.paths;

        // Claude Code loads a rule WITHOUT paths into every session: in
        // ppr/rules that is never what was meant, so it is refused rather than
        // paid for.
        if (!Array.isArray(paths) || !paths.length) {
            problems.push(`${file}: no paths — a rule here must say which files bring it up`);

            continue;
        }

        if (!paths.every((glob) => typeof glob === 'string' && glob.trim() !== '')) {
            problems.push(`${file}: every entry of paths must be a glob string`);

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
 * @param {string[]} problems
 * @returns {Process[]}
 */
export function loadProcesses(root, problems) {
    /** @type {Process[]} */
    const processes = [];
    const dir = path.join(root, 'ppr', 'processes');

    for (const folder of sortedEntries(dir, (entry) => entry.isDirectory())) {
        const file = `ppr/processes/${folder}/SKILL.md`;

        if (!fs.existsSync(path.join(root, file))) {
            problems.push(`ppr/processes/${folder}/: no SKILL.md`);

            continue;
        }

        const { front, body, error } = parseFrontmatter(fs.readFileSync(path.join(root, file), 'utf8'));

        if (error) {
            problems.push(`${file}: ${error}`);

            continue;
        }

        if (front.name !== folder) {
            problems.push(`${file}: name must equal the folder name (${folder}) — several agents refuse it otherwise`);
        }

        for (const key of Object.keys(front).filter((key) => !SKILL_KEYS.includes(key))) {
            problems.push(`${file}: frontmatter key "${key}" is not in the Agent Skills format — only one agent reads it; keep processes agnostic`);
        }

        for (const [pattern, why] of HARNESS_ONLY_SYNTAX) {
            if (pattern.test(body)) {
                problems.push(`${file}: uses ${why}`);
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
 * @param {string[]} problems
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
            problems.push(`${file}: no Status line in its first lines — nobody can tell where it stands`);

            continue;
        }

        specs.push({ file, status: match[1].split('·')[0].trim() });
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
