#!/usr/bin/env node
// SPDX-FileCopyrightText: Copyright Logically Magic Inc. <hello@logicallymagic.com>
// SPDX-FileCopyrightText: Copyright Hamid Jahanzad <Hamid@Jahanzad.com>
// SPDX-FileCopyrightText: Copyright Contributors to the Loon8
// SPDX-License-Identifier: Apache-2.0

// A local server for the built site. It serves `dist/` exactly as a static
// host would, so what is seen locally is what ships - no dev-only rewrites.

import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadBasePath } from './base.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const port = Number(process.env.PORT || 4321);
const base = loadBasePath();

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
};

if (!existsSync(root)) {
  console.error('serve: dist/ is missing; run `make build` first');
  process.exit(1);
}

createServer((req, res) => {
  let url = decodeURIComponent((req.url || '/').split('?')[0]);
  // A project-site build lives under its base path: strip it so the same
  // dist/ serves both ways, and send the root to the base path.
  if (base) {
    if (url === '/' || url === base) {
      res.writeHead(302, { location: `${base}/` });
      res.end();
      return;
    }
    if (url.startsWith(`${base}/`)) url = url.slice(base.length) || '/';
  }
  // Normalise and confine to dist/: a request can never escape the site.
  let path = normalize(join(root, url));
  if (!path.startsWith(root)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');

  // Extensionless routes: `/legal/terms` resolves to `legal/terms/index.html`
  // or `legal/terms.html`, the same way a static host maps a route to a file.
  if (!existsSync(path) && !extname(path)) {
    if (existsSync(join(path, 'index.html'))) path = join(path, 'index.html');
    else if (existsSync(`${path}.html`)) path = `${path}.html`;
  }

  if (!existsSync(path)) {
    // A route the page links to but the site does not yet have: the Pages
    // not-found page if the build wrote one, else the home page.
    const fallback = join(root, '404.html');
    if (existsSync(fallback)) {
      res.writeHead(404, { 'content-type': types['.html'] });
      res.end(readFileSync(fallback));
      return;
    }
    res.writeHead(404).end('not found');
    return;
  }

  res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' });
  res.end(readFileSync(path));
}).listen(port, () => {
  console.log(`serve: http://localhost:${port}`);
});
