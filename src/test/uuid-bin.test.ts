import * as assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import v3 from '../v3.js';
import v5 from '../v5.js';

function run(...args: string[]) {
  const cli = fileURLToPath(new URL('../uuid-bin.js', import.meta.url));
  return execFileSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
  }).trim();
}

test('the CLI hashes a literal --help name for v3 and v5', () => {
  assert.strictEqual(run('v3', '--help', 'DNS'), v3('--help', v3.DNS));
  assert.strictEqual(run('v5', '--help', 'URL'), v5('--help', v5.URL));
});

test('the CLI displays help when --help is the first argument', () => {
  assert.match(run('--help'), /^Usage:/);
  assert.match(run('--help', 'v3'), /^Usage:/);
  assert.match(run('--help', 'v5'), /^Usage:/);
});
