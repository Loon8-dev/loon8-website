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

// ── The brand face ────────────────────────────────────────────────────────
// MuseoModerno, the same face the app uses, shipped as two WOFF2 subsets.
//
// The masters live in the app repository and are a MODIFIED version of the
// font: the brand turns a letter through 180 degrees in two places, so the
// lowercase w is an upside-down m and the capital M an upside-down W. That
// modified font is what gives the brand its mark, and it is licensed under
// the SIL Open Font License 1.1 with no Reserved Font Name, which allows
// modification and requires the derivative to ship under the same licence.
// OFL.txt therefore ships beside the files and its text is the licence.
//
// Each master is 54 KB; subset to the characters a page can use and
// compressed, each weight is 6 KB. Only two weights are needed because the
// face is a display face here: 400 for body, 600 for the headline.

const fontDir = join(src, 'fonts');
const fontFiles = ['museomoderno-semibold.woff2'];
mkdirSync(join(dist, 'assets', 'fonts'), { recursive: true });
for (const name of [...fontFiles, 'OFL.txt']) {
  const from = join(fontDir, name);
  if (!existsSync(from)) fail(`missing ${name}`);
  cpSync(from, join(dist, 'assets', 'fonts', name));
}

// ── The logos ─────────────────────────────────────────────────────────────
// Four masters, each with one job, so a page never scales a mark up from a
// size it was not drawn for:
//
//   loon8-logo-small.svg        the coin alone, 100x100   -> favicon only
//   loon8-logo.svg              the wordmark, 180x100     -> navigation, footer
//   loon8-logo-big.svg          the full coin, 240x240    -> the hero and the close
//
// loon8-logo-big-tagline.svg is deliberately NOT shipped. Its tagline is
// outline paths with the wording only in `aria-label`, so the brand line
// could not be read, selected, translated or changed per market. The coin is
// used alone and the tagline is set as text in the page instead. The master
// stays in the group for whoever re-exports it.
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

// ── Where the card lives ──────────────────────────────────────────────────
// "Open an account" and "Sign in" leave this site for the customer app, which
// is a different origin. That origin is environment data, never written into
// an artifact: the build takes it from the environment and refuses to fake it.
//
// The deploy sets LOON8_APP_URL. Without it there is no app to send anyone
// to, so the build substitutes a route-relative path and says so loudly: a
// site that silently links nowhere is worse than a build that complains.

const appUrl = (process.env.LOON8_APP_URL || '').replace(/\/$/, '');

if (!appUrl) {
  console.warn(
    'build: LOON8_APP_URL is unset; "Open an account" and "Sign in" point at\n' +
      '       local routes. Set it to the customer app origin for a real build.',
  );
}

/** The app origin, or '' when it is unset and the links stay local. */
function appHref(path) {
  return appUrl ? `${appUrl}${path}` : path;
}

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

/**
 * Point the two handoff actions at the app. They are written in the markup as
 * bare routes so the page is complete without the build's environment, and
 * rewritten here when an origin is known.
 */
function handoffs(html) {
  return html
    .replaceAll('href="/open-an-account"', `href="${appHref('/open-an-account')}"`)
    .replaceAll('href="/sign-in"', `href="${appHref('/sign-in')}"`);
}

/** Title, description, depth and output path for each page. */
const meta = {
  'index.html': {
    title: 'Loon8 - spend against the assets you already own',
    description:
      'A card that lets you spend against the portfolio or the home you already own, without selling either. Your assets keep working. Your limit is explained every day.',
    depth: 0,
    out: 'index.html',
  },
  'legal-terms.html': {
    title: 'Terms - Loon8',
    description:
      'The terms that apply to a Loon8 account and card: what the limit is, what backs it, how a payment is authorised, and how either side ends the agreement.',
    depth: 1,
    out: 'legal/terms.html',
  },
  'legal-privacy.html': {
    title: 'Privacy - Loon8',
    description:
      'What Loon8 collects, why, how long it is kept, and what is never done with it. This site itself sets no cookie and makes no third-party request.',
    depth: 1,
    out: 'legal/privacy.html',
  },
  'legal-disclosures.html': {
    title: 'Disclosures - Loon8',
    description:
      'The disclosures that apply to a Loon8 card: the lender, the fact that assets are read and never taken into custody, and the risk a fall in value carries.',
    depth: 1,
    out: 'legal/disclosures.html',
  },
};

for (const [file, info] of Object.entries(meta)) {
  const body = readFileSync(join(src, file), 'utf8');
  const out = join(dist, info.out);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, handoffs(page({ body, ...info })));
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
