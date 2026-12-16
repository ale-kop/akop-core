// @ts-check
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { problem } from './problems.js';

const PACKAGE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATES = path.join(PACKAGE, 'templates');
const { name, version } = JSON.parse(fs.readFileSync(path.join(PACKAGE, 'package.json'), 'utf8'));

/**
 * What each agent needs: generated rule files (`targets`, see targets.js)
 * and links to the canonical folders under the names it reads.
 *
 * @type {Record<string, { targets?: string[], links?: Record<string, string>, note: string }>}
 */
export const AGENTS = {
    claude: {
        links: { '.claude/rules': 'ppr/rules', '.claude/skills': 'ppr/processes' },
        note: 'CLAUDE.md imports AGENTS.md; rules load by paths, processes as skills',
    },
    codex: {
        links: { '.agents/skills': 'ppr/processes' },
        note: 'reads AGENTS.md and its map; processes as skills',
    },
    antigravity: {
        targets: ['antigravity'],
        links: { '.agents/skills': 'ppr/processes' },
        note: 'rules generated in .agents/rules (trigger: glob); processes as skills',
    },
    gemini: {
        links: { '.agents/skills': 'ppr/processes' },
        note: '.gemini/settings.json points it at AGENTS.md; processes as skills',
    },
    cursor: {
        targets: ['cursor'],
        links: { '.agents/skills': 'ppr/processes' },
        note: 'rules generated in .cursor/rules; processes as skills',
    },
    copilot: {
        targets: ['copilot'],
        links: { '.github/skills': 'ppr/processes' },
        note: 'rules generated in .github/instructions; processes as skills',
    },
    windsurf: { targets: ['windsurf'], note: 'rules generated in .windsurf/rules' },
    kiro: { targets: ['kiro'], note: 'rules generated in .kiro/steering' },
    cline: { links: { '.clinerules': 'ppr/rules' }, note: 'rules through .clinerules' },
};

/**
 * Create the PPR skeleton without overwriting anything that exists.
 *
 * @param {{ root: string, agents: string[], log: (line: string) => void }} options
 * @returns {{ problems: import('./problems.js').Problem[] }}
 */
export function init({ root, agents, log }) {
    const unknown = agents.filter((agent) => !(agent in AGENTS));

    if (unknown.length) {
        return { problems: [problem('init-unknown-agent', '', `unknown agent(s): ${unknown.join(', ')} (known: ${Object.keys(AGENTS).join(', ')})`)] };
    }

    const targets = [...new Set(agents.flatMap((agent) => AGENTS[agent].targets ?? []))];
    const links = Object.assign({}, ...agents.map((agent) => AGENTS[agent].links ?? {}));

    /** @param {string} file @param {string} content */
    const create = (file, content) => {
        const absolute = path.join(root, file);

        if (fs.existsSync(absolute)) {
            log(`kept    ${file} (exists)`);

            return;
        }

        fs.mkdirSync(path.dirname(absolute), { recursive: true });
        fs.writeFileSync(absolute, content);
        log(`created ${file}`);
    };

    /** @param {string} name */
    const template = (name) => fs.readFileSync(path.join(TEMPLATES, name), 'utf8');

    // Pinned to the version that wrote it: a new version can change what is
    // generated, so moving to it is a commit of its own.
    const command = `npx --yes ${name}@${version}`;
    create('ppr/config.json', `${JSON.stringify({ command, rule_targets: targets, links }, null, 4)}\n`);
    create('ppr/rules/.gitkeep', '');
    create('ppr/processes/maintain-ppr/SKILL.md', template('maintain-ppr/SKILL.md'));
    create('ppr/processes/write-spec/SKILL.md', template('write-spec/SKILL.md'));
    create('ppr/processes/write-spec/template.md', template('write-spec/template.md'));
    create('ppr/progress/done/.gitkeep', '');

    const agentsFile = path.join(root, 'AGENTS.md');
    const section = template('agents-section.md');

    if (!fs.existsSync(agentsFile)) {
        create('AGENTS.md', `# Agent Guidelines\n\n${section}`);
    } else if (!fs.readFileSync(agentsFile, 'utf8').includes('<!-- ppr:map:start -->')) {
        fs.appendFileSync(agentsFile, `\n${section}`);
        log('appended the PPR section and its map to AGENTS.md');
    }

    if (agents.includes('claude')) {
        const claudeFile = path.join(root, 'CLAUDE.md');

        if (!fs.existsSync(claudeFile)) {
            create('CLAUDE.md', '@AGENTS.md\n');
        } else if (!fs.readFileSync(claudeFile, 'utf8').includes('@AGENTS.md')) {
            log('note    CLAUDE.md does not import AGENTS.md: add a line "@AGENTS.md" so Claude Code reads the map');
        }
    }

    if (agents.includes('gemini')) {
        create('.gemini/settings.json', `${JSON.stringify({ context: { fileName: ['AGENTS.md'] } }, null, 4)}\n`);
    }

    for (const agent of agents) {
        log(`agent   ${agent}: ${AGENTS[agent].note}`);
    }

    return { problems: [] };
}
