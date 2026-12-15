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

// ── The logos ─────────────────────────────────────────────────────────────
// Four masters, each with one job, so a page never scales a mark up from a
// size it was not drawn for:
//
//   loon8-logo-small.svg        the coin alone, 100x100   -> favicon only
//   loon8-logo.svg              the wordmark, 180x100     -> navigation, footer
//   loon8-logo-big.svg          the full coin, 240x240    -> major sections
//   loon8-logo-big-tagline.svg  the coin and tagline      -> closing section
//
// The two small masters are drawn with `fill="currentColor"`, which a
// standalone image cannot inherit from the page, so they would render
// near-black on this surface. The build writes the brand gold into those
// copies. The two big masters carry their own gold gradients and need no
// substitution: they are the illustrated emblems, used where the coin is
// the subject rather than a marker. No master is ever modified.

const logoDir = join(root, '..', 'logo');
const BRAND_GOLD = '#d4a63a';

/** Master file, shipped name, and whether it is drawn in currentColor. */
const logos = [
  ['loon8-logo-small.svg', 'favicon.svg', true],
  ['loon8-logo.svg', 'loon8.svg', true],
  ['loon8-logo-big.svg', 'loon8-emblem.svg', false],
  ['loon8-logo-big-tagline.svg', 'loon8-emblem-tagline.svg', false],
];

for (const [from, to, recolour] of logos) {
  const source = join(logoDir, from);
  if (!existsSync(source)) fail(`the brand asset is missing at ${source}`);
  let svg = readFileSync(source, 'utf8');
  if (recolour) svg = svg.replaceAll('currentColor', BRAND_GOLD);
  writeFileSync(join(dist, 'assets', 'logos', to), svg);
}

// ── The styles and scripts ────────────────────────────────────────────────

for (const name of ['styles.css', 'hero.js', 'site.js']) {
  const from = join(src, name);
  if (!existsSync(from)) fail(`missing ${name}`);
  cpSync(from, join(dist, 'assets', name));
}

// ── The pages ─────────────────────────────────────────────────────────────
// Every page supplies its own <main> and a title; the layout supplies the
// document, the navigation and the footer. One copy of the frame means the
// navigation cannot drift between pages.

const layout = readFileSync(join(src, 'layout.html'), 'utf8');

/**
 * Wrap a page body in the layout.
 *
 * `home` is '' for the top-level page and '/' for a page in a subdirectory,
 * so the navigation's in-page anchors point at the home page from anywhere
 * else rather than at an id that is not on this page.
 */
function page({ body, title, description, depth }) {
  const home = depth === 0 ? '' : '/';
  return layout
    .replaceAll('{{title}}', title)
    .replaceAll('{{description}}', description)
    .replaceAll('{{home}}', home)
    .replaceAll('{{content}}', body);
}

/** Title and description for each page, keyed by its source file. */
const meta = {
  'index.html': {
    title: 'Loon8 - spend against the assets you already own',
    description:
      'A card that lets you spend against the portfolio or the home you already own, without selling either. Your assets keep working. Your limit is explained every day.',
    depth: 0,
    out: 'index.html',
  },
};

for (const [file, info] of Object.entries(meta)) {
  const body = readFileSync(join(src, file), 'utf8');
  writeFileSync(join(dist, info.out), page({ body, ...info }));
}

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
