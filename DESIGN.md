# loon8-website design

## 1. What this site is for

A person who owns assets and wants to spend against them, without selling
them, arrives here. They do not know what a borrowing base is and should never
have to. The site has to do three things, in this order:

1. say what the product is in one sentence a person could repeat,
2. show the number, because the number is the product - an unconcealed limit,
   worked out from what they own,
3. let them open an account or sign in.

Everything else on the page serves those three, or it does not belong.

It is a business site. The platform's documentation engine exists to explain
APIs to developers; pointing a customer at it would be a category error, so
this site is its own stack in its own repository.

## 2. Shape

One page, in six parts:

| Part | Job |
|---|---|
| Hero | the promise, in one sentence, over a live field |
| One section per card | Earn, Equity and Business Earn each get their own section: what it is, how it works and a plain answer per fact |
| Paying it back | the sweep, and why the cash balance stops mattering |
| Security | what is held, and the things that are never done |
| The numbers | four statements at a glance |
| Rates and help | the published schedule, and where to ask |

### Three products, and the promise belongs to one of them

The site sells three cards that are not the same product, and the page must
never elide them:

- **Earn** is the consumer **debit** card: an everyday account kept near zero,
  carried by its own debit card. This is where the zero-balance promise lives
  - cash held to be spent earns nothing, so the customer keeps it invested
  and spends against it.
- **Business Earn** is the same zero-balance account and debit card for a
  business: a business account kept near zero, funded from the business's own
  cash as it is spent. It is the same product as Earn, for a business.
- **Equity** is a **credit** line secured by a second charge on the home,
  drawn through a credit card. It does not earn a return and the page makes
  no "money keeps working" claim for it. What backs it is the equity left in
  the house - value less the first mortgage and any charge already registered
  - never the house's price.

"Spend without selling" is true of every asset-backed card and is therefore
not a differentiator. It was the old headline; it is now the consequence.
Calling the whole page "the zero-balance card" mis-sold the Equity credit
product as a debit account; the page now names the products Earn, Business
Earn and Equity separately.

### Each card has its own section

The page is the product family, card by card. It runs one section per card,
in the same Personal (Earn, Equity) then Business (Business Earn) order,
and the navigation and footer link to each one:

- **`#earn`** - the near-zero account, its debit card, the tap top-up from
  the lowest-yielding place (one atomic batch), the arriving cash, and what
  it is not. The card art sits beside the plain-language facts.
- **`#equity`** - the second charge on the home, the cautious valuation
  less the first mortgage and any prior charge, the daily fixed limit, and
  what a fall in value does and does not do. A worked ladder (1,000,000
  value, 750,000 lendable, 550,000 first mortgage, 200,000 limit) shows
  the arithmetic.
- **`#business-earn`** - the same account and card for a business, the
  top-up from the business's own places, and the one difference: the
  account holder is a business.

The earlier front page also carried a showcase of the three cards, a worked
limit section, a collateral-pairs section, a side-by-side comparison and a
five-step coffee walkthrough. They restated what the product sections now
say, so they are gone: a visitor reads each card once, in full.

Facts are a definition list (`dt`/`dd`), one term and one plain answer per
row, so the section reads as a spec sheet a visitor can scan. The copy is
re-read from `design/lay-terms.md` (the design of record) and states only
what the engine honours: the tap top-up with a full-cover rule, the
registered second charge, and the daily fixed limit.

### Only what the engine can honour

The page states the nightly recompute (which exists) and the sweep (which
exists, with sources the customer opts into). It does not promise the cash
counterfactual: the field is declared in the public credit contract, but the
engine does not serve it yet, so promising it would be a lie told in a
marketing claim. When it lands upstream, it belongs here.

## 3. The live background

A near black field with a gold current moving through it. It is built from
points, not meshes: 900 of them, each with a position, a depth and a phase, so
the drift is not a single pulse. Depth reads as light, so the far field is
barely there and the near field glints. The whole field leans a little toward
the pointer, more so the nearer the point, damped so it reads as a tide rather
than a jitter.

It is written against raw WebGL with no 3D library. A library would be more
bytes than the effect, and every byte here is a byte a customer waits for on a
phone.

