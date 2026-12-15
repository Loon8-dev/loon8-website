/* SPDX-FileCopyrightText: Copyright Logically Magic Inc. <hello@logicallymagic.com>
 * SPDX-FileCopyrightText: Copyright Hamid Jahanzad <Hamid@Jahanzad.com>
 * SPDX-FileCopyrightText: Copyright Contributors to the Loon8
 * SPDX-License-Identifier: Apache-2.0
 *
 * The page's own script: the navigation's scrolled state, and revealing
 * sections as they enter view. Both are enhancements - the page reads
 * completely without this file.
 */

import './hero.js';

(() => {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ── Navigation: a solid bar once the page has scrolled ─────────────────
  const nav = document.getElementById('nav');
  if (nav) {
    const onScroll = () => {
      nav.dataset.scrolled = window.scrollY > 24 ? 'true' : 'false';
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // ── Reveal on scroll ────────────────────────────────────────────────────
  // The `motion-ready` class is added only when this script runs AND motion
  // is allowed, so elements are never hidden by default. If anything below
  // fails, the content is simply visible.
  const targets = document.querySelectorAll('[data-reveal]');
  if (targets.length === 0 || reduced.matches) return;

  if (!('IntersectionObserver' in window)) return;

  document.documentElement.classList.add('motion-ready');

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );

  for (const target of targets) observer.observe(target);

  // A preference changed mid-visit takes effect immediately.
  reduced.addEventListener('change', (event) => {
    if (event.matches) {
      document.documentElement.classList.remove('motion-ready');
      for (const target of targets) target.classList.add('is-in');
    }
  });
})();
