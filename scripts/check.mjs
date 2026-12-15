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
// Two kinds of link, two obligations:
//
//   #anchor   the target id must exist on the page it points at,
//   /route    the route must be a page the build produces, or a route that
//             leaves the site on purpose (the two actions that hand the
//             visitor to the application).
//
// Both are asserted here, against `src/` for the ids and the build's page map
// for the routes, so a dead link fails the check instead of the visitor.

const PAGES = new Map([
  ['index.html', 'index.html'],
  ['legal-terms.html', 'legal/terms.html'],
  ['legal-privacy.html', 'legal/privacy.html'],
  ['legal-disclosures.html', 'legal/disclosures.html'],
]);

/** Routes that leave this site on purpose, by design, not by omission. */
const HANDOFF = new Set(['/open-an-account', '/sign-in']);

/** Page routes the build produces, as a visitor would write them. */
const ROUTES = new Set(
  [...PAGES.values()].map((out) => `/${out.replace(/index\.html$/, '').replace(/\.html$/, '')}`),
);

/** A link to a file with an extension is an asset, not a page route. */
const isAsset = (href) => /\.[a-z0-9]+$/i.test(href);

/**
 * Ids that live in each page body rather than in the layout. The layout's
 * `#main` skip link and the navigation anchors land on these.
 */
const BODY_IDS = new Set(['main']);

const linkProblems = [];

/** Ids on the home page, which the layout's navigation anchors land on. */
const homePageIds = new Set(
  [...readFileSync(join(srcRoot, 'index.html'), 'utf8').matchAll(/\bid="([^"]+)"/g)].map(
    (m) => m[1],
  ),
);

for (const file of [...PAGES.keys(), 'layout.html']) {
  const html = readFileSync(join(srcRoot, file), 'utf8');

  // The ids declared on this file, and the home page's ids, because a
  // navigation anchor always lands on the home page.
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const homeIds = homePageIds;

  for (const match of html.matchAll(/href="([^"]+)"/g)) {
    // The layout writes its in-page anchors as `{{home}}#id`: at build time
    // the placeholder becomes '' on the top level page and '/' elsewhere, so
    // the anchor always lands on the home page's section.
    const href = match[1].replace('{{home}}', '');

    if (href.startsWith('#')) {
      const id = href.slice(1);
      const onPage = ids.has(id) || homeIds.has(id);
      if (id && !onPage && !BODY_IDS.has(id)) {
        linkProblems.push(`${file}: link "${match[1]}" has no matching id`);
      }
      continue;
    }
    if (href.startsWith('/#')) {
      const id = href.slice(2);
      if (!homeIds.has(id) && !BODY_IDS.has(id)) {
        linkProblems.push(`${file}: link "${href}" has no matching id on the home page`);
      }
      continue;
    }
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    if (isAsset(href)) continue;
    const route = href.replace(/\/$/, '') || '/';
    if (!ROUTES.has(route) && !HANDOFF.has(route)) {
      linkProblems.push(`${file}: link "${href}" is neither a page nor a handoff route`);
    }
  }
}

for (const problem of linkProblems) problems.push(problem);

// ── Report ───────────────────────────────────────────────────────────────

if (problems.length > 0) {
  console.error(`check: ${problems.length} problem(s)`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

console.log('check: clean');
