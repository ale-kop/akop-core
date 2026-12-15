// @ts-check

export const MAP_START = '<!-- ppr:map:start -->';
export const MAP_END = '<!-- ppr:map:end -->';

/**
 * @typedef {import('./targets.js').Rule} Rule
 * @typedef {{ file: string, name: string }} Process
 * @typedef {{ file: string, status: string }} Spec
 */

/**
 * The map between the markers in AGENTS.md: what an agent without
 * path-scoped rules (Codex) follows to find the right file.
 *
 * @param {Rule[]} rules
 * @param {Process[]} processes
 * @param {Spec[]} specs
 */
export function renderMap(rules, processes, specs) {
    const lines = ['### Rules — read before touching these files', ''];

    for (const rule of rules) {
        const shown = rule.paths.slice(0, 2);
        const more = rule.paths.length > 2 ? ', …' : '';
        lines.push(`- \`${rule.file}\` — ${rule.description}. Files: \`${shown.join('`, `')}\`${more}`);
    }

    // Agents with skills already show every skill's description in each
    // session: the map only names them, so nobody pays for them twice.
    const names = processes.map((process) => `\`${process.name}\``);
    lines.push('', '### Processes — read before doing this', '',
        `\`ppr/processes/<name>/SKILL.md\`, loaded as skills by every agent here: ${names.join(', ')}.`);

    lines.push('', '### Progress — open work', '');

    for (const spec of specs) {
        lines.push(`- \`${spec.file}\` — ${spec.status}`);
    }

    if (!specs.length) {
        lines.push('- (none)');
    }

    return `${lines.join('\n')}\n`;
}

/**
 * AGENTS.md with its map replaced, or null when the markers are missing.
 *
 * @param {string} agents
 * @param {string} map
 */
export function withMap(agents, map) {
    const start = agents.indexOf(MAP_START);
    const end = agents.indexOf(MAP_END);

    if (start === -1 || end === -1 || end < start) {
        return null;
    }

    return `${agents.slice(0, start + MAP_START.length)}\n${map}${agents.slice(end)}`;
}
