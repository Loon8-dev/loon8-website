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

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

import { loadMarkets } from './markets.mjs';
import { loadBasePath } from './base.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcRoot = join(root, 'src');

// The prefix the built site is served under: empty at the root or on a
// custom domain, `/repo` on a GitHub Pages project site.
const base = loadBasePath();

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
  ['legal-terms.html', 'legal/terms/index.html'],
  ['legal-privacy.html', 'legal/privacy/index.html'],
  ['legal-disclosures.html', 'legal/disclosures/index.html'],
]);

/** The route a built page answers at, with no trailing slash. */
function routeOf(out) {
  return `/${out.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/\/+$/, '')}`;
}

/** Routes that leave this site on purpose, by design, not by omission. */
const HANDOFF = new Set(['/open-an-account', '/sign-in']);

/** Page routes the build produces, as a visitor would write them. */
const ROUTES = new Set([...PAGES.values()].map(routeOf));

// The market pages are generated from the market records (LOON8_MARKETS), not
// from a source file: the source carries no market-specific content (SITE-5,
// BRD-19). When the records are supplied, their routes are valid link targets;
// when they are not, the footer's /markets/ link is still a route the build
// emits only with market data, so the check says so rather than failing on a
// build that legitimately has none.
let markets = [];
let marketsError = '';
try {
  markets = loadMarkets().markets;
} catch (e) {
  marketsError = e.message;
  problems.push(`markets: ${marketsError}`);
}
const MARKETS_INDEX = '/markets';
for (const m of markets) {
  ROUTES.add(`${MARKETS_INDEX}/${m.code}`);
}
if (markets.length > 0) ROUTES.add(MARKETS_INDEX);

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

// ── The brand line and market content are data, not source (SITE-5, BRD-19)
// The tagline names the market's currency, so it cannot be written in the
// source: it is resolved per market at build time. No page may hard-code a
// market-specific currency phrase either.
const TAGLINE_SOURCES = [/Watch Your Loonie Rise/i, /Watch Your Dollar Rise/i];
for (const path of walk(srcRoot)) {
  if (extname(path) !== '.html') continue;
  const text = readFileSync(path, 'utf8');
  for (const re of TAGLINE_SOURCES) {
    if (re.test(text)) {
      problems.push(
        `${relative(root, path)}: hard-codes a market tagline - the brand line is market data`,
      );
    }
  }
}

// ── The two actions reach the app, and the legal pages exist (TST-5) ─────
// The site sells one thing and offers one way in:
//
//   * "Open an account" and "Sign in" are the handoff actions. They are the
//     ONLY routes that leave this site, and both must be present in the home
//     page markup so the build has something to rewrite to the app origin.
//   * The three legal pages (terms, privacy, disclosures) are produced by the
//     build and reachable from the footer of every page.
const indexHtml = readFileSync(join(srcRoot, 'index.html'), 'utf8');
for (const route of HANDOFF) {
  if (!indexHtml.includes(`href="${route}"`)) {
    problems.push(`index.html: the handoff action "${route}" is missing`);
  }
}
for (const [srcFile, out] of PAGES) {
  if (!existsSync(join(srcRoot, srcFile))) {
    problems.push(`legal pages: src/${srcFile} is missing (it builds ${out})`);
  }
  // Every page the footer links to must be one this build produces.
  const route = routeOf(out);
  if (!ROUTES.has(route) && route !== '/index' && route !== '/') {
    problems.push(`legal pages: ${route} is linked but no route exists for it`);
  }
}

// ── Accessibility and weight, on the built site ──────────────────────────
// The shipping gate, run against `dist/` because that is what a visitor
// receives. It asserts the things a site can quietly get wrong: contrast
// measured from the actual tokens, an image with no accessible name, a
// heading level skipped, a page that leans on script, and a weight budget
// stated in the code rather than in a promise.

const distRoot = join(root, 'dist');
const hasDist = statSync(distRoot, { throwIfNoEntry: false }) !== undefined;

