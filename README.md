# loon8-website

The Loon8 public website: the bank's front door.

This is a business site, not a documentation site. It sells the Loon8 card to one
person, in the language a customer reads. The platform's documentation engine
explains APIs to developers and is not used here.

## What it is

A static site: hand written HTML, CSS and two scripts, built into `dist/` by
`scripts/build.mjs` and served by any static host. There is no framework, no
bundler and no runtime dependency. The page weight is whatever the authored
files weigh, and the build prints that number on every run.

The site sells three cards, and keeps them apart. Earn is the consumer debit
card: an everyday account kept near zero where the money stays invested.
Business Earn is the same zero-balance account and debit card for a business.
Equity is a credit line against the equity in a home - value less the first
mortgage, never the price. Cash held purely to be spent is the thing the
zero-balance product removes, so the page leads there; Equity is introduced on
its own terms, without the money-keeps-working promise. Each card has its own
section (`#earn`, `#equity`, `#business-earn`): what the product is, how the
tap or the limit works, and a short fact list. The rest of the page is paying
the loan back, security, the numbers, rates and help.

The hero carries a live background: a field of gold points drifting through a
slow current, drawn with raw WebGL in `src/hero.js`. It is a decoration and
behaves like one. It never runs under a reduced-motion preference, it stops
entirely when the hero is off screen or the tab is hidden, it caps its own
frame rate, and if WebGL is unavailable the CSS glow carries the hero and the
visitor never knows anything was missing.

## Build and run

```
make install     # nothing to install; kept so every repository answers the same
make build       # src/ -> dist/, prints the weight of each file
make start       # serve dist/ on http://localhost:4321
make lint        # the artifact checks, plus every in-page link must resolve
make check       # lint, then build
make clean
```

`PORT=8080 make start` serves on another port. `LOON8_BASE_PATH=/loon8-website`
prepends a prefix to every local URL at build time (and the local server strips
it again), so a project-site build can be previewed.

## Markets and the brand line

The brand line ("Watch Your Loonie Rise" in Canada) names the currency of the
market it speaks to, and each market has its own page with what applies there.
Both are **market data** resolved at build time from the market records, never
written into the site source (SITE-5, BRD-19):

```
LOON8_MARKETS=/path/to/markets.json
LOON8_MARKET=ca                      # the default market (else the first record)
```

A market record is `{ code, name, currency, tagline, disclosures }`. The build
substitutes the default market's `tagline` into the home page and generates
`markets/<code>.html` per record plus a `markets/` index. Without records the
tagline is left empty and no market page is built; `make lint` reports the
missing market data rather than passing a page that names a market it cannot
know.

The Android application's store link is deployment data too (`SITE-7`):
`LOON8_APP_STORE_URL=https://...` renders the link once the app is published,
and an unset value renders no link rather than a dead one.

## Deploy (GitHub Pages)

`.github/workflows/pages.yml` builds the site and publishes `dist/` with the
official Pages actions (`upload-pages-artifact` + `deploy-pages`). It runs on a
push to `main` and on `workflow_dispatch`.

A GitHub Pages **project site** is served from `/<repo>/`, so the workflow
passes the repository name as `LOON8_BASE_PATH` and the build rewrites every
root-relative URL under it. A custom domain or a user site serves from the
root; set the repository variable `LOON8_BASE_PATH` to `/` (or leave it empty)
to build without the prefix.

The published tree carries what Pages needs:

- `.nojekyll`, so the tree is served as written rather than run through Jekyll.
- `404.html`, which Pages serves for an unknown path; it wears the shared frame
  and links home under the base path.
- Directory indexes (`legal/terms/index.html`, `markets/ca/index.html`), so the
  clean routes (`/legal/terms`, `/markets/ca`) resolve without a `.html` file.

Deployment data is read from the same environment as a local build:
`LOON8_APP_URL`, `LOON8_MARKETS`, `LOON8_MARKET`, `LOON8_APP_STORE_URL`.
In the workflow they are repository variables. `LOON8_MARKETS` (and
`LOON8_MARKET` when there is more than one record) is **required**: the hero
and closer taglines and the market pages come from that data, and `make lint`
fails when the built hero tagline is empty. `LOON8_APP_URL` and
`LOON8_APP_STORE_URL` remain optional - unset, the handoff links stay local
and no store link renders.

## The checks

`make lint` (`scripts/check.mjs`) enforces the rules every artifact in the tree
obeys, and the one property a site cannot get wrong:

- no en or em dash anywhere - a spaced plain hyphen instead,
- no machine-absolute path in any artifact,
- every `href="#..."` on the page has a matching `id`.

