// @ts-check
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { test } from 'node:test';
import { PACKAGE } from './helpers.js';

test('the reference implementation passes the conformance suite', () => {
    const result = spawnSync(process.execPath, [
        path.join(PACKAGE, 'conformance', 'run.js'), '--', process.execPath, path.join(PACKAGE, 'bin', 'ppr.js'),
    ], { encoding: 'utf8' });

    assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
});
