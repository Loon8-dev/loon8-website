// SPDX-FileCopyrightText: Copyright Logically Magic Inc. <hello@logicallymagic.com>
// SPDX-FileCopyrightText: Copyright Hamid Jahanzad <Hamid@Jahanzad.com>
// SPDX-FileCopyrightText: Copyright Contributors to the Loon8
// SPDX-License-Identifier: Apache-2.0

// Market data, resolved at build time (SITE-5, BRD-19, DESIGN.md "The brand
// and the markets").
//
// A market page carries what applies where a visitor lives, and the brand
// line names the currency of the market it speaks to - so neither may be
// written into the site source. Both are environment data: the build reads
// the market records from `LOON8_MARKETS` (a path to a JSON file, or the JSON
// itself) and resolves the page and the tagline from them.
//
// A record is:
//
//   { "code": "CA", "name": "Canada", "currency": "CAD",
//     "tagline": "...", "disclosures": "..." }
//
// The records are supplied by the deployment (the jurisdiction registry);
// this module never invents one and never falls back to a home market.

import { existsSync, readFileSync } from 'node:fs';

/**
 * Read the market records from the environment.
 *
 * @param {NodeJS.ProcessEnv} env - The process environment.
 * @returns {{ markets: object[], source: string }} The records and where they
 *   came from (`''` when none was supplied).
 */
export function loadMarkets(env = process.env) {
  const raw = (env.LOON8_MARKETS || '').trim();
  if (!raw) return { markets: [], source: '' };

  let text;
  let source;
  if (raw.startsWith('[')) {
    text = raw;
    source = 'LOON8_MARKETS (inline)';
  } else {
    if (!existsSync(raw)) {
      throw new Error(`LOON8_MARKETS points at a missing file: ${raw}`);
    }
    text = readFileSync(raw, 'utf8');
    source = raw;
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    throw new Error(`LOON8_MARKETS is not valid JSON (${source}): ${e.message}`);
  }
  if (!Array.isArray(parsed)) {
    throw new Error(`LOON8_MARKETS must be a JSON array of market records (${source})`);
  }
  const markets = parsed.map((record, i) => validate(record, i, source));
  if (markets.length === 0) {
    throw new Error(`LOON8_MARKETS is empty (${source}): a market build needs at least one record`);
  }
  const seen = new Set();
  for (const m of markets) {
    if (seen.has(m.code)) {
      throw new Error(`LOON8_MARKETS declares the market code "${m.code}" twice (${source})`);
    }
    seen.add(m.code);
  }
  return { markets, source };
}

/** Validate one market record before anything renders it. */
function validate(record, i, source) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new Error(`market record ${i} is not an object (${source})`);
  }
  const required = ['code', 'name', 'currency', 'tagline', 'disclosures'];
  for (const field of required) {
    const value = record[field];
    if (typeof value !== 'string' || value.trim() === '') {
      throw new Error(`market record ${i} is missing "${field}" (${source})`);
    }
  }
  if (!/^[a-z0-9]{2}$/i.test(record.code)) {
    throw new Error(
      `market record ${i} has an invalid code "${record.code}" (expected two letters, e.g. "CA") (${source})`,
    );
  }
  return {
    code: record.code.toLowerCase(),
    name: record.name.trim(),
    currency: record.currency.trim(),
    tagline: record.tagline.trim(),
    disclosures: record.disclosures.trim(),
  };
}

/**
 * The market the site speaks to by default: `LOON8_MARKET` when set (the
 * deployment's choice, never a built-in home market), else the first record.
 *
 * @param {object[]} markets - The market records.
 * @param {NodeJS.ProcessEnv} env - The process environment.
 * @returns {object | undefined} The default record, or undefined when none.
 */
export function defaultMarket(markets, env = process.env) {
  if (markets.length === 0) return undefined;
  const wanted = (env.LOON8_MARKET || '').trim().toLowerCase();
  if (!wanted) return markets[0];
  const found = markets.find((m) => m.code === wanted);
  if (!found) {
    throw new Error(
      `LOON8_MARKET names "${wanted}", which is not one of the supplied markets (${markets
        .map((m) => m.code)
        .join(', ')})`,
    );
  }
  return found;
}

/**
 * The Android application's store link, when it is published.
 *
 * SITE-7: the link exists once the app is in the store, so it is deployment
 * data (`LOON8_APP_STORE_URL`). An unset value renders no link rather than a
 * dead one.
 *
 * @param {NodeJS.ProcessEnv} env - The process environment.
 * @returns {string} The URL, or '' when the app is not published.
 */
export function appStoreUrl(env = process.env) {
  const raw = (env.LOON8_APP_STORE_URL || '').trim();
  if (!raw) return '';
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`LOON8_APP_STORE_URL is not a URL: ${raw}`);
  }
  if (url.protocol !== 'https:') {
    throw new Error(`LOON8_APP_STORE_URL must be an https URL: ${raw}`);
  }
  return raw;
}
