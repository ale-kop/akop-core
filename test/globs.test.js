// @ts-check
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isBare, matchesAnchored, matchesAnyDepth } from '../src/globs.js';

// Pinned to what Claude Code 2.1.347 did on 2026-12-15 (see src/globs.js).
// If an agent update changes its matching, this is the test to revisit.
test('matches like Claude Code', () => {
    assert.ok(matchesAnyDepth('src/**/*.{ts,tsx}')('src/a/b.tsx'), 'braces expand');
    assert.ok(matchesAnyDepth('*.txt')('deep/x.txt'), 'a glob with no "/" matches at any depth');
    assert.ok(matchesAnyDepth('**/*.yml')('.hidden/a.yml'), '** enters hidden folders');
    assert.ok(!matchesAnyDepth('nothing/**/*.md')('deep/x.txt'), 'the control does not match');
});

test('a glob with a "/" is anchored at the project root', () => {
    assert.ok(matchesAnyDepth('app/Mcp/**')('app/Mcp/Tools/Read.php'));
    assert.ok(!matchesAnyDepth('app/Mcp/**')('modules/app/Mcp/Tools/Read.php'));
    assert.ok(matchesAnyDepth('**/*.php')('Envoy.php'), '**/ also matches at the top');
});

test('only a glob without "/" is ambiguous', () => {
    assert.ok(isBare('*.txt'));
    assert.ok(!isBare('**/*.txt'));
    assert.ok(!matchesAnchored('*.txt')('deep/x.txt'));
});
