// @ts-check
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sync } from '../src/sync.js';

export const PACKAGE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEMO = path.join(PACKAGE, 'examples', 'demo');

/** A fresh copy of the demo, links kept as links. */
export function demoCopy() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ppr-test-'));
    fs.cpSync(DEMO, root, { recursive: true, verbatimSymlinks: true });

    return root;
}

/** @param {string} root */
export const check = (root) => sync({ root, check: true }).problems;

/** @param {string} root */
export const write = (root) => sync({ root, check: false }).problems;

/**
 * @param {string} root
 * @param {string} file
 * @param {(text: string) => string} change
 */
export function edit(root, file, change) {
    const absolute = path.join(root, file);
    fs.writeFileSync(absolute, change(fs.readFileSync(absolute, 'utf8')));
}

/**
 * @param {string} root
 * @param {string} file
 * @param {string} content
 */
export function put(root, file, content) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content);
}
