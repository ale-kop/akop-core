// @ts-check
import { parse } from 'yaml';

/**
 * @typedef {{ front: Record<string, unknown>, body: string, error?: string }} Parsed
 */

/**
 * Split a Markdown file into its YAML frontmatter and its body. The body
 * starts after the closing `---` and at most one blank line.
 *
 * The frontmatter is parsed as real YAML, because that is what the agents do:
 * a file their parser rejects is a file they silently drop.
 *
 * @param {string} text
 * @returns {Parsed}
 */
export function parseFrontmatter(text) {
    const match = /^---\n([\s\S]*?)\n---\n\n?([\s\S]*)$/.exec(text.replace(/\r\n/g, '\n'));

    if (!match) {
        return { front: {}, body: text };
    }

    try {
        const front = parse(match[1]) ?? {};

        if (typeof front !== 'object' || Array.isArray(front)) {
            return { front: {}, body: match[2], error: 'the frontmatter is not a set of keys' };
        }

        return { front, body: match[2] };
    } catch (error) {
        const reason = String(error instanceof Error ? error.message : error).split('\n')[0];

        return {
            front: {},
            body: match[2],
            error: `the frontmatter is not valid YAML (${reason}) — an agent that parses it drops the whole file`,
        };
    }
}

/**
 * Every value is written as JSON: always valid YAML, and a leading `*` stays
 * a string instead of becoming a YAML alias.
 *
 * @param {Record<string, unknown>} front
 */
export function renderFrontmatter(front) {
    const lines = Object.entries(front).map(([key, value]) => `${key}: ${JSON.stringify(value)}`);

    return ['---', ...lines, '---', ''].join('\n');
}
