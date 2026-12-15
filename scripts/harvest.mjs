#!/usr/bin/env node
// SPDX-FileCopyrightText: Copyright Logically Magic Inc. <hello@logicallymagic.com>
// SPDX-FileCopyrightText: Copyright Hamid Jahanzad <Hamid@Jahanzad.com>
// SPDX-FileCopyrightText: Copyright Contributors to the Loon8
// SPDX-License-Identifier: Apache-2.0

// Nothing is harvested.
//
// The platform's shared site lane runs `npm run harvest` before `npm run
// build`, because most of its sites are documentation engines that pull
// reference material out of sibling repositories first. This is not one of
// those: it is the bank's business site, and every word on it is authored
// here. The step exists so the lane runs unmodified, and it says so rather
// than passing silently.

console.log('harvest: nothing to harvest, the pages are authored in src/');
