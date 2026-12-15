// @ts-check
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { check, demoCopy, edit, PACKAGE, put, write } from './helpers.js';

/**
 * @param {import('../src/problems.js').Problem[]} problems
 * @param {RegExp} pattern
 */
const has = (problems, pattern) => assert.ok(problems.some((problem) => pattern.test(problem.message)),
    problems.map((problem) => problem.message).join('\n') || '(no problems)');

test('the demo is in sync', () => {
    assert.deepEqual(check(demoCopy()), []);
});

test('a glob that matches no file', () => {
    const root = demoCopy();
    edit(root, 'ppr/rules/deploy-envoy.md', (text) => text.replace('"Envoy.blade.php"', '"Envoy.php"'));
    has(check(root), /deploy-envoy\.md: path "Envoy\.php" matches no file/);
});

test('a glob with no "/" that agents would read differently', () => {
    const root = demoCopy();
    put(root, 'docs/notes/a.txt', 'x');
    edit(root, 'ppr/rules/deploy-envoy.md', (text) => text.replace('"Envoy.blade.php"', '"*.txt"'));
    has(check(root), /path "\*\.txt" has no "\/".*any depth \(1 files\).*matches 0/);
});

test('a bare file name that exists only at the top is fine', () => {
    assert.deepEqual(check(demoCopy()).filter((problem) => problem.message.includes('Envoy.blade.php')), []);
});

test('a renamed rule leaves orphans and missing copies', () => {
    const root = demoCopy();
    fs.renameSync(path.join(root, 'ppr/rules/deploy-envoy.md'), path.join(root, 'ppr/rules/deploy.md'));
    const problems = check(root);
    assert.equal(problems.filter((problem) => problem.code === 'file-orphan').length, 5);
    assert.equal(problems.filter((problem) => problem.code === 'file-missing' && /\/deploy\./.test(problem.path)).length, 5);
    has(problems, /AGENTS\.md is stale/);
});

test('a hand-edited generated file', () => {
    const root = demoCopy();
    edit(root, '.cursor/rules/mcp-server.mdc', (text) => `${text}\nedited by hand\n`);
    has(check(root), /\.cursor\/rules\/mcp-server\.mdc is stale/);
});

test('a rule without paths', () => {
    const root = demoCopy();
    put(root, 'ppr/rules/everywhere.md', '---\ndescription: "Loaded always"\n---\n\nBody.\n');
    has(check(root), /everywhere\.md: no paths/);
});

test('a rule whose frontmatter is not valid YAML', () => {
    const root = demoCopy();
    put(root, 'ppr/rules/broken.md', '---\ndescription: Deploy: the script\npaths:\n  - "Envoy.blade.php"\n---\n\nBody.\n');
    has(check(root), /broken\.md: the frontmatter is not valid YAML/);
});

test('a skill whose name is not its folder', () => {
    const root = demoCopy();
    edit(root, 'ppr/processes/git-flow/SKILL.md', (text) => text.replace('name: git-flow', 'name: gitflow'));
    has(check(root), /git-flow\/SKILL\.md: name must equal the folder name/);
});

test('a skill with what only Claude Code understands', () => {
    const root = demoCopy();
    edit(root, 'ppr/processes/git-flow/SKILL.md', (text) => text.replace('name: git-flow', 'name: git-flow\nargument-hint: "<branch>"')
        + '\nBranch: $ARGUMENTS. Skill dir: ${CLAUDE_SKILL_DIR}. Now: !`git status`\n');
    const problems = check(root);
    has(problems, /frontmatter key "argument-hint" is not in the Agent Skills format/);
    has(problems, /uses \$ARGUMENTS/);
    has(problems, /uses \$\{CLAUDE_…\}/);
    has(problems, /uses !`command`/);
});

test('a spec without a Status line', () => {
    const root = demoCopy();
    put(root, 'ppr/progress/new-thing.md', '# New thing\n\nNo status here.\n');
    has(check(root), /new-thing\.md: no Status line/);
});

