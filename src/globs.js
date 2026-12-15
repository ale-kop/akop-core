// @ts-check
import path from 'node:path';
import picomatch from 'picomatch';

/*
 * How a rule's `paths` glob is matched. Claude Code is the reference, because
 * it is the one agent that loads a rule by itself when a matching file is
 * read. Observed on Claude Code 2.1.347 (2026-12-15), with a rule that must
 * not load as the control:
 *
 *   src/**\/*.{ts,tsx}  matches src/a/b.tsx     braces expand
 *   *.txt               matches deep/x.txt      a glob with no "/" matches at any depth
 *   **\/*.yml           matches .hidden/a.yml   ** enters hidden folders
 *
 * picomatch gives the same answers (test/globs.test.js), with the third done
 * here: its own `basename` option also stops every glob WITH a "/" matching.
 */
const OPTIONS = { dot: true };

// Every matcher takes the file alone: picomatch's second argument asks for a
// result object, which is always truthy — and Array#filter passes an index.

/** @param {string} glob @returns {(file: string) => boolean} */
export function matchesAnyDepth(glob) {
    const matches = picomatch(glob, OPTIONS);

    return isBare(glob) ? (file) => matches(path.posix.basename(file)) : (file) => matches(file);
}

/** @param {string} glob @returns {(file: string) => boolean} */
export function matchesAnchored(glob) {
    const matches = picomatch(glob, OPTIONS);

    return (file) => matches(file);
}

/**
 * A glob with no "/" is the one agents disagree on: Claude Code matches it at
 * any depth, a matcher anchored at the project root only at the top.
 *
 * @param {string} glob
 */
export const isBare = (glob) => !glob.includes('/');