### The rules it obeys

A decoration has obligations:

- **It never runs under reduced motion.** The static CSS glow is the complete
  background for anyone who asked for less movement, and a preference changed
  mid-visit is honoured immediately.
- **It stops when it cannot be seen.** Off screen or in a hidden tab, the loop
  stops asking for frames - not merely skips drawing. A callback that wakes on
  every refresh to return immediately still keeps the main thread and the GPU
  warm, so the loop is cancelled outright and restarted when the hero returns.
- **It caps its own rate.** The motion is slow enough that 45 frames a second
  is invisible, and a static scene never spins a fan.
- **It degrades to nothing.** No WebGL, no script, a shader that fails to
  compile: the CSS glow is what the visitor sees, and nothing is reported as
  broken.
- **The content is never inside it.** Text is HTML. The canvas is an empty,
  decorative layer behind it.

## 4. The design system

### The hero is the mark and the tagline

On the first screen the brand is the message. The hero is the coin drawn large
and the market tagline set in the brand face (resolved from the market record), then the two actions.
Nothing else: the product explanation starts one screen down, in the section on
the limit, because a hero that also explains the product competes with itself.

The coin is a drawn object, not a photographic card, so there is no raster
image anywhere on the site and nothing to compress, decode or resize.

### The brand face

The face is Loon8, the same one the app uses, bundled locally rather than
fetched. That matters for two reasons: no third-party host can change what
a customer sees, and no screen ever renders in a fallback face while a font
arrives.

It is a modified MuseoModerno - the brand turns letters through 180 degrees in
three places, so the lowercase `w` is an upside-down `m`, the capital `M` an
upside-down `W` and the capital `N` an upside-down `U`; the capital `L`'s arm
is extended to the `N`'s drawn width while keeping the L's own tight right
sidebearing; the capital `J` is a lowercase `u` bowl with a cap-height right
stem under a short serif and a half x-height left terminal; the capital `Q`'s
tail is centred on the bowl's bottom ring; the lowercase `q` is a horizontal
mirror of the lowercase `p`; and the family is renamed to Loon8
- licensed under the SIL Open Font License 1.1 with no Reserved Font Name. A
derivative must ship under the same licence, so `OFL.txt` travels beside the
files.

The face also carries the two brand marks as glyphs: U+E100 draws the wordmark
and U+E101 the knot, generated from `logo/*.svg` by the app's
`tool/loon8_glyphs.py`. The site still shows its marks as SVG, because a logo
drawn as an image is an image a reader can find, select and describe; the
glyphs are there so the subset matches the masters it was cut from, and so a
surface that only has this file can still draw the mark.

One weight only. The face is a display face here: it sets the brand line and
nothing else, so shipping a body weight nothing asks for would be bytes nobody
downloads. Subset to the characters a page can use - printable ASCII, the
bullet that masks the card digits, and the two marks - it is 7.3 KB.

### The card trio carries its own names, split personal and business

Each card is named on its face in the brand face at the top right. The names
are the products the page sells, so the cards are not anonymous plastic:
which card is which is written on the card, and the section heading above it
says which audience it serves.

Each card has its own face, sheen and ink: the personal cards are bright
gradients, and the business card is silver. White ink on the saturated
gradients and dark ink on the silver face keep every label readable:

| Card | Palette | Face | Sheen | Product ink |
|---|---|---|---|---|
| Earn | Electric Violet to Cyan Blue | `#7f00ff` to `#00d2ff` | white | `#ffffff` |
| Equity | Sunset Coral to Warm Magenta | `#ff512f` to `#dd2476` | white | `#ffffff` |
| Business Earn | Brushed Silver | `#f4f6f9` to `#b3bcc9` | white | `#1f2937` |

The two bright gradients carry a light dark glaze over the face and a bottom
scrim behind the details, so the white labels stay readable without muting the
vivid ends of the gradient.

The palettes live in the card's own custom properties (`--card-face-top`,
`--card-face-bottom`, `--card-sheen`, `--card-product-ink`, `--card-border`,
`--card-ink`, `--card-ink-dim`, `--card-mark-filter`, `--card-face`,
`--card-chip`), so a variant overrides those slots and the base card CSS
stays one block. The silver card carries a dark wordmark and a silver chip,
because gold on silver does not read and the card should look like one metal.

