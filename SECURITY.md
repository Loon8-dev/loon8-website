# loon8-website security

## What this repository is

A static site. It serves HTML, one stylesheet, two scripts and a vector mark.
There is no server, no database, no secret and no credential in this
repository, and nothing here can move money.

## The boundary

The site collects nothing. There is no form that posts, no cookie, no local
storage key, no analytics and no third-party request of any kind. No visitor
data leaves the page because no visitor data is captured.

Opening an account and signing in are links to the bank's own application. The
site does not handle a credential, a password, a one-time code or a session;
it hands the visitor to the surface that does, which is where those belong.

## Dependencies

None at runtime. `package.json` declares no dependencies, which is the point:
there is no supply chain to audit, no transitive package to be compromised and
no lockfile to drift. Build and check scripts use the Node standard library
only.

A dependency added here would need a reason that survives the question "what
does this do that forty lines cannot".

## Content integrity

- **The mark is copied, not fetched.** The build reads the master SVG from the
  group root at build time and writes a branded copy into `dist/`. The site
  makes no request across a repository boundary at runtime.
- **Every asset is same origin.** No CDN, no font host, no script from another
  domain, so there is no third party who can change what a visitor sees.
- **No inline event handlers and no `eval`.** The scripts are modules, loaded
  from the site's own origin.

## The checks

`make lint` fails the build on an en or em dash, a machine-absolute path, or a
link that does not resolve. The group's own review runs the same checks, so a
defect is caught before it is pushed.

## Reporting

Report a suspected issue in this repository through the group's security
process in `SECURITY.md` at the group root. This repository holds no customer
data, so no customer is exposed by a defect in it; the same cannot be said of
the application the "Sign in" link goes to, and that is covered by its own
security documentation.

## What is deliberately not here

- No environment identifier, licence identifier, pricing table or vendor name.
  Those are environment data; this repository is a public artifact.
- No market-specific terms. A market page carries what applies where a visitor
  lives, sourced from the jurisdiction registry rather than hardcoded here.
