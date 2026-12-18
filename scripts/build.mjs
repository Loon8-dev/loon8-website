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

import { loadMarkets, defaultMarket, appStoreUrl } from './markets.mjs';
import { loadBasePath, withBase } from './base.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const src = join(root, 'src');
const dist = join(root, 'dist');

// The site is served under this prefix: empty at the root or on a custom
// domain, `/repo` on a GitHub Pages project site. Every page is rewritten
// through it as it is written, so the authored files carry `/` paths and
// the deployed pages point at wherever the site really lives.
const base = loadBasePath();

function fail(message) {
  console.error(`build: ${message}`);
  process.exit(1);
}

/** Write one built page, with every root-relative URL under the base path. */
function writePage(path, html) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, withBase(html, base));
}

// ── Clean ──────────────────────────────────────────────────────────────────

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'assets', 'logos'), { recursive: true });

// ── The brand face ────────────────────────────────────────────────────────
// Loon8, the face the app uses, shipped as one WOFF2 subset.
//
// The masters live in the app repository and are a MODIFIED MuseoModerno:
// the brand turns a letter through 180 degrees in two places, so the
// lowercase w is an upside-down m and the capital M an upside-down W, and the
// family is renamed to Loon8. That modified font is what gives the brand its
// mark, and it is licensed under the SIL Open Font License 1.1 with no
// Reserved Font Name, which allows both changes and requires the derivative
// to ship under the same licence. OFL.txt therefore ships beside the files
// and its text is the licence.
//
// Each master is 54 KB; subset to the characters a page can use and
// compressed, it is 7.3 KB. One weight only: the face is a display face here,
// so 600 sets the brand line and nothing else.

const fontDir = join(src, 'fonts');
const fontFiles = ['loon8-semibold.woff2'];
mkdirSync(join(dist, 'assets', 'fonts'), { recursive: true });
for (const name of [...fontFiles, 'OFL.txt']) {
  const from = join(fontDir, name);
  if (!existsSync(from)) fail(`missing ${name}`);
  cpSync(from, join(dist, 'assets', 'fonts', name));
}

// ── The logos ─────────────────────────────────────────────────────────────
// Three masters, each with one job, so a page never scales a mark up from a
// size it was not drawn for:
//
//   src/logos/loon8-logo-small.svg   the coin alone, 100x100  -> favicon
//   src/logos/loon8-logo.svg         the wordmark, 180x100    -> navigation, footer
//   src/logos/loon8-logo-big.svg     the full coin, 240x240   -> the hero and the close
//
// The masters live in this repository so a standalone checkout (GitHub Pages
// builds the repository on its own) carries every input the build needs.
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

const logoDir = join(src, 'logos');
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

// GitHub Pages runs the published tree through Jekyll unless told not to;
// `.nojekyll` is the switch, and it also serves files and directories whose
// names start with an underscore.
writeFileSync(join(dist, '.nojekyll'), '');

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

/** Whether any market record was supplied (SITE-5): decides the markets link. */
let hasMarkets = false;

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
function page({ body, title, description, depth, tagline, market }) {
  const home = depth === 0 ? '' : '/';
  const store = appStoreUrl();
  // SITE-7: the store link exists only once the app is published; an unset
  // value renders no list item rather than a dead link.
  const storeItem = store
    ? `<li><a href="${store}">Get the Android app</a></li>`
    : '';
  // SITE-5: the markets index exists only when market records were supplied;
  // without them there is no page to link to.
  const marketsItem = hasMarkets
    ? '<li><a href="/markets/">Markets</a></li>'
    : '';
  // The body is substituted FIRST so the placeholders inside a page (the
  // tagline, the market name) are resolved by the same pass as the layout's.
  return layout
    .replaceAll('{{content}}', body)
    .replaceAll('{{title}}', title)
    .replaceAll('{{description}}', description)
    .replaceAll('{{home}}', home)
    .replaceAll('{{tagline}}', tagline)
    .replaceAll('{{market}}', market || '')
    .replaceAll('{{markets-item}}', marketsItem)
    .replaceAll('{{store-item}}', storeItem);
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
    out: 'legal/terms/index.html',
  },
  'legal-privacy.html': {
    title: 'Privacy - Loon8',
    description:
      'What Loon8 collects, why, how long it is kept, and what is never done with it. This site itself sets no cookie and makes no third-party request.',
    depth: 1,
    out: 'legal/privacy/index.html',
  },
  'legal-disclosures.html': {
    title: 'Disclosures - Loon8',
    description:
      'The disclosures that apply to a Loon8 card: the lender, the fact that assets are read and never taken into custody, and the risk a fall in value carries.',
    depth: 1,
    out: 'legal/disclosures/index.html',
  },
};