test('a spec whose status is unknown, or done but not archived', () => {
    const root = demoCopy();
    put(root, 'ppr/progress/shipped.md', '# Shipped\n\nStatus: shipped yesterday\n');
    put(root, 'ppr/progress/finished.md', '# Finished\n\nStatus: **Done** · revision 3\n');
    put(root, 'ppr/progress/open.md', '# Open\n\nStatus: **implemented (all phases); open: one question**\n');
    put(root, 'ppr/progress/paused.md', '# Paused\n\nStatus: **On hold — waiting for the vendor** · revision 4\n');
    put(root, 'ppr/progress/holding.md', '# Holding\n\nStatus: onhold\n');
    const codes = check(root).map((problem) => `${problem.code} ${problem.path}`);
    assert.ok(codes.includes('spec-status-unknown ppr/progress/shipped.md'), codes.join('\n'));
    assert.ok(codes.includes('spec-status-unknown ppr/progress/holding.md'), codes.join('\n'));
    assert.ok(codes.includes('spec-done-not-archived ppr/progress/finished.md'), codes.join('\n'));
    assert.ok(!codes.some((code) => code.endsWith('open.md') || code.endsWith('paused.md')), codes.join('\n'));
});

test('sync repairs what check reports', () => {
    const root = demoCopy();
    fs.rmSync(path.join(root, '.kiro/steering/mcp-server.md'));
    fs.unlinkSync(path.join(root, '.claude/skills'));
    edit(root, 'AGENTS.md', (text) => text.replace('`git-flow`, ', ''));
    assert.equal(check(root).length, 3);
    assert.deepEqual(write(root), []);
    assert.deepEqual(check(root), []);
    assert.equal(fs.readlinkSync(path.join(root, '.claude/skills')), '../ppr/processes');
});

test('sync never replaces a real folder with a link', () => {
    const root = demoCopy();
    fs.unlinkSync(path.join(root, '.github/skills'));
    put(root, '.github/skills/mine/SKILL.md', 'someone else’s file');
    has(write(root), /\.github\/skills exists and is not a link/);
    assert.ok(fs.existsSync(path.join(root, '.github/skills/mine/SKILL.md')));
});

test('copy mode: marked copies, compared file by file', () => {
    const root = demoCopy();
    edit(root, 'ppr/config.json', (text) => text.replace('"rule_targets"', '"link_mode": "copy",\n    "rule_targets"'));
    has(check(root), /\.claude\/rules should be a copy of ppr\/rules/);

    for (const link of ['.claude/rules', '.clinerules', '.claude/skills', '.agents/skills', '.github/skills']) {
        fs.unlinkSync(path.join(root, link));
    }

    assert.deepEqual(write(root), []);
    assert.ok(!fs.lstatSync(path.join(root, '.claude/skills')).isSymbolicLink());
    assert.deepEqual(check(root), []);

    edit(root, 'ppr/processes/git-flow/SKILL.md', (text) => `${text}\nOne more line.\n`);
    has(check(root), /\.claude\/skills should be a copy of ppr\/processes/);
    assert.deepEqual(write(root), []);
    assert.deepEqual(check(root), []);
});

test('inside git, what .gitignore hides does not count as a match', (t) => {
    const root = demoCopy();

    try {
        execFileSync('git', ['init', '-q'], { cwd: root });
    } catch {
        t.skip('git is not available');

        return;
    }

    put(root, '.gitignore', 'secrets/\n');
    put(root, 'secrets/keys.txt', 'x');
    put(root, 'ppr/rules/secrets.md', '---\ndescription: "Secrets"\npaths:\n  - "secrets/**"\n---\n\nBody.\n');
    has(check(root), /secrets\.md: path "secrets\/\*\*" matches no file/);
});

test('the command line exits 1 on a problem and names the project command', () => {
    const root = demoCopy();
    const bin = path.join(PACKAGE, 'bin', 'ppr.js');
    assert.equal(spawnSync(process.execPath, [bin, 'check', '--root', root]).status, 0);

    edit(root, '.cursor/rules/mcp-server.mdc', (text) => `${text}x`);
    const result = spawnSync(process.execPath, [bin, 'check', '--root', root], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /run node \.\.\/\.\.\/bin\/ppr\.js sync/);
});
