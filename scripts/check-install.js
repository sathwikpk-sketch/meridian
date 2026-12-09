// Runs before start / dev / test:live. Turns "Cannot find package ..." into plain instructions.
import { existsSync } from 'node:fs';
const root = new URL('../', import.meta.url);
const need = ['express', 'helmet', 'cors', 'compression', 'express-rate-limit', 'satellite.js'];
const missing = need.filter((n) => !existsSync(new URL(`node_modules/${n}/package.json`, root)));
const major = Number(process.versions.node.split('.')[0]);
if (major < 20) { console.error(`\nMeridian API needs Node 20 or newer (you have ${process.versions.node}). Install the LTS version from https://nodejs.org and try again.\n`); process.exit(1); }
if (missing.length) {
  console.error(`\nThe project's packages are not installed yet (missing: ${missing.join(', ')}).\n\n` +
    '  1. Open a terminal INSIDE the meridian-api folder (the one that contains package.json).\n' +
    '  2. Run:  npm install\n' +
    '  3. Then run your command again.\n\n' +
    `You are currently in: ${process.cwd()}\n`);
  process.exit(1);
}
