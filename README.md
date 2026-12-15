# loon8-website

The Loon8 public website: the bank's front door.

This is a business site, not a documentation site. It sells one card to one
person, in the language a customer reads. The platform's documentation engine
explains APIs to developers and is not used here.

## What it is

A static site: hand written HTML, CSS and two scripts, built into `dist/` by
`scripts/build.mjs` and served by any static host. There is no framework, no
bundler and no runtime dependency. The page weight is whatever the authored
files weigh, and the build prints that number on every run.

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
make clean
```

`PORT=8080 make start` serves on another port.

## The checks

`make lint` (`scripts/check.mjs`) enforces the rules every artifact in the tree
obeys, and the one property a site cannot get wrong:

- no en or em dash anywhere - a spaced plain hyphen instead,
- no machine-absolute path in any artifact,
- every `href="#..."` on the page has a matching `id`.

It reads `src/`, not `dist/`, so a problem is caught before a build hides it.

## Layout

```
src/index.html      the page
src/styles.css      the design system: tokens, layout, components
src/hero.js         the live background (raw WebGL, no dependency)
src/site.js         navigation state and the reveal observer
scripts/build.mjs   build: copies, brands the mark, reports weight
scripts/serve.mjs   a local static server over dist/
scripts/check.mjs   the artifact and link checks
scripts/harvest.mjs a no-op, so the shared site lane runs unmodified
```

## The mark

`logo/loon8-logo-small.svg` in the group root is the master and is drawn with
`fill="currentColor"`. A standalone image cannot inherit the page's colour, so
the build writes the brand gold into the copy it ships. The master is never
modified and this repository never depends on it at runtime.

## No JavaScript

The page is complete without the scripts. Content, layout and links are all in
the HTML; the scripts add motion and nothing else. Removing `site.js` leaves a
readable, attractive hero.

## Licence

Apache-2.0. See `LICENSE` and `NOTICE`.
