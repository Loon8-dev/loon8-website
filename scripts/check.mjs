#!/usr/bin/env node
// SPDX-FileCopyrightText: Copyright Logically Magic Inc. <hello@logicallymagic.com>
// SPDX-FileCopyrightText: Copyright Hamid Jahanzad <Hamid@Jahanzad.com>
// SPDX-FileCopyrightText: Copyright Contributors to the Loon8
// SPDX-License-Identifier: Apache-2.0

// The site's check: the rules every repository artifact obeys, and the one
// property a site cannot get wrong - a link that resolves.
//
//   node scripts/check.mjs
//
// It reads the source tree, not the build, so a problem is caught before a
// build has a chance to hide it.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcRoot = join(root, 'src');

const problems = [];

// ── Every source file ────────────────────────────────────────────────────

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* walk(path);
    else yield path;
  }
}

const textExt = new Set(['.html', '.css', '.js', '.mjs', '.json', '.md', '.svg']);
const emDash = /[\u2013\u2014]/;

for (const path of walk(srcRoot)) {
  const rel = relative(root, path);
  if (!textExt.has(extname(path))) continue;
  const text = readFileSync(path, 'utf8');

  // No en or em dash in any artifact: use a spaced plain hyphen.
  if (emDash.test(text)) {
    const line = text.split('\n').findIndex((l) => emDash.test(l)) + 1;
    problems.push(`${rel}:${line}: contains an en or em dash`);
  }

  // No machine-absolute path in an artifact.
  if (/(^|[^a-z])\/(home|Users)\//.test(text) || /[A-Za-z]:\\/.test(text)) {
    problems.push(`${rel}: contains a machine-absolute path`);
  }
}

// ── Links resolve ────────────────────────────────────────────────────────
// An anchor resolves when the target id exists on the page it points at. An
// internal route (a path, not an anchor) is expected to exist as a page
// once the site is complete; today the site is the one page, so only the
// anchors are asserted, and every in-page link must find its target.

const index = readFileSync(join(srcRoot, 'index.html'), 'utf8');
const ids = new Set(
  [...index.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]),
);

for (const match of index.matchAll(/href="([^"]+)"/g)) {
  const href = match[1];
  if (!href.startsWith('#')) continue; // routes and external links are not this check's job
  const id = href.slice(1);
  if (id && !ids.has(id)) {
    problems.push(`src/index.html: link "#${id}" has no matching id on the page`);
  }
}

// ── Report ───────────────────────────────────────────────────────────────

if (problems.length > 0) {
  console.error(`check: ${problems.length} problem(s)`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

console.log('check: clean');
