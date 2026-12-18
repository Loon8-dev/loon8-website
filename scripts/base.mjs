// SPDX-FileCopyrightText: Copyright Logically Magic Inc. <hello@logicallymagic.com>
// SPDX-FileCopyrightText: Copyright Hamid Jahanzad <Hamid@Jahanzad.com>
// SPDX-FileCopyrightText: Copyright Contributors to the Loon8
// SPDX-License-Identifier: Apache-2.0

// The base path the site is served from.
//
// GitHub Pages serves a project site under its repository name
// (`https://<org>.github.io/<repo>/`), so every root-relative URL in the
// built site must carry that prefix. A user site or a custom domain serves
// from the root, where the prefix is empty.
//
// The prefix is deployment data (`LOON8_BASE_PATH`), never a repository
// artifact: the workflow passes the repository name, and a custom domain
// deployment sets the variable to `/` (or leaves it empty).

/**
 * Normalise the base path from the environment.
 *
 * @param {NodeJS.ProcessEnv} env - The process environment.
 * @returns {string} `''` for the root, or a prefix like `/loon8-website`
 *   (no trailing slash).
 */
export function loadBasePath(env = process.env) {
  const raw = (env.LOON8_BASE_PATH || '').trim();
  if (!raw || raw === '/') return '';
  if (!raw.startsWith('/')) {
    throw new Error(`LOON8_BASE_PATH must start with "/": ${raw}`);
  }
  if (raw.includes('//') || raw.includes('..')) {
    throw new Error(`LOON8_BASE_PATH is not a plain path: ${raw}`);
  }
  return raw.replace(/\/+$/, '');
}

/**
 * Prefix every root-relative `href` and `src` in a built page with the base
 * path. Protocol-relative URLs (`//host/...`) and absolute URLs are left
 * alone.
 *
 * @param {string} html - The page markup.
 * @param {string} base - The normalised base path.
 * @returns {string} The page with local URLs under the base path.
 */
export function withBase(html, base) {
  if (!base) return html;
  return html.replace(
    /(\b(?:href|src)=")\/(?!\/)/g,
    (_match, prefix) => `${prefix}${base}/`,
  );
}
