#!/usr/bin/env node
'use strict';

// electron-builder reads package.json's version through semver.clean, which
// drops the `+fork.N` build metadata. The fork number still belongs in the
// installer names, so hand it to the artifactName macros as a plain env value
// and run the local electron-builder CLI from here. Direct `npx electron-builder`
// runs have no NEO_FORK_VERSION and fail on the macro; use the npm scripts.

const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
const version = require(path.join(root, 'package.json')).version;
const label = String(version).replace('+', '-');

let cli;
try {
  cli = require.resolve('electron-builder/out/cli/cli.js', { paths: [root] });
} catch {
  console.error('electron-builder is not installed. Run npm install first.');
  process.exit(1);
}

const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, NEO_FORK_VERSION: label }
});

process.exit(result.status == null ? 1 : result.status);