// ── The markets ────────────────────────────────────────────────────────────
// The brand line and each market's disclosures are market data, resolved here
// from the market records (LOON8_MARKETS), never written into the source. The
// default market (LOON8_MARKET, else the first record) sets the home page's
// tagline; one page per market is generated under /markets/.
const { markets, source: marketsSource } = loadMarkets();
hasMarkets = markets.length > 0;
const homeMarket = defaultMarket(markets);
const homeTagline = homeMarket ? homeMarket.tagline : '';

if (!homeMarket) {
  console.warn(
    'build: LOON8_MARKETS is unset; the tagline is left empty and no market page is built.\n' +
      '       Set it to the jurisdiction registry export for a real build.',
  );
}

for (const [file, info] of Object.entries(meta)) {
  const body = readFileSync(join(src, file), 'utf8');
  writePage(
    join(dist, info.out),
    handoffs(page({ body, ...info, tagline: homeTagline })),
  );
}

/** One market page: what applies where the visitor lives, from the record. */
function marketPage(market) {
  const body = `<main id="main">
      <section class="doc wrap" aria-labelledby="doc-title">
        <div class="doc-head">
          <span class="eyebrow">Market</span>
          <h1 id="doc-title">Loon8 in ${escapeHtml(market.name)}</h1>
          <p style="margin-top: var(--gap); color: var(--text-dim)">
            What applies to a Loon8 account and card in ${escapeHtml(market.name)}.
          </p>
        </div>
        <div class="doc-body">
          <h2>Disclosures</h2>
          <p>${escapeHtml(market.disclosures)}</p>
          <h2>Currency</h2>
          <p>Card purchases and balances are kept in ${escapeHtml(market.currency)}.</p>
          <p class="doc-note">
            This page is generated from the market record at build time; it is
            not written in the site source.
          </p>
        </div>
      </section>
    </main>`;
  const title = `${escapeHtml(market.name)} - Loon8`;
  const description = `What applies to a Loon8 card in ${market.name}: disclosures and currency.`;
  return handoffs(
    page({
      body,
      title,
      description,
      depth: 1,
      tagline: market.tagline,
      market: market.name,
    }),
  );
}

/** Escape text for HTML content: market data is data, never markup. */
function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

for (const market of markets) {
  const outPath = join(dist, 'markets', market.code, 'index.html');
  writePage(outPath, marketPage(market));
}
if (markets.length > 0) {
  console.log(
    `build: ${markets.length} market page(s) from ${marketsSource} (default: ${homeMarket.code})`,
  );
}

/** The markets index: one entry per market, from the records. */
if (markets.length > 0) {
  const items = markets
    .map(
      (m) =>
        `<li><a href="/markets/${m.code}">${escapeHtml(m.name)} (${escapeHtml(m.currency)})</a></li>`,
    )
    .join('\n            ');
  const body = `<main id="main">
      <section class="doc wrap" aria-labelledby="doc-title">
        <div class="doc-head">
          <span class="eyebrow">Markets</span>
          <h1 id="doc-title">Where Loon8 operates</h1>
          <p style="margin-top: var(--gap); color: var(--text-dim)">
            Each market has its own page with what applies there.
          </p>
        </div>
        <div class="doc-body">
          <h2>Markets</h2>
          <ul>
            ${items}
          </ul>
        </div>
      </section>
    </main>`;
  const outPath = join(dist, 'markets', 'index.html');
  writePage(
    outPath,
    handoffs(
      page({
        body,
        title: 'Markets - Loon8',
        description: 'The markets Loon8 operates in, each with its own page.',
        depth: 1,
        tagline: homeTagline,
      }),
    ),
  );
}

// ── The not-found page ────────────────────────────────────────────────────
// GitHub Pages answers an unknown path with `404.html` from the published
// root. It wears the same frame as every other page, with the home links
// resolved under the base path, so a mistyped route still lands a visitor
// somewhere they can use.
const notFoundBody = `<main id="main">
      <section class="doc wrap" aria-labelledby="doc-title">
        <div class="doc-head">
          <span class="eyebrow">Not found</span>
          <h1 id="doc-title">That page is not here.</h1>
          <p style="margin-top: var(--gap); color: var(--text-dim)">
            The address may be mistyped, or the page may have moved.
          </p>
        </div>
        <div class="doc-body">
          <h2>Where to go</h2>
          <p><a href="/">Go to the Loon8 home page</a></p>
        </div>
      </section>
    </main>`;
writePage(
  join(dist, '404.html'),
  handoffs(
    page({
      body: notFoundBody,
      title: 'Not found - Loon8',
      description: 'The requested page is not on the Loon8 site.',
      depth: 1,
      tagline: homeTagline,
    }),
  ),
);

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
