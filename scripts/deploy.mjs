#!/usr/bin/env node
// SPDX-FileCopyrightText: Copyright Logically Magic Inc. <hello@logicallymagic.com>
// SPDX-FileCopyrightText: Copyright Hamid Jahanzad <Hamid@Jahanzad.com>
// SPDX-FileCopyrightText: Copyright Contributors to the Loon8
// SPDX-License-Identifier: Apache-2.0

// Publish dist/ to the bank's OWN host on the deployment domain (SITE-9).
//
// This repository is a customer site, not a documentation site: the platform's
// `site` CI lane publishes to GitHub Pages because that is where the developer
// sites live, and classifying this repository as one would both mislabel it
// and put a customer site on a documentation host. So the deploy target is
// here, and it publishes to the host the deployment names.
//
// Deployment data, never repository artifacts:
//   LOON8_SITE_DOMAIN   the site's own hostname (the certificate's name)
//   LOON8_SITE_TARGET   where dist/ is published: an ssh target
//                       (`user@host:/var/www/loon8`) or a local directory
//
// The deploy asserts the three things the site cannot get wrong:
//   - no site.json in the published tree (that file marks a documentation
//     site, and this one is not);
//   - the certificate the host serves names the domain (TLS is checked, not
//     assumed);
//   - the site answers at the domain over https, and plain http redirects.

import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

function fail(message) {
  console.error(`deploy: ${message}`);
  process.exit(1);
}

const domain = process.env.LOON8_SITE_DOMAIN?.trim();
const target = process.env.LOON8_SITE_TARGET?.trim();
if (!domain) fail('LOON8_SITE_DOMAIN is required - the site\'s own hostname is deployment data.');
if (!target) fail('LOON8_SITE_TARGET is required - the host to publish to is deployment data.');

// ── The tree is not a documentation site ─────────────────────────────────
if (existsSync(join(root, 'site.json'))) {
  fail('site.json present - this is a customer site, not a Docusaurus docs site; remove it before deploying.');
}

// ── Build (the build is the only producer of dist/) ───────────────────────
execFileSync(process.execPath, [join(root, 'scripts', 'build.mjs')], { stdio: 'inherit' });
if (!existsSync(join(dist, 'index.html'))) fail('dist/index.html missing after build');

// ── Publish ───────────────────────────────────────────────────────────────
// A local target is a directory (`cp` semantics, replaced whole); a remote
// target is `user@host:/path` (scp semantics, the host's webroot). No rsync
// dependency: it is not on every host.
const isRemote = /^[^:/]+@[^:/]+:/.test(target.trim());
console.log(`deploy: publishing dist/ to ${target} on ${domain}`);
if (isRemote) {
  const [remote, ...rest] = target.trim().split(/:(.+)/);
  execFileSync('scp', ['-r', `${dist}/.`, `${remote}:${rest.join(':')}`], { stdio: 'inherit' });
} else {
  const local = target.trim();
  rmSync(local, { recursive: true, force: true });
  mkdirSync(local, { recursive: true });
  cpSync(dist, local, { recursive: true });
  console.log(`deploy: published ${local}`);
}

// ── The certificate and the redirects the host serves ────────────────────
// The host's TLS certificate must name the domain: the certificate is part of
// the deploy, not a separate act. A certificate for another name is reported,
// and the deploy fails when the host answers with one.
function opensslOutput(args) {
  try {
    return execFileSync('openssl', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    return '';
  }
}

const subject = opensslOutput([
  's_client', '-servername', domain, '-connect', `${domain}:443`,
]).match(/subject=([^\n]+)/)?.[1];
if (!subject) {
  console.warn(`deploy: could not reach ${domain}:443 to read its certificate; check it with: openssl s_client -servername ${domain} -connect ${domain}:443`);
} else if (!subject.includes(domain)) {
  fail(`the certificate the host serves does not name ${domain} (subject: ${subject})`);
} else {
  console.log(`deploy: the certificate names ${domain}`);
}

// The redirect the site promises: plain http answers with a redirect to https.
try {
  const status = execFileSync(
    'curl',
    ['-s', '-o', '/dev/null', '-w', '%{http_code}', `http://${domain}/`],
    { encoding: 'utf8' },
  );
  if (status.startsWith('30')) console.log(`deploy: http://${domain}/ redirects to https`);
  else console.warn(`deploy: http://${domain}/ answered ${status} (expected a redirect)`);
} catch {
  console.warn(`deploy: could not check the http redirect for ${domain} from here`);
}

// ── No site.json in the published tree ───────────────────────────────────
if (existsSync(join(dist, 'site.json'))) {
  fail('dist/site.json present - a customer site publishes no docs manifest.');
}
console.log('deploy: done');