if (!hasDist) {
  problems.push('dist/ is missing: run `make build` before `make lint`');
} else {
  // ── Contrast ───────────────────────────────────────────────────────────
  // The palette is read from the stylesheet's own tokens, so the check cannot
  // drift from the design. WCAG AA: 4.5:1 for body text, 3:1 for large text.

  const css = readFileSync(join(distRoot, 'assets', 'styles.css'), 'utf8');
  const token = (name) => {
    const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
    return m ? m[1] : null;
  };

  const channels = (hex) => {
    const h = hex.replace('#', '');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  };
  const linear = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (hex) => {
    const [r, g, b] = channels(hex).map(linear);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const la = luminance(a);
    const lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };

  const ground = token('ink-900') || '#08090c';
  // Every token that is used to paint text. A token used only for a border,
  // a gradient or a list bullet is deliberately absent.
  const textTokens = ['text', 'text-soft', 'text-dim', 'gold', 'gold-bright'];
  for (const name of textTokens) {
    const value = token(name);
    if (!value) {
      problems.push(`styles.css: text token --${name} is missing`);
      continue;
    }
    const ratio = contrast(value, ground);
    if (ratio < 4.5) {
      problems.push(
        `styles.css: --${name} (${value}) is ${ratio.toFixed(2)}:1 on the page, under AA 4.5:1`,
      );
    }
  }

  // ── Every image has an accessible name or is deliberately decorative ───
  // An `<img>` needs either alt text or an explicit empty alt. A missing alt
  // attribute makes a screen reader read the file name.

  // The hero and closer taglines are market data. A build without the market
  // records renders an empty h1 on the first screen; that is a broken page,
  // not a legitimate build, so it fails the check.
  const homeHtml = readFileSync(join(distRoot, 'index.html'), 'utf8');
  if (/<h1[^>]*class="hero-tagline"[^>]*>\s*<\/h1>/.test(homeHtml)) {
    problems.push(
      'index.html: the hero tagline is empty - set LOON8_MARKETS with a tagline for the default market',
    );
  }

  // The generated market pages are built pages too: check them exactly as a
  // source page (one h1, one main, assets present). The 404 page and the
  // Pages marker are required of the published tree.
  if (!existsSync(join(distRoot, '.nojekyll'))) {
    problems.push('.nojekyll: missing from dist/ (GitHub Pages would run Jekyll)');
  }
  if (!existsSync(join(distRoot, '404.html'))) {
    problems.push('404.html: missing from dist/ (GitHub Pages serves it for unknown paths)');
  }
  const builtPages = [...PAGES.values(), '404.html'];
  if (markets.length > 0) {
    builtPages.push('markets/index.html');
    for (const m of markets) builtPages.push(`markets/${m.code}/index.html`);
  }
  for (const out of builtPages) {
    if (!existsSync(join(distRoot, out))) {
      problems.push(`${out}: built page is missing from dist/ (market pages come from LOON8_MARKETS)`);
      continue;
    }
    const raw = readFileSync(join(distRoot, out), 'utf8');
    // Strip comments first: the layout's own comment mentions the elements
    // it describes, and a check that counts those is counting prose.
    const html = raw.replace(/<!--[\s\S]*?-->/g, '');

    for (const m of html.matchAll(/<img\b[^>]*>/g)) {
      if (!/\balt=/.test(m[0])) {
        problems.push(`${out}: an <img> has no alt attribute (add alt="" if decorative)`);
      }
    }

    // Heading levels step by one: an h2 may not follow an h1 that skipped an
    // h2 first, and levels may not jump downward.
    const levels = [...html.matchAll(/<h([1-4])\b/g)].map((m) => Number(m[1]));
    for (let i = 1; i < levels.length; i++) {
      if (levels[i] - levels[i - 1] > 1) {
        problems.push(`${out}: heading jumps from h${levels[i - 1]} to h${levels[i]}`);
      }
    }

    // Exactly one h1, and a document has one main and a lang.
    const h1 = levels.filter((l) => l === 1).length;
    if (h1 !== 1) problems.push(`${out}: has ${h1} h1 elements, expected exactly 1`);
    if (!/<html lang="[a-z-]+"/.test(html)) problems.push(`${out}: <html> has no lang`);

    // No page shows a broken asset (TST-5): every local `src=`/`href=` that
    // names a built asset must exist under dist/. A link to an absolute URL
    // (the app handoff, an external page) leaves the site and is not checked.
    // Under a base path, every local URL must carry the prefix and resolve
    // beneath dist/ once it is stripped.
    for (const m of html.matchAll(/\b(?:src|href)="(\/[^"]+\.[a-z0-9]+)"/gi)) {
      let asset = m[1];
      if (base) {
        if (!asset.startsWith(`${base}/`)) {
          problems.push(`${out}: asset "${asset}" does not sit under the base path ${base}`);
          continue;
        }
        asset = asset.slice(base.length);
      }
      if (!existsSync(join(distRoot, asset))) {
        problems.push(`${out}: broken asset "${m[1]}" (not in dist/)`);
      }
    }
    // The stylesheet and scripts the layout links must exist too.
    for (const m of html.matchAll(/\b(?:src|href)="(\/[^"]+\/assets\/[^"]+)"/gi)) {
      let asset = m[1];
      if (base && asset.startsWith(`${base}/`)) asset = asset.slice(base.length);
      if (!existsSync(join(distRoot, asset))) {
        problems.push(`${out}: broken asset "${m[1]}" (not in dist/)`);
      }
    }
    // Local page routes must also carry the base path when one is configured.
    if (base) {
      for (const m of html.matchAll(/\bhref="(\/(?!\/)[^"#?]*)"/g)) {
        const href = m[1];
        if (/\.[a-z0-9]+$/i.test(href)) continue;
        if (!href.startsWith(`${base}/`) && href !== base) {
          problems.push(`${out}: link "${href}" does not sit under the base path ${base}`);
        }
      }
    }
    if ((html.match(/<main\b/g) || []).length !== 1) {
      problems.push(`${out}: has ${(html.match(/<main\b/g) || []).length} main elements, expected 1`);
    }
  }

  // ── Weight budget ──────────────────────────────────────────────────────
  // Stated per page for the transfer a visitor actually pays for, gzipped.
  // A budget in the code fails the build; a budget in a document fails
  // nothing.

  const BUDGET = 40 * 1024; // gzipped bytes for one page and what it loads

  const gzip = (path) => zlib.gzipSync(readFileSync(path), { level: 9 }).length;

  /**
   * The bytes a visitor pays for one built file: gzipped for text, its own
   * size for something already compressed. A missing file is a reported
   * problem, never a crash - running the gate before the build is a
   * mistake worth a message, not a stack trace.
   */
  const built = (path, { compress = true } = {}) => {
    if (!existsSync(path)) {
      problems.push(`dist/ is missing ${relative(distRoot, path)}: run \`make build\` first`);
      return 0;
    }
    return compress ? gzip(path) : statSync(path).size;
  };

  const shared = ['assets/styles.css', 'assets/hero.js', 'assets/site.js'].reduce(
    (sum, name) => sum + built(join(distRoot, name)),
    0,
  );
  const logos = ['favicon.svg', 'loon8.svg', 'loon8-emblem.svg'].reduce(
    (sum, name) => sum + built(join(distRoot, 'assets', 'logos', name)),
    0,
  );
  // WOFF2 is already compressed, so it is counted at its own size.
  const fonts = ['loon8-semibold.woff2'].reduce(
    (sum, name) => sum + built(join(distRoot, 'assets', 'fonts', name), { compress: false }),
    0,
  );

  for (const [, out] of PAGES) {
    const pageBytes = built(join(distRoot, out)) + shared + logos + fonts;
    if (pageBytes > BUDGET) {
      problems.push(
        `${out}: ${(pageBytes / 1024).toFixed(1)} KiB gzipped, over the ${BUDGET / 1024} KiB budget`,
      );
    }
  }

  // ── No script dependency ───────────────────────────────────────────────
  // The page must not hide content behind a class that only script adds.

  const siteJs = readFileSync(join(distRoot, 'assets', 'site.js'), 'utf8');
  if (/classList\.add\(['"]motion-ready/.test(siteJs)) {
    // This class gates the reveal animation. Its CSS must not be the only
    // thing making content visible: assert the default is visible.
    const gated = css.match(/html\.motion-ready\s+\[data-reveal\]\s*\{[^}]*opacity:\s*0/);
    const visibleByDefault = !/\[data-reveal\]\s*\{[^}]*opacity:\s*0/.test(
      css.replace(/html\.motion-ready[^{]*\{[^}]*\}/g, ''),
    );
    if (gated && !visibleByDefault) {
      problems.push(
        'styles.css: [data-reveal] is hidden without html.motion-ready, so content needs script',
      );
    }
  }
}

// ── Report ───────────────────────────────────────────────────────────────

if (problems.length > 0) {
  console.error(`check: ${problems.length} problem(s)`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

console.log('check: clean');
