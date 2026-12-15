// @ts-check

/**
 * A problem: a stable `code` (SPEC.md §11) and the `path` it is about, which
 * a conformance runner compares, plus a `message` for people, which it does
 * not. A glob problem also names its `glob`.
 *
 * @typedef {{ code: string, path: string, glob?: string, message: string }} Problem
 */

/** Every code a conforming implementation reports, and what it means. */
export const CODES = {
    'config-missing': 'ppr/config.json does not exist',
    'config-invalid': 'ppr/config.json is not valid JSON, or a key has the wrong type',
    'config-unknown-target': 'rule_targets names a target this format does not define',
    'config-link-mode': 'link_mode is neither "symlink" nor "copy"',
    'frontmatter-invalid': 'a rule or skill whose frontmatter is not valid YAML or not a set of keys',
    'rule-no-paths': 'a rule without paths, or with an empty list',
    'rule-paths-invalid': 'a paths entry that is not a non-empty string',
    'rule-glob-no-match': 'a glob that matches no project file',
    'rule-glob-ambiguous': 'a glob without "/" that matches different files at any depth than at the root',
    'description-missing': 'a rule or skill without a description',
    'description-too-long': 'a description over the limit (300 for a rule, 1024 for a skill)',
    'skill-no-file': 'a folder in ppr/processes without SKILL.md',
    'skill-name-mismatch': 'a skill whose name is not its folder',
    'skill-key-not-portable': 'a skill frontmatter key outside the Agent Skills format',
    'skill-harness-syntax': 'a skill body using syntax only one agent expands',
    'spec-no-status': 'a spec without a Status line in its first six lines',
    'spec-status-unknown': 'a spec whose Status does not start with draft, in progress, on hold, implemented or done',
    'spec-done-not-archived': 'a spec whose Status is done, still outside ppr/progress/done/',
    'agents-missing': 'AGENTS.md does not exist',
    'map-markers-missing': 'AGENTS.md lacks the map markers',
    'file-missing': 'a file sync would write does not exist (check)',
    'file-stale': 'a file sync would write has other content (check)',
    'file-orphan': 'a generated file no rule or target accounts for (check)',
    'link-wrong': 'a link of ppr/config.json is missing, points elsewhere, or its copy differs (check)',
    'link-blocked': 'sync will not replace something that is not a link or a ppr copy (sync)',
    'link-failed': 'the system refused to create a link (sync)',
    'init-unknown-agent': 'init was given an agent it does not know (init)',
    'no-project': 'no ppr/config.json in the folder or any parent (sync, check)',
};

/**
 * @param {keyof typeof CODES} code
 * @param {string} path
 * @param {string} message
 * @param {{ glob?: string }} [extra]
 * @returns {Problem}
 */
export const problem = (code, path, message, extra = {}) => ({ code, path, ...extra, message });