The page must not imply that every card shares a number. A virtual card is
issued with its own number, and the customer may hold as many as they like.
There are two distinct things in the domain and the difference matters:

| | Number | How many |
|---|---|---|
| Digital twin | shares the physical card's number | at most one per physical card |
| Virtual (standalone) card | its own number | as many as the customer asks for |

The card sections show the second, because it is the one a customer can act
on: a number for subscriptions, a number for a site they do not trust, a fresh
number whenever they want one. The card art therefore carries different masked
numbers, so nothing teaches the reader the opposite of what the product does.

### The four marks

There are four logo masters and each has one job, so nothing is ever scaled
from a size it was not drawn for. The three the site ships live in
`src/logos/`:

| Master | Used for | Why |
|---|---|---|
| the coin alone | favicon | at 16px a wordmark is a smudge |
| the wordmark lockup | navigation and footer | the full name, wherever the name is the marker |
| the illustrated coin | the hero | a major section, where the coin is the subject |
| the coin with the tagline | the closing section | the other major moment, and the only place the tagline reads |

The wordmark is sized by width. It interleaves the coin with the lettering,
so a height of 30px collapses it to 54px wide and the letters run together;
it needs about 88px before it resolves.

The small masters are drawn in `currentColor`, which a standalone image
cannot inherit, so the build writes the brand gold into those copies. The big
masters carry their own gold gradients.

Tokens in `:root`: a gold pair for accent, a near black ground, a warm off
white for text, and a fluid type scale that interpolates between a phone and a
desktop so nothing needs a breakpoint to stay readable. Spacing is a small set
of steps; the section rhythm is the largest of them.

Type is the brand face, bundled and never fetched. A bank's front door that
renders in a fallback face while a font arrives is a worse first impression than
one that never asked for the download; the file is local, subset, and served
from the site's own origin.

The card is drawn in CSS: a 3D tilt on hover, a gold chip, the product name in
the brand face, the number masked until asked. It is not an image, so it stays
sharp at any scale and costs no request.

## 5. Money and language

Figures are the real ladder the product produces: counted value, the lendable
share, the limit, and what is available after what is spent and what is
pending. The example uses a 25,000 portfolio and shows 25,000 counted, 12,500
lendable at half, 12,500 limit, 11,940 available after 560 spent.

The prose states what is true of the product rather than what sounds
reassuring: a slow answer declines, assets are read and never taken into
custody, a decision records the limit it was checked against.

No vendor is named anywhere in this repository. Market and licence specifics
are environment data and are not written here.

## 6. Hosting

The site is published to GitHub Pages by `.github/workflows/pages.yml`.

- **A project site lives under a prefix.** GitHub Pages serves
  `https://<org>.github.io/<repo>/`, so the build takes the prefix from
  `LOON8_BASE_PATH` (the workflow passes the repository name) and rewrites
  every root-relative `href` and `src` under it as each page is written. A
  custom domain serves from the root and passes `/`. The stylesheet's font
  URL is relative for the same reason.
- **Clean routes are directory indexes.** The build writes
  `legal/terms/index.html` and `markets/ca/index.html` rather than
  `.html` files, so `/legal/terms` and `/markets/ca` resolve on a static
  host with no rewrite rules.
- **`.nojekyll`** keeps GitHub Pages from running the tree through Jekyll.
- **`404.html`** is the page GitHub Pages serves for an unknown path; it
  wears the shared frame and links home under the base path.
- **The tree is self-contained.** The logo masters live in `src/logos/`
  so a standalone checkout (which is what a Pages build is) has every
  input; the build never reads a sibling repository.

## 7. What is deliberately absent

- **No framework and no bundler.** Two scripts and one stylesheet, served as
  written.
- **No font download.** One local WOFF2 subset, no third-party host.
- **No tracking, no analytics, no third-party request.** The page makes no
  network call after its own assets.
- **No cookie banner**, because there are no cookies to consent to.
- **No carousel, no autoplay, no interstitial.** The visitor arrived to read
  something.
