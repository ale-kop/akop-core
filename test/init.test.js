// @ts-check
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { init } from '../src/init.js';
import { check, put, write } from './helpers.js';

const empty = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ppr-init-'));
const quiet = () => {};

test('init in an empty project leaves it in sync', () => {
    const root = empty();
    assert.deepEqual(init({ root, agents: ['claude', 'codex', 'antigravity', 'gemini'], log: quiet }).problems, []);
    assert.deepEqual(write(root), []);
    assert.deepEqual(check(root), []);

    assert.equal(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'), '@AGENTS.md\n');
    assert.match(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), /`maintain-ppr`/);
    assert.equal(fs.readlinkSync(path.join(root, '.agents/skills')), '../ppr/processes');
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, 'ppr/config.json'), 'utf8')).rule_targets, ['antigravity']);
    assert.ok(fs.existsSync(path.join(root, '.gemini/settings.json')));

    // A spec's template ships with the process that writes specs, where an
    // agent finds it when it is about to write one.
    assert.ok(fs.existsSync(path.join(root, 'ppr/processes/write-spec/SKILL.md')));
    assert.match(fs.readFileSync(path.join(root, 'ppr/processes/write-spec/template.md'), 'utf8'), /^Status: \*\*draft\*\*/m);
    assert.ok(!fs.existsSync(path.join(root, 'ppr/progress/_template.md')));
    assert.match(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), /`write-spec`/);
    // Every change starts from a spec, so an agent with no session behind it
    // can tell where the work stands.
    assert.match(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), /A spec before any change/);
});

test('init keeps what exists and appends to an existing AGENTS.md', () => {
    const root = empty();
    put(root, 'AGENTS.md', '# Mine\n\nKeep this.\n');
    put(root, 'CLAUDE.md', 'My own notes.\n');
    /** @type {string[]} */
    const lines = [];
    init({ root, agents: ['claude'], log: (line) => lines.push(line) });

    const agents = fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8');
    assert.ok(agents.startsWith('# Mine\n\nKeep this.\n'));
    assert.match(agents, /<!-- ppr:map:start -->/);
    assert.equal(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8'), 'My own notes.\n');
    assert.ok(lines.some((line) => line.includes('CLAUDE.md does not import AGENTS.md')));
});

test('init refuses an agent it does not know', () => {
    assert.equal(init({ root: empty(), agents: ['claud'], log: quiet }).problems[0].code, 'init-unknown-agent');
});
