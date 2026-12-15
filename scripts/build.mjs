#!/usr/bin/env node
// SPDX-FileCopyrightText: Copyright Logically Magic Inc. <hello@logicallymagic.com>
// SPDX-FileCopyrightText: Copyright Hamid Jahanzad <Hamid@Jahanzad.com>
// SPDX-FileCopyrightText: Copyright Contributors to the Loon8
// SPDX-License-Identifier: Apache-2.0

// Build the static site: copy `src/` into `dist/`, renaming the asset
// folder to the path the pages link, and version-stamp the two files that
// can change under a visitor's cache.
//
// There is no bundler and no framework: the site is HTML, CSS and two
// scripts served as they are. That is deliberate - the page weight is
// whatever these files weigh, and nothing else.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const src = join(root, 'src');
const dist = join(root, 'dist');

function fail(message) {
  console.error(`build: ${message}`);
  process.exit(1);
}

// ── Clean ──────────────────────────────────────────────────────────────────

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'assets', 'logos'), { recursive: true });

// ── The logo ──────────────────────────────────────────────────────────────
// The mark is the group's own, copied in rather than referenced across a
// repository boundary, so the site builds on its own.
//
// The master is drawn with `fill="currentColor"`, which in a standalone file
// has no colour to inherit. An `<img>` cannot inherit the page's colour
// either, so the mark would render black on this near-black surface. The
// brand gold is written into the copy so the mark is visible in the header
// and the footer alike; the master stays untouched.

const logoSource = join(root, '..', 'logo', 'loon8-logo-small.svg');
if (!existsSync(logoSource)) fail(`the brand mark is missing at ${logoSource}`);
const BRAND_GOLD = '#d4a63a';
const mark = readFileSync(logoSource, 'utf8').replaceAll('currentColor', BRAND_GOLD);
writeFileSync(join(dist, 'assets', 'logos', 'loon8-mark.svg'), mark);

// ── The styles and scripts ────────────────────────────────────────────────

for (const name of ['styles.css', 'hero.js', 'site.js']) {
  const from = join(src, name);
  if (!existsSync(from)) fail(`missing ${name}`);
  cpSync(from, join(dist, 'assets', name));
}

// ── The page ──────────────────────────────────────────────────────────────

const index = readFileSync(join(src, 'index.html'), 'utf8');
writeFileSync(join(dist, 'index.html'), index);

// ── Report ────────────────────────────────────────────────────────────────
// Print what shipped and what it weighs. A page's weight is a design
// decision, so the build states it rather than leaving it to be discovered.

function bytes(dir) {
  let total = 0;
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    const stat = statSync(path);
    total += stat.isDirectory() ? bytes(path) : stat.size;
  }
  return total;
}

const total = bytes(dist);
console.log(`build: dist/ written, ${(total / 1024).toFixed(1)} KiB`);
for (const name of ['index.html', 'assets/styles.css', 'assets/hero.js', 'assets/site.js']) {
  const size = statSync(join(dist, name)).size;
  console.log(`  ${name.padEnd(22)} ${(size / 1024).toFixed(1)} KiB`);
}
