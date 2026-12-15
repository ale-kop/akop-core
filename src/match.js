// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { matchesAnyDepth } from './globs.js';
import { loadConfig, ownedPaths, projectFiles } from './project.js';

/**
 * The project files each glob matches, the way a rule's paths are matched
 * (SPEC.md §2), each list in byte order. Folders this tool writes or links
 * are left out, as they are for a rule.
 *
 * @param {{ root: string, globs: string[] }} options
 * @returns {Record<string, string[]>}
 */
export function match({ root, globs }) {
    const config = fs.existsSync(path.join(root, 'ppr', 'config.json')) ? loadConfig(root, []) : null;
    const files = projectFiles(root, ownedPaths(config));

    return Object.fromEntries(globs.map((glob) => [glob, files.filter(matchesAnyDepth(glob)).sort()]));
}
