# SPDX-FileCopyrightText: Copyright Logically Magic Inc. <hello@logicallymagic.com>
# SPDX-FileCopyrightText: Copyright Hamid Jahanzad <Hamid@Jahanzad.com>
# SPDX-FileCopyrightText: Copyright Contributors to the Loon8
# SPDX-License-Identifier: Apache-2.0

# Makefile - loon8-website
#
# The bank's public website. It is a static business site: no framework, no
# runtime dependency, and no documentation engine. The build copies the
# authored tree into dist/ and writes the brand gold into the mark; nothing is
# compiled into a bundle.

SHELL := /bin/bash
PORT ?= 4321

.PHONY: help install build start lint deploy clean

help: ## This help
	@grep -hE '^[a-z-]+:.*?## ' $(MAKEFILE_LIST) | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "  %-10s %s\n", $$1, $$2}'

install: ## Nothing to install: the site has no dependencies
	@echo "the website has no dependencies; nothing to install"

build: ## Build the static site into dist/
	@node scripts/build.mjs

start: ## Serve the site locally on http://localhost:$(PORT)
	@PORT=$(PORT) node scripts/serve.mjs

lint: ## Check the site: no banned characters, every link resolves
	@node scripts/check.mjs

deploy: ## Publish dist/ to the bank's own host (needs LOON8_SITE_DOMAIN, LOON8_SITE_TARGET)
	@if [ -z "$(LOON8_SITE_DOMAIN)" ] || [ -z "$(LOON8_SITE_TARGET)" ]; then \
		echo "ERROR: LOON8_SITE_DOMAIN and LOON8_SITE_TARGET are deployment data." >&2; \
		echo "       make deploy LOON8_SITE_DOMAIN=bank.example LOON8_SITE_TARGET=user@host:/var/www/site" >&2; \
		exit 1; \
	fi
	@node scripts/deploy.mjs

clean: ## Remove build output and scratch
	@rm -rf dist .tmp