It reads `src/`, not `dist/`, so a problem is caught before a build hides it.

## Layout

```
src/layout.html     the shared frame: document, navigation, footer
src/index.html      the home page body, wrapped by the layout
src/styles.css      the design system: tokens, layout, components
src/hero.js         the live background (raw WebGL, no dependency)
src/site.js         navigation state and the reveal observer
src/fonts/          the brand face, a WOFF2 subset and its OFL licence
src/logos/          the three logo masters the site ships
scripts/build.mjs   build: assembles pages, brands the logos, reports weight
scripts/base.mjs    the base path: root, or /<repo> on a project-site host
scripts/serve.mjs   a local static server over dist/
scripts/check.mjs   the artifact, link and shipping checks
scripts/harvest.mjs a no-op, so the shared site lane runs unmodified
.github/workflows/pages.yml  build + deploy to GitHub Pages
```

## The brand face

The site uses Loon8, the same face as the app, bundled locally as a single
WOFF2 subset (`src/fonts/`, about 7.3 KB) with its licence beside it.

Loon8 is a modified MuseoModerno: the brand turns letters through 180 degrees
in three places, so the `w` is an upside-down `m`, the `M` an upside-down `W`,
and the `N` an upside-down `U`; the capital `L`'s arm is extended to the `N`'s
drawn width while keeping the L's own tight right sidebearing; the capital `J`
is a lowercase `u` bowl with a cap-height right stem under a short serif and a
half x-height left terminal; the capital `Q`'s tail is centred on the bowl's
bottom ring; the lowercase `q` is a horizontal mirror of the lowercase `p`; and
the family is renamed to Loon8 so the binary, the styles and the brand all name
one face. It is licensed under the SIL Open Font License 1.1 with no Reserved
Font Name, which allows these changes and requires the derivative to ship under
the same licence - that is why `OFL.txt` is in the repository and in `dist/`.

The subset is cut from the app's masters and carries the two brand marks as
well: U+E100 draws the wordmark and U+E101 the knot, so the file matches the
face it was cut from. The pages still show their marks as SVG, because a logo
drawn as an image is one a reader can find, select and describe.

Only the 600 weight ships, because only the brand line uses the face.

The subset is a build input, not a build output: the file is committed so the
site has no dependency and no font step to run. Regenerate it from the app's
master when the face changes:

```bash
python3 -m pip install --user fonttools brotli
python3 -m fontTools.subset ../loon8-app/assets/fonts/Loon8-SemiBold.ttf \
  --flavor=woff2 --unicodes="U+0020-007E,U+2022,U+E100,U+E101" \
  --name-IDs='*' --layout-features='*' \
  --output-file=src/fonts/loon8-semibold.woff2
```

The coverage is deliberate: printable ASCII is the copy, the figures and the
masked card digits; `U+2022` is the bullet that masks those digits; `U+E100`
and `U+E101` are the two marks.

## The logos

Three masters in `src/logos/`, each with one job, so nothing is ever scaled
from a size it was not drawn for:

| Master | What it is | Where it is used |
|---|---|---|
| `loon8-logo-small.svg` | the coin alone | **favicon only** |
| `loon8-logo.svg` | the wordmark lockup | navigation, footer |
| `loon8-logo-big.svg` | the illustrated coin | the hero and the closing section |

The masters are committed here (copied from the group's `logo/` directory) so
a standalone checkout carries every build input: GitHub Pages builds this
repository on its own, with no sibling directories. Keep the copies in sync
with the group masters when the mark changes.

`loon8-logo-big-tagline.svg` is deliberately **not shipped**. Its tagline is
outline paths with the wording only in `aria-label`, so the brand line could
not be read, selected, translated or changed per market. The coin is used
alone and the tagline is set as text in the page from the market record (see "Markets and the brand line").
The master stays in the group for whoever re-exports it.

The two small masters are drawn with `fill="currentColor"`. A standalone
image cannot inherit the page's colour, so the build writes the brand gold
into those copies. The two big masters carry their own gold gradients and
are shipped as drawn. No master is ever modified.

The wordmark is sized by width, not height: the lockup interleaves the coin
with the lettering, so at 54px wide the letters collapse into one another.
Eighty-eight pixels is the smallest it still reads at.

## No JavaScript

The page is complete without the scripts. Content, layout and links are all in
the HTML; the scripts add motion and nothing else. Removing `site.js` leaves a
readable, attractive hero.

## Licence

Apache-2.0. See `LICENSE` and `NOTICE`.
